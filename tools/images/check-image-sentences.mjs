// node tools/images/check-image-sentences.mjs
// Image 목록 문장 검사: 사진마다 문장이 하나씩 있는지, 키워드가 그 사진의 키워드인지,
// range·excerpt 문장이 그 사진 출처 글(typeset-data.js records[record].narrative)에 글자 그대로 있는지.
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const ctx={window:{}};vm.createContext(ctx);
for(const file of ['image-archive.js','typeset-data.js','image-sentences.js'])vm.runInContext(readFileSync(file,'utf8'),ctx,{filename:file});
const images=ctx.window.IMAGE_ARCHIVE.images,records=ctx.window.TYPESET_DATA.records,sentences=ctx.window.IMAGE_SENTENCES;
const problems=[],count={range:0,excerpt:0,invented:0};
for(const image of images){
 const s=sentences[image.id];
 if(!s){problems.push(`${image.id}: 문장 없음`);continue}
 count[s.kind]=(count[s.kind]||0)+1;
 if(!image.keywords.includes(s.keyword))problems.push(`${image.id}: ${s.keyword} 는 이 사진의 키워드가 아님`);
 if(s.kind==='invented'){if(image.record&&records[image.record])problems.push(`${image.id}: 출처 글이 있는데 지은 문장`);continue}
 const narrative=records[image.record]?.narrative||'';
 if(!narrative.includes(s.text))problems.push(`${image.id}: 출처 글(${image.record})에 글자 그대로 없음 — ${s.text}`);
}
for(const id of Object.keys(sentences))if(!images.some(im=>im.id===id))problems.push(`${id}: 아카이브에 없는 사진`);
const perSource=new Map();
for(const image of images){const s=sentences[image.id];if(!s||!image.record)continue;const k=image.record+'|'+s.text;perSource.set(k,(perSource.get(k)||0)+1)}
for(const [k,n] of perSource)if(n>1&&!k.startsWith('-'))problems.push(`같은 출처의 사진 ${n}장이 같은 문장: ${k}`);
console.log(JSON.stringify({images:images.length,...count,problems:problems.length},null,1));
problems.forEach(p=>console.log(' ✗',p));
process.exit(problems.length?1:0);
