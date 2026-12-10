import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
const root=new URL('../../',import.meta.url),read=f=>fs.readFileSync(new URL(f,root),'utf8');
const c={window:{}};
for(const f of ['participants.js','original-accounts.js','typeset-data.js'])vm.runInNewContext(read(f),c);
const {TYPESET_DATA:data,WORKSHOP_PARTICIPANTS:people,ORIGINAL_ACCOUNTS:originals}=c.window;
const snapshot=read('tools/semantic/web-final-narratives-sheet.json'),sheet=JSON.parse(snapshot);
const review=JSON.parse(read('tools/semantic/web-final-connections.json'));
const hash=createHash('sha256').update(snapshot).digest('hex');
assert.equal(data.editorial.snapshotHash,hash);assert.equal(review.snapshotHash,hash);
assert.equal(data.source.sheetId,126101213);assert.equal(data.source.tab,'웹 최종 서사');
assert.equal(data.source.modified,sheet.modified_time);
const records=Object.values(data.records);
assert.equal(records.length,284);assert.equal(records.filter(r=>r.included).length,269);
assert.equal(new Set(records.map(r=>r.reference)).size,284);
let sections=0,withoutSpaces=0;
for(const record of records){
 const row=sheet.values[record.sheetRow-1];
 assert.equal(record.reference,row[2]);assert.equal(record.id,String(Number(row[2].match(/\d+/)[0])-1));
 for(const [field,column]of [['owner',0],['object',1],['sourceLanguage',3],['narrative',7],['status',8],['url',9],['sourceAuthor',10],['disclosure',11]])assert.equal(record[field],row[column],record.id+' '+field);
 assert.equal(record.included,row[8]==='편집 완료 · 창작 포함');
 assert.equal(record.person,people.find(p=>p.name===row[0]).id);assert.equal(originals[record.id].owner,record.owner);
 assert.equal(record.author,review.publicBylines[record.id].author);assert.equal(record.anonymous,review.publicBylines[record.id].anonymous);
 assert.equal(record.sections.length,3);
 assert(!('translated' in record),'Do not apply the previous translation overlay to final narratives');
 for(const [index,section]of record.sections.entries()){
  sections++;assert.equal(section.category,index);assert.equal(section.title,data.categoryNames[index]);
  assert.equal(section.blocks.length,1);
  const block=section.blocks[0];
  assert.equal(block.text,row[index+4],'E–G changed');assert.equal(block.language,record.language);
  assert.equal(block.kind,'edited-narrative');assert.equal(block.eligible,record.included);
  assert.equal(record.narrative.slice(section.narrativeStart,section.narrativeEnd),block.text);
  assert(/^\s*$/.test(section.before));
 }
 assert.equal(record.sections.map(s=>s.before+s.blocks[0].text).join('')+record.narrativeAfter,row[7],'H spacing/punctuation changed');
 if(row.slice(4,7).join(' ')!==row[7])withoutSpaces++;
}
assert.equal(sections,852);assert.equal(withoutSpaces,81);
const verifyRange=(range,person)=>{
 const record=data.records[range.source],section=record.sections[range.section],block=section.blocks[range.block];
 assert(record.included&&block.eligible,'Publicly excluded draft used in matching');
 assert.equal(record.person,person);assert.equal(range.kind,block.kind);
 assert.equal(block.text.slice(range.start,range.end),range.text,'Incorrect exact phrase offset');
 assert.equal(record.narrative.slice(section.narrativeStart+range.start,section.narrativeStart+range.end),range.text);
 assert(review.links.some(l=>l.source===range.source&&l.text===range.text&&l.disposition==='retain'),'Unreviewed semantic link');
};
const occupied=new Map();let meaningRanges=0;
for(const m of Object.values(data.meanings)){
 const original=review.meanings.find(x=>x.id===m.id);assert(original);
 assert.deepEqual(JSON.parse(JSON.stringify({...m,ranges:undefined})),original);
 const workshop=people.find(p=>p.id===m.person).original.join(' ');
 for(const phrase of m.workshop)assert(workshop.includes(phrase),'Workshop phrase changed');
 for(const r of m.ranges){
  meaningRanges++;verifyRange(r,m.person);
  const k=r.source+':'+r.section+':'+r.block,previous=occupied.get(k)||[];
  assert(!previous.some(p=>p.start<r.end&&r.start<p.end),'Overlapping meanings hide each other');previous.push(r);occupied.set(k,previous);
 }
 const expected=review.links.filter(l=>l.disposition==='retain'&&l.meanings.includes(m.id));
 assert.equal(m.ranges.length,expected.length,'Missing reviewed Step 1 link');
}
const themes=JSON.parse(read('typeset-themes.json')),previous=JSON.parse(read('semantic-themes.json'));
assert.equal(themes.length,previous.length);
for(const [index,t]of themes.entries()){
 const {ranges,...classifier}=t,{ranges:oldRanges,...oldClassifier}=previous[index];
 assert.deepEqual(classifier,oldClassifier,'Classifier settings changed');
 for(const r of ranges)verifyRange(r,t.person);
 assert.equal(ranges.length,review.links.filter(l=>l.disposition==='retain'&&l.themes.some(x=>x.person===t.person&&x.key===t.key)).length,'Missing reviewed Step 2 link');
}
assert.equal(meaningRanges,95);assert.equal(themes.reduce((n,t)=>n+t.ranges.length,0),105);
assert(!themes.some(t=>t.ranges.some(r=>r.source==='96')),'A personally disliked fragrance was linked as a shared positive experience');
assert.deepEqual(JSON.parse(read('tools/semantic/typeset-unmapped.json')),[]);
console.log('PASS: all 284 H narratives and 852 E–G sections match the sheet exactly; 269 public, 15 excluded; 81 no-space joins preserved; 95 Step 1 / 105 Step 2 reviewed ranges; classifier unchanged.');
