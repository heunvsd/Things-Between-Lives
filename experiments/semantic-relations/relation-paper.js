/* Meaning supplies the evidence; measured sentence/line boxes supply its extent. */
(()=>{
 function sentence(text,start,end,neighbors=0){
  if(typeof Intl.Segmenter==='function'){
   const segments=[...new Intl.Segmenter(undefined,{granularity:'sentence'}).segment(text)];
   const firstIndex=segments.findIndex(s=>s.index+s.segment.length>start),lastIndex=segments.findIndex(s=>s.index+s.segment.length>=end);
   if(firstIndex>=0&&lastIndex>=0){
    const first=segments[Math.max(0,firstIndex-neighbors)],last=segments[Math.min(segments.length-1,lastIndex+neighbors)];
    return {start:first.index,end:last.index+last.segment.length};
   }
  }
  const cuts=[0];for(const match of text.matchAll(/[.!?。！？](?:\s+|$)/g))cuts.push(match.index+match[0].length);
  if(cuts[cuts.length-1]!==text.length)cuts.push(text.length);
  const first=Math.max(0,cuts.findIndex(n=>n>start)-1),last=cuts.findIndex(n=>n>=end);
  return {start:cuts[Math.max(0,first-neighbors)],end:cuts[Math.min(cuts.length-1,last+neighbors)]};
 }
 function lines(rects){
  const result=[];
  for(const r of [...rects].sort((a,b)=>a.top-b.top||a.left-b.left)){
   if(r.right<=r.left||r.bottom<=r.top)continue;
   const last=result[result.length-1];
   if(last&&Math.min(last.bottom,r.bottom)-Math.max(last.top,r.top)>Math.min(last.bottom-last.top,r.bottom-r.top)*.45){
    last.top=Math.min(last.top,r.top);last.bottom=Math.max(last.bottom,r.bottom);last.left=Math.min(last.left,r.left);last.right=Math.max(last.right,r.right);
   }else result.push({...r});
  }
  return result;
 }
 function region(box,storyLines,contextRects,keyRects,meta){
  if(!storyLines.length||!keyRects.length)return null;
  const touches=(line,rect)=>Math.min(line.bottom,rect.bottom)>Math.max(line.top,rect.top);
  const keyIndexes=storyLines.map((line,i)=>keyRects.some(r=>touches(line,r))?i:-1).filter(i=>i>=0);
  if(!keyIndexes.length)return null;
  const lo=Math.min(...keyIndexes),hi=Math.max(...keyIndexes);
  const contextIndexes=storyLines.map((line,i)=>contextRects.some(r=>touches(line,r))?i:-1).filter(i=>i>=0);
  // Keep complete neighboring sentences instead of capping the context to a
  // few lines. Their actual height gives the gradient the scale of the prose.
  const first=Math.max(0,Math.min(lo-1,...contextIndexes));
  const last=Math.min(storyLines.length-1,Math.max(hi+1,...contextIndexes));
  const top=first?(storyLines[first-1].bottom+storyLines[first].top)/2:box.y;
  const bottom=last<storyLines.length-1?(storyLines[last].bottom+storyLines[last+1].top)/2:box.y+box.height;
  return {...meta,x:box.x,y:top,width:box.width,height:bottom-top,
   focusY:(storyLines[lo].top+storyLines[hi].bottom)/2};
 }
 function bands(regions){
  const result=[];
  for(const r of [...regions].sort((a,b)=>a.y-b.y)){
   const last=result[result.length-1];
   if(last&&r.y<=last.y+last.height+.5){last.height=Math.max(last.y+last.height,r.y+r.height)-last.y;last.meanings.push(r.meaning)}
   else result.push({x:r.x,y:r.y,width:r.width,height:r.height,meanings:[r.meaning]});
  }
  return result;
 }
 window.RelationPaper=Object.freeze({sentence,lines,region,bands});
})();
