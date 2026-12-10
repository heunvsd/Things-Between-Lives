import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {continuousText} from './source-text.mjs';

const root=new URL('../../',import.meta.url),read=name=>fs.readFileSync(new URL(name,root),'utf8');
const ctx={window:{}};
for(const name of ['participants.js','original-accounts.js','korean-account-translations.js','original-connections.js'])vm.runInNewContext(read(name),ctx);
const {WORKSHOP_PARTICIPANTS:people,ORIGINAL_ACCOUNTS:originals,ACCOUNT_KOREAN:translations,ORIGINAL_CONNECTIONS:connections}=ctx.window;
const sheet=JSON.parse(read('tools/semantic/three-category-sheet.json'));
const editorial=JSON.parse(read('tools/semantic/reconstructed-paragraphs.json'));
const labels={'기존 원문 발췌':'excerpt','기존 자료의 맥락 요약':'summary','가상 보완 · 실제 작성자 발언 아님':'fiction'};
const languages={'한국어':'ko','한국어 원문':'ko','영어':'en','일본어':'ja','독일어':'de','인도네시아어 (영어 혼용)':'id','중국어':'zh-Hans','중국어(간체)':'zh-Hans','중국어(번체)':'zh-Hant'};
const categoryNames=['선택 당시의 상황과 마음','사물을 고르며 상상한 나의 모습','사물과 함께한 경험'];
assert.equal(sheet.values.length,285);
assert.deepEqual(sheet.values[0].slice(3,6),categoryNames.map((x,i)=>['① ','② ','③ '][i]+x));
const records={};
for(const [index,row] of sheet.values.slice(1).entries()){
 const reference=row[14].match(/^기존 기록 (\d+)$/);assert(reference);
 const id=String(Number(reference[1])-1),old=originals[id];assert(old&&!records[id]);
 const person=people.find(p=>p.name===row[0]);assert(person);assert.equal(old.owner,row[0]);
 const language=languages[row[11]];assert(language,'Unknown language '+row[11]);
 const included=old.included&&!row[15].includes('공개 금지');
 const sections=row.slice(3,6).map((cell,category)=>{
  const blocks=[];
  const matches=[...cell.matchAll(/【([^】]+)】\s*([\s\S]*?)(?=【|$)/g)];assert(matches.length);
  for(const match of matches){
   const kind=labels[match[1]];assert(kind,'Unknown provenance label '+match[1]);
   const text=continuousText(match[2]);if(!text)continue;
   blocks.push({kind,label:match[1],text,language:kind==='excerpt'?language:'ko',eligible:included&&kind!=='fiction'});
  }
  const sourceBlocks=blocks,fiction=sourceBlocks.filter(b=>b.kind==='fiction');
  const facts=sourceBlocks.filter(b=>b.kind!=='fiction'),edited=editorial.paragraphs[id+'.'+category];
  if(facts.length){
   assert(edited,'Missing reviewed paragraph '+id+'.'+category);
   const hash=createHash('sha256').update(JSON.stringify(sourceBlocks.map(({kind,text})=>({kind,text})))).digest('hex');
   assert.equal(edited.sourceHash,hash,'Source changed; re-review paragraph '+id+'.'+category);
  }else assert(!edited,'An editorial paragraph has no factual source');
  const display=edited?.text?[{kind:'reconstructed',label:'실제 기록 재구성',text:edited.text,language:edited.language,eligible:included}]:[];
  return {category,title:categoryNames[category],declaredType:row[6+category],blocks:display,sourceBlocks,fiction};
 });
 records[id]={id,person:person.id,sheetRow:index+2,reference:row[14],owner:row[0],object:row[1],author:row[2],url:row[9],title:row[10],language,scope:row[12],status:row[13],disclosure:row[15],included,translated:Boolean(translations[id]),sections};
}
const meanings={},themes=JSON.parse(read('semantic-themes.json'));
const unmapped=[];
// These old quotes now span different categories. Keep exact, factual portions;
// a later reversal ("아닌 거 같습니다") is context, not evidence of the expectation.
const dividedQuotes={
 '280':['사실 튜브형이라 어디든 갖고 다니면서 야외에서 바르려고 했는데,'],
 '147':['뜨개질 프로젝트백으로 쓰려고 받았는데','사이즈 딱 좋고']
};
const palette=['#bf173b','#2768a0','#886234','#6d4ca0','#2b7967','#ad4a27','#626a1d','#9d4676','#397c87','#5b65ae'];
for(const person of people){
 let colorIndex=0;
 for(const connection of connections[person.id]||[])for(const focus of connection.focus){
  const id=person.id+':'+connection.id+':'+focus.id;
  meanings[id]={id,person:person.id,color:palette[colorIndex++%palette.length],workshop:focus.workshop,label:focus.id,ranges:[]};
 }
}
for(const theme of themes){
 const ranges=[];
 for(const oldRange of theme.ranges){
  const record=records[oldRange.source];assert(record?.included);
  const connection=(connections[theme.person]||[]).find(g=>g.matches.some(m=>m.source===oldRange.source&&m.phrases.includes(oldRange.text)));
  const focus=connection?.focus.find(f=>f.matches.some(m=>m.source===oldRange.source&&m.phrases.includes(oldRange.text)));
  const meaning=focus?meanings[theme.person+':'+connection.id+':'+focus.id]:null;
  let matched=false;
  record.sections.forEach((section,sectionIndex)=>section.blocks.forEach((block,blockIndex)=>{
   if(!block.eligible)return;
   const phrase=[oldRange.originalText,oldRange.text,...(dividedQuotes[record.id]||[])].filter(Boolean).find(text=>block.text.includes(text)&&section.sourceBlocks.some(b=>b.eligible&&b.text.includes(text)));
   if(!phrase)return;
   const start=block.text.indexOf(phrase),range={source:record.id,section:sectionIndex,block:blockIndex,start,end:start+phrase.length,text:phrase,kind:block.kind};
   ranges.push(range);if(meaning)meaning.ranges.push(range);matched=true;
  }));
  if(!matched)unmapped.push({person:theme.person,theme:theme.key,source:record.id,old:oldRange.originalText||oldRange.text});
 }
 theme.ranges=ranges;
}
const data={version:2,baselineWidth:1440,categoryNames,editorial:{version:editorial.version,reviewed:editorial.reviewed},source:{spreadsheetId:'1Ss2yzFqGGAvWyg8HjbOVgXXltR3t1jMTXaKGvnX765A',sheetId:126101210,tab:'웹 조판용 3분류',range:sheet.range,modified:sheet.modified_time},records,meanings};
fs.writeFileSync(new URL('typeset-data.js',root),'// Reviewed continuous paragraphs; supplied excerpts, summaries and fiction are retained separately.\nwindow.TYPESET_DATA = '+JSON.stringify(data)+';\n');
fs.writeFileSync(new URL('typeset-themes.json',root),JSON.stringify(themes));
fs.writeFileSync(new URL('tools/semantic/typeset-unmapped.json',root),JSON.stringify(unmapped,null,2)+'\n');
console.log(JSON.stringify({records:Object.keys(records).length,included:Object.values(records).filter(r=>r.included).length,meanings:Object.values(meanings).filter(m=>m.ranges.length).length,ranges:themes.reduce((n,t)=>n+t.ranges.length,0),unmapped:unmapped.length}));
