import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import './build-web-final-korean.mjs?check';

const root=new URL('../../',import.meta.url),read=f=>fs.readFileSync(new URL(f,root),'utf8');
const context={window:{}};
for(const f of ['typeset-data.js','typeset-korean.js'])vm.runInNewContext(read(f),context);
const original=JSON.stringify(context.window.TYPESET_DATA);
vm.runInNewContext(read('typeset-display.js'),context);
const {TYPESET_DATA:source,TYPESET_KOREAN:translations,TypesetDisplay:display}=context.window;
assert.equal(JSON.stringify(source),original,'display translation must not mutate authoritative narratives or ranges');
assert.equal(Object.keys(translations.records).length,67);
assert.equal(Object.values(display.data.records).filter(r=>r.included).length,269);
let step1=0,step2=0;
for(const r of Object.values(display.data.records)){
 assert.equal(r.included,source.records[r.id].included);
 assert.equal(r.sections.map(s=>s.before+s.blocks.map(b=>b.text).join('')).join('')+r.narrativeAfter,r.narrative);
 for(const section of r.sections)assert.equal(r.narrative.slice(section.narrativeStart,section.narrativeEnd),section.blocks[0].text);
 if(r.translatedFrom){
  assert(r.anonymous&&r.language==='ko'&&r.included);
  assert.equal(display.author(r),'익명작성자');
  assert.equal(r.url,source.records[r.id].url);
 }else assert.equal(JSON.stringify(r),JSON.stringify(source.records[r.id]),'unselected narratives must remain unchanged');
 assert.equal(display.author(r),display.author(r).trim());
}
function checkRange(r){
 const record=display.data.records[r.source];assert(record.included);
 assert.equal(record.sections[r.section].blocks[r.block].text.slice(r.start,r.end),r.text);
}
for(const [id,m]of Object.entries(display.data.meanings)){
 assert.equal(m.ranges.length,source.meanings[id].ranges.length);
 assert.deepEqual(m.ranges.map(r=>r.source),source.meanings[id].ranges.map(r=>r.source));
 for(const r of m.ranges){checkRange(r);step1++}
}
for(const t of JSON.parse(read('typeset-themes.json')))for(const r of t.ranges){
 const mapped=display.range(r);assert(mapped,'Step 2 must preserve every reviewed connection');checkRange(mapped);step2++;
}
assert.equal(step1,95);assert.equal(step2,105);
assert.equal(display.author({anonymous:true,language:'en'}),'Anonymous');
assert.equal(display.author({anonymous:true,language:'ja'}),'匿名投稿者');
assert.equal(display.author({author:'  @test_user (author)  ',language:'en'}),'test_user');
assert.equal(display.author({author:' 김성호(인터뷰 응답자) / 정규환(글)',language:'ko'}),'김성호');
assert.equal(display.author({author:'[deleted]',language:'en'}),'Anonymous');
console.log('PASS: 67 display translations, immutable source, unchanged exclusions, exact section boundaries, 95 Step 1 and 105 Step 2 links, localized anonymous bylines and trimmed names.');
