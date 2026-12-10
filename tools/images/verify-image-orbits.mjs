import {orbitLayout,keywordEdges} from '../../image-orbits.js';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import vm from 'node:vm';
const root=new URL('../../',import.meta.url),context={window:{}};
for(const file of ['surface-colors.js','keyword-colors.js','image-archive.js'])vm.runInNewContext(readFileSync(new URL(file,root),'utf8'),context);
const images=context.window.IMAGE_ARCHIVE.images,keywords=context.window.KeywordColors.list;
for(const size of [0,1,2,3,16,61,91]){
 const subset=images.slice(0,size),a=orbitLayout(subset),b=orbitLayout(subset);
 assert.deepEqual(a,b);assert.equal(a.entries.length,size);
 for(const e of a.entries){
  assert.ok(Number.isFinite(e.angle));
  assert.ok(Math.abs(Math.hypot(Math.cos(e.angle)*a.radius,Math.sin(e.angle)*a.radius)-a.radius)<1e-9);
 }
 for(const ring of [0,1]){
  const entries=a.entries.filter(e=>e.ring===ring);if(entries.length<2)continue;
  for(let i=0;i<entries.length;i++){
   const gap=(entries[(i+1)%entries.length].angle-entries[i].angle+Math.PI*2)%(Math.PI*2);
   assert.ok(Math.abs(gap-Math.PI*2/entries.length)<1e-9,'Every ring closes without a gap');
  }
 }
 for(const edge of keywordEdges(a.entries,keywords)){
  assert.ok(a.entries.includes(edge.a)&&a.entries.includes(edge.b));
  assert.ok(edge.a.image.keywords.includes(edge.keyword.id)&&edge.b.image.keywords.includes(edge.keyword.id));
 }
}
const loaded=images.filter((_,i)=>i%3!==0),layout=orbitLayout(loaded);
assert.ok(keywordEdges(layout.entries,keywords).every(e=>loaded.includes(e.a.image)&&loaded.includes(e.b.image)));
console.log('PASS: centered closed orbits, deterministic image order, shared-keyword edges, no excluded endpoints.');
