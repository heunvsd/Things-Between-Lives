/* One geometry drives the copy masks, individual backgrounds and text ink. */
(()=>{
 function plan(width,height,top,unit,columns=12){
  const tiles=[];
  for(let row=0;top+row*unit<height;row++)for(let col=0;col<columns;col++){
   const x=Math.round(col*width/columns),right=Math.round((col+1)*width/columns),y=top+row*unit;
   tiles.push({row,col,x,y,width:right-x,height:Math.min(unit,height-y),owner:(col+row*2+Math.floor(row/3))%3,point:(row+col)%2===0});
  }
  return {width,height,top,unit,columns,tiles};
 }
 function inkSVG(layout,stop){
  // This is a binary glyph-ink map, not a page background. Each black area is
  // calculated from that individual tile's own Point Color-to-black ramp.
  // Two repeating checkerboard rows are sufficient, even for a long document.
  // Keep this image small instead of rasterizing a full-page image per article.
  const sample=plan(layout.width,layout.unit*2,0,layout.unit,layout.columns);
  const dark=sample.tiles.filter(t=>t.point&&stop>0).map(t=>`<rect x="${t.x}" y="${t.y}" width="${t.width*stop}" height="${t.height}" fill="black"/>`).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${sample.width}" height="${sample.height}" viewBox="0 0 ${sample.width} ${sample.height}"><rect width="100%" height="100%" fill="white"/>${dark}</svg>`;
 }
 function inkAt(layout,x,y,stop){
  if(x<0||x>=layout.width||y<layout.top||y>=layout.height)return '255 255 255';
  const row=Math.floor((y-layout.top)/layout.unit);
  const t=layout.tiles.slice(row*layout.columns,(row+1)*layout.columns).find(t=>x>=t.x&&x<t.x+t.width);
  return t?.point&&(x-t.x)/t.width<stop?'0 0 0':'255 255 255';
 }
 window.TileSurface=Object.freeze({plan,inkSVG,inkAt});
})();
