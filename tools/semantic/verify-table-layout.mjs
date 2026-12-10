import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const context={window:{}};
for(const name of ['table-layout.js','surface-colors.js','record-paper.js'])vm.runInNewContext(fs.readFileSync(new URL('../../'+name,import.meta.url),'utf8'),context);
const {TableLayout:table,SiteColors:colors,RecordPaper:paper}=context.window;
const lengths=[100,800,40,400,1800];
for(const width of [1366,1728,1920,2560]){
 const copies=[0,1,2].map(copy=>table.measures(width,width,copy,lengths));
 assert.deepEqual(copies[0],copies[1]);assert.deepEqual(copies[1],copies[2]);
 for(const m of copies){
  assert(m.frames.every(w=>Math.abs(w-m.frames[0])<.00001));
  assert(m.textWidths.every(row=>row.every(w=>Math.abs(w-m.frames[0])<.00001)));
  assert(Math.abs(m.starts[2]+m.frames[2]-(width-16))<.00001);
 }
}
const large=table.measures(1728,1728,0,lengths),small=table.measures(850,1728,0,lengths);
assert(small.textWidths[0][0]<large.textWidths[0][0]*.55,'left must reflow');
assert(small.textWidths[0][1]>large.textWidths[0][1]*.75,'middle must retain measure');
assert(new Set(small.textWidths.map(row=>row[2])).size>1,'experience measure must depend on information');
assert.notDeepEqual(small,table.measures(850,1728,1,lengths));
const heights=[[100,50,80],[60,20,180],[240,50,70],[80,100,40]];
const aligned=table.rows(heights,200,0,0);
assert(aligned.positions.every(row=>new Set(row).size===1));
const released=table.rows(heights,200,.65,0);
assert(new Set(released.positions[2]).size===3);
for(let row=1;row<heights.length;row++)for(let col=0;col<3;col++)assert(released.positions[row][col]>=released.positions[row-1][col]+heights[row-1][col]+43.99,'records must not collide within a column');
assert.deepEqual(aligned,table.rows(heights,200,0,0));
const reading=table.measures(375,1728,0,lengths,{reading:true});assert(reading.stacked);assert(reading.textWidths.every(row=>row.every(w=>w===343)));
const stack=table.rows(heights,200,0,0,{stacked:true});for(let row=0;row<heights.length;row++)for(let col=1;col<3;col++)assert(stack.positions[row][col]>=stack.positions[row][col-1]+heights[row][col-1]+24);
for(const point of Object.values(colors.pointColors)){assert.equal(colors.shade(point,0),'#000000');assert.equal(colors.shade(point,1),point)}
const realLengths=[[120,40,280],[600,70,1200],[30,200,400]];
const detailed=[0,1,2].map(copy=>table.measures(950,1728,copy,realLengths,{progress:.65}));
assert(new Set(detailed.map(m=>JSON.stringify(m.typography))).size===3);
assert(detailed.every(m=>m.typography.every(row=>Math.abs(row[1].scale-1)<.02)),'middle type remains stable');
for(const width of [375,950,1728])for(const copy of [0,1,2]){
 const p=width===1728?0:.65,m=table.measures(width,1728,copy,lengths,{progress:p});
 const pos=table.rows(heights,200,p,copy),bands=paper.bands(m,pos.positions,heights,width);
 for(let row=0;row<bands.length;row++)for(let col=0;col<3;col++){
  const b=bands[row][col];assert(b.width>0&&b.height>=heights[row][col]);
  assert.equal(b.y,pos.positions[row][col]-8);
  if(col<2)assert.equal(b.x+b.width,bands[row][col+1].x,'row color segments meet without a seam');
  if(row<bands.length-1)assert(b.y+b.height<bands[row+1][col].y,'row surfaces must not paint over the next author');
  if(!p){assert.equal(b.y,bands[row][0].y);assert.equal(b.height,bands[row][0].height)}
  for(const color of Object.values(colors.pointColors)){
   const stop=colors.contrastStop(color),textY=b.y+24;
   assert(Math.abs(paper.inkSwitch(b,textY,stop)-(b.height*stop-24))<1e-8);
   for(const f of [.01,.4,.8,.99])assert.equal(paper.inkAt(b,b.y+b.height*f,stop),f<stop?'0 0 0':'255 255 255');
  }
 }
}
console.log('PASS: equal three-column reference; aligned author rows; distinct category reflow; information-dependent experience measure; collision-free vertical release; narrow reading stack; complete per-copy record surfaces; seam-free row gradients; local gradient contrast; reversible typography variation.');
