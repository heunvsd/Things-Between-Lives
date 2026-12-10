import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';

class Element {
 constructor(){this.attrs=new Map();this.dataset={};this.children=[];this.classList={add(){}}}
 setAttribute(name,value){this.attrs.set(name,String(value))}
 append(...children){for(const child of children){child.parentNode=this;this.children.push(child)}}
}
const context={window:{},document:{createElementNS:()=>new Element()}};
vm.runInNewContext(fs.readFileSync(new URL('../../cross-grid.js',import.meta.url),'utf8'),context);
const {corners,distinct,pathData,create}=context.window.CrossGrid;
const rects=[{x:16,y:100,width:240,height:120},{x:256,y:100,width:180,height:120},{x:16,y:220,width:240,height:180}];
const snapshot=JSON.stringify(rects),points=distinct(corners(rects));
assert.equal(points.length,8,'shared edges must not double their corner marks');
assert.equal(JSON.stringify(rects),snapshot,'registration must not mutate mask geometry');
assert.equal(JSON.stringify(distinct([...corners(rects)].reverse())),JSON.stringify(points),'input order must not change the marks');
assert.equal(distinct([{x:0,y:0},{x:0.1,y:0.1},{x:5,y:0},{x:30,y:0},{x:NaN,y:9}]).length,2,'dense junctions and invalid points are filtered');
assert.equal(corners([{x:0,y:0,width:0,height:10}]).length,0,'empty columns must not invent geometry');

const host=new Element(),grid=create(host);
const base=JSON.parse(JSON.stringify(points));
grid.update({width:500,height:500,top:90,baseline:base,points,aligned:true});
const svg=host.children[0],[reference,current]=svg.children;
assert.equal(reference.attrs.get('d'),current.attrs.get('d'),'aligned grids must coincide');
assert.equal(svg.attrs.get('aria-hidden'),'true');
assert(!svg.attrs.has('viewBox'),'crosses must stay in CSS pixels, not scale with the viewport');
grid.update({width:300,height:600,top:100,baseline:base,points:distinct(corners([{x:80,y:110,width:210,height:300}])),aligned:false});
assert.notEqual(reference.attrs.get('d'),current.attrs.get('d'));
assert.equal(JSON.stringify(base),JSON.stringify(points),'resize must preserve the original reference coordinates');
assert.equal((current.attrs.get('d').match(/h9/g)||[]).length,4,'each cross stays 9px wide');
assert.equal((current.attrs.get('d').match(/v9/g)||[]).length,4,'each cross stays 9px high');
grid.update({width:500,height:500,top:90,baseline:base,points,aligned:true});
assert.equal(reference.attrs.get('d'),pathData(points),'restoring the viewport must restore exact marks');
assert.equal(current.attrs.get('d'),reference.attrs.get('d'));
console.log('PASS: real corners, shared-junction deduplication, bounded density, unchanged mask geometry, immutable reference coordinates, fixed 9px marks and exact restoration.');
