/* One flowing paragraph per author; semantic sections never become cells. */
(()=>{
 const clamp=(n,a=0,b=1)=>Math.min(b,Math.max(a,n));
 const information=length=>clamp(Math.log2(1+length/120)/4);
 function measures(width,referenceWidth,copy,lengths,{reading=false,progress=0,packed=false}={}){
  const margin=16,columns=reading?Math.min(5,Math.max(1,Math.floor((width-margin*2)/240))):5;
  // Packed paper shares edges; the archived experiment retains its gutters.
  const gutter=packed?0:clamp(width*.018,16,32),baseGutter=packed?0:clamp(referenceWidth*.018,16,32);
  const available=Math.max(24,(width-margin*2-gutter*(columns-1))/columns),base=Math.max(24,(referenceWidth-margin*2-baseGutter*4)/5),p=reading?0:clamp(progress);
  const records=lengths.map(lengths=>{
   const info=lengths.map(information),total=Math.max(1,lengths.reduce((a,b)=>a+b,0));
   const experience=lengths[2]/total;
   // A follows the window. B retains its imagined measure. C depends on
   // the amount of lived experience. No section is taken out of inline flow.
   const retention=[0,.74,.22+.38*experience*info[2]][copy];
   const measure=available+Math.max(0,base-available)*retention*(reading?0:1);
   const sections=lengths.map((length,category)=>{
    const strength=.35+.65*info[category];
    const scale=[[-.05,-.012,.02],[.035,0,-.025],[-.02,.015,.12]][copy][category];
    const leading=[[.1,0,.035],[.04,0,-.025],[.02,.03,.2]][copy][category];
    const tracking=[[-.012,0,.003],[.004,0,-.004],[0,.003,.014]][copy][category];
    return {scale:1+p*scale*strength,leading:1+p*leading*strength,tracking:p?p*tracking*strength:0};
   });
   return {width:measure,left:0,gap:packed?0:2.6*(1+p*[.06,-.04,.12*info[2]][copy]),sections};
  });
  return {records,columns,gutter,margin};
 }
 window.StoryLayout=Object.freeze({measures,information});
})();
