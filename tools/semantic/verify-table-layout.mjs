import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const context={window:{}};
for(const name of ['table-layout.js','surface-colors.js'])vm.runInNewContext(fs.readFileSync(new URL('../../'+name,import.meta.url),'utf8'),context);
const {TableLayout:table,SiteColors:colors}=context.window;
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
console.log('PASS: equal three-column reference; aligned author rows; distinct category reflow; information-dependent experience measure; collision-free vertical release; narrow reading stack; black reference and Point Color restoration.');
