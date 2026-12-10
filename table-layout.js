/* Three category columns; row alignment is progressively released as the window narrows. */
(()=>{
 const clamp=(n,a=0,b=1)=>Math.min(b,Math.max(a,n));
 const median=a=>{const sorted=[...a].sort((x,y)=>x-y);return sorted[Math.floor(sorted.length/2)]||0};
 const information=length=>clamp(Math.log2(1+length/120)/4);
 function measures(width,referenceWidth,copy,lengths,{reading=false}={}){
  const margin=16,gap=clamp(width*.028,24,48),available=width-margin*2-gap*2;
  const referenceGap=clamp(referenceWidth*.028,24,48),base=(referenceWidth-margin*2-referenceGap*2)/3;
  const fluid=Math.max(52,available/3),stacked=reading&&width<760;
  const response=(category,length)=>category===0?1:category===1?[.24,.08,.18][copy]:[.3,.16,.18][copy]+[.65,.5,.64][copy]*information(length);
  const desired=lengths.map(length=>[0,1,2].map(category=>reading?fluid:Math.max(64,base+(fluid-base)*response(category,length))));
  const demand=[fluid,median(desired.map(r=>r[1]))||fluid,median(desired.map(r=>r[2]))||fluid],sum=demand.reduce((a,b)=>a+b,0);
  const frames=reading?[fluid,fluid,fluid]:demand.map(n=>available*n/sum);
  const starts=frames.map((_,i)=>margin+frames.slice(0,i).reduce((n,w)=>n+w+gap,0));
  const textWidths=desired.map(row=>row.map((n,category)=>stacked?width-margin*2:category===0||reading?frames[category]:n));
  return {margin,gap,base,frames,starts,textWidths,stacked};
 }
 function rows(heights,top,progress,copy,{rowGap=44,stacked=false}={}){
  const placed=[],natural=[top,top,top];let shared=top,bottom=top;
  const release=[1,.8,1][copy]*progress;
  for(const cells of heights){
   if(stacked){
    const y=[];for(const height of cells){y.push(shared);shared+=height+24}
    placed.push(y);shared+=rowGap-24;bottom=shared;continue;
   }
   const row=cells.map((height,category)=>{
    const loosen=release*[1,.78,.92][category],y=shared+(natural[category]-shared)*loosen;
    natural[category]+=height+rowGap;bottom=Math.max(bottom,y+height+rowGap);return y;
   });
   placed.push(row);shared+=Math.max(...cells)+rowGap;
  }
  return {positions:placed,bottom};
 }
 window.TableLayout=Object.freeze({measures,rows,information});
})();
