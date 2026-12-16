import assert from 'node:assert/strict';

// Remove editorial omission markers only; keep the author's own ellipses.
export function continuousText(value='') {
 return value.replace(/[\[［]\s*(?:\.{3,}|…+|⋯+)\s*[\]］]/gu,' ').replace(/\s+/gu,' ').trim();
}

// These cells are editorial placeholders, not the author's own words.
export function joinedOriginal(parts) {
 const absent=/^(?:확인한 원문에 직접 표현 없음|확인된 자료에 직접 표현 없음|원문에 언급 없음|본문 미확인)[.!。]?$/u;
 // The Korean adaptation notice is printed once with the source note.
 return parts.map(continuousText).map(s=>s.replace(/^\[출처 기반 한국어 의역\]\s*/u,'')).filter(text=>text&&!absent.test(text)).join(' ');
}

export function finalAccounts(sheet,participants) {
 const languages={'한국어':'ko','한국어 원문':'ko','영어':'en','일본어':'ja','독일어':'de','인도네시아어 (영어 혼용)':'id','중국어':'zh-Hans','중국어(간체)':'zh-Hans','중국어(번체)':'zh-Hant'};
 assert.deepEqual(sheet.values[0].slice(3,6),['선택 당시의 상황과 마음 — 원문','사물에 기대했던 내용·상상한 나의 모습 — 원문','사물과 함께한 경험 — 원문']);
 const accounts={};
 for(const [index,row]of sheet.values.slice(1).entries()){
  const reference=row[11]?.match(/^기존 기록 (\d+)$/);
  assert(reference,'Missing stable source reference at row '+(index+2));
  const id=String(Number(reference[1])-1);
  const adapted=row.slice(3,6).some(cell=>cell.startsWith('[출처 기반 한국어 의역]'));
  const language=adapted?'ko':languages[row[8]];
  assert(!accounts[id],'Duplicate source reference '+id);
  assert(participants.some(p=>p.name===row[0]),'Unknown workshop owner '+row[0]);
  assert(language,'Unknown original language '+row[8]);
  assert(/^https?:\/\//.test(row[6]),'Missing source URL '+id);
  const text=joinedOriginal(row.slice(3,6));
  // A missing body can contain an editorial note. Its presence is not confirmation.
  const included=row[9]!=='본문 미확인'&&!/^본문\s*미확인/.test(row[10]||'')&&Boolean(text);
  accounts[id]={sheetRow:index+2,reference:row[11],owner:row[0],object:row[1],author:row[2],text:[text],url:row[6],title:row[7],language,...(adapted?{adapted:true}:{}),scope:row[9],status:row[10],included};
 }
 return accounts;
}
