/* A deterministic partition of measured typesetting, shared by masks, paint and ink. */
(()=>{
 const median=values=>{const a=values.filter(n=>n>0).sort((a,b)=>a-b);return a.length?a[Math.floor(a.length/2)]:0};
 const hash=text=>{let n=2166136261;for(const c of String(text))n=Math.imul(n^c.charCodeAt(0),16777619);return n>>>0};
 const intersects=(a,b)=>a.x<b.x+b.width&&a.x+a.width>b.x&&a.y<b.y+b.height&&a.y+a.height>b.y;
 function plan(width,height,top,paragraphs=[],lineHeight=18){
  const tiles=[],root={x:0,y:top,width,height:Math.max(0,height-top)};
  const anchors=paragraphs.filter(p=>p.width>0&&p.height>0&&intersects(p,root));
  if(!anchors.length)return {width,height,top,tiles:root.height?[{...root,id:'root',owner:0,point:false}]:[]};
  const columnWidth=median(anchors.map(p=>p.width)),minWidth=Math.max(32,columnWidth*.3),minHeight=lineHeight*1.6;
  function nearest(box,candidates){
   const cx=box.x+box.width/2,cy=box.y+box.height/2;
   let best=null,distance=Infinity;
   for(const a of candidates){
    const dx=Math.max(a.x-cx,0,cx-a.x-a.width)/Math.max(columnWidth,1);
    const dy=Math.max(a.y-cy,0,cy-a.y-a.height)/Math.max(lineHeight*6,1);
    // Each category favours the copy whose response is based on that category.
    const score=dx*dx+dy*dy+(a.copy===a.category?0:.3)+Math.abs(cy-a.y-a.height/2)/Math.max(a.height,1)*.025;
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
       positions.add(Math.round(a.x+a.width));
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
   tiles.push({...box,id:path,owner:near?.category||0,point:hash(identity)%5<3,anchor:identity});
  }
  divide(root,anchors,'r',0);
  return {width,height,top,tiles};
 }
 function inkSVG(layout,stop,bounds={x:0,y:0,width:layout.width,height:layout.height}){
  // Crop the same tile coordinates to each paragraph. Small glyph-only images
  // avoid a full-document texture per text element, even on very long pages.
  const dark=layout.tiles.filter(t=>t.point&&stop>0&&intersects({...t,height:t.height*stop},bounds)).map(t=>{
   const x=Math.max(t.x,bounds.x),y=Math.max(t.y,bounds.y),right=Math.min(t.x+t.width,bounds.x+bounds.width),bottom=Math.min(t.y+t.height*stop,bounds.y+bounds.height);
   return `<rect x="${x-bounds.x}" y="${y-bounds.y}" width="${right-x}" height="${bottom-y}" fill="black"/>`;
  }).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${bounds.width}" height="${bounds.height}" viewBox="0 0 ${bounds.width} ${bounds.height}"><rect width="100%" height="100%" fill="white"/>${dark}</svg>`;
 }
 function inkAt(layout,x,y,stop){
  const t=layout.tiles.find(t=>x>=t.x&&x<t.x+t.width&&y>=t.y&&y<t.y+t.height);
  return t?.point&&(y-t.y)/t.height<stop?'0 0 0':'255 255 255';
 }
 window.TileSurface=Object.freeze({plan,inkSVG,inkAt});
})();
