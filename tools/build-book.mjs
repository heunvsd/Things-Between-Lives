// Run node tools/build-book.mjs from the site directory. No generated prose.
// The publication points into immutable original strings by UTF-16 offset.
import {readFileSync, writeFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import assert from 'node:assert/strict';
import {joinedOriginal} from './semantic/source-text.mjs';
const data = {};
for (const file of ['participants','original-accounts','surface-colors']) {
  runInNewContext(readFileSync(file+'.js','utf8'), {window:data});
}
const people = data.WORKSHOP_PARTICIPANTS, accounts = data.ORIGINAL_ACCOUNTS;
const json = file => JSON.parse(readFileSync(file,'utf8'));
const labels = Object.fromEntries(json('semantic-themes.json').map(t=>[t.key,t.label]));
const chapters = Object.fromEntries(people.map(p => [p.id, {records:{}, links:{}}]));
const strings = {};
for (const row of json('tools/semantic/final-sheet.json').values.slice(1)) {
  const id = Number(row[11].match(/\d+/)[0])-1;
  const a = accounts[id];
  if (!a.included) continue;
  const parts = row.slice(3,6).map(s=>joinedOriginal([s]));
  assert.equal(parts.filter(Boolean).join(' '), a.text[0], 'Source content drift '+id);
  const p = people.find(p=>p.name===a.owner);
  assert.equal(row[0],p.name);
  chapters[p.id].records[id] = parts.map(s=>s.length);
  strings[id] = parts;
}
// Each new editorial connection names a criterion, with verbatim anchors.
// Owner links alone do not make two secondary accounts related.
const groups = new Map();
function add(ch,key,id,phrase) {
  const parts = id==='owner' ? people[ch-1].original : strings[id];
  assert(id==='owner'||chapters[ch].records[id], 'Wrong chapter '+ch+' / '+id);
  const section = parts.findIndex(t=>t.includes(phrase));
  if (section < 0) {
    // Two reviewed anchors cross the boundary between hope and experience.
    const joined = parts.filter(Boolean).join(' ');
    const at = joined.indexOf(phrase);
    assert(at>=0, 'Unknown original phrase '+id+' / '+phrase);
    let pos=0;
    for (const t of parts.filter(Boolean)) {
      const left=Math.max(pos,at), right=Math.min(pos+t.length,at+phrase.length);
      if(left<right) add(ch,key,id,joined.slice(left,right));
      pos+=t.length+1;
    }
    return;
  }
  const start = parts[section].indexOf(phrase);
  const name = ch+':'+key;
  if(!groups.has(name)) groups.set(name,[]);
  groups.get(name).push([id,section,start,start+phrase.length]);
}
for(const [ch,key,,id,,phrase] of json('tools/semantic/final-matches.json')) add(ch,key,id,phrase);
function link(ch,key,owner,...others) {
  for (const phrase of [owner].flat().filter(Boolean)) add(ch,key,'owner',phrase);
  for (const [id,phrase] of others) add(ch,key,id,phrase);
}
link(1,'wallet-design','평소 생각하던 분위기의 지갑이라',[152,'looks like Le Tanneur\'s "Sans couture"']);
link(1,'wallet-carry','카드 대신 작은 향수와 열쇠를 담아 두신 것',[155,'hold your lipstick'],[157,'cant keep coins']);
link(1,'가죽의 질감',null,[149,'柔らかなレザーの質感'],[151,'beautiful piece of leather'],[156,'a stiff box of leather']);
link(1,'마감과 형태',null,[151,'finished product seems clumsy'],[150,'most extra edge bevel']);
link(1,'갖고 싶은 마음','지갑을 바꾸고 싶었던 차에',[150,'I really want one now'],[158,'order one for myself']);
link(1,'사용할 때의 불편함',null,[157,'Still water can go inside'],[153,'make noise all the time']);
link(1,'들고 다니는 장면',null,[156,'in my pocket'],[159,'bringing this to a bar']);
link(2,'pouch-use',['화장품을 대충 넣고 닫아도 되는 끈 형태','꽤 유용하다고 생각해서'],[139,'넉넉한게 짱'],[144,'여러가지 잘 들어가는']);
link(2,'pouch-gift','동생의 생일 선물로 핑크색 파우치를 선물했습니다');
link(2,'pouch-taste','질리지 않는 취향을 가진 사람',[142,'가방 속 분위기가 훨씬 감각적으로 변해서'],[148,'줄무늬 모양도 흔하지 않아서'],[139,'감성 한스푼'],[136,'실물이 더 예쁘고'],[144,'귀여워요']);
link(2,'새 파우치의 필요','새로운 파우치를 사려고 했습니다',[140,'파우치가 필요하다는 생각']);

link(3,'cinema-history',['한국의 아주 옛날 영화','이 책에서 본 기억']);
link(3,'cinema-design','디자인이 멋졌다고',[160,'2권표지 한가운데 주윤발오빠']);
link(4,'photo-memory',['잊었던 기억들을 반추해 보는','그 당시 사진을 꺼내 본 경험'],[161,'「あの頃」を綴じ込めた「今」の記憶集'],[3,'an artifact of lived experience']);
link(4,'family-dialogue','아들에게 건네는 작가의 캐주얼한 편지들');
link(4,'인쇄와 제본','투명한 레이어가 종이 위에 덧대어 인쇄되어',[4,'top spine'],[2,'Tennbo’s crayon drawings']);
link(5,'summer-style','밝은 여름옷을 입을 때가 되어 화사해진 나',[190,'a pop to color to outfits']);
link(5,'노란색의 매력',null,[165,'little yellow bag'],[166,'perfect color'],[187,'Gorgeous butter yellow bag'],[188,'The color is gorgeous'],[5,'Yellow Cream'],[183,'little yellow bag']);
link(5,'매일 드는 가방','여름 내내 저 가방 하나만 들고 다닐 정도',[179,'Wore it every day'],[186,'Wore all the time'],[168,'wore it with so many outfits'],[164,'I keep this for MONTHS']);
link(5,'가방의 수납력',null,[165,'fit a good amount'],[167,'hold a lotttt'],[169,'Perfect size'],[170,'struggled to fit my phone'],[171,'a touch small'],[172,"fits more than you'd expect"],[173,"Can't fit a lot of things"],[176,'My phone barely fit'],[178,'hard to pack a lot of stuff'],[180,'Fit the essentials'],[183,"doesn't fit a ton"],[184,'plenty of room inside'],[186,'A little small'],[188,'fit my phone, wallet'],[163,'On the small side']);
link(5,'결혼식과 특별한 날',null,[162,'bridal shower'],[163,'worked perfectly for a wedding'],[171,'formal wedding'],[180,'engagement party'],[184,'wedding purse'],[191,'brown staud dress for wedding'],[179,'my honeymoon']);
link(5,'스트랩과 휴대 방식',null,[163,'used the strap for crossbody'],[169,'optional strap'],[176,'shoulder strap off'],[177,'cross-body or as a little clutch'],[181,'only used it as a handbag'],[184,'detachable strap']);
link(5,'잠금과 안전',null,[173,'quiet open'],[174,'a little hard to close'],[175,'magnetic closure'],[189,'hard to feel secure'],[244,'button closure only']);
link(5,'구매를 망설이는 이유',null,[185,'preventing me from buying'],[244,'thinking of purchasing but not sure']);
link(5,'주변의 반응',null,[167,'so many compliments'],[183,'So many compliments']);
link(6,'notebook-ideas','2학기 작업을 멋지게 하는 나',[199,'クロッキー帳'],[202,'仕事'],[250,'アルバム作る用']);
link(6,'notebook-thoughts','복잡해지는 정신상태를 반영하듯',[11,'何を書いても何に使ってもいい'],[12,'思った向きにノイズなく書き込める']);
link(6,'종이의 형식','플레인 노트밖에 없어서',[9,'「無地」であること'],[193,'A5無地'],[194,'無地だから'],[203,'無地'],[245,'無地が欲しくて'],[253,'無地なので']);
link(6,'다시 사는 노트','노트는 매번 무인양품에서 산다',[9,'まとめ買いした'],[198,'3冊目'],[201,'リピーターです'],[254,'長年つかっている'],[13,'ほとんどこれ一択']);
link(6,'notebook-routine',null,[193,'毎日30分書く'],[7,'日記をはじめた'],[8,'貯金と節約がんばるぞ日記'],[12,'スケジュール帳']);
link(6,'들고 쓰는 편리함',null,[10,'イラストのラフやいろいろなメモ'],[255,'持ち運びもちょうどいい'],[256,'手に持ったままでも書き込みやすい'],[257,'薄いし軽い'],[200,'立ったまま']);
link(6,'사용 편의',null,[255,'使いやすそう'],[252,'使いやすい'],[247,'重宝'],[196,'重宝'],[257,'開くの楽']);
link(6,'링 제본의 내구성',null,[195,'耐久性に難がありました'],[197,'リングから表紙の厚紙が取れてしまった']);
link(6,'아이를 위한 노트',null,[246,'子供からリングノートのリクエスト'],[248,'子供のお気に入り'],[251,'息子の自由帳']);
link(7,'pumpkin-souvenir','당장 사야 된다고 생각했고',[259,'お土産で買った'],[15,'南瓜キーホルダーの為']);
link(7,'pumpkin-color',['가방에 걸고 다닐 줄 알았는데','내 가방과 어울리지 않아서'],[19,'車のカギに付けてます'],[14,'すぐ着けたい'],[205,'毎日自転車乗るのにも気分が上がります']);
link(7,'pumpkin-collect','두가지 색깔을 사고 싶었다',[19,'黄色🎃'],[206,'黄色'],[259,'黄かぼちゃ']);
link(7,'가격 고민',null,[15,'たっけ〜〜〜'],[205,'高かったしどうしようか迷った']);
link(8,'bubbles-joy','원하는 게 나와 너무 기뻤습니다');
link(8,'랜덤 뽑기의 결과','랜덤 가챠로 뽑은 건데',[207,'被ったため'],[260,'被ってしまった'],[261,'ガチャで被ってしまった'],[264,'被りが出た'],[20,'스티커로 가려져 있어서']);
link(8,'소장과 정리','키링 부자',[262,'未開封で保存'],[263,'コレクション整理']);
link(8,'수집품을 내놓는 이유',null,[207,'出品します'],[260,'出品致します'],[261,'出品します'],[263,'出品いたします'],[264,'出品しました']);
link(9,'magazine-touch',['매거진이 낱장으로 구성되어 있고','일반적인 제본 잡지와는 다른 구조']);
link(10,'card-collect',['기쁜 마음으로 구매했습니다','이 카드를 가진 행복한 나'],[31,'久々にいい引き'],[32,'持っていないARを狙いました'],[33,'ポケカのコレクションを始めました'],[34,'started me collecting'],[209,'really hoping to pull this'],[211,'my chase card'],[212,'Was my chase'],[215,'Just picked one up']);
link(10,'card-preserve',['카드 보관함','진열장에 고이 모셔 두었습니다'],[216,'in good condition']);
link(10,'최애 캐릭터',['가장 좋아하는 포켓몬','저의 최애'],[30,'ニョロゾが好き'],[210,'Poliwhirl is his favourite'],[215,'Poliwhirl is my favorite'],[266,'he’s my favorite Pokemon']);
link(10,'카드 가격','가격이 꽤 되어 고민하였지만',[32,'500 円'],[213,'found it for $5'],[214,'Well worth it']);
link(10,'card-art',null,[40,'「進化した自分」を認識している説'],[211,'a bit grainier than I expected']);
link(12,'hair-care',['머리가 약간 건조해져서','머릿결도 훨씬 부드러워진 느낌','머릿결이 되게 좋아졌단'],[43,'머리가 길어서 잘 엉켜서'],[47,'건조해서 정전기'],[48,'건조한 편이라'],[49,'정전기도 많이나는 푸석한 편'],[51,'머리 빗었을때 너무 괜찮다고'],[60,'골고루 잘 발리고'],[221,'모발이 갈라지고 붕붕떠서'],[222,'날리는 머릿결이 고민'],[271,'머리카락 건조할까봐'],[227,'정전기가 너무 많이 일어나서']);
link(12,'hair-scent',['제가 좋아하는 분위기','은은하지만 그 속에서 달콤함','제 취향이기도 하고'],[42,'향이 너무 좋아서'],[57,'すごくいい香り'],[58,'とにかくいい香りだった'],[60,'향이 좋아서 선택했지만'],[222,'향수가 따로 필요없으니'],[227,'제 룸메가 이 향을 너무 좋아해서'],[229,'어디서 한번 맡아 본거 같다는'],[231,'향을 많이 보는데요'],[270,'향도 좋고'],[273,'친구가 향을 극찬']);
link(12,'hair-mood',null,[44,'기분전환 되고'],[48,'기분이 좋았어요'],[60,'하루종일 기분 좋습니다']);
link(12,'남는 향기',null,[48,'다음날 오후 다섯시까지 냄새가 머리에서 계속 나서'],[52,'1日中ヘアオイルのいい香りが続きます'],[60,'향도 오래 지속'],[226,'향이 진짜 더 오래가요'],[270,'하루종일 무화과인간']);
link(12,'가벼운 마무리',null,[49,'손에 묻어남이 거의 없어서'],[50,'잔여감 없이 바로즉각적인 흡수'],[219,'산뜻하고 가볍게 마무리'],[223,'머리카락이 떡지지 않아서'],[224,'머리가 떡지지 않을까 걱정'],[270,'떡지지도않고']);
link(12,'다시 사는 이유',null,[53,'リピしたい'],[56,'다시 재구매'],[60,'몇통째 사용']);
link(13,'memory',['기억에 남았습니다','잊히지 않아','1년 가까이 마음에 두다가','기억에 남았던'],[106,'some long-buried memory began to stir'],[236,'instantly transported back to Aoyama'],[78,'昔どこかで嗅いだことがある']);
link(13,'signature',['오래 기억되는 사람','은은한 인상','취향이 분명하며'],[73,'一番使う一番好きな香水'],[75,'他の香水をほとんど使わなく'],[79,'自己紹介'],[81,'イマジナシオンが基準'],[233,'number one']);
link(13,'rest',['자기 자신을 잘 돌보는','리셋되는'],[68,'寝香水']);
link(13,'energy','환기하는',[95,'smooth, fresh, and uplifting'],[89,'clean and refreshing fragrance'],[64,'one of the best fresh scents'],[116,'Fresh. Clean.'],[69,'citrusy, soapy, fresh'],[84,'시원함, 부드러움, 뽀송함']);
link(13,'compliment',['무슨 향이냐고 물어봐서','뿌듯했습니다']);
link(13,'gift','스스로에게 주는 선물');
link(13,'오랜 고민','오랜 고민',[99,'Finally caved in after a few months'],[233,'I tried it servel times'],[109,'how skeptical I was at first']);
link(13,'홍차와 시트러스','상큼한 시트러스에서 차분한 홍차 향으로',[71,'favorite citrus tea fragrances'],[77,'ブラックティーが強く出る'],[80,'お茶系に入っているシトラス'],[65,'don’t really get the tea notes']);
link(13,'향의 지속 시간',null,[64,'can’t smell it on myself after like 20–30 minutes'],[66,'lasts over 10 hours'],[87,"It\u0027s been 4 hours now"],[88,'doesn’t last nearly as long'],[90,'after about 1 hour the scent is completely gone'],[92,'an hour maybe 2 max'],[94,'performance on my skin'],[107,'10 hours of total lasting power'],[111,'performance is excellent'],[112,'go noseblind'],[115,'still smell on my arm'],[116,'Lasts all day'],[117,'easily surpassing 12 hours']);
link(13,'향의 변화',null,[87,'scent changed due to time'],[99,'dry down is absolutely wonderful'],[100,'dry down is not what I thought'],[115,'dry down is amazing'],[118,'Reformuliert'],[66,'after 1 hour it smells heavenly']);
link(13,'업무 중의 향','작업하다 지치거나 머리가 복잡할 때',[86,'work fragrance'],[93,'to the office'],[114,'headed into work']);
link(13,'매일 쓰는 향',null,[61,'朝も夜もヘビロテ'],[65,'wearing this every day'],[86,'easy scent to wear'],[95,'daily scent'],[76,'長く使っていきたい']);
link(13,'선물로 건넨 향',null,[96,'My wife had good intentions when she got me this'],[232,'wedding gift for my best friend'],[235,'gift from my beautiful wife'],[74,'息子に頼まれていた']);
link(13,'가격과 만족',null,[63,'spend a lot more than I typically would'],[65,'worth the retail price'],[99,'not worth spending $360'],[100,'over $300 worthy'],[102,'worth the price tag'],[88,'pay this kind of price']);
link(13,'기대에 못 미친 향',null,[85,'기대한거에 비해서는 좀 평범'],[100,'This was a disappointment'],[234,'Not for me'],[237,'big letdown']);
link(13,'첫 향에 끌림',null,[75,'初めて香った瞬間'],[69,'instantly in love'],[83,'첫인상'],[110,'instantly captivated'],[108,'became a favorite'],[63,'was blown away'],[88,'this smells amazing'],[61,'これ好きだ']);
link(13,'첫 루이비통 향수',null,[62,'はじめての一本'],[65,'first LV'],[66,'firs Lv fragrances']);
link(13,'취향에 맞는 잔향',null,[83,'암브록산이 강한 향수'],[117,'ambroxan lingers'],[77,'アンブロックスが強く出る']);
link(13,'처음 등교하는 날',null,[112,'First day at a new school'],[113,'first day at a new school']);
link(13,'레이어링',null,[70,'Layered With'],[114,'added Herbes Troublantes lotion']);
link(13,'구매 후의 만족',null,[67,'this is a 10/10'],[72,'購入してほんとに良かった'],[95,'very glad to have purchased']);
link(12,'향을 알게 된 순간',null,[274,'성수 팝업에서 우연히 맡았다가'],[42,'샘플 사용해 보고'],[269,'ロフトで出会い']);
link(12,'기능에 대한 기대',null,[275,'성능은 기대 안하고'],[60,'제품력도 좋아요']);
link(6,'품질과 내구성',null,[195,'表紙の紙がリングから外れてしまったり'],[252,'品質も良く']);
link(6,'아이를 위한 노트',null,[7,'息子をイギリスに連れていく'],[8,'息子をイギリスに連れて行こう']);
link(6,'매장에서의 구입 여건',null,[249,'店舗がないので'],[9,'このノートが品薄になった']);
link(13,'시향 없이 선택',null,[89,'blind bought'],[237,'blind ordered']);
link(14,'joy',['기분 전환을 하기 위해','기분이 좋아진 사람'],[122,"my inner child couldn't resist"]);
link(14,'scent','내가 좋아하는 향',[128,'smells amazing'],[126,'Berry remains my favorite flavor']);
link(14,'new','립밤을 새로 구매했습니다',[121,'snapped up all four flavors'],[120,'깔별로 계속']);
link(14,'carry','외투 주머니에 넣어 놓고는',[279,'립밤을 하나씩 둬야'],[240,'super easy to use']);
link(14,'moisture',null,[124,'love the texture']);
link(14,'매일의 사용',null,[119,'손이 너무 자주가요'],[122,'especially during the day'],[238,'daily activities'],[241,'aku pakai paginya'],[242,'malam hari'],[276,'how little makeup']);
link(14,'수집하는 즐거움',null,[123,'lip balm hoarder'],[120,'쟁 여놓고 쓰게 되네요']);
link(14,'자매와 나눠 쓰는 립밤',null,[239,'Dapet produk ini dari adikku'],[125,'My sister initially gave me one']);
link(16,'dog-collect','사지 않을 수 없었습니다',[282,'seen the penguin, dog, and unicorn']);
link(16,'강아지와 노는 즐거움','웃고 있는 동그란 강아지',[243,'exact dog toy to play with again']);
link(16,'그림이 바뀌는 장난감','표정을 다른 걸로 바꿔 둬서',[281,'also has a cat picture']);
link(16,'가족과 함께',null,[243,'My son'],[282,'My son']);

for (const [name,ranges] of groups) {
  const [ch,key]=name.split(':');
  assert(new Set(ranges.map(r=>r[0])).size>1, 'Empty link '+name);
  chapters[ch].links[labels[key]||key] = ranges;
}
for(const p of people){
  assert(data.SiteColors.pointColors[p.id]);
  const {records,links}=chapters[p.id], seen=new Set(['owner']);
  const spans=[];
  for(const [key,group] of Object.entries(links)) for(const [id,s,a,b] of group) {
    assert(!spans.some(([i,j,x,y])=>id===i && s===j && a<y && b>x),'Overlapping link '+id+': '+key);
    spans.push([id,s,a,b]);
  }
  for (const id of Object.keys(records)) assert(accounts[id].included);
  for (let n=0;n<Object.keys(links).length;n++) for(const group of Object.values(links)) {
    if(group.some(([id])=>seen.has(id))) group.forEach(([id])=>seen.add(id));
  }
  console.log(p.id, Object.keys(records).length, 'records; archive-only:', Object.keys(records).filter(id=>!seen.has(+id)).join(','));
}
assert.equal(Object.values(chapters).flatMap(ch=>Object.keys(ch.records)).length,Object.values(accounts).filter(a=>a.included).length);
const result='// Generated by tools/build-book.mjs. Lengths and reviewed ranges only.\nwindow.BOOK_INDEX='+JSON.stringify(chapters,null,0)+';\n';
if(process.argv.includes('--check')) assert.equal(readFileSync('book-index.js','utf8'),result);
else writeFileSync('book-index.js',result);
