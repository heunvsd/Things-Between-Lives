import assert from 'node:assert/strict';

// Remove editorial omission markers only; keep the author's own ellipses.
export function continuousText(value='') {
 return value.replace(/[\[［]\s*(?:\.{3,}|…+|⋯+)\s*[\]］]/gu,' ').replace(/\s+/gu,' ').trim();
}

export function finalAccounts(sheet,participants) {
 const languages={'한국어':'ko','한국어 원문':'ko','영어':'en','일본어':'ja','독일어':'de','인도네시아어 (영어 혼용)':'id','중국어':'zh-Hans','중국어(간체)':'zh-Hans','중국어(번체)':'zh-Hant'};
 assert.equal(sheet.values[0][3],'원문 내용');
 const accounts={};
 for(const [index,row]of sheet.values.slice(1).entries()){
  const reference=row[9]?.match(/^기존 기록 (\d+)$/);
  assert(reference,'Missing stable source reference at row '+(index+2));
  const id=String(Number(reference[1])-1),language=languages[row[6]];
  assert(!accounts[id],'Duplicate source reference '+id);
  assert(participants.some(p=>p.name===row[0]),'Unknown workshop owner '+row[0]);
  assert(language,'Unknown original language '+row[6]);
  assert(/^https?:\/\//.test(row[4]),'Missing source URL '+id);
  const text=continuousText(row[3]);
  // A missing body can contain an editorial note. Its presence is not confirmation.
  const included=row[7]!=='본문 미확인'&&!/^본문\s*미확인/.test(row[8]||'')&&Boolean(text);
  accounts[id]={sheetRow:index+2,reference:row[9],owner:row[0],object:row[1],author:row[2],text:[text],url:row[4],title:row[5],language,scope:row[7],status:row[8],included};
 }
 return accounts;
}
