import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import {continuousText} from './source-text.mjs';

const root=new URL('../../',import.meta.url);
const read=name=>fs.readFileSync(new URL(name,root),'utf8');
const context={window:{}};
for(const file of ['participants.js','original-accounts.js','typeset-data.js'])vm.runInNewContext(read(file),context);
const {TYPESET_DATA:data,WORKSHOP_PARTICIPANTS:people,ORIGINAL_ACCOUNTS:originals}=context.window;
const sheet=JSON.parse(read('tools/semantic/three-category-sheet.json'));
const records=Object.values(data.records);
assert.equal(records.length,284);
assert.equal(records.filter(r=>r.included).length,269);
assert.equal(new Set(records.map(r=>r.reference)).size,284);
let blocks=0,fiction=0;
for(const record of records){
 const cells=sheet.values[record.sheetRow-1];
 assert.equal(record.reference,cells[14]);
 assert.equal(record.owner,cells[0]);
 assert.equal(record.object,cells[1]);
 assert.equal(record.author,cells[2]);
 assert.equal(record.url,cells[9]);
 assert.equal(people.find(p=>p.id===record.person).name,record.owner);
 assert.equal(originals[record.id].owner,record.owner);
 assert.equal(record.sections.length,3);
 for(const [index,section]of record.sections.entries()){
  assert.equal(section.title,data.categoryNames[index]);
  // Every supplied word survives in order, apart from whitespace and the
  // editorial omission markers that the user previously asked to remove.
  const supplied=continuousText(cells[3+index].replace(/【[^】]+】/g,' '));
  assert.equal(section.blocks.map(b=>b.text).join(' '),supplied,`Full text: ${record.id}/${index}`);
  assert.equal(section.declaredType,cells[6+index]);
  for(const block of section.blocks){
   blocks++;assert(['excerpt','summary','fiction'].includes(block.kind));
   assert.equal(block.eligible,record.included&&block.kind!=='fiction');
   if(block.kind==='fiction'){fiction++;assert(block.label.includes('실제 작성자 발언 아님'));assert.equal(block.eligible,false)}
  }
 }
}
const verifyRange=(range,person)=>{
 const record=data.records[range.source],block=record.sections[range.section].blocks[range.block];
 assert(record.included,'Unconfirmed record used as evidence');
 assert.equal(record.person,person,'Evidence from a different object');
 assert(block.eligible&&block.kind!=='fiction','Fiction used as evidence');
 assert.equal(block.text.slice(range.start,range.end),range.text,'Non-exact quotation');
 assert.equal(range.kind,block.kind);
};
const occupied=new Map();
for(const meaning of Object.values(data.meanings)){
 const workshop=people.find(p=>p.id===meaning.person).original.join(' ');
 for(const phrase of meaning.workshop)assert(workshop.includes(phrase),'Changed workshop original');
 for(const range of meaning.ranges){
  verifyRange(range,meaning.person);
  const key=[range.source,range.section,range.block].join(':');
  const previous=occupied.get(key)||[];
  assert(!previous.some(r=>r.start<range.end&&range.start<r.end),'Competing meanings obscure the same quotation');
  previous.push(range);occupied.set(key,previous);
 }
}
const oldThemes=JSON.parse(read('semantic-themes.json')),themes=JSON.parse(read('typeset-themes.json'));
assert.equal(themes.length,oldThemes.length);
for(const [index,theme]of themes.entries()){
 const {ranges,...classifier}=theme,{ranges:oldRanges,...oldClassifier}=oldThemes[index];
 assert.deepEqual(classifier,oldClassifier,'Semantic classifier changed during coordinate migration');
 for(const range of ranges)verifyRange(range,theme.person);
}
assert.deepEqual(JSON.parse(read('tools/semantic/typeset-unmapped.json')),[]);
assert.equal(themes.reduce((sum,t)=>sum+t.ranges.length,0),106);
console.log(`PASS: 284 records, 269 confirmed, ${blocks} intact text blocks, ${fiction} labelled fictional blocks excluded, 106 exact evidence ranges, unchanged classifier.`);
