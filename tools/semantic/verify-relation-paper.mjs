import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const context={window:{},Intl};
for(const file of ['relation-paper.js','record-paper.js'])vm.runInNewContext(fs.readFileSync(new URL('../../'+file,import.meta.url),'utf8'),context);
const {RelationPaper:paper,RecordPaper:ink}=context.window;
const lines=Array.from({length:12},(_,i)=>({top:108+i*18,bottom:121+i*18,left:16,right:296}));
const box={x:16,y:100,width:280,height:232},key=[{top:180,bottom:193,left:70,right:115}],contextRects=[{top:180,bottom:193,left:20,right:296}];
const region=paper.region(box,lines,contextRects,key,{category:1,copy:1,source:'a',meaning:'b'});
assert.equal(region.width,box.width);assert(region.height>36);assert(region.y<key[0].top);assert(region.y+region.height>key[0].bottom);
assert(region.height<box.height,'a local relation must not paint the entire long story');
assert.equal(paper.bands([]).length,0);
const joined=paper.bands([region,{...region,y:region.y+18,meaning:'c'}]);assert.equal(joined.length,1);assert.equal(joined[0].meanings.length,2);
const separate=paper.bands([region,{...region,y:400}]);assert.equal(separate.length,2);
const text='I wanted a quiet moment. It helped me relax after work. I still use it.';
const start=text.indexOf('relax'),s=paper.sentence(text,start,start+5);
assert.equal(text.slice(s.start,s.end).trim(),'It helped me relax after work.');
for(const sample of ['疲れた日に使いたい。香りで落ち着きました。毎晩使います。','하루 끝에 쉬고 싶었다. 마음이 편안해졌다. 지금도 사용한다.']){
 const start=sample.indexOf('。')>=0?sample.indexOf('香り'):sample.indexOf('마음'),s=paper.sentence(sample,start,start+2);
 assert(s.start<=start&&s.end>start);assert(s.end<sample.length);
}
assert.equal(ink.inkInBands([],160,.5),'255 255 255');
assert.equal(ink.inkInBands([region],region.y-1,.5),'255 255 255');
assert.equal(ink.inkInBands([region],region.y+1,.5),'0 0 0');
assert.equal(ink.inkGradient([],108,.5,lines),'linear-gradient(to bottom,#fff 0px,#fff 100%)');
assert(ink.inkGradient([region],108,.5,lines).includes('#000'));
console.log('PASS: sentence-aware local context, full line and whitespace extent, no unconnected gradient, merged evidence bands, independent base-white ink, multilingual sentence boundaries.');
