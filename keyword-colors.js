/* Shared colors come from the highlighted workshop phrases, not the broad
   identity/care/gift/memory/recognition fields in the historical meaning IDs.
   Existing fine-grained ranges and their source links remain untouched. */
(()=>{
 const definitions=[
  ['wanted-atmosphere','생각하던 분위기',['1:memory:memory']],
  ['own-use','나만의 쓰임',['1:identity:identity']],
  ['personal-taste','취향',['2:identity:design','2:identity:pleasure','2:identity:personal-taste','12:identity:personal-taste','12:identity:enjoy-scent','13:identity:identity']],
  ['storage','넉넉하게 담기',['2:care:storage']],
  ['useful','유용함',['2:care:handy']],
  ['gift','선물',['2:gift:gift','13:gift:gift']],
  ['past-era','옛날 영화',['3:memory:period']],
  ['revisit-memory','기억을 되짚기',['3:memory:nostalgia','4:memory:memory']],
  ['graphic-design','멋진 디자인',['3:identity:identity']],
  ['family-empathy','부자가 되어 보기',['4:care:care']],
  ['summer','화사한 여름',['5:identity:identity']],
  ['creative-self','작업하는 나',['6:identity:draw-outside','6:identity:create-stories','6:identity:collage']],
  ['mind-reset','마음 돌보기',['6:care:care','13:care:calm']],
  ['want-to-own','갖고 싶은 마음',['7:gift:wanted-object','7:gift:place-souvenir','7:gift:event-souvenir','16:gift:gift']],
  ['both-colors','두 가지 색',['7:identity:identity']],
  ['matching','소지품과 어울림',['7:care:care']],
  ['joy-of-owning','가진 기쁨',['8:gift:gift','10:gift:joy-of-pulling','10:gift:collect','10:gift:favorite']],
  ['tactile','만지는 지면',['9:care:tactile-print']],
  ['new-format','다른 구조',['9:care:browse-images']],
  ['favorite','최애',['10:identity:reflection','10:identity:rain-scene','10:identity:favorite-art','10:identity:color']],
  ['preserve','고이 보관하기',['10:care:care']],
  ['dry-hair','건조한 머리',['12:care:dry-hair']],
  ['soft-hair','부드러운 머릿결',['12:care:softness','12:care:smooth-frizz','12:care:manage-hair']],
  ['favorite-scent','좋아하는 향',['12:identity:fig-scent','12:identity:tea-wood','12:identity:more-scent','14:identity:pleasant-scent','14:identity:favorite-flavor']],
  ['subtle','은은함',['12:identity:subtle-scent']],
  ['lasting-impression','기억에 남음',['13:memory:impression']],
  ['keeps-returning','잊히지 않음',['13:memory:keeps-returning']],
  ['long-consideration','오랜 고민',['13:memory:longing-over-time']],
  ['refresh','기분 전환',['13:care:refresh','14:care:playful']],
  ['pride','뿌듯함',['13:recognition:compliments']],
  ['noticed','누군가 물어봄',['13:recognition:reputation']],
  ['happy','기분이 좋아짐',['14:care:happy']],
  ['choose-again','다시 고르기',['14:memory:memory']],
  ['portable-care','간편하게 챙기기',[]],
  ['lip-moisture','촉촉한 입술',[]],
  ['custom-notebook','표지 꾸미기',[]],
  ['daily-writing','하루 기록하기',[]],
  ['childhood-memory','어린 시절의 기억',[]]
 ];
 const swatches=window.SiteColors.keywordColors(definitions.map(d=>d[0]));
 const list=Object.freeze(definitions.map(([id,label,meaningIds])=>Object.freeze({id,label,color:swatches.get(id),meaningIds:Object.freeze(meaningIds)})));
 const byId=new Map(list.map(k=>[k.id,k])),byMeaning=new Map();
 for(const keyword of list)for(const id of keyword.meaningIds){
  if(byMeaning.has(id))throw Error('Duplicate keyword mapping: '+id);
  byMeaning.set(id,keyword);
 }
 // Step 2 keeps its established comparison themes; only the display color is shared.
 const themes={rest:'mind-reset',energy:'refresh',signature:'personal-taste',compliment:'pride',gift:'gift',memory:'lasting-impression',
  joy:'refresh',scent:'favorite-scent',new:'choose-again',carry:'portable-care',moisture:'lip-moisture',
  'cinema-history':'revisit-memory','cinema-design':'graphic-design','photo-memory':'revisit-memory','family-dialogue':'family-empathy',
  'summer-style':'summer','notebook-ideas':'creative-self','notebook-custom':'custom-notebook','notebook-thoughts':'mind-reset','notebook-routine':'daily-writing',
  'pumpkin-souvenir':'want-to-own','pumpkin-color':'matching','pumpkin-collect':'both-colors','bubbles-joy':'joy-of-owning','bubbles-nostalgia':'childhood-memory',
  'magazine-touch':'tactile','card-collect':'joy-of-owning','card-preserve':'preserve','card-art':'favorite','hair-care':'soft-hair',
  'hair-scent':'favorite-scent','hair-mood':'refresh','dog-collect':'want-to-own','wallet-design':'wanted-atmosphere','wallet-carry':'own-use',
  'pouch-use':'storage','pouch-taste':'personal-taste','pouch-gift':'gift'};
 const ofMeaning=id=>byMeaning.get(String(id))||null;
 const ofTheme=id=>byId.get(themes[id])||null;
 window.KeywordColors=Object.freeze({list,byId,ofMeaning,ofTheme,
  meaningColor:id=>ofMeaning(id)?.color||'#808080',themeColor:id=>ofTheme(id)?.color||'#808080'});
})();
