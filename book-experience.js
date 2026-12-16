// Compare opposed observations, not low similarity. The reader makes the
// final call. Only a chapter's third (lived experience) section reaches here.
window.BookExperience = (() => {
  // [reader's desired quality, explicitly contrary evidence]. No result on
  // an unknown subject. Keep negated readings ahead of affirmative ones.
  const opposites = [
    [/매일|맨날|날마다|일상에서|자주|꾸준|늘 쓰|데일리|잘 쓰|every ?day|daily|毎日/i,
     /방치되|거의 안 쓰|거의 쓰지 않|팔아 버|sold it|this is getting returned|Not for me|使わなくなった/i],
    [/가방에 (달|걸)|가방과 어울|가방에 어울|잘 어울|매달고|키링으로 쓰|match my bag/i,
     /가방과 어울리지 않|방치되|안 어울|잘 맞지 않/],
    [/오래 (쓰|사용)|오래도록|튼튼|내구성|망가지지|durable|長持ち/i,
     /耐久性に難|厚紙が取れて|부서졌|쉽게 망가|broke after|fell apart/i],
    [/넉넉|많이 (들어|담|넣)|수납(력|공간)|다 들어|폰.{0,6}(넣|들어)|roomy|fit (?:a lot|my phone)|spacious/i,
     /struggled to fit|hard to pack|can['’]t fit|doesn['’]t fit a ton|barely fit|too small|a touch small|안 들어|수납이 부족/i],
    [/작지 않|큰 사이즈|커다란|크기가 크|큼직|큰 가방|큰 장식|large size/i,
     /크기도 작고|생각보다 작|on the small side|a little small|a touch small/i],
    [/안전|잘 잠|소매치기|잠금|secure|easy to close/i,
     /hard to close|hard to feel secure|quiet open|not fully straight|잠기지 않/i],
    [/가볍게 들|간편하게|편리|편하|휴대|실용|쉽게|practical|easy to use/i,
     /not very practical|hard to close|다룰 때 조금 더 신경|불편했|持ちにくい/i],
    [/비싸도.{0,8}가치|돈이 아깝지|가성비|가격.{0,6}(합리|저렴)|worth the price|affordable/i,
     /not worth spending|not.{0,20}over \$300 worthy|痛い打撃|비싸서 아깝/i],
    [/특별|개성|독특|남다른|특이|흔하지|차별|유니크|distinctive|unique/i,
     /좀 평범|너무 흔|nothing special|too ordinary|too common/i],
    [/기대를 충족|만족|후회 없|마음에 들|기분이 좋|행복|즐거|excited|happy|satisfied/i,
     /disappoint(?:ing|ed|ment)|big letdown|후회했|아쉽네요|실망했|がっかり/i],
    [/칭찬.{0,5}(받|듣)|좋은 인상|향.{0,8}(물어|알아)|compliment|notice my scent/i,
     /can['’]t smell (?:a thing|it on me)|projection feels non-existent/i],
    [/관심.{0,6}(싫|부담|않)|눈에 띄지|아무도.{0,5}모르|나만.{0,8}(느끼|맡)|unnoticed/i,
     /무슨 향이냐고 물어|칭찬해|compliments?|褒めてもら/i],
    [/수시로.{0,6}바르|금방 사라|빨리 (사라|날아)|금세 (날아|사라)|짧은 지속|오래.{0,6}(않|싫)|wear off quickly|short.lived/i,
     /lasts (?:all day|over 10 hours)|10 hours of total|surpassing 12 hours|하루종일|아침까지 살아|오래 지속|1日中|오후 다섯시까지/i],
    [/지속력|잔향.{0,7}남|오래\s*(가|갔|남|유지|지속|맡|풍|오래)|향(기|수)?[이가은는도]?\s*오래|하루\s*종일|온종일|오랫동안|아침부터 저녁|오래가|보습.{0,4}(유지|지속)|long[- ]?lasting|last (?:all day|long)|持続|一日中/i,
     /can['’]t smell it on myself|longevity is just… gone|doesn['’]t last nearly|scent is completely gone|an hour maybe 2 max|noseblind to it|지속력이 짧|금방 사라/i],
    [/진한 향|강한 향|향.{0,6}(진하|강하)|발향|확산력|strong (?:scent|projection)/i,
     /doesn[’' ]t have a such a strong projection|projection feels non-existent|can['’]t smell (?:it on me|a thing)|香りが強すぎる事はなく/i],
    [/홍차|블랙티|tea (?:notes?|scent)/i, /don['’]t really get the tea notes/i],
    [/머릿결.{0,5}(좋|부드)|안 엉키|차분한 머리|윤기|촉촉|보습|moistur|soft hair/i,
     /더 건조해졌|효과가 없|머리카락이 떡졌|더 푸석|dried my lips|leaves my hair greasy/i],
    [/손쉽게|신경 쓰지|안심|걱정 없이|편하게|부담 없이/i, /조심하게 된다|잃어버린 줄|hard to feel secure/i],
    [/단정|깔끔|정돈|깨끗|neat|tidy/i, /낙서와 스티커로 뒤덮|지저분해졌|messy/i],
    [/오래 기억|오래도록 기억|잊지 않|기억에 남|memorable/i, /기억에 남을 만한 에피소드는 딱히 없/],
    [/선명한|또렷|고화질|sharp|crisp/i, /grainier than I expected|잘 안보이는/i]
  ];
  function reason(wish,text) {
    for(const part of wish.split(/[.?!。\n]|(?:지만|원하는데)/u)) {
      for(const [positive,contrary] of opposites) {
        const hit=part.match(positive);
        if(!hit || !contrary.test(text)) continue;
        if(/오래.{0,7}(않|싫)|금방 (사라|날아)/.test(part) && /지속력|하루|오래|잔향/.test(hit[0]) && !/않|싫/.test(hit[0])) continue;
        if(!/않|싫|없/.test(hit[0]) && /^(?:.{0,7})(?:않|싫|원치 않|부담)/.test(part.slice(hit.index+hit[0].length))) continue;
        if(/(?:don't want|not |without |안 )$/i.test(part.slice(0,hit.index))) continue;
        return hit[0];
      }
    }
    return '';
  }
  const segmenter = typeof Intl.Segmenter==='function' && new Intl.Segmenter('ko',{granularity:'sentence'});
  function sentences(text) {
    if(segmenter) return Array.from(segmenter.segment(text), s=>[s.index,s.index+s.segment.length]);
    return Array.from(text.matchAll(/[^.?!。！？]+[.?!。！？]*\s*|[.?!。！？]+\s*/g),m=>[m.index,m.index+m[0].length]);
  }
  return {sentences,reason};
})();
