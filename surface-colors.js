/* Paper identity and meaning colors are deliberately separate systems. */
(()=>{
 const pointColors=Object.freeze({
  1:'#B75400',2:'#3F9D00',3:'#007E7B',4:'#E40009',
  5:'#F0B800',6:'#BA6E00',7:'#F9C200',8:'#9600C4',
  9:'#DA0063',10:'#0050AC',11:'#484848',12:'#610000',
  13:'#00D0DC',14:'#650073',15:'#303030',16:'#DC9900'
 });
 const keywordPalette=Object.freeze(['#FFD84D','#365CFF','#F35BAA','#6DDC8B','#8B45D8','#FF8640','#27D9DC','#E3294D','#B8A1FF','#B5D323']);
 const rgb=hex=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16));
 const luminance=channels=>channels.map(n=>{const v=n/255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4}).reduce((n,v,i)=>n+v*[.2126,.7152,.0722][i],0);
 const shade=(hex,amount)=>'#'+rgb(hex).map(n=>Math.round(n*Math.max(0,Math.min(1,amount))).toString(16).padStart(2,'0')).join('').toUpperCase();
 const crossover=Math.sqrt(.05*1.05)-.05;
 const ink=hex=>luminance(rgb(hex))>=crossover?'#000000':'#FFFFFF';
 // Each colored tile uses an sRGB gradient. Find the exact local vertical point
 // where black and white have equal contrast, rather than using a 50% guess.
 function contrastStop(hex){
  const channels=rgb(hex);if(luminance(channels)<=crossover)return 0;
  let left=0,right=1;
  for(let i=0;i<32;i++){const mid=(left+right)/2;if(luminance(channels.map(n=>n*(1-mid)))>crossover)left=mid;else right=mid}
  return (left+right)/2;
 }
 function extraColor(index){
  const hue=(index*137.508)%360,chroma=.7*.8,x=chroma*(1-Math.abs(hue/60%2-1)),m=.6-chroma/2;
  const channels=hue<60?[chroma,x,0]:hue<120?[x,chroma,0]:hue<180?[0,chroma,x]:hue<240?[0,x,chroma]:hue<300?[x,0,chroma]:[chroma,0,x];
  return '#'+channels.map(n=>Math.round((n+m)*255).toString(16).padStart(2,'0')).join('').toUpperCase();
 }
 function keywordColors(ids){
  // Rank within one participant/result, so distinct meanings never hash to the same swatch.
  const keys=[...new Set(ids.map(String))].sort();
  return new Map(keys.map((id,index)=>[id,keywordPalette[index]||extraColor(index)]));
 }
 function keywordColor(id,ids=[id]){return keywordColors(ids).get(String(id))||keywordPalette[0]}
  // Hue determines both position on the wheel and the band of light
  // emitted by this ring. The two achromatic objects supply white light
  // at the join between red and gold, ordered by their original value.
  function emitter(hex) {
    const {sin,cos,PI}=Math;
    const [r,g,b]=hex.slice(1).match(/../g).map(v=>parseInt(v,16));
    const peak=Math.max(r,g,b),low=Math.min(r,g,b);
    const neutral=peak===low;
    const hue=neutral ? 12+peak/15 :
      (Math.atan2(Math.sqrt(3)*(g-b),2*r-g-b)*180/PI+360)%360;
    // Spread the densely packed reds and ambers away from the white band.
    const shift=neutral ? 0 : hue<10||hue>350 ? -23 : hue<50 ? 10 : 0;
    const phase=(hue+shift)*PI/180;
    // Expose the pigments for black ink before combining the lights.
    const exposed=v=>neutral?255:64+191*(v-low)/(peak-low);
    const blue=hue>200&&hue<260;
    return {hue,cos:cos(phase),sin:sin(phase),
      r:Math.max(exposed(r),g>=b?108:66),
      g:Math.max(exposed(g),108),
      b:Math.max(exposed(b),shift<0?157:100),
      power:neutral?3:blue?3.2:1};
  }

 window.SiteColors=Object.freeze({pointColors,emitter,keywordPalette,ink,contrastStop,keywordColor,keywordColors,shade});
})();
