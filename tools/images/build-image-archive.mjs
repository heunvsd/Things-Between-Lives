// 사진 아카이브 시트 스냅샷 → image-archive.js
// 실행: node tools/images/build-image-archive.mjs
//
// 각 사진에 두 종류의 "키워드"을 붙입니다.
//  - keywords:       그 사물(워크숍 참여자)의 키워드 전체. 3D 화면의 선은 이것으로 잇습니다.
//  - recordKeywords: 사진이 달린 바로 그 기록에서 표시된 키워드의 키워드. 정보 패널에서 따로 보여 줍니다.
import {readFileSync,writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import vm from 'node:vm';

const root=fileURLToPath(new URL('../../',import.meta.url));
const read=p=>readFileSync(root+p,'utf8');

// 브라우저용 window.X = ... 파일을 Node에서 그대로 읽습니다.
const window={};vm.runInNewContext(read('typeset-data.js')+read('participants.js')+read('surface-colors.js')+read('keyword-colors.js'),{window});
const data=window.TYPESET_DATA,people=window.WORKSHOP_PARTICIPANTS;
const sheet=JSON.parse(read('tools/images/photo-archive-sheet.json'));

const ORDER=window.KeywordColors.list.map(k=>k.id);
const keywordOf=id=>{const keyword=window.KeywordColors.ofMeaning(id);if(!keyword)throw Error('Unmapped workshop keyword: '+id);return keyword.id};
const sort=set=>ORDER.filter(p=>set.has(p));

const personKeywords=new Map(),recordKeywords=new Map();
for(const [id,m] of Object.entries(data.meanings)){
 if(!m.ranges.length)continue;
 const p=keywordOf(id);
 if(!personKeywords.has(m.person))personKeywords.set(m.person,new Set());
 personKeywords.get(m.person).add(p);
 for(const r of m.ranges){
  if(!recordKeywords.has(r.source))recordKeywords.set(r.source,new Set());
  recordKeywords.get(r.source).add(p);
 }
}
const byReference=new Map(Object.values(data.records).map(r=>[r.reference,r]));
const byName=new Map(people.map(p=>[p.name,p]));

const [header,...rows]=sheet.values;
const col=name=>{const i=header.indexOf(name);if(i<0)throw Error('열 없음: '+name);return i};
const C={ref:col('기존 기록 ID'),owner:col('워크숍 원주인'),object:col('사물'),author:col('원문 작성자'),
 url:col('이미지 직접 URL / 후보'),page:col('사진 출처 페이지'),caption:col('사진 설명 / 첨부 상태'),rights:col('검증 및 권리 상태')};

const images=[];let skipped=0;
rows.forEach((row,i)=>{
 const url=(row[C.url]||'').trim();
 if(!/^https?:\/\//.test(url)){skipped++;return}   // 직접 주소가 없는 행은 그릴 수 없습니다.
 const person=byName.get(row[C.owner]);
 if(!person)throw Error(`참여자 이름을 찾을 수 없음: ${row[C.owner]} (시트 ${i+2}행)`);
 const record=byReference.get(row[C.ref]);
 images.push({
  id:String(images.length),
  sheetRow:i+2,
  person:person.id,
  owner:row[C.owner],
  object:row[C.object],
  author:row[C.author],
  url,
  page:row[C.page]||'',
  caption:row[C.caption]||'',
  rights:row[C.rights]||'',
  record:record?.included?record.id:null,
  keywords:sort(personKeywords.get(person.id)||new Set()),
  recordKeywords:record?.included?sort(recordKeywords.get(record.id)||new Set()):[],
  keywordEvidence:Object.values(data.meanings).filter(m=>m.person===person.id&&m.ranges.length).map(m=>({keyword:keywordOf(m.id),meaning:m.id,phrases:m.workshop}))
 });
});

const out={source:{spreadsheetId:sheet.spreadsheetId,tab:sheet.tab,range:sheet.range,modified:sheet.modified},
 basis:'workshop-keywords',
 images};
writeFileSync(root+'image-archive.js','// 생성 파일: tools/images/build-image-archive.mjs\nwindow.IMAGE_ARCHIVE='+JSON.stringify(out)+';\n');
const count=p=>images.filter(im=>im.keywords.includes(p)).length;
console.log(`사진 ${images.length}장 (주소 없는 행 ${skipped}개 제외)`);
console.log(ORDER.map(p=>`${p}:${count(p)}`).join('  '));
