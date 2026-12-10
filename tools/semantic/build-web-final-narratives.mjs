import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';

const root=new URL('../../',import.meta.url),read=name=>fs.readFileSync(new URL(name,root),'utf8');
const snapshot=read('tools/semantic/web-final-narratives-sheet.json');
const sheet=JSON.parse(snapshot),review=JSON.parse(read('tools/semantic/web-final-connections.json'));
const snapshotHash=createHash('sha256').update(snapshot).digest('hex');
assert.equal(review.snapshotHash,snapshotHash,'The final narrative changed: review the semantic links before rebuilding.');
const context={window:{}};
for(const file of ['participants.js','original-accounts.js'])vm.runInNewContext(read(file),context);
const {WORKSHOP_PARTICIPANTS:people,ORIGINAL_ACCOUNTS:originals}=context.window;
const languages={'한국어':'ko','한국어 원문':'ko','영어':'en','일본어':'ja','독일어':'de','인도네시아어 (영어 혼용)':'id','중국어':'zh-Hans','중국어(간체)':'zh-Hans','중국어(번체)':'zh-Hant'};
const categoryNames=['선택 당시의 상황과 마음','사물을 고르며 상상한 나의 모습','사물과 함께한 경험'];
assert.equal(sheet.values.length,285);
assert.equal(sheet.values[0][7],'웹 최종 서사 (편집·가상 재구성)');
assert.equal(sheet.values[0][11],'공개 고지');
const records={};
for(const [index,row] of sheet.values.slice(1).entries()){
 const reference=row[2].match(/^기존 기록 (\d+)$/);assert(reference);
 const id=String(Number(reference[1])-1),person=people.find(p=>p.name===row[0]);
 assert(person&&!records[id]);assert.equal(originals[id]?.owner,row[0]);
 const language=languages[row[3]];assert(language,'Unknown language: '+row[3]);
 const included=row[8]==='편집 완료 · 창작 포함';
 assert(included||row[8]==='가상 초안 · 원문 미확인 · 공개 제외','Unknown publication status');
 assert(row[11],'Every story needs its supplied disclosure');
 const narrative=row[7];assert(narrative);
 let cursor=0;
 const sections=row.slice(4,7).map((text,category)=>{
  assert(text,'Empty semantic section');
  const start=narrative.indexOf(text,cursor);assert(start>=cursor,`E–G no longer occur verbatim in H: ${id}/${category}`);
  const before=narrative.slice(cursor,start);assert(/^\s*$/.test(before),'Unexpected text between semantic sections');
  cursor=start+text.length;
  return {category,title:categoryNames[category],before,narrativeStart:start,narrativeEnd:cursor,
   blocks:[{kind:'edited-narrative',label:'편집·가상 서사',text,language,eligible:included}]};
 });
 const after=narrative.slice(cursor);assert(/^\s*$/.test(after),'Unexpected text after semantic sections');
 const byline=review.publicBylines[id];assert(byline,'Missing preserved public byline');
 records[id]={id,person:person.id,sheetRow:index+2,reference:row[2],owner:row[0],object:row[1],
  author:byline.author,anonymous:byline.anonymous,sourceAuthor:row[10],url:row[9],language,sourceLanguage:row[3],
  status:row[8],disclosure:row[11],included,narrative,narrativeAfter:after,sections};
 assert.equal(sections.map(s=>s.before+s.blocks[0].text).join('')+after,narrative);
}
assert.equal(Object.values(records).filter(r=>r.included).length,269);
// Existing meanings and classifier parameters stay stable; only reviewed exact
// ranges are rebound to the final narrative. No fuzzy search can create a link.
const meanings=Object.fromEntries(review.meanings.map(m=>[m.id,{...m,ranges:[]}]));
const themes=JSON.parse(read('semantic-themes.json')).map(t=>({...t,ranges:[]}));
const themeByKey=new Map(themes.map(t=>[t.person+':'+t.key,t]));
for(const link of review.links){
 if(link.disposition==='exclude'){assert.equal(link.text,null);continue}
 assert.equal(link.disposition,'retain');
 const record=records[link.source];assert(record?.included,'Excluded story used for a semantic connection');
 const locations=[];
 for(const [section,s]of record.sections.entries()){
  const text=s.blocks[0].text,start=text.indexOf(link.text);
  if(start!==-1){assert.equal(text.indexOf(link.text,start+1),-1,'Ambiguous repeated phrase');locations.push({section,start})}
 }
 assert.equal(locations.length,1,'Missing or ambiguous reviewed quotation: '+link.source+' '+link.text);
 const {section,start}=locations[0],range={source:record.id,section,block:0,start,end:start+link.text.length,text:link.text,kind:'edited-narrative'};
 for(const id of link.meanings){const meaning=meanings[id];assert.equal(meaning?.person,record.person);meaning.ranges.push(range)}
 for(const t of link.themes){const theme=themeByKey.get(t.person+':'+t.key);assert.equal(theme?.person,record.person);theme.ranges.push(range)}
}
const data={version:3,baselineWidth:1440,categoryNames,
 editorial:{version:3,reviewed:review.reviewed,basis:review.basis,snapshotHash},
 source:{spreadsheetId:'1Ss2yzFqGGAvWyg8HjbOVgXXltR3t1jMTXaKGvnX765A',sheetId:126101213,tab:'웹 최종 서사',range:sheet.range,modified:sheet.modified_time},
 records,meanings};
fs.writeFileSync(new URL('typeset-data.js',root),'// Final sheet H preserved verbatim; E–G define inline responsive ranges. Edited/fictional narratives, not direct testimony.\nwindow.TYPESET_DATA = '+JSON.stringify(data)+';\n');
fs.writeFileSync(new URL('typeset-themes.json',root),JSON.stringify(themes));
fs.writeFileSync(new URL('tools/semantic/typeset-unmapped.json',root),'[]\n');
console.log(JSON.stringify({records:Object.keys(records).length,published:269,excluded:15,sections:284*3,meanings:Object.values(meanings).filter(m=>m.ranges.length).length,ranges:themes.reduce((n,t)=>n+t.ranges.length,0)}));
