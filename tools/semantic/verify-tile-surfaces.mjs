import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const context={window:{}};
for(const name of ['surface-colors.js','tile-surfaces.js','responsive-reference.js'])vm.runInNewContext(fs.readFileSync(new URL('../../'+name,import.meta.url),'utf8'),context);
const {TileSurface:tiles,SiteColors:colors,ResponsiveReference:reference}=context.window;
function paper(width){
 const result=[],top=130,line=18,base=(1728-122)/6,fluid=(width-122)/6;
 for(let copy=0;copy<3;copy++){
  const ys=Array(6).fill(top);
  for(let record=0;record<24;record++){
   const col=record%6,w=base+(fluid-base)*[1,.34,.62][copy],x=16+col*(w+18);
   for(let category=0;category<3;category++){
    const lines=Math.ceil((170+record*37+category*80)/(w/6)),height=lines*line;
    result.push({source:'record-'+record,copy,category,x,y:ys[col],width:w,height,lines:Array.from({length:lines},(_,i)=>({top:ys[col]+i*line,bottom:ys[col]+i*line+14}))});ys[col]+=height+8;
   }
   ys[col]+=18;
  }
 }
 return {rects:result,height:Math.max(...result.map(r=>r.y+r.height))+32,top};
}
const signatures=[];
for(const width of [375,850,1280,1728,2560]){
 const p=paper(width),layout=tiles.plan(width,p.height,p.top,p.rects,18);
 assert.equal(layout.tiles.reduce((n,t)=>n+t.width*t.height,0),width*(p.height-p.top));
 assert(layout.tiles.every(t=>t.x>=0&&t.y>=p.top&&t.x+t.width<=width&&t.y+t.height<=p.height));
 assert(new Set(layout.tiles.map(t=>t.width)).size>4);
 assert(new Set(layout.tiles.map(t=>t.height)).size>4);
 assert(new Set(layout.tiles.map(t=>t.point)).size===2);
 assert(new Set(layout.tiles.map(t=>t.owner)).size===3);
 for(let i=0;i<layout.tiles.length;i++){
  const t=layout.tiles[i];
  for(const b of layout.tiles.slice(i+1))assert(!(t.x<b.x+b.width&&t.x+t.width>b.x&&t.y<b.y+b.height&&t.y+t.height>b.y),'tiles overlap');
  for(const color of Object.values(colors.pointColors)){
   const stop=colors.contrastStop(color);
   for(const y of [.001,.25,.5,.999])for(const x of [.01,.99])assert.equal(tiles.inkAt(layout,t.x+t.width*x,t.y+t.height*y,stop),t.point&&y<stop?'0 0 0':'255 255 255');
  }
 }
 const second=tiles.plan(width,p.height,p.top,p.rects,18);assert.deepEqual(layout,second);
 signatures.push(JSON.stringify(layout.tiles.map(t=>[t.id,t.x,t.y,t.width,t.height,t.owner,t.point])));
 const ink=tiles.inkSVG(layout,.5,p.rects[0]);assert(ink.includes(`width="${p.rects[0].width}"`));
 assert.equal(tiles.inkAt(layout,10,p.top-1,.5),'255 255 255');
}
assert.equal(new Set(signatures).size,5);
const p=paper(1280),before=tiles.plan(1280,p.height,p.top,p.rects,18);
p.rects.forEach(r=>{if(r.source==='record-0'){r.height+=90;r.lines.push({top:r.y+r.height-14,bottom:r.y+r.height})}});
assert.notDeepEqual(tiles.plan(1280,p.height,p.top,p.rects,18),before,'paragraph changes must affect geometry');
const metrics=(width,outerWidth=width,availableWidth=1920,dpr=1)=>({width,outerWidth,availableWidth,screenWidth:availableWidth,screenHeight:1080,dpr,fullscreen:false});
for(const max of [1366,1728,1920,2560]){
 const ref=reference.create();const initial=ref.update(metrics(900,900,max));assert.equal(initial.width,max);assert(!initial.aligned);
 assert(ref.update(metrics(max,max,max)).aligned);assert(!ref.update(metrics(850,850,max)).aligned);assert(ref.update(metrics(max,max,max)).aligned);
}
const zoom=reference.create();assert.equal(zoom.update(metrics(1200,1500,1920,1.25)).width,1536);assert(zoom.update(metrics(1536,1920,1920,1.25)).aligned);
assert.equal(zoom.update(metrics(900,900,1728,2)).width,1728,'new monitor resets reference');
const embedded=reference.create();assert.equal(embedded.update(metrics(1070,1360,1728,2)).width,1728);assert(embedded.update(metrics(1728,1360,1728,1)).aligned);
const full=reference.create();assert(full.update({...metrics(1600,1600),fullscreen:true}).aligned);
console.log('PASS: layout-derived variable rectangles, exact coverage/no overlaps, deterministic restoration, paragraph-driven changes, vertical ink, and adaptive display/zoom/fullscreen reference.');
