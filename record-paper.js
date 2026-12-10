/* Editorial row surfaces belong to each typesetting, never to the mask tiles. */
(()=>{
 function bands(measures,positions,heights,width,{rowGap=44,padding=8}={}){
  const {starts,frames,margin,gap,stacked}=measures;
  return positions.map((row,index)=>row.map((y,category)=>{
   const next=positions[index+1]?.[category];
   const slot=stacked?heights[index][category]:next===undefined?
    Math.max(...heights[index]):Math.max(heights[index][category],next-y-rowGap);
   const left=stacked?margin:category===0?margin:starts[category]-gap/2;
   const right=stacked?width-margin:category===2?width-margin:starts[category]+frames[category]+gap/2;
   return {x:Math.round(left),y:y-padding,width:Math.round(right)-Math.round(left),height:slot+padding*2};
  }));
 }
 // Exact black/white crossover inside this record's own vertical gradient.
 const inkSwitch=(band,textY,stop)=>band.height*stop-(textY-band.y);
 const inkAt=(band,y,stop)=>(y-band.y)<band.height*stop?'0 0 0':'255 255 255';
 window.RecordPaper=Object.freeze({bands,inkSwitch,inkAt});
})();
