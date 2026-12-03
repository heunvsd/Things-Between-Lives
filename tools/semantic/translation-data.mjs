import assert from 'node:assert/strict';

// Select complete records in each participant's existing reading order.
function languageFractionIds(accounts,participants,language,stride) {
 const leading=['63','94','76','61','73','84','82','89'];
 return Array.from(participants).flatMap(person=>{
  const rows=Object.entries(accounts).filter(([,r])=>r.included&&r.owner===person.name).sort((a,b)=>a[1].sheetRow-b[1].sheetRow);
  if(person.id===13)rows.sort((a,b)=>{
   const ai=leading.indexOf(a[0]),bi=leading.indexOf(b[0]);
   return(ai<0?100+Number(a[0]):ai)-(bi<0?100+Number(b[0]):bi);
  });
  return rows.filter(([,r])=>r.language===language).filter((r,i)=>i%stride===0).map(([id])=>id);
 });
}
export const englishHalfIds=(accounts,participants)=>languageFractionIds(accounts,participants,'en',2);
export const japaneseThirdIds=(accounts,participants)=>languageFractionIds(accounts,participants,'ja',3);

export function koreanOverrides(accounts,translations,participants) {
 const selected=[...englishHalfIds(accounts,participants),...japaneseThirdIds(accounts,participants)];
 assert.deepEqual(Object.keys(translations).sort(),selected.sort(),'Translate half of English and one third of Japanese records per participant');
 return Object.fromEntries(Object.entries(translations).map(([id,translation])=>{
  const record=accounts[id];
  assert.equal(translation.source,record.text[0],'Translation needs review after source changes: '+id);
  assert(translation.text.trim()&&/[가-힣]/u.test(translation.text),'Missing Korean translation: '+id);
  assert(!/[\r\n]/u.test(translation.text),'Keep each translated record in one paragraph: '+id);
  for(const [source,target]of Object.entries(translation.phrases)){
   assert(record.text[0].includes(source),'Missing original phrase: '+id);
   assert(target&&translation.text.includes(target),'Missing translated phrase: '+id);
  }
  return [id,{language:'ko',text:[translation.text],translated:true}];
 }));
}
