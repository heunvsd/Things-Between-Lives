// Connections are editorial, not substring searches across the archive.
// "pN" = workshop owner of chapter N. Numbers = original spreadsheet record IDs.
// Quoted fragments must be present verbatim. A group reference points at a
// reviewed range already in Book, optionally limited to particular records.
(() => {
  'use strict';
  const book = (chapter, meaning, ...ids) => ({chapter, meaning, ids});
  const topics = [
    ['나를 닮은 취향',
      ['p1','취향에 맞는 것들로 스스로를 잘 꾸려 나가는 어른'], ['p2','질리지 않는 취향을 가진 사람'],
      ['p12','딱 내가 내 자신을 떠올렸을 때 원하는 느낌'], ['p13','취향이 분명하며 자기 자신을 잘 돌보는 사람'],
      [146,'너무너무 내 취향인 파우치'],[272,'부티나는 향이 제 취향이라'],[56,'이 향이 되게 제스타일이라서']],
    ['딱 맞는 것을 찾은 순간',
      ['p1','평소 생각하던 분위기의 지갑'], [149,'こういったデザインを探していたためとても嬉しかった'],
      ['p3','제가 찾고 있던 물건을 찾은 듯한 기분'],[21,'どこも完売で出会えなかったパワパフの ガチャに出会えました']],
    ['나만의 쓰임을 찾기',
      ['p1','카드 대신 작은 향수와 열쇠를 담아 두신 것'],[154,'Id put a little bottle of tobasco sauce in there'],
      [155,'hold your lipstick'],[147,'뜨개질 프로젝트백으로 쓰려고'],[143,'강아지 용품을 넣어봤는데'],
      book(10,'새로 찾은 쓰임'),[6,'自分なりにノートに作る'],[250,'アルバム作る用']],
    ['어디서나 꺼내 쓰기',
      ['p10','매일 들고다니고 있습니다'],[37,'주머니에 넣기 좋은 크기'],[156,'in my pocket'],[132,'그냥 이것만 달랑달랑 들고 출근해요'],[10,'どこでも絵とかメモとか描けちゃいます'],
      [13,'外でも描ける持ち歩きに適したものを'],[255,'持ち運びもちょうどいい'],[257,'薄いし軽い'],
      ['p14','외투 주머니에 넣어 놓고는'],[280,'어디든 갖고 다니면서 야외에서 바르려고 했는데'],[279,'립밤을 하나씩 둬야']],
    ['잃어버릴까 봐',
      ['p1','잃어버리면 정말 슬플 것 같다'], ['p14','잃어버린 줄 알고 집에서 한참 찾았던 적'],
      [189,'hard to feel secure walking around with it']],
    ['얼마나 담을 수 있을까',
      book(5,'가방의 수납력'), [157,'cant keep coins'],[133,'생리대 중형도 8개는 들어가요'],
      book(10,'예상과 달랐던 크기','owner',36,216),[298,'작아도 여러 가지를 담을 수 있고'],
      [135,'화장품 엄청 많은데 다 수납돼요'],[136,'생각보다 커서 효율적이에요'],[143,'안이 굉장히 넉넉해서'],
      [144,'여러가지 잘 들어가는'],[139,'넉넉한게 짱'],[147,'사이즈 딱 좋고']],
    ['가까운 사람에게 건네는 선물',
      book(2,'가까운 사람과 나누는 선물'),book(14,'자매와 나눠 쓰는 립밤'),
      book(13,'선물로 건넨 향',96,232,235),[206,'息子にやりました']],
    ['함께 쓰는 즐거움',
      ['p2','둘의 커플템이 되었습니다'],['p11','친구들에게 빌려주기도 합니다'],[227,'같이 쓰고 있네용']],
    ['색을 고르는 즐거움',
      ['p2','개인적으로 마음에 든 초록을 골랐습니다'],[166,'perfect color'],[187,'Gorgeous butter yellow bag'],
      [188,'The color is gorgeous'],['p7','두가지 색깔을 사고 싶었다'],[18,'両方購入してこれば良かった'],
      [120,'깔별로 계속'],book(10,'직접 고른 색','owner',25,32,33,38,40,208,284)],
    ['꾸미는 작은 포인트',
      [138,'파스타 패턴이 포인트가 돼서'],[142,'가방 속 분위기가 훨씬 감각적으로 변해서'],
      ['p6','낙서와 스티커로 뒤덮인다'], ['p7','가방에 걸고 다닐 줄 알았는데'],[17,'バイクのボディーに合わせたくて'],
      [19,'車のカギに付けてます'],[190,'a pop to color to outfits']],
    ['지나간 시간과 다시 만나기',
      book(3,'옛 영화와 시대를 만나는 시간',0,1,160),book(4,'사진으로 기억을 되짚는 시간','owner',161,3),
      ['p8','파워퍼프걸을 다시 찾아보게'],book(13,'오래 마음에 남은 향',106,236,78)],
    ['직접 만드는 사람이 되고 싶어서',
      ['p3','멋진 디자인을 하는 사람'], ['p6','2학기 작업을 멋지게 하는 나'],
      [192,'このノートからたくさんの物語を生み出せますように'],[253,'切り抜きを貼ったり、挿絵を描いたり'],
      ['p15','좀 더 디자이너 같아진 나']],
    ['그림을 오래 들여다보는 즐거움',
      ['p3','이 책 안에 있는 디자인들을 흡수하고'],['p3','디자인이 멋졌다고'],[0,'요런느낌의 건물그림 참 좋음'],
      [22,"It's so fun kind of parsing through this imagery"]],
    ['종이를 만지고 넘기는 방식',
      ['p4','투명한 레이어가 종이 위에 덧대어 인쇄되어'],[4,'top spine'],
      ['p9','일반적인 제본 잡지와는 다른 구조'],[22,'think about print in the most tactile terms possible'],
      [257,'開くの楽'], [256,'手に持ったままでも書き込みやすい']],
    ['잊지 않으려고 남기는 기록',
      ['p4','어릴 적 기억이 생생하지 않고'],[4,'jot down things they never want to forget'],
      [7,'日記をはじめた'],[8,'貯金と節約がんばるぞ日記']],
    ['보고 바로 결심한 구매',
      ['p5','무조건 사야지!!! 이건 사야 한다!!!'],['p7','당장 사야 된다고 생각했고'],
      ['p11','보자마자 저게 내 것이 아니면 안된다고 생각했습니다'],['p16','정말 귀여워서 사지 않을 수 없었습니다'],
      [42,'바로 구매해 온'],[150,'I really want one now']],
    ['평소와 다른 나를 상상하기',
      ['p5','밝은 여름옷을 입을 때가 되어 화사해진 나'], ['p11','쿨하고 대담한 멋쟁이가 될 수 있을 것 같은 기분'],
      ['p15','새로운 나로 태어나자'],['p13','누군가에게 오래 기억되는 사람']],
    ['나에게 어울리는가',
      ['p7','내 가방과 어울리지 않아서'],['p15','얼굴에 잘 어울리는 안경'],[168,'wore it with so many outfits']],
    ['특별한 날에 꺼내기',
      ['p11','친구의 첫 공연일'],book(5,'결혼식과 특별한 날',162,163,171,180,184,179)],
    ['어떤 모습으로 보일까',
      ['p5','친구들이 가방이 저거 하나뿐이냐고 물어보곤 했다'],['p11','바이킹 전사 같다는 말'],
      ['p15','젠슨 황 닮았다는 소리'],['p13','은은한 인상'],[93,'known as the guy at work that always smells really good']],
    ['칭찬을 들었을 때',
      book(5,'주변의 반응'),['p12','머릿결이 좋다고 칭찬해 줬어요'],[273,'친구가 향을 극찬'],
      ['p13','무슨 향이냐고 물어봐서 괜히 뿌듯했습니다'],book(13,'타인과 나누는 좋은 인상',82,96),
      [93,'one of the best compliments I’ve ever received']],
    ['매일 손이 가는 것',
      ['p4','책장에서 가장 자주 꺼내 보는 책'],book(5,'매일 드는 가방','owner',179,186),
      [193,'毎日30分書く'],[73,'一番使う一番好きな香水'],book(13,'매일 쓰는 향',61,65,86,95),
      [119,'손이 너무 자주가요'],[238,'daily activities']],
    ['같은 것을 다시 고르기',
      book(6,'다시 사는 노트'),book(12,'다시 사는 이유'),[278,'I’ve loved and had many of Gummy Bear']],
    ['복잡한 마음을 돌보기',
      ['p6','복잡해지는 정신상태를 반영하듯'],[194,'気持ちのままに書けるのが好き'],
      [54,'気持ちを落ち着かせてくれて好き'], [58,'髪につけるたびに癒やされる'],
      ['p13','작업하다 지치거나 머리가 복잡할 때'],[61,'精神安定剤とでも言わんばかりに'],[78,'妙に落ち着く']],
    ['가격 앞에서 망설이기',
      [294,'가격이 상대적으로 높아서 사도 될지 여러 번 고민했다'],[205,'高かったしどうしようか迷った'],[15,'たっけ〜〜〜'],
      [63,'spend a lot more than I typically would'],[99,'not worth spending $360'],[88,'pay this kind of price']],
    ['고민 끝에 선택하기',
      ['p1','마음에 담아 두었다가 다음날 재방문'],['p13','1년 가까이 마음에 두다가'],['p13','오랜 고민'],
      [99,'Finally caved in after a few months'],[205,'思い切って買ってよかった'],[244,'thinking of purchasing but not sure']],
    ['좋아하는 대상이라서',
      ['p7','쿠사마 야요이를 굉장히 좋아해서'],['p9','어거스트 배런에도 관심이 많아서'],
      book(10,'좋아하던 브랜드','owner',284,288),[243,'completely obsessed with playing only the dog version']],
    ['기다리던 것을 손에 넣는 기쁨',
      ['p8','원하는 게 나와 너무 기뻤습니다'],[21,'今年最後に最高の出会いとなりました'],
      [14,'ずっとほしいと言っていた黄色の南瓜キーホルダーをゲット']],
    ['하나씩 모으는 즐거움',
      ['p8','키링 부자'],[263,'コレクション整理'],['p9','직접 소장해 보는 사람'],
      [123,'lip balm hoarder'],[121,'snapped up all four flavors'],
      [131,'logged in the Collectiblz app already'],[283,'I already have 4'],[0,'충분히 소장가치있음']],
    ['아끼는 것을 오래 보관하기',
      ['p9','흩어지지 않도록 조심하게 된다'],
      [262,'未開封で保存']],
    ['작은 기분 전환',
      ['p13','환기하는'],['p13','리셋되는'],[114,'something fresh to wake me up'],[94,'most uplifting thing I’ve ever smelled'],
      ['p14','기분 전환을 하기 위해'],['p14','기분이 좋아진 사람'],[127,'this one just makes me happy'],
      [44,'기분전환 되고'],[42,'플로럴 향이 너무 기분 좋게'],[43,'은은하게 나는 좋은 향에 기분이 좋다'],
      [205,'毎日自転車乗るのにも気分が上がります'],[141,'보기만 해도 기분 좋아지는 디자인'],
      ['p16','웃고 있는 동그란 강아지를 보며 삶을 조금 더 충만하게 느끼는 나']],
    ['좋아하는 향을 선택하기',
      book(14,'좋아하는 향을 곁에','owner',119,120,124,126,127,128,277),
      book(12,'취향에 맞는 은은한 향',45,52,55,219,269,60,231),['p12','은은하지만 그 속에서 달콤함'],
      ['p13','상큼한 시트러스에서 차분한 홍차 향'],[71,'favorite citrus tea fragrances'],[83,'암브록산이 강한 향수']],
    ['첫 향에 마음이 움직인 순간',
      ['p12','향도 되게 좋고'],[42,'샘플 사용해 보고 향이 너무 좋아서'],[274,'성수 팝업에서 우연히 맡았다가'],
      ['p13','작년쯤 매장에서 맡아 본 향이 계속 기억에 남았습니다'],book(13,'첫 향에 끌림',75,69,110,63,88,61)],
    ['향이 얼마나 오래 남을까',
      book(12,'남는 향기'),book(13,'향의 지속 시간',64,66,87,88,90,92,107,115,116,117)],
    ['끈적임 없이 가볍게',
      book(12,'가벼운 마무리',49,50,219,223,224,270),[121,'much more moisturizing and less sticky']],
    ['아이에게 건네는 즐거움',
      [246,'子供からリングノートのリクエスト'],[251,'息子の自由帳'],[74,'息子に頼まれていた'],
      [243,'Son was very happy to have the exact dog toy to play with again']]
  ];

  // Within a broad theme prefer the same situation, intention or outcome.
  // These editorial subsets refer only to existing, quoted anchors above.
  const parallels = {
    '나를 닮은 취향': [['p1','p13'],['p1','p2','p12','p13'],[146,272,56]],
    '딱 맞는 것을 찾은 순간': [['p1',149,'p3']],
    '나만의 쓰임을 찾기': [['p1',154,155,143,'p10',37,29,291],[147,6,250]],
    '어디서나 꺼내 쓰기': [[156,'p14',37],[10,13,280],[132,255,257,279,'p10']],
    '얼마나 담을 수 있을까': [
      [157,163,170,171,173,176,178,183,186,'p10',36], // not enough space
      [133,135,167,184,143,139],[165,188,144,180,298],[169,147],[136,172,216]
    ],
    '가까운 사람에게 건네는 선물': [['p2',134,125,239],[137,232],[96,235,125,239]],
    '색을 고르는 즐거움': [['p7',18,120],['p2',166,187,188,'p10',25,32,33,38,40,208,284]],
    '꾸미는 작은 포인트': [[138,190],[142,'p7'],['p6',17,19]],
    '지나간 시간과 다시 만나기': [[0,1,161,3],[160,'p8','p4'],['p4',78,106,236]],
    '직접 만드는 사람이 되고 싶어서': [['p3','p15'],['p3','p6',192,253]],
    '그림을 오래 들여다보는 즐거움': [['p3',22],[0,22]],
    '종이를 만지고 넘기는 방식': [['p4',22],[4,'p9'],['p9',257,256]],
    '보고 바로 결심한 구매': [['p5','p7','p11',150],['p7','p16'],[42,150]],
    '평소와 다른 나를 상상하기': [['p5','p11'],['p13','p15']],
    '어떤 모습으로 보일까': [['p11','p15'],['p11','p15','p13'],['p5',93]],
    '칭찬을 들었을 때': [[167,183,96],['p13',82],['p12','p13',273,82,93]],
    '매일 손이 가는 것': [['p4',73,119],['p5',179,186,65,95,238],[193,61]],
    '같은 것을 다시 고르기': [['p6',13,254,278],[198,201,56,60],[9,278]],
    '복잡한 마음을 돌보기': [['p6','p13'],[54,58,61,78],[194,54]],
    '가격 앞에서 망설이기': [[294,205],[15,63,99,88]],
    '고민 끝에 선택하기': [['p1','p13',99],[205,99,244]],
    '좋아하는 대상이라서': [['p7','p9'],['p10','p7',284,288,243]],
    '기다리던 것을 손에 넣는 기쁨': [['p8',14],[21,14]],
    '하나씩 모으는 즐거움': [['p8',123,283],[263,131],['p9',0]],
    '아끼는 것을 오래 보관하기': [['p9',262]],
    '작은 기분 전환': [['p13',114,94,'p14',44],[127,42,43,'p14'],[205,141,'p16']],
    '좋아하는 향을 선택하기': [
      ['p13',71,52], // tea and citrus
      ['p12',124,126,277,45,219],['p14',119,120,128,45,231,269,60],[55,'p13',83]
    ],
    '첫 향에 마음이 움직인 순간': [['p13',42,274],['p12',61,63,69,75,88,110]],
    '향이 얼마나 오래 남을까': [[48,52,270,66,107,115,116,117],[60,226,87]],
    '아이에게 건네는 즐거움': [[246,74],[251,243]]
  };

  const keyOf=m=>m.id==='owner'?'p'+m.chapter:m.id;
  function rankPeers(groups,index) {
    const matches=new Map();
    for(const [theme,marks] of groups) {
      const subsets=parallels[theme]||[];
      const themesOf=m=>new Set(index.get(keyOf(m)).links.map(link=>link.theme));
      for(const mark of marks) {
        const context=themesOf(mark);
        const related=subsets.filter(ids=>ids.includes(keyOf(mark)));
        const ranked=marks.filter(m=>m.chapter!==mark.chapter).map(m=>{
          // A narrower reviewed parallel beats a broader one.
          const specific=Math.max(0,...related.map(ids=>ids.includes(keyOf(m))?1/ids.length:0));
          const shared=[...themesOf(m)].filter(t=>t!==theme&&context.has(t)).length;
          return {mark:m,specific,shared,sameSection:m.section===mark.section};
        }).sort((a,b)=>b.specific-a.specific||b.shared-a.shared||b.sameSection-a.sameSection);
        matches.set(mark,ranked);
      }
    }
    return matches;
  }

  window.mapRelations = function (chapters) {
    const index = new Map();
    const variants = new Map();
    const groups = new Map();
    for (const {person,records} of chapters) {
      for (const record of records.values()) {
        const id = record.id === 'owner' ? 'p'+person.id : record.id;
        index.set(id, {record, chapter:person.id, links:[]});
        if(record.variantOf!=null) {
          if(!variants.has(record.variantOf))variants.set(record.variantOf,[]);
          variants.get(record.variantOf).push(index.get(id));
        }
      }
    }
    for (const [theme,...specs] of topics) {
      const members = [];
      function connect(entry, section, start, end) {
        const phrase = entry.record.parts[section].slice(start,end);
        if (!phrase || entry.links.some(m=>m.section===section && m.start<end && start<m.end))
          throw Error('Check Object Map range: '+theme+' / '+phrase);
        const mark = {theme,section,start,end,phrase,chapter:entry.chapter,id:entry.record.id};
        entry.links.push(mark);
        members.push(mark);
      }
      for (const spec of specs) {
        if (Array.isArray(spec)) {
          const [id,phrase] = spec, entry=index.get(id);
          const section = entry?.record.parts.findIndex(s=>s.includes(phrase)) ?? -1;
          if (section<0) throw Error('Missing phrase: '+id+' / '+phrase);
          const start=entry.record.parts[section].indexOf(phrase);
          connect(entry, section, start, start+phrase.length);
          for(const variant of variants.get(id)||[])connect(variant,section,start,start+phrase.length);
        } else {
          let count=0;
          for(const entry of index.values()) {
            if(entry.chapter!==spec.chapter || (spec.ids.length && !spec.ids.includes(entry.record.id))) continue;
            for(const mark of entry.record.marks||[]) if(mark.key===spec.meaning) {
              connect(entry,mark.section,mark.start,mark.end);
              count++;
            }
          }
          if (!count) throw Error('Missing Book link: '+spec.meaning);
        }
      }
      if(new Set(members.map(m=>m.chapter)).size<2) throw Error('Single-object theme: '+theme);
      groups.set(theme,members);
    }
    return {index,groups,matches:rankPeers(groups,index)};
  };
})();
