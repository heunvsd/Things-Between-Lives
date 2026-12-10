import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const context={window:{}};
for(const name of ['surface-colors.js','tile-surfaces.js'])vm.runInNewContext(fs.readFileSync(new URL('../../'+name,import.meta.url),'utf8'),context);
const {TileSurface:tiles,SiteColors:colors}=context.window;
const widths=[360,835,1425,1440],top=127.84375,height=3089,unit=69;
for(const width of widths){
 const p=tiles.plan(width,height,top,unit);
 assert(p.tiles.every(t=>t.y>=top&&t.y+t.height<=height));
 assert.equal(p.tiles.reduce((area,t)=>area+t.width*t.height,0),width*(height-top));
 for(let i=0;i<p.tiles.length;i++){
  const t=p.tiles[i],right=p.tiles[i+1],below=p.tiles[i+p.columns];
  if(right&&right.row===t.row){assert.equal(t.x+t.width,right.x);assert.notEqual(t.point,right.point)}
  if(below){assert.equal(t.y+t.height,below.y);assert.notEqual(t.point,below.point)}
  for(const color of Object.values(colors.pointColors)){
   const stop=colors.contrastStop(color);
   for(const fraction of [.001,.25,.5,.75,.999])assert.equal(tiles.inkAt(p,t.x+t.width*fraction,t.y+t.height/2,stop),t.point&&fraction<stop?'0 0 0':'255 255 255');
  }
 }
 assert.equal(tiles.inkAt(p,10,top-1,.5),'255 255 255');
 const svg=tiles.inkSVG(p,colors.contrastStop('#00D0DC'));
 assert(svg.includes(`height="${unit*2}"`));
 assert.equal((svg.match(/<rect /g)||[]).length,13);
}
const large=tiles.plan(1440,height,top,unit),small=tiles.plan(835,height,top,unit);
assert.deepEqual(large.tiles.map(t=>[t.row,t.col,t.owner,t.point]),small.tiles.map(t=>[t.row,t.col,t.owner,t.point]));
console.log('PASS: alternating adjacent tiles, gap-free coverage, header exclusion, local gradient contrast, stable resize identity, and compact ink map.');
