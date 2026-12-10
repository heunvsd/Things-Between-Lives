/* Registration marks are derived from real bounds. They never feed the layout
   or mask planner, and the saved reference coordinates are never rescaled. */
(()=>{
 const corners=rects=>rects.filter(r=>r.width>0&&r.height>0).flatMap(r=>[
  {x:r.x,y:r.y},{x:r.x+r.width,y:r.y},{x:r.x,y:r.y+r.height},{x:r.x+r.width,y:r.y+r.height}
 ]);
 function distinct(points,minDistance=10){
  const chosen=[],buckets=new Map(),cell=Math.max(1,minDistance);
  const sorted=points.filter(p=>Number.isFinite(p.x)&&Number.isFinite(p.y)).map(p=>({x:Math.round(p.x*2)/2,y:Math.round(p.y*2)/2})).sort((a,b)=>a.y-b.y||a.x-b.x);
  for(const p of sorted){
   const bx=Math.floor(p.x/cell),by=Math.floor(p.y/cell);let close=false;
   for(let x=bx-1;x<=bx+1&&!close;x++)for(let y=by-1;y<=by+1&&!close;y++){
    close=(buckets.get(x+':'+y)||[]).some(q=>Math.hypot(q.x-p.x,q.y-p.y)<minDistance);
   }
   if(close)continue;
   chosen.push(p);const key=bx+':'+by;if(!buckets.has(key))buckets.set(key,[]);buckets.get(key).push(p);
  }
  return chosen;
 }
 const pathData=points=>points.map(p=>{
  const x=Math.round(p.x)+.5,y=Math.round(p.y)+.5;
  return 'M'+(x-4.5)+' '+y+'h9M'+x+' '+(y-4.5)+'v9';
 }).join('');
 function create(host){
  const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg');
  svg.classList.add('cross-grid');svg.setAttribute('aria-hidden','true');svg.setAttribute('focusable','false');
  const reference=document.createElementNS(ns,'path'),current=document.createElementNS(ns,'path');
  reference.classList.add('cross-grid-reference');current.classList.add('cross-grid-current');svg.append(reference,current);
  function update({width,height,top,baseline,points,aligned}){
   if(svg.parentNode!==host)host.append(svg);
   svg.setAttribute('width',width);svg.setAttribute('height',height);
   svg.dataset.aligned=String(aligned);
   const visible=p=>p.x>=0&&p.x<=width&&p.y>=top&&p.y<=height;
   reference.setAttribute('d',pathData(baseline.filter(visible)));
   current.setAttribute('d',pathData(points.filter(visible)));
   svg.dataset.referenceCount=String(baseline.length);svg.dataset.currentCount=String(points.length);
  }
  return {update};
 }
 window.CrossGrid=Object.freeze({corners,distinct,pathData,create});
})();
