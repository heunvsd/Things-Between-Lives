import assert from 'node:assert/strict';import fs from 'node:fs';import vm from 'node:vm';
import {pipeline,env} from '@huggingface/transformers';
import {classify,segments,dot} from '../../semantic-matcher.mjs';
import {continuousText,joinedOriginal} from './source-text.mjs';
import {koreanOverrides} from './translation-data.mjs';
const root=new URL('../../',import.meta.url).pathname,themes=JSON.parse(fs.readFileSync(root+'semantic-themes.json'));
const ctx={window:{}};vm.createContext(ctx);for(const file of ['participants.js','all-source-data.js','all-translations.js','account-languages.js','original-accounts.js','korean-account-translations.js','original-connections.js'])vm.runInContext(fs.readFileSync(root+file,'utf8'),ctx);
const translations={...JSON.parse(fs.readFileSync(new URL('./korean-half.json',import.meta.url))),...JSON.parse(fs.readFileSync(new URL('./korean-third-ja.json',import.meta.url)))};
const korean=koreanOverrides(ctx.window.ORIGINAL_ACCOUNTS,translations,ctx.window.WORKSHOP_PARTICIPANTS);
assert.equal(Object.keys(korean).length,93);
assert.equal(Object.keys(korean).filter(id=>ctx.window.ORIGINAL_ACCOUNTS[id].language==='en').length,62);
assert.equal(Object.keys(korean).filter(id=>ctx.window.ORIGINAL_ACCOUNTS[id].language==='ja').length,31);
assert.equal(JSON.stringify(ctx.window.ACCOUNT_KOREAN),JSON.stringify(korean));
const display=Object.fromEntries(Object.entries(ctx.window.ORIGINAL_ACCOUNTS).map(([id,row])=>[id,{...row,...korean[id]}]));
for(const theme of themes)for(const r of theme.ranges){
 const row=ctx.window.ORIGINAL_ACCOUNTS[r.source];
 assert.equal(row.owner,ctx.window.WORKSHOP_PARTICIPANTS.find(p=>p.id===theme.person).name);
 assert(row.included,'Hidden body cannot produce a match');
 const text=display[r.source].text[r.section];
 assert.equal(text.slice(r.start,r.end),r.text,'Displayed quotation must be exact');
 assert(row.text[r.section].includes(r.originalText||r.text),'Original quotation must be preserved');
 if(korean[r.source])assert.equal(translations[r.source].phrases[r.originalText],r.text);
}
const sheet=JSON.parse(fs.readFileSync(new URL('./final-sheet.json',import.meta.url)));
assert.equal(Object.keys(ctx.window.ORIGINAL_ACCOUNTS).length,sheet.values.length-1);
assert.equal(Object.values(ctx.window.ORIGINAL_ACCOUNTS).filter(r=>r.included).length,269);
assert.equal(continuousText('one\n[…]\ntwo [...] three ［…］ four...'),'one two three four...');
assert.equal(joinedOriginal(['첫 문장.','확인한 원문에 직접 표현 없음','다음\n[…] 문장.']),'첫 문장. 다음 문장.');
assert.equal(joinedOriginal(['원문에 언급 없음','본문 미확인','']),'');
assert.equal(joinedOriginal(['향에 대한 언급은 없었지만 나는 좋았다.']),'향에 대한 언급은 없었지만 나는 좋았다.');
for(const [id,record]of Object.entries(ctx.window.ORIGINAL_ACCOUNTS)){
 const cells=sheet.values[record.sheetRow-1];
 assert.deepEqual(Array.from(record.text),[joinedOriginal(cells.slice(3,6))]);
 assert.equal(record.url,cells[6]);assert.equal(record.author,cells[2]);
 assert.equal(record.included,cells[9]!=='본문 미확인');
 if(!record.included)assert(!themes.some(t=>t.ranges.some(r=>r.source===id)));
}
for(const groups of Object.values(ctx.window.ORIGINAL_CONNECTIONS))for(const g of groups)for(const m of g.matches)for(const phrase of m.phrases)assert(display[m.source].text[m.section].includes(phrase));
env.cacheDir=process.env.SEMANTIC_MODEL_CACHE||new URL('./model-cache',import.meta.url).pathname;
const embed=await pipeline('feature-extraction','Xenova/paraphrase-multilingual-MiniLM-L12-v2',{dtype:'q8',device:'cpu',session_options:{intraOpNumThreads:1,interOpNumThreads:1}});
// Held-out paraphrases, contradictory desires, different recipients and unrelated scenarios.
const cases=[
 [13,'퇴근 뒤에 잠시 걱정을 잊고 마음을 차분하게 가라앉히고 싶다.','rest'],
 [13,'내 향을 맡은 사람이 나를 떠올려주면 좋겠어.','signature'],
 [13,'I want people to say I smell nice.','compliment'],
 [13,'A little reward for myself after working hard.','gift'],
 [14,'I want a handy balm for trips that fits in my pocket.','carry'],
 [14,'입술이 트지 않고 오래 촉촉했으면 좋겠어.','moisture'],
 [13,'이 물건으로 달에 가서 감자를 키우고 싶어요.',null],
 [14,'이 물건으로 달에 가서 감자를 키우고 싶어요.',null],
 [13,'향수 냄새가 싫어서 뿌리고 싶지 않아요.',null],
 [13,'I hate perfume and never want to wear it.',null],
 [13,'친구 생일에 선물하려고 해요.',null],
 [14,'립밤은 향이 없는 것으로 쓰고 싶어요.',null],
 [13,'가방에 넣고 다니면서 건조할 때 편하게 바르고 싶어요.',null],
 // Advertising can also suggest graphic-design interest: retain abstention for a close tie.
 [3,'옛날 영화 광고를 보며 그때 사람들의 생활을 상상해보고 싶어요.',null],
 [3,'부모님이 젊었을 때 보던 영화에서 당시의 사회와 생활을 느끼고 싶어요.','cinema-history'],
 [4,'책을 넘기면서 오래 잊고 살던 기억들을 다시 떠올리고 싶어요.','photo-memory'],
 [4,'I want to see how a father and son communicate through their pictures.','family-dialogue'],
 [5,'밝은 여름 옷에 잘 어울리는 가방을 들고 싶어요.','summer-style'],
 [6,'작업 아이디어가 생각날 때마다 스케치로 남겨보고 싶어.','notebook-ideas'],
 [6,'I want to cover it with my favorite stickers.',null], // This theme has no supporting original excerpt in the supplied sheet.
 [6,'복잡한 마음을 노트에 자유롭게 풀어놓고 싶어요.','notebook-thoughts'],
 [6,'내 하루 일정과 습관을 기록하고 점검하고 싶어.','notebook-routine'],
 [7,'여행에서 본 호박 작품을 기념하는 작은 물건을 간직하고 싶어요.','pumpkin-souvenir'],
 [7,'I want a charm that matches the color of my motorcycle.','pumpkin-color'],
 [8,'어릴 적 보던 만화가 생각나서 추억을 간직하고 싶어요.',null], // This theme has no supporting original excerpt in the supplied sheet.
 [8,'I would be so happy to finally find the Bubbles toy I have been looking for.','bubbles-joy'],
 [9,'종이의 질감을 느끼면서 잡지의 낱장을 하나씩 넘겨보고 싶어요.','magazine-touch'],
 [10,'아끼는 카드를 바인더에 넣어 손상 없이 오래 보관하고 싶어요.','card-preserve'],
 [10,'I want to look closely at the illustration and all its reflections and raindrops.','card-art'],
 [12,'푸석한 머리를 부드럽고 차분하게 정돈하고 싶어요.','hair-care'],
 [12,'I want a gentle fig fragrance in my hair that suits my taste.','hair-scent'],
 [16,'I want this little dog as part of my toy collection.','dog-collect'],
 [3,'옛날 영화는 관심 없고 최신 영화만 보고 싶어요.',null],
 [6,'스티커는 붙이지 않고 표지는 깨끗하게 놔둘 거예요.',null],
 [9,'종이 잡지는 싫고 디지털로만 읽고 싶어요.',null],
 [10,'그림에는 관심 없고 시세가 오르면 되팔려고요.',null],
 [12,'향이 나는 오일은 싫고 무향 제품이 좋아요.',null],
 [16,'장난감은 안 갖고 싶고 음식만 먹고 싶어요.',null],
 [6,'アイデアや絵を自由にノートに書きたい。','notebook-ideas'],
 [13,'I want to wear a scent that helps me calm down after a difficult day.','rest'],
 [1,'내가 찾던 디자인의 지갑을 골라서 사용하고 싶어요.','wallet-design'],
 // Short, object-only input remains below the conservative similarity cutoff.
 [1,'I would keep a tiny perfume bottle and my keys inside.',null],
 [1,'작은 가죽 지갑에 카드 대신 향수와 열쇠 같은 소지품을 담고 싶어요.','wallet-carry'],
 [2,'작은 물건과 화장품을 담아 출근할 때 들고 다니고 싶어요.','pouch-use'],
 [2,'내 취향에 맞는 예쁜 패턴을 보면 하루 기분이 좋아질 것 같아.','pouch-taste'],
 [2,'이 파우치를 동생 생일 선물로 주고 싶어요.','pouch-gift'],
 [2,'파우치는 싫고 아무것도 담고 싶지 않아요.',null]
];
for(const person of new Set(themes.map(t=>t.person)))cases.push([person,'이 물건으로 우주선을 만들어 화성에서 감자를 키우고 싶어요.',null]);
for(const person of [11,15])cases.push([person,'좋아하는 물건으로 나만의 일상을 만들고 싶어요.',null]);
const vectors=(await embed(cases.map(c=>c[1]),{pooling:'mean',normalize:true})).tolist();let failures=0;
for(let i=0;i<cases.length;i++){
 const [person,text,expected]=cases[i],result=classify(vectors[i],themes.filter(t=>t.person===person));
 const actual=result?.id||null;console.log(JSON.stringify({text,expected,actual,score:result?.score}));
 if(actual!==expected){failures++;console.log(JSON.stringify({candidates:themes.filter(t=>t.person===person).map(t=>({key:t.key,ranges:t.ranges.length,positive:Math.max(...t.positiveVectors.map(v=>dot(vectors[i],v))),negative:Math.max(...t.negativeVectors.map(v=>dot(vectors[i],v)))})).sort((a,b)=>b.positive-a.positive).slice(0,3)}))}
}
await embed.dispose();
assert.equal(failures,0,'Semantic regression cases');
const input='쉬고 싶어요. 가볍게 들고 다니고 싶어요, 작은 변화도 좋아요.\n완전히 다른 꿈이에요.';
for(const s of segments(input))assert.equal(input.slice(s.start,s.end),s.text);
assert.equal(segments('   ').length,0);
console.log(`PASS: source provenance, ${cases.length} semantic cases, preserved query offsets.`);
