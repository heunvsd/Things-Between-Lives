// Historical command name retained; now verifies a stationary volume and MSTs.
import {networkLayout,keywordEdges,imageReview} from '../../image-orbits.js';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import vm from 'node:vm';
const root=new URL('../../',import.meta.url),context={window:{}};
for(const file of ['surface-colors.js','keyword-colors.js','image-archive.js'])vm.runInNewContext(readFileSync(new URL(file,root),'utf8'),context);
const images=context.window.IMAGE_ARCHIVE.images,keywords=context.window.KeywordColors.list;
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z);
for(const size of [0,1,2,3,16,61,91]){
 const subset=images.slice(0,size),layout=networkLayout(subset);
 assert.deepEqual(layout,networkLayout([...subset].reverse()),'Input/network order cannot change positions');
 assert.equal(layout.entries.length,size);
 for(const e of layout.entries){
  for(const axis of ['x','y','z'])assert.ok(Number.isFinite(e.position[axis])&&Math.abs(e.position[axis])<=layout.extent[axis]);
  assert.ok(e.scale>0);
 }
 const edges=keywordEdges(layout.entries,keywords);
 for(const keyword of keywords){
  const members=layout.entries.filter(e=>e.image.keywords.includes(keyword.id)),tree=edges.filter(e=>e.keyword.id===keyword.id);
  assert.equal(tree.length,Math.max(0,members.length-1),'Exactly N-1 edges, not all pairs or a ring');
  if(!members.length)continue;
  const seen=new Set([members[0]]);
  for(let i=0;i<members.length;i++)for(const e of tree){if(seen.has(e.a))seen.add(e.b);if(seen.has(e.b))seen.add(e.a)}
  assert.equal(seen.size,members.length,'Every shared-keyword member is reachable');
  if(new Set(members.map(e=>e.image.person)).size>1)assert.ok(tree.some(e=>e.a.image.person!==e.b.image.person));
 }
 for(const e of edges){
  assert.ok(e.a.image.keywords.includes(e.keyword.id)&&e.b.image.keywords.includes(e.keyword.id));
  assert.equal(e.keyword.color,context.window.KeywordColors.byId.get(e.keyword.id).color);
  for(const key of ['a','b'])assert.equal(e.evidence[key].record,Boolean(e[key].image.record&&e[key].image.recordKeywords.includes(e.keyword.id)));
 }
}
const layout=networkLayout(images),entries=layout.entries;
const bins=new Set(entries.map(e=>[e.position.x>0,e.position.y>0,e.position.z>0].join(':')));
assert.equal(bins.size,8,'All eight parts of the volume contain images');
assert.ok(entries.some(e=>['x','y','z'].every(k=>Math.abs(e.position[k])<layout.extent[k]*.5)),'The interior is occupied, not only a surface');
let crossNearest=0;
for(const e of entries){
 const nearest=entries.filter(o=>o!==e).sort((a,b)=>distance(a.position,e.position)-distance(b.position,e.position))[0];
 if(nearest.image.person!==e.image.person)crossNearest++;
 assert.ok(distance(nearest.position,e.position)>100,'Photographs have spatial breathing room');
}
assert.ok(crossNearest/entries.length>.65,'Object types are mixed throughout the volume');
const loaded=entries.filter((_,i)=>i%3!==0);
assert.ok(keywordEdges(loaded,keywords).every(e=>loaded.includes(e.a)&&loaded.includes(e.b)),'No failed endpoints');
// A coordinate fixture whose spatial MST differs from ID order.
const fixture=[0,100,1,101].map((x,i)=>({image:{id:String(i),person:i,keywords:['k'],recordKeywords:[]},position:{x,y:0,z:0}}));
const tree=keywordEdges(fixture,[{id:'k',color:'#ff0000'}]);
assert.equal(tree.reduce((sum,e)=>sum+distance(e.a.position,e.b.position),0),101);
assert.deepEqual(keywordEdges([{...fixture[0],image:{...fixture[0].image,keywords:[]}}],[{id:'k'}]),[]);
const multi=keywordEdges(fixture.map(e=>({...e,image:{...e.image,keywords:['a','b']}})),[{id:'a'},{id:'b'}]);
assert.ok(multi.every(e=>e.lane!==0),'Parallel meanings retain separate visible lines');
for(const image of images){assert.equal(imageReview(image).publicUse,'unverified');assert.equal(imageReview(image).note,image.rights)}
assert.equal(imageReview({publicUse:{status:'denied'}}).publicUse,'denied');
console.log(`PASS: ${images.length} stable 3D positions; interior occupancy; ${crossNearest} cross-object nearest neighbors; minimum connected keyword networks; exact colors; record evidence and reuse review separated.`);
