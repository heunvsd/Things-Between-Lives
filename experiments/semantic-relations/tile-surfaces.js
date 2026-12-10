/* Color-free, deterministic masks select pieces of complete editorial copies. */
(()=>{
 const median=values=>{const a=values.filter(n=>n>0).sort((a,b)=>a-b);return a.length?a[Math.floor(a.length/2)]:0};
 const intersects=(a,b)=>a.x<b.x+b.width&&a.x+a.width>b.x&&a.y<b.y+b.height&&a.y+a.height>b.y;
 function plan(width,height,top,paragraphs=[],lineHeight=18,relations=[]){
  const tiles=[],root={x:0,y:top,width,height:Math.max(0,height-top)};
  const anchors=paragraphs.filter(p=>p.width>0&&p.height>0&&intersects(p,root));
  if(!anchors.length)return {width,height,top,tiles:root.height?[{...root,id:'root',owner:0}]:[]};
  // The aspect of real prose, rather than a full-width column, sets the
  // scale. Actual inline starts/ends still decide every cut location.
  const columnWidth=median(anchors.map(p=>Math.min(p.width,Math.sqrt(p.width*Math.max(p.height,lineHeight))))),minWidth=Math.max(32,columnWidth*.3),minHeight=lineHeight*1.6;
  function nearest(box,candidates){
   const cx=box.x+box.width/2,cy=box.y+box.height/2;
   let best=null,distance=Infinity;
   for(const a of candidates){
    const dx=Math.max(a.x-cx,0,cx-a.x-a.width)/Math.max(columnWidth,1);
    const dy=Math.max(a.y-cy,0,cy-a.y-a.height)/Math.max(lineHeight*6,1);
    const score=dx*dx+dy*dy+Math.abs(cy-a.y-a.height/2)/Math.max(a.height,1)*.04;
    if(score<distance){distance=score;best=a}
   }
   return best;
  }
  function divide(box,candidates,path,depth){
   const local=candidates.filter(a=>intersects(a,box)),near=nearest(box,local.length?local:candidates);
   const paragraphHeight=median(local.map(a=>a.height))||lineHeight*6;
   const targetHeight=Math.max(lineHeight*3,Math.min(lineHeight*12,paragraphHeight*(near?.category===1?1.2:.72)));
   const targetWidth=columnWidth*(near?.category===2?1.65:1.12);
   const xPressure=box.width/targetWidth,yPressure=box.height/targetHeight;
   if(depth<20&&(xPressure>1.35||yPressure>1.35)){
    const axes=xPressure>yPressure?['x','y']:['y','x'];
    for(const axis of axes){
     const size=axis==='x'?'width':'height',min=axis==='x'?minWidth:minHeight;
     if(box[size]<min*2)continue;
     const positions=new Set();
     for(const a of local){
      if(axis==='x'){
       const cell=a.cell||a;
       positions.add(Math.round(cell.x));positions.add(Math.round(cell.x+cell.width));
       positions.add(Math.round(a.x));positions.add(Math.round(a.x+a.width));
       // Ends of real inline lines supply horizontal cuts inside long stories.
       for(const line of a.lines||[]){if(Number.isFinite(line.left))positions.add(Math.round(line.left));if(Number.isFinite(line.right))positions.add(Math.round(line.right))}
      }else{
       positions.add(Math.round(a.y));positions.add(Math.round(a.y+a.height));
       if(a.cell){positions.add(Math.round(a.cell.y));positions.add(Math.round(a.cell.y+a.cell.height))}
       // Long paragraphs may split at an actual line gap, never a fixed row grid.
       const lines=a.lines||[];
       if(lines.length>6)for(const fraction of [.33,.67]){
        const i=Math.min(lines.length-1,Math.max(1,Math.round(lines.length*fraction)));
        positions.add(Math.round((lines[i-1].bottom+lines[i].top)/2));
       }
      }
     }
     const middle=box[axis]+box[size]/2;
     const cuts=[...positions].filter(n=>n>=box[axis]+min&&n<=box[axis]+box[size]-min);
     cuts.sort((a,b)=>Math.abs(a-middle)-Math.abs(b-middle)||a-b);
     if(!cuts.length)continue;
     const cut=cuts[0],first={...box,[size]:cut-box[axis]},second={...box,[axis]:cut,[size]:box[axis]+box[size]-cut};
     divide(first,local.length?local:candidates,path+'0',depth+1);
     divide(second,local.length?local:candidates,path+'1',depth+1);return;
    }
   }
   const identity=String(near?.source||'empty')+':'+(near?.category||0);
   tiles.push({...box,id:path,owner:0,anchor:identity});
  }
  divide(root,anchors,'r',0);
  return {width,height,top,tiles:select(tiles,relations)};
 }
 // Relationships choose among the existing typography rectangles. They must
 // not cut a second grid at sentence/keyword edges: that changed the visual
 // scale of the original fragments into small strips.
 function select(tiles,relations){
  const evidence=relations.filter(r=>r.copy===r.category&&r.width>0&&r.height>0);
  return tiles.map(tile=>{
   const local=evidence.filter(r=>intersects(tile,r));
   const score=r=>{
    const width=Math.min(tile.x+tile.width,r.x+r.width)-Math.max(tile.x,r.x);
    const height=Math.min(tile.y+tile.height,r.y+r.height)-Math.max(tile.y,r.y);
    const coverage=width*height/(tile.width*tile.height);
    return coverage*2+1/(1+Math.abs(tile.y+tile.height/2-r.focusY)/r.height);
   };
   local.sort((a,b)=>score(b)-score(a)||a.category-b.category);
   const chosen=local[0];
   return {...tile,owner:chosen?.category??0,
    anchor:chosen?chosen.source+':'+chosen.category:tile.anchor,relation:chosen?.meaning||null,source:chosen?.source||null};
  });
 }
 window.TileSurface=Object.freeze({plan,select});
})();
