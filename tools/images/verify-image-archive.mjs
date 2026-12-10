import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const root=new URL('../../',import.meta.url),read=path=>readFileSync(new URL(path,root),'utf8');
const window={};
for(const file of ['typeset-data.js','participants.js','surface-colors.js','keyword-colors.js','image-archive.js'])vm.runInNewContext(read(file),{window});
const {TYPESET_DATA:data,KeywordColors:keywords,IMAGE_ARCHIVE:archive,SiteColors:colors}=window;
const sheet=JSON.parse(read('tools/images/photo-archive-sheet.json'));
const liveRows=sheet.values.slice(1).map((row,i)=>({row,sheetRow:i+2})).filter(({row})=>/^https?:\/\//.test(row[6]||''));
assert.equal(archive.images.length,liveRows.length,'Every available sheet image is preserved');
assert.equal(new Set(keywords.list.map(k=>k.color)).size,keywords.list.length,'Different keyword clusters have distinct colors');
for(const meaning of Object.values(data.meanings))assert.ok(keywords.ofMeaning(meaning.id),'Unmapped meaning '+meaning.id);
const equal=(...ids)=>assert.equal(new Set(ids.map(id=>keywords.meaningColor(id))).size,1);
equal('2:identity:personal-taste','12:identity:personal-taste','13:identity:identity');
equal('12:identity:fig-scent','14:identity:pleasant-scent');
assert.notEqual(keywords.meaningColor('12:care:dry-hair'),keywords.meaningColor('13:care:calm'),'A shared historical purpose must not collapse distinct keywords');
for(const theme of JSON.parse(read('typeset-themes.json')))assert.ok(keywords.ofTheme(theme.key),'Unmapped Step 2 theme '+theme.key);
let crossObject=0;
for(const keyword of keywords.list){
 const members=archive.images.filter(im=>im.keywords.includes(keyword.id));
 if(new Set(members.map(im=>im.person)).size>1)crossObject++;
 assert.match(colors.ink(keyword.color),/^#(?:000000|FFFFFF)$/);
}
assert.ok(crossObject>=4,'Shared workshop keywords must connect different objects');
archive.images.forEach((image,i)=>{
 assert.equal(image.url,liveRows[i].row[6]);assert.equal(image.sheetRow,liveRows[i].sheetRow);
 for(const id of image.keywords){
  assert.ok(keywords.byId.has(id));
  assert.ok(image.keywordEvidence.some(e=>e.keyword===id),'Every image relation has workshop phrase evidence');
 }
 for(const evidence of image.keywordEvidence){
  const meaning=data.meanings[evidence.meaning];
  assert.equal(meaning.person,image.person);
  assert.equal(keywords.ofMeaning(meaning.id).id,evidence.keyword);
  assert.deepEqual([...evidence.phrases],[...meaning.workshop]);
 }
 for(const id of image.recordKeywords){
  assert.ok(image.record&&data.records[image.record].included);
  assert.ok(Object.values(data.meanings).some(m=>keywords.ofMeaning(m.id).id===id&&m.ranges.some(r=>r.source===image.record)));
 }
});
for(const file of ['index.html','index-ink.html','index-tiles.html']){
 const html=read(file);
 assert.ok(!html.includes('id="read-button"')&&!html.includes('id="narrative-notice"'));
 assert.ok(html.includes('keyword-colors.js')&&!html.includes('purpose-colors.js'));
}
console.log(`PASS: ${archive.images.length} sheet images; ${Object.keys(data.meanings).length} meaning mappings; ${crossObject} keywords across objects; Step 2 palette; entry points.`);
