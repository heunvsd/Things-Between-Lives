import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';

const root=new URL('../../',import.meta.url),read=name=>fs.readFileSync(new URL(name,root),'utf8');
const context={window:{}};
vm.runInNewContext(read('typeset-data.js'),context);
const data=context.window.TYPESET_DATA,records=JSON.parse(read('tools/semantic/web-final-korean.json'));
const themes=JSON.parse(read('typeset-themes.json'));
const allRanges=[...Object.values(data.meanings),...themes].flatMap(m=>m.ranges);
const counts={};
for(const [id,translation]of Object.entries(records)){
 const record=data.records[id];
 assert(record?.included&&['en','ja'].includes(record.language),`Ineligible translation: ${id}`);
 assert.equal(translation.sourceLanguage,record.language);
 assert.equal(translation.sourceNarrativeHash,createHash('sha256').update(record.narrative).digest('hex'),`Re-review changed original: ${id}`);
 assert.equal(translation.sections.length,3);
 for(const text of translation.sections){assert(text===text.trim()&&/[가-힣]/.test(text)&&!/[\r\n]/.test(text),`Invalid continuous translation: ${id}`)}
 const ranges=allRanges.filter(r=>r.source===id),phrases=new Set(ranges.map(r=>r.text));
 assert.deepEqual(Object.keys(translation.phrases).sort(),[...phrases].sort(),`Every existing connection needs a reviewed translation: ${id}`);
 for(const r of ranges){
  assert.equal(record.sections[r.section].blocks[r.block].text.slice(r.start,r.end),r.text);
  const text=translation.sections[r.section],phrase=translation.phrases[r.text],start=text.indexOf(phrase);
  assert(phrase&&start>=0&&text.indexOf(phrase,start+1)===-1,`Missing/ambiguous translated phrase: ${id}/${r.text}`);
 }
 const key=record.person+':'+record.language;counts[key]=(counts[key]||0)+1;
}
for(let person=1;person<=16;person++)for(const language of ['en','ja']){
 const eligible=Object.values(data.records).filter(r=>r.included&&r.person===person&&r.language===language);
 assert.equal(counts[person+':'+language]||0,Math.round(eligible.length/3),`One third per participant/language: ${person}/${language}`);
}
const output={version:1,snapshotHash:data.editorial.snapshotHash,records};
const serialized='// Display translations only. Original sheet narratives remain unchanged in TYPESET_DATA.\nwindow.TYPESET_KOREAN = '+JSON.stringify(output)+';\n';
if(new URL(import.meta.url).searchParams.has('check')||process.argv.includes('--check'))assert.equal(read('typeset-korean.js'),serialized,'Rebuild the display translations');
else fs.writeFileSync(new URL('typeset-korean.js',root),serialized);
console.log(JSON.stringify({translations:Object.keys(records).length,counts}));
