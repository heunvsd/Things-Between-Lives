/* The reference is the available display width in browser CSS pixels, not a design breakpoint. */
(()=>{
 function create(){
  let previous=null,zoom=1,border=0,reference=0;
  function update(m){
   const width=Math.max(1,m.width),available=m.availableWidth||m.screenWidth||width;
   const monitorChanged=!previous||available!==previous.availableWidth||m.screenHeight!==previous.screenHeight;
   const scaleChanged=previous&&m.dpr!==previous.dpr;
   if(monitorChanged||scaleChanged){
    // outerWidth is in display CSS pixels; innerWidth also reflects page zoom.
    // Quantization avoids interpreting ordinary window borders as browser zoom.
    const ratio=m.outerWidth>0?m.outerWidth/width:1;
    const levels=[.25,.33,.5,.67,.75,.8,.9,1,1.1,1.25,1.5,1.75,2,2.5,3,4,5];
    const closest=levels.reduce((a,b)=>Math.abs(b-ratio)<Math.abs(a-ratio)?b:a,1);
    const residual=(m.outerWidth||width)-width*closest;
    const valid=Math.abs(closest-ratio)<.035&&residual>=-2&&residual<=16;
    zoom=valid?closest:1;
    border=valid?Math.max(0,residual):0;
    reference=(available-border)/zoom;
   }
   // A normal maximized window provides an exact reference. Ignore an outer
   // window that did not resize with an embedded/emulated inner viewport.
   const outerReliable=Math.abs((m.outerWidth||width)-width*zoom-border)<3;
   const maximized=outerReliable&&m.outerWidth>=available-16;
   if(m.fullscreen)reference=width;
   else if(maximized)reference=width;
   else reference=Math.max(reference,width);
   previous={...m,availableWidth:available};
   const aligned=width>=reference-2;
   return {width:reference,aligned,zoom,contraction:aligned?0:Math.min(1,Math.max(0,(reference-width)/(reference*.65)))};
  }
  return {update};
 }
 window.ResponsiveReference=Object.freeze({create});
})();
