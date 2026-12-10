/* Contrast uses the actual story box, which paints its own gradient. */
(()=>{
 function inkSwitch(band,textY,stop,lines=[]){
  const target=band.y+band.height*stop;
  if(!lines.length)return target-textY;
  const ordered=[...lines].sort((a,b)=>a.top-b.top),merged=[];
  for(const line of ordered){const last=merged[merged.length-1];if(last&&line.top<last.bottom){last.bottom=Math.max(last.bottom,line.bottom)}else merged.push({...line})}
  const gaps=[merged[0].top-1,...merged.slice(1).map((line,i)=>(merged[i].bottom+line.top)/2),merged[merged.length-1].bottom+1];
  return gaps.reduce((best,y)=>Math.abs(y-target)<Math.abs(best-target)?y:best,gaps[0])-textY;
 }
 const inkAt=(band,y,stop)=>(y-band.y)<band.height*stop?'0 0 0':'255 255 255';
 function inkGradient(bands,paragraphY,stop,lines){
  const stops=['#fff 0px'];
  for(const band of bands){
   const start=Math.max(0,band.y-paragraphY),end=Math.max(start,Math.min(band.y+band.height-paragraphY,inkSwitch(band,paragraphY,stop,lines)));
   if(end<=start||!stop)continue;
   stops.push('#fff '+start+'px','#000 '+start+'px','#000 '+end+'px','#fff '+end+'px');
  }
  stops.push('#fff 100%');return 'linear-gradient(to bottom,'+stops.join(',')+')';
 }
 const inkInBands=(bands,y,stop)=>{const band=bands.find(b=>y>=b.y&&y<=b.y+b.height);return band?inkAt(band,y,stop):'255 255 255'};
 window.RecordPaper=Object.freeze({inkSwitch,inkAt,inkGradient,inkInBands});
})();
