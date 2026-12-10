import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const context={window:{}};vm.runInNewContext(fs.readFileSync(new URL('../../surface-colors.js',import.meta.url),'utf8'),context);
const colors=context.window.SiteColors;
const expected=['#B75400','#3F9D00','#007E7B','#E40009','#F0B800','#BA6E00','#F9C200','#9600C4','#DA0063','#0050AC','#484848','#610000','#00D0DC','#650073','#303030','#DC9900'];
assert.deepEqual(Object.values(colors.pointColors),expected);
const luminance=channels=>channels.reduce((sum,n,i)=>{const c=n/255;return sum+[.2126,.7152,.0722][i]*(c<=.04045?c/12.92:((c+.055)/1.055)**2.4)},0);
let min=21;
for(const hex of expected){
 const channels=[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)),stop=colors.contrastStop(hex);
 for(let i=0;i<=1000;i++){
  const x=i/1000,l=luminance(channels.map(n=>n*(1-x))),contrast=x<stop?(l+.05)/.05:1.05/(l+.05);
  assert(contrast>=4.5,`Paper contrast ${hex} at ${x}: ${contrast}`);min=Math.min(min,contrast);
 }
}
for(const hex of colors.keywordPalette){
 const l=luminance([1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)));
 const ink=colors.ink(hex);assert(['#000000','#FFFFFF'].includes(ink));
 assert((ink==='#000000'?(l+.05)/.05:1.05/(l+.05))>=4.5);
}
assert(colors.keywordPalette.some(c=>colors.ink(c)==='#000000'));
assert(colors.keywordPalette.some(c=>colors.ink(c)==='#FFFFFF'));
vm.runInNewContext(fs.readFileSync(new URL('../../typeset-data.js',import.meta.url),'utf8'),context);
for(let person=1;person<=16;person++){
 const ids=Object.values(context.window.TYPESET_DATA.meanings).filter(m=>m.person===person&&m.ranges.length).map(m=>m.id);
 const map=colors.keywordColors(ids);
 assert.equal(new Set(map.values()).size,ids.length,'different meanings must have different colors');
 assert.deepEqual([...map],[...colors.keywordColors([...ids].reverse())]);
 for(const id of ids)assert.equal(map.get(id),colors.keywordColor(id,ids));
}
assert.equal(colors.keywordPalette.length,10);
console.log(`PASS: 16 exact point colors; local tile contrast >= ${min.toFixed(2)}:1; 10 independent solid keyword colors with black/white contrast >= 4.5:1.`);
