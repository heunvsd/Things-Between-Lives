/* Presentation language is separate from the authoritative sheet and classifier. */
(()=>{
 const source=window.TYPESET_DATA,overlay=window.TYPESET_KOREAN;
 const translations=overlay?.snapshotHash===source.editorial.snapshotHash?overlay.records:{};
 const records={...source.records};
 for(const [id,translation]of Object.entries(translations)){
  const original=source.records[id];if(!original?.included)continue;
  let cursor=0;
  const sections=original.sections.map((section,index)=>{
   const before=index?' ':'',text=translation.sections[index];cursor+=before.length;
   const narrativeStart=cursor;cursor+=text.length;
   return {...section,before,narrativeStart,narrativeEnd:cursor,blocks:[{...section.blocks[0],text,language:'ko',translated:true}]};
  });
  records[id]={...original,language:'ko',anonymous:true,translatedFrom:original.language,
   narrative:translation.sections.join(' '),narrativeAfter:'',sections};
 }
 function range(r){
  const translation=translations[r.source];if(!translation)return r;
  const text=translation.sections[r.section],phrase=translation.phrases[r.text];
  if(!phrase||!text)return null;
  const start=text.indexOf(phrase);if(start<0||text.indexOf(phrase,start+1)>=0)return null;
  return {...r,start,end:start+phrase.length,text:phrase};
 }
 const meanings=Object.fromEntries(Object.entries(source.meanings).map(([id,m])=>[id,{...m,ranges:m.ranges.map(range).filter(Boolean)}]));
 const anonymous=record=>record.anonymous||/익명|\[deleted\]|not identified|미확인|확인.*(?:불가|못함)|^RTR Member\b|^Creemaユーザー|^eBay 인증 구매자/i.test(record.author||'');
 const anonymousNames={ko:'익명작성자',en:'Anonymous',ja:'匿名投稿者',de:'Anonyme Person',id:'Penulis anonim',zh:'匿名作者'};
 function author(record){
  const fallback=anonymousNames[(record.language||'ko').split('-')[0]]||anonymousNames.ko;
  if(anonymous(record))return fallback;
  return (record.author||'').replace(/\([^)]*\)|（[^）]*）/g,'').split(/\s+[—–]\s+|\s*·\s*|\s+\/\s+/)[0]
   .replace(/^[\s\u200b\uFEFF]+|[\s\u200b\uFEFF]+$/g,'').replace(/^(?:u\/|@)+/,'')
   .replace(/\s+(?:운영진|운영자|작성자)$/,'').replace(/[:：]+$/,'').trim()||fallback;
 }
 window.TypesetDisplay={data:{...source,records,meanings},range,author};
})();
