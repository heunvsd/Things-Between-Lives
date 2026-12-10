import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const context={window:{}};
for(const name of ['story-layout.js','surface-colors.js','record-paper.js'])vm.runInNewContext(fs.readFileSync(new URL('../../'+name,import.meta.url),'utf8'),context);
const {StoryLayout:stories,SiteColors:colors,RecordPaper:paper}=context.window;
const lengths=[[120,40,280],[600,70,1200],[30,200,400],[0,0,160],[300,0,0]];
for(const width of [1366,1728,1920,2560]){
 const copies=[0,1,2].map(copy=>stories.measures(width,width,copy,lengths,{packed:true}));
 assert.deepEqual(copies[0],copies[1]);assert.deepEqual(copies[1],copies[2]);
 assert.equal(copies[0].columns,5);
 assert(copies[0].records.every(r=>Math.abs(r.width*5+copies[0].gutter*4+32-width)<1e-8&&r.left===0));
}
const shrink=[0,1,2].map(copy=>stories.measures(850,1728,copy,lengths,{progress:.7,packed:true}));
assert.equal(shrink[0].records[0].width,(850-32)/5);
assert(shrink[1].records[0].width>shrink[0].records[0].width*1.5);
assert(new Set(shrink[2].records.map(r=>r.width)).size>2,'lived experience changes the whole story measure');
assert(new Set(shrink.map(m=>JSON.stringify(m))).size===3);
assert(shrink.every(m=>m.records.every(r=>Math.abs(r.sections[1].scale-1)<.02)),'imagined-self type stays stable inside the same paragraph');
for(const copy of [0,1,2]){
 const reading=stories.measures(375,1728,copy,lengths,{reading:true,progress:.8,packed:true});
 assert.equal(reading.columns,1);
 assert(reading.records.every(r=>r.width===343&&r.sections.every(s=>s.scale===1&&s.leading===1&&s.tracking===0)));
 assert.deepEqual(stories.measures(1728,1728,copy,lengths,{packed:true}),stories.measures(1728,1728,0,lengths,{packed:true}));
}
const band={y:100,height:100},lines=[{top:108,bottom:121},{top:126,bottom:140},{top:144,bottom:159}];
for(const color of Object.values(colors.pointColors)){
 const stop=colors.contrastStop(color),switchY=paper.inkSwitch(band,108,stop,lines)+108;
 assert(!lines.some(line=>switchY>=line.top&&switchY<=line.bottom),'contrast boundary must not slice glyphs');
 for(const f of [.01,.4,.8,.99])assert.equal(paper.inkAt(band,100+100*f,stop),f<stop?'0 0 0':'255 255 255');
}
console.log('PASS: identical full-screen stories; fluid, retained and experience-dependent paragraph widths; stable inline imagined-self type; deterministic restoration; mobile reading; ink changes between lines.');
