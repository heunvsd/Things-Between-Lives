(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const el = (tag, cls='', text='') => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    n.textContent = text;
    return n;
  };
  const num = i => String(i).padStart(2,'0');
  const projectTitle = document.title;
  const people = window.WORKSHOP_PARTICIPANTS;
  const colors = window.SiteColors;
  const compare = window.BookExperience;
  const reader = $('reader');
  const spread = $('spread');
  const contents = $('chapters');
  const stack = $('page-stack');
  const states = new Map(), owner = 'owner';
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const motion = () => reduceMotion.matches ? 'instant' : 'smooth';
  let person, stories, state, frame, place;
  // A story may be typeset again when the reader changes language or view.
  // Reveal its ink just once, when the text first reaches the reader.
  const revealed=new Set();
  function revealInk(article) {
    const copy=article.querySelector('.copy');
    if(!reduceMotion.matches) {
      // A single baseline can contain several inline or bidi fragments.
      const lines=[];
      for(const rect of copy.querySelector('p').getClientRects()) {
        if(!rect.width) continue;
        const last=lines.at(-1);
        if(last&&Math.abs(last.top-rect.top)<rect.height/2) {
          last.left=Math.min(last.left,rect.left);
          last.right=Math.max(last.right,rect.right);
        } else lines.push(rect.toJSON());
      }
      const duration=Math.min(1850,360+lines.length*133);
      // Uncover the stationary chapter ink from the first baseline down.
      copy.style.setProperty('--ink-time',(duration+300)+'ms');
      copy.classList.add('inking');
      copy.addEventListener('animationend',()=>{
        copy.classList.remove('inking');
        copy.style.removeProperty('--ink-time');
      },{once:true});
      if(lines.length) writeLines(copy,lines,duration);
    }
    article.classList.remove('awaiting-ink');
  }
  function writeLines(copy,lines,duration) {
    // Uncover the final typesetting without splitting text nodes or links.
    const page=copy.getBoundingClientRect();
    const veil=el('span','writing');
    veil.setAttribute('aria-hidden','true');
    const advance=duration/lines.length;
    let top=0;
    lines.forEach((r,i)=>{
      const next=lines[i+1];
      const bottom=next?Math.round((r.bottom+next.top)/2-page.top):Math.ceil(page.height);
      const row=el('span');
      row.style.top=top+'px';
      row.style.height=bottom-top+'px';
      veil.append(row);
      // Let the soft leading edge follow each actual line, including the
      // short last line. Only the paper above the ink changes focus.
      row.style.left=(r.left-page.left)+'px';
      row.style.width=(r.right-r.left+2)+'px';
      row.animate([
        {maskPosition:'100% 0',opacity:1,backgroundColor:'var(--page)'},
        {maskPosition:'83% 0',opacity:.95,backgroundColor:'color-mix(in srgb,var(--page) 88%,transparent)',offset:.22},
        {maskPosition:'33% 0',opacity:.72,offset:.65},
        {maskPosition:'0% 0',opacity:0,backgroundColor:'transparent'}
      ],{delay:i*advance,duration:advance+450,easing:'cubic-bezier(.32,0,.46,1)',fill:'both'});
      top=bottom;
    });
    copy.append(veil);
    for(const ref of copy.querySelectorAll('.note-ref')) {
      ref.animate([{opacity:0},{opacity:1}],{delay:duration,duration:370,fill:'backwards'});
    }
    Promise.allSettled(veil.getAnimations({subtree:true}).map(a=>a.finished))
      .then(()=>veil.remove());
  }
  const firstView=new IntersectionObserver(entries=>{
    for(const {target,isIntersecting} of entries) {
      if(!isIntersecting||!target.isConnected||target.closest('[hidden]'))continue;
      firstView.unobserve(target);
      revealed.add(target.id);
      revealInk(target);
    }
  },{root:reader});

  const sections=[];
  const front=$('front-scroll');
  const photoURL=id=>'assets/book/objects/'+num(id)+'.webp';
  // The black key keeps fine edges, threads and chains. Restore the opaque
  // interiors (dark materials and printed labels) in the same 600×400 viewBox.
  const objectOutlines={
    1:'M184 77L197 66L409 68L421 81L422 198L408 209L196 202L180 195Z M253 205L423 261L390 371L216 319Z',
    2:'M146 154Q175 86 210 61Q243 38 304 48L411 82L436 91L492 172Q489 245 460 319Q446 344 415 347L270 347Q170 330 153 293Z',
    3:'M105 138L273 29L497 171L479 251L329 385L321 316Z M148 97L294 39L348 99L193 165Z',
    4:'M185 40H419L423 367H182Z',
    5:'M196 162L219 110L259 105L391 99L438 170L374 229L252 224Z M195 115L242 94L269 174L222 194Z',
    6:'M191 54L407 51L414 358H191Z',
    7:'M192 166L441 196L430 338L155 302Z M267 116L277 91L316 83L343 97L349 136L319 161L284 156Z',
    8:'M93 206L210 111L370 285L250 392Z M255 121L281 81L321 59L369 87L410 175L309 213L277 182Z M173 135Q175 108 188 107Q200 105 216 72Q208 105 190 110Q178 113 175 135Z M183 106C194 -7 258 -35 227 124L230 125C268 -40 191 -9 181 106Z',
    9:'M204 66L397 65L412 355L191 356Z',
    10:'M129 123L266 86L322 308L182 341Z M340 85L526 142L491 262L304 205Z',
    11:'M319 166L361 125L429 189L387 232Z M175 214a31 31 0 1 0 62 0a31 31 0 1 0 -62 0 M242 235a32 32 0 1 0 64 0a32 32 0 1 0 -64 0 M315 234a32 32 0 1 0 64 0a32 32 0 1 0 -64 0',
    12:'M177 150L282 87L343 326L222 369Z M284 36Q316 26 352 36V155L374 165V331Q350 362 282 347L265 159L283 147Z',
    13:'M128 214L241 153L348 316L237 390Z M254 128Q257 100 277 89V68L273 64V55L283 48V35Q257 28 278 20Q331 6 354 21L353 43L342 48L353 55L353 65L346 75V89Q374 98 374 127L372 253Q371 276 332 287L254 169Z',
    14:'M182 156L317 142L330 359L185 370Z M312 57L378 45L430 247L419 268L398 275Z',
    15:'M139 280L194 160L373 219L333 343Z M128 126Q210 117 275 129Q298 134 321 129Q384 114 473 129V139L461 141Q452 196 426 196Q340 209 330 189L311 148Q299 132 282 148L263 186Q252 205 156 193Q139 188 134 140L128 137Z M134 211L155 194L157 195L140 213Z M459 215L442 189L439 192L456 216Z',
    16:'M191 257L285 207L457 289L370 358Z M242 114Q266 56 332 81L357 119L334 127L324 210L269 203L259 124Z'
  };
  // Exclude stray reflections on the tabletop.
  const detailBounds={
    1:'M165 48H425V211H303L423 259L435 267L399 384H179V242L166 199Z',
    5:'M70 0H482V400H70Z',
    7:'M156 0H450V348H151V200H156Z',
    14:'M158 0H450V277H350V380H158Z'
  };
  // Visible bounds of each cutout, including its tag and string, measured in
  // the 600 × 400 photo. Transparent margins vary independently on each side.
  const cutoutBounds={
    1:[180,66,425,373],  2:[71,42,495,352],   3:[103,26,500,389],  4:[179,36,426,382],
    5:[88,34,470,385],   6:[183,39,415,361],  7:[153,68,443,340],  8:[90,8,412,393],
    9:[188,60,414,360], 10:[127,55,527,344], 11:[171,6,432,382],  12:[176,29,377,371],
    13:[126,13,376,392],14:[180,43,433,374], 15:[127,39,474,345], 16:[185,73,459,360]
  };
  const cutoutTilts={1:9,4:-6,6:-8,9:7};
  const diagonal=([x0,y0,x1,y1])=>Math.hypot(x1-x0,y1-y0);
  let hoverBox,cursorY;
  function moveObject({clientY}) {
    if(!hoverBox||stack.inert)return;
    cursorY=clientY;
    const {area,x,halfH}=hoverBox;
    const y=Math.max(halfH,Math.min(area.height-halfH,clientY-area.top));
    $('hover-object').style.translate=x+'px '+y+'px';
  }
  function positionObject(event) {
    if(stack.inert||!matchMedia('(hover:hover) and (min-width:761px)').matches)return;
    const edge=stack.querySelector('.page-edge:hover');
    if(!edge)return;
    const {id}=edge.dataset;
    const photo=$('hover-photo'),overlay=$('hover-object');
    const [x0,y0,x1,y1]=cutoutBounds[id];
    const pad=3, frameWidth=x1-x0+2*pad, frameHeight=y1-y0+2*pad;
    const angle=cutoutTilts[id]||0;
    if(photo.getAttribute('href')!==photoURL(id)) {
      overlay.setAttribute('viewBox',[x0-pad,y0-pad,frameWidth,frameHeight].join(' '));
      overlay.style.setProperty('--tilt',angle+'deg');
      $('object-outline').setAttribute('d',objectOutlines[id]);
      $('detail-bounds').setAttribute('d',detailBounds[id]||'M0 0H600V400H0Z');
      photo.setAttribute('href',photoURL(id));
    }
    const column=edge.getBoundingClientRect(), area=stack.getBoundingClientRect();
    // Use the visible diagonal of 03 at its original size, excluding SVG padding.
    const reference=Math.min(column.width*2.6,area.height*.73,area.width)/600;
    const scale=reference*diagonal(cutoutBounds[3])/diagonal(cutoutBounds[id]);
    overlay.style.width=frameWidth*scale+'px';
    // Anchor X to the page, keeping tilted corners inside the stack.
    const radians=Math.abs(angle)*Math.PI/180, c=Math.cos(radians), s=Math.sin(radians);
    const halfW=(c*frameWidth+s*frameHeight)*scale/2;
    const halfH=(c*frameHeight+s*frameWidth)*scale/2;
    const center=column.left+column.width/2-area.left;
    const x=Math.max(halfW,Math.min(area.width-halfW,center));
    hoverBox={area,x,halfH};
    if(event.type==='mouseenter')moveObject(event);
    else if(cursorY!=null)moveObject({clientY:cursorY});
  }
  stack.addEventListener('mousemove',moveObject);
  stack.addEventListener('scroll',positionObject);
  window.addEventListener('resize',positionObject);
  const onCover=()=>document.body.classList.contains('on-cover');
  const chapterY=node=>node.getBoundingClientRect().top-reader.getBoundingClientRect().top+reader.scrollTop;
  function chapterLink(p,cls) {
    const link=el('a',cls);
    link.href='#person-'+p.id;
    link.dataset.id=p.id;
    link.onclick=e=>{
      if(e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;
      e.preventDefault();
      if(location.hash!==link.hash)history.pushState(null,'',link.hash);
      showChapter(p.id);
    };
    return link;
  }
  // Object labels stay the same in both reading modes.
  const objectLang=p=>/[가-힣]/.test(p.object)?'ko':'en';
  function preview(entry) {
    const {person:p,stories}=entry;
    const link=chapterLink(p,'page-edge');
    link.style.setProperty('--point',colors.pointColors[p.id]);
    link.setAttribute('aria-label',num(p.id)+' '+p.object);
    link.title=p.object;
    const crop=el('span','preview-crop');
    crop.append(el('span','preview-copy',stories.querySelector('.owner p').textContent));
    link.append(el('span','folio',num(p.id)),crop);
    return link;
  }
  function createIndex() {
    // Spread the same exposed pigments as the Map across the contents.
    // Group similar lights together, with the two neutral objects at the crest.
    const stops=[[8,0],[14,8],[9,17],[12,23],[4,26],[1,30],[10,42],
      [13,53],[15,61],[11,66],[3,76],[2,87],[6,93],[16,95],[5,98],[7,100]];
    const pigment=id=>{
      const {r,g,b}=colors.emitter(colors.pointColors[id]);
      return 'rgb('+[r,g,b].join(' ')+')';
    };
    const ink=stops.map(([id,x])=>pigment(id)+' '+x+'%');
    $('contents').style.setProperty('--spectrum',ink.join(','));
    // Keep each three-color gradient anchored to the current label.
    for(const [link,ids] of [[$('edition'),[9,8,13]],[$('book-map'),[10,3,7]]]) {
      link.style.setProperty('--link-ink','linear-gradient(90deg,'+ids.map(pigment).join(',')+')');
    }
    for(const entry of sections) {
      const p=entry.person;
      for(const index of [contents,$('cover-index')]) {
        const link=chapterLink(p);
        link.lang=objectLang(p);
        link.append(el('span','',num(p.id)),el('span','object-title',p.object));
        index.append(link);
        if(index===contents)entry.link=link;
      }
      entry.preview=preview(entry);
      entry.preview.addEventListener('mouseenter',positionObject);
      stack.append(entry.preview);
    }
    // Read across the upper pair first, then the lower pair. Keep the
    // copyright notice in About and the slips on the folded pages only.
    const sentences=description.split(/(?<=다\.) /);
    const inserts=[[1],[4],[2,[2,3,10]],[5,[5,4,9]]];
    inserts.forEach(([id,palette],i)=>{
      const slip=el('span','index-slip');
      slip.append(el('span','slip-copy',sentences[i]));
      slip.title='';
      if(palette) {
        slip.classList.add('tinted');
        slip.style.setProperty('--slip-colors',palette.map(pigment).join(','));
      }
      states.get(id).preview.append(slip);
    });
  }
  function slideOpen() {
    for(const animation of spread.getAnimations())animation.cancel();
    if(!reduceMotion.matches)spread.animate(
      [{transform:'translateX(-100%)'},{transform:'translateX(0)'}],
      {duration:610,easing:'cubic-bezier(.22,.72,.2,1)'});
  }
  function activate(entry) {
    document.title=entry.person.object+' — '+projectTitle;
    entry.link.setAttribute('aria-current','page');
    if(entry===state)return;
    if(!$('expect').hidden) closePanel();
    if(state) {
      state.node.hidden=true;
      state.link.removeAttribute('aria-current');
    }
    state=entry;
    state.node.hidden=false;
    const current=sections.indexOf(entry);
    $('next-pages').replaceChildren(...[1,2].map(n=>preview(sections[(current+n)%sections.length])));
    ({person,stories}=state);
    const pageNumber=num(person.id);
    $('current-page').firstElementChild.textContent=pageNumber;
    $('current-page').setAttribute('aria-label',pageNumber+' · 전체 페이지로 돌아가기');
    const point=colors.pointColors[person.id];
    document.body.style.setProperty('--point',point);
    document.body.style.setProperty('--ink',colors.ink(point));
    $('wish').value=state.draft;
    Object.assign($('expect-object'),{textContent:person.object,lang:objectLang(person)});
    review();
  }
  function createChapter(p) {
    const node=$('section-template').content.firstElementChild.cloneNode(true);
    node.id='chapter-'+p.id;
    node.hidden=true;
    const point=colors.pointColors[p.id];
    node.style.setProperty('--point',point);
    node.style.setProperty('--ink',colors.ink(point));
    Object.assign(node.querySelector('.page-photo'),{src:photoURL(p.id),alt:p.object});
    Object.assign(node.querySelector('.title'),{textContent:p.object,lang:objectLang(p)});
    node.querySelector('.subtitle').textContent=p.nameEn;
    const entry={
      person:p, node, stories:node.querySelector('.stories'),...window.chapterData(p),
      path:[{id:owner}], wish:'', draft:'', edits:new Map()
    };
    states.set(p.id,entry);
    sections.push(entry);
    $('sections').append(node);
    render(entry);
  }
  // Correct a story deep link after fonts load unless the reader moved on.
  function alignAfterFonts(target,offset=0) {
    if(document.fonts.status!=='loading')return;
    const start=reader.scrollTop;
    document.fonts.ready.then(()=>{
      if(state.node.contains(target)&&!onCover()&&reader.scrollTop===start)
        reader.scrollTop=chapterY(target)-offset;
    });
  }
  function showChapter(id) {
    const entry=states.get(Number(id));
    if(!entry)return;
    closePanel();
    const opening=spread.hidden||onCover()||entry!==state;
    place=null;
    document.body.classList.remove('on-cover');
    stack.inert=true;
    spread.hidden=false;
    activate(entry);
    reader.scrollTop=0;
    schedule();
    if(opening)slideOpen();
    entry.link.scrollIntoView({block:'nearest',behavior:motion()});
    reader.focus({preventScroll:true});
    progress();
  }
  function showIndex() {
    const returning=!spread.hidden||onCover();
    closePanel();
    document.body.classList.remove('on-cover');
    spread.hidden=true;
    stack.inert=false;
    place=null;
    document.title=projectTitle;
    if(state)state.link.removeAttribute('aria-current');
    if(returning&&state) {
      state.preview.focus({preventScroll:true});
      state.preview.scrollIntoView({block:'nearest',inline:'nearest'});
    }
  }
  function returnToIndex(){
    if(location.hash)history.pushState(null,'',location.pathname+location.search);
    showIndex();
  }
  function openCover(){
    const returning=!onCover();
    closePanel();
    highlightShared(false);
    document.body.classList.add('on-cover');
    document.title='Book — '+projectTitle;
    front.scrollTop=0;
    if(returning)$('begin').focus({preventScroll:true});
  }
  const hashId=()=>Number(location.hash.match(/^#person-(\d+)$/)?.[1]);
  const mapDialog=$('object-map');
  let mapView;
  function exitMap() {
    const url=new URL(location.href);
    url.searchParams.delete('reading');
    url.hash='';
    history.replaceState(null,'',url);
    mapView.hide();
    showIndex();
  }
  function openMap(chapter,id) {
    closePanel();
    mapView??=window.createObjectMap(sections,exitMap);
    document.title='Object Map — '+projectTitle;
    mapView.show(chapter,id);
  }
  function readStory(chapter,id) {
    const section=states.get(chapter);
    id=section?.aliases.get(id)??id;
    if (!section?.records.has(id)) return showIndex();
    showChapter(chapter);
    if (id===owner) return;
    if(!state.path.some(item=>item.id===id)){
      state.path.push({id});
      render();
    }
    const article=$('story-'+chapter+'-'+id);
    reader.scrollTop=chapterY(article)-80;
    alignAfterFonts(article,80);
    article.focus({preventScroll:true});
    progress();
  }
  function route(){
    const match=location.hash.match(/^#(map|story)-(\d+)-(owner|\d+)$/);
    const chapter=Number(match?.[2]), id=match?.[3]===owner?owner:Number(match?.[3]);
    if(location.hash==='#map-all'||location.hash==='#map')return openMap(0);
    if(match?.[1]==='map') {
      return openMap(states.has(chapter)?chapter:sections[0].person.id,id);
    }
    if(mapDialog.open)mapView.hide();
    if(match)readStory(chapter,id);
    else if(states.has(hashId()))showChapter(hashId());
    else if(location.hash==='#cover')openCover();
    else showIndex();
  }
  window.addEventListener('hashchange',route);
  $('begin').onclick=returnToIndex;
  $('project').onclick=returnToIndex;
  $('current-page').onclick=returnToIndex;
  // The standalone cover also leads to the full index.
  front.onscroll=()=>{ if(onCover()&&front.scrollTop>0) $('begin').click(); };
  // Only unvisited destinations can be underlined. Prefer ones with a
  // further branch, preserving spreadsheet order for equivalent choices.
  function continuations(shown,{meanings,records}) {
    const next=new Map();
    for(const [key,ids] of meanings) {
      const choices=ids.filter(id=>!shown.has(id));
      if(!choices.length) continue;
      const onward=choices.find(id=>records.get(id).marks.some(m=>
        m.key!==key && meanings.get(m.key).some(other=>other!==id&&!shown.has(other))));
      next.set(key,onward??choices[0]);
    }
    return next;
  }
  function jump(target,append=false) {
    if(!target) return;
    const top=target.getBoundingClientRect().top-reader.getBoundingClientRect().top+reader.scrollTop;
    const height=reader.clientHeight;
    let y=top-Math.min(95,height*.18);
    // Keep the reader's place if the new passage already fits on this leaf.
    if(append) y=Math.min(y,Math.max(reader.scrollTop,top+target.offsetHeight-height+100));
    reader.scrollTo({top:Math.max(0,y),behavior:motion()});
    target.focus({preventScroll:true});
  }
  function follow(next,key) {
    if(state.path.some(item=>item.id===next)) return;
    const item={id:next,via:key};
    state.path.push(item);
    const article=makeStory(item,stories.querySelectorAll('.source').length+1);
    stories.append(article);
    refresh();
    jump(article,true);
  }
  function sourceLabel(source) {
    const title=source.title?.trim();
    if(!title || /제목 (없음|생략)/.test(title)) {
      if(title?.includes(' — ')) return title.split(' — ').pop();
      if(/후기|자동 발췌/.test(title)) return '상품 후기';
      return source.scope;
    }
    return title;
  }
  function anonymousHandle(recordId) {
    // Permute record IDs across the 26³ handles so the same story keeps
    // its alias in both languages, regardless of the order it was opened.
    const n=(recordId*7919+4312)%(26**3);
    return '@'+String.fromCharCode(97+Math.floor(n/676),97+Math.floor(n/26)%26,97+n%26);
  }
  function maskedName(record) {
    const author=record.name||'';
    const name=author.replace(/^u\//,'').split(/\s*[·(（—/]/u)[0].trim();
    const id=name.replace(/^@/,'').split(/[\s*]/u)[0];
    if(!id || /^(?:익명|작성자|확인하지|\[deleted\]|RTR Member|eBay 인증|Creemaユーザー)/i.test(name)
       || author.includes('작성자 미확인')) return anonymousHandle(record.id);
    const chars=Array.from(id);
    const limit=/^[\x21-\x7e]+$/.test(id)?5:2;
    const visible=Math.min(limit,Math.max(1,chars.length-1));
    return '@'+chars.slice(0,visible).join('')+'\u2009***';
  }
  function sourceNotes(record,body,first,translatedTitle) {
    const notes=el('aside','notes');
    notes.setAttribute('aria-label','출처');
    record.sources.forEach((source,i)=>{
      const a=el('a','source');
      a.href=source.url;
      a.target='_blank';
      a.rel='noopener noreferrer';
      const label=translatedTitle||sourceLabel(source);
      const number='['+(first+i)+']';
      const ref=el('sup','note-ref');
      const link=el('a','',number);
      link.href=a.href;
      link.target=a.target;
      link.rel=a.rel;
      link.setAttribute('aria-label','각주 '+(first+i)+' · '+label);
      ref.append(link);
      body.append(ref);
      const symbol=el('span','note-mark',number);
      symbol.setAttribute('aria-hidden','true');
      const title=el('span','note-title',label);
      title.lang=label===source.title?source.language:'ko';
      const arrow=el('span','source-arrow','\u00a0↗');
      arrow.setAttribute('aria-hidden','true');
      title.append(arrow);
      if(record.narrative) {
        const note=record.narrative.notice;
        const credit=el('span','edition-note',note.includes('가상')?'편집·창작 포함':'자료 기반 재구성');
        credit.lang='ko';
        credit.title=note;
        title.append(credit);
      }
      a.append(symbol,title);
      notes.append(a);
    });
    return notes;
  }

  // Only share annotations when the printed text has the same language.
  const sentenceId=(record,start)=>(record.lang==='ko'?'ko':root.dataset.reading)+'-'+record.id+':'+start;

  // A transparent fill turns color emoji into silhouettes in clipped text.
  const emoji=/[\p{Emoji_Presentation}\uFE0F]/u;
  const graphemes=Intl.Segmenter && new Intl.Segmenter();
  function appendInk(parent,text) {
    if(!graphemes||!emoji.test(text))return parent.append(text);
    let start=0;
    for(const {segment,index} of graphemes.segment(text)) {
      if(!emoji.test(segment))continue;
      parent.append(text.slice(start,index),el('span','emoji',segment));
      start=index+segment.length;
    }
    parent.append(text.slice(start));
  }

  function makeStory(item,first,{records,person}=state) {
    const record=records.get(item.id);
    const view=window.readingText(record);
    const article=el('article','story');
    article.id='story-'+person.id+'-'+item.id;
    if(item.via)article.dataset.via=item.via;
    if(!revealed.has(article.id)) {
      article.classList.add('awaiting-ink');
      firstView.observe(article);
    }
    article.tabIndex=-1;
    const isOwner=record.id===owner;
    if(isOwner) article.classList.add('owner');
    article.setAttribute('aria-label',isOwner ? record.name : '참여자 '+num(record.number));
    const body=el('div','copy');
    body.lang=view.lang;
    if(!isOwner) {
      const byline=el('bdi','author masked');
      byline.append(el('span','',maskedName(record)));
      body.append(byline);
    }
    // Keep the three source ranges for links and comparison in one paragraph.
    const paragraph=el('p');
    body.append(paragraph);
    view.parts.forEach((text,section)=>{
      if(!text) return;
      if(paragraph.hasChildNodes()) paragraph.append(record.narrative?'\n\n':' ');
      const part=el('span',section===1?'imagined':'');
      const marks=view.marks.filter(m=>m.section===section).sort((a,b)=>a.start-b.start);
      const sentences=section===2?compare.sentences(text):[];
      // Make a single anchor even when an editorial keyword straddles sentences.
      // Split only the decoration inside that anchor. The source stays untouched.
      function appendText(parent,lo,hi) {
        if(lo>=hi) return;
        if(!sentences.length) return appendInk(parent,text.slice(lo,hi));
        for(const [a,b] of sentences) {
          const start=Math.max(lo,a),end=Math.min(hi,b);
          if(start>=end) continue;
          const fragment=el('span','experience');
          appendInk(fragment,text.slice(start,end));
          fragment.dataset.sentence=sentenceId(record,a);
          parent.append(fragment);
        }
      }
      let pos=0;
      for(const m of marks) {
        appendText(part,pos,m.start);
        const a=el('a','keyword');
        a.dataset.key=m.key;
        appendText(a,m.start,m.end);
        part.append(a);
        pos=m.end;
      }
      appendText(part,pos,text.length);
      paragraph.append(part);
    });
    article.append(body);
    if(record.sources.length) article.append(sourceNotes(record,body,first,view.title));
    return article;
  }

  function render(entry=state) {
    for(const pending of entry.stories.querySelectorAll('.awaiting-ink'))firstView.unobserve(pending);
    let first=1;
    entry.stories.replaceChildren(...entry.path.map(item=>{
      const article=makeStory(item,first,entry);
      first+=entry.records.get(item.id).sources.length;
      return article;
    }));
    refresh(entry);
  }
  function refresh(entry=state) {
    const {person,meanings,stories}=entry;
    const shown=new Set(entry.path.map(item=>item.id));
    const next=continuations(shown,entry);
    // Owner overlap is independent of whether a link still has destinations.
    for(const a of stories.querySelectorAll('.keyword')) {
      const key=a.dataset.key;
      a.classList.toggle('shared',meanings.get(key).includes(owner));
      if(next.has(key)) {
        const id=next.get(key);
        a.href='#story-'+person.id+'-'+id;
        a.onclick=e=>{
          if(e.metaKey||e.ctrlKey||e.shiftKey||e.altKey) return;
          e.preventDefault();
          follow(id,key);
        };
      } else {
        a.removeAttribute('href');
        a.onclick=null;
      }
    }
    if(entry!==state) {
      if(entry.wish) review(entry);
      return;
    }
    review();
    schedule();
  }
  // The same switch applies to stories appended later and to both languages.
  const highlight=$('highlight');
  function highlightShared(active) {
    highlight.setAttribute('aria-pressed',active);
    reader.classList.toggle('marking',active);
  }
  highlight.onclick=()=>{
    highlightShared(!reader.classList.contains('marking'));
  };

  const controls=[
    ['weight','Type Weight','글자 굵기',200,900,50,400,''],
    ['size','Type Size','글자 크기',9,34,.1,null,'px'],
    ['tracking','Letter Spacing','자간',-.07,.14,.001,-.02,'em'],
    ['leading','Line Spacing','행간',1.25,2.5,.05,1.8,''],
    ['margin','Margin','지면 여백',2,24,1,5,'%']
  ];
  const presets={leading:[2.2,1.8,1.4],margin:[13,5,2]};
  const root=document.documentElement;
  const languages=document.querySelectorAll('button.reading-language');
  function setLanguage(mode) {
    root.dataset.reading=mode;
    // The map opens independently and inherits this tab's reading language.
    const mapURL=new URL('#map-all',location.href);
    if(mode==='original')mapURL.searchParams.set('reading',mode);
    else mapURL.searchParams.delete('reading');
    for(const id of ['open-map','return','book-map'])$(id).href=mapURL.href;
    for(const button of languages) {
      const label=button.firstElementChild||button;
      label.textContent=mode==='ko'?'Original':'KR';
      button.setAttribute('aria-label',mode==='ko'?'Original · 원문으로 전환':'KR · 한국어로 전환');
    }
  }
  setLanguage(location.hash.startsWith('#map')&&new URLSearchParams(location.search).get('reading')==='original'?'original':'ko');
  // Keep the same passage in view when the index changes width,
  // the viewport rotates, or translated passages replace the current text.
  function rememberPlace(entry,line) {
    const start=entry.node.getBoundingClientRect().top;
    const anchor=start>=line-1?entry.node:
      [...entry.node.querySelectorAll('.opening,.story')].find(n=>n.getBoundingClientRect().bottom>line)||entry.node;
    const {top,height}=anchor.getBoundingClientRect();
    const fraction=anchor===entry.node||top>line?0:Math.min(1,(line-top)/height);
    return {anchor,fraction,y:top+fraction*height,width:reader.clientWidth};
  }
  function restorePlace() {
    const {anchor,fraction,y}=place;
    const current=anchor.id?$(anchor.id):anchor;
    if(!current?.isConnected)return;
    const rect=current.getBoundingClientRect();
    reader.scrollTop+=rect.top+fraction*rect.height-y;
  }
  for(const button of languages) button.onclick=()=>{
    progress();
    setLanguage(root.dataset.reading==='ko'?'original':'ko');
    for(const entry of sections) if(entry.path.length>1) render(entry);
    if(!onCover()&&place) restorePlace();
    progress();
    mapView?.changeLanguage();
  };
  const baseSize=()=>parseFloat(getComputedStyle(root).fontSize)*
    (matchMedia('(max-width:736px)').matches?1.6:.95);
  function setControl(id,value) {
    const field=$(id), [, , , , , ,initial,unit]=controls.find(c=>c[0]===id);
    const automatic=id==='size' && value==null;
    field.value=automatic?baseSize():(value??initial);
    const v=field.valueAsNumber;
    if (automatic) root.style.removeProperty('--size');
    else root.style.setProperty('--'+id,v+unit);
    field.dataset.auto=String(automatic);
    $(id+'-value').value=(automatic?Number(baseSize().toFixed(4)):v)+unit;
    if(id==='weight'){
      // MapoGoldenPier ships in one weight. Retain the original face at 400.
      document.body.classList.toggle('variable',v!==400);
      $('font-note').textContent=v===400?'':'Noto Serif KR · 가변 굵기';
    }
    if(presets[id]) [...$(id+'-options').children].forEach((option,i)=>{
      option.setAttribute('aria-pressed',presets[id][i]===v);
    });
    schedule();
  }
  // These controls belong exclusively to the landing cover.
  for(const [id,en,ko,min,max,step] of controls) {
    const row=el('label','control');
    row.append(el('span','axis',en));
    const field=el('input');
    Object.assign(field,{type:'range',id,min,max,step});
    field.setAttribute('aria-label',ko);
    field.oninput=()=>setControl(id,field.valueAsNumber);
    const output=el('output');
    output.id=id+'-value';
    output.htmlFor=id;
    row.append(output,el('span','sample','Aa'),field,el('span','sample','Aa'));
    if(presets[id]) {
      const group=$(id+'-options');
      for(const v of presets[id]) {
        const b=el('button');
        b.setAttribute('aria-label',ko+' '+v);
        b.title=ko+' '+v;
        b.onclick=()=>setControl(id,v);
        group.append(b);
      }
      group.after(row);
    } else $('sliders').append(row);
  }
  function paperColor(name) {
    document.body.dataset.paper=name;
    for (const b of document.querySelectorAll('.palette button')) b.setAttribute('aria-pressed',b.dataset.paper===name);
  }
  for(const b of document.querySelectorAll('.palette button')) b.onclick=()=>paperColor(b.dataset.paper);
  function resetType() {
    for (const [id] of controls) setControl(id,null);
    paperColor('white');
  }
  $('reset-type').onclick=resetType;
  window.addEventListener('resize',()=>{if($('size').dataset.auto==='true') setControl('size',null);});

  const volume=$('volume');
  function resizeBook(w,h){
    const width=Math.min(innerWidth-24,Math.max(285,w));
    const height=Math.min(innerHeight-40,Math.max(300,h));
    volume.style.setProperty('--width',width+'px');
    volume.style.setProperty('--height',height+'px');
    $('resize').textContent=Math.round(volume.clientWidth)+' × '+Math.round(volume.clientHeight)+' ↘';
  }
  for(const b of $('formats').children) b.onclick=()=>{
    document.body.dataset.format=b.dataset.format;
    for(const other of $('formats').children)other.setAttribute('aria-pressed',other===b);
    if(b.dataset.format==='custom') resizeBook(volume.clientWidth,volume.clientHeight);
  };
  let start;
  $('resize').onpointerdown=e=>{
    start=[e.clientX,e.clientY,volume.clientWidth,volume.clientHeight];
    $('resize').setPointerCapture(e.pointerId);
  };
  $('resize').onpointermove=e=>{
    if(!$('resize').hasPointerCapture(e.pointerId))return;
    const [x,y,w,h]=start;
    resizeBook(w+2*(e.clientX-x),h+2*(e.clientY-y));
  };
  $('resize').onkeydown=e=>{
    const [dx,dy]=({ArrowUp:[0,-12],ArrowDown:[0,12],ArrowLeft:[-12,0],ArrowRight:[12,0]})[e.key]||[];
    if(dx==null)return;
    e.preventDefault();
    resizeBook(volume.clientWidth+dx,volume.clientHeight+dy);
  };
  window.addEventListener('resize',()=>{if(document.body.dataset.format==='custom')resizeBook(volume.clientWidth,volume.clientHeight);});
  // Both introductions use the workshop's original copy.
  const description=$('about').querySelector('p').textContent;
  for(const paragraph of description.split(/ (?=참여자들은 |이러한 과정을 )/)) {
    $('about-copy').append(el('p','',paragraph));
  }
  const panels=[['type','settings'],['strike','expect'],['info','about'],
    ['book-about','workshop','about-copy'],['book-howto','workshop','howto-copy']];
  function closePanel() {
    for(const [button,panel] of panels) {
      $(panel).hidden=true;
      $(button).setAttribute('aria-expanded','false');
    }
  }
  for (const [button,panel,copy] of panels) {
    $(button).onclick=()=>{
      const open=$(button).getAttribute('aria-expanded')!=='true';
      closePanel();
      if(!open) return;
      if(copy) {
        $(panel).setAttribute('aria-labelledby',button);
        for(const block of $(panel).querySelectorAll('.workshop-copy'))block.hidden=block.id!==copy;
      }
      $(panel).hidden=false;
      if(panel==='workshop')$(panel).scrollTop=0;
      $(button).setAttribute('aria-expanded','true');
      $(panel).querySelector('[data-close]').onclick=()=>{ closePanel(); $(button).focus(); };
      if(panel==='expect') {
        review(); $('wish').focus();
      }
      else if(panel==='settings') $('size').focus();
      else $(panel).querySelector('button').focus();
    };
  }
  document.addEventListener('pointerdown',e=>{
    if(!e.target.closest('.panel,#strike,#type,#info,.index-info,#book-links')) closePanel();
  });
  document.addEventListener('keydown',e=>{
    if(mapDialog.open)return;
    if(e.key==='Escape'){
      const active=panels.find(([button])=>$(button).getAttribute('aria-expanded')==='true');
      if (active) { closePanel(); $(active[0]).focus(); }
      else if(reader.classList.contains('marking'))highlightShared(false);
      else if(!spread.hidden||onCover())returnToIndex();
    }
  });

  function review(entry=state) {
    const {records,stories}=entry;
    const applied=!!entry.wish;
    if(entry===state) {
      $('strike').setAttribute('aria-pressed',applied);
      $('clear').disabled=!applied&&!state.draft;
      $('apply').disabled=!state.draft.trim();
      $('review').replaceChildren();
    }
    let total=0;
    const marked=new Set();
    if(applied) for(const item of entry.path) {
      const record=records.get(item.id);
      const {number}=record;
      const text=window.readingText(record).parts[2];
      if (!text) continue;
      for(const [a,b] of compare.sentences(text)) {
        const line=text.slice(a,b), id=sentenceId(record,a);
        if(!/[\p{L}\p{N}]/u.test(line)) continue;
        total++;
        const predicted=!!compare.reason(entry.wish,line);
        if (entry.edits.get(id)??predicted) marked.add(id);
        if (entry!==state||$('expect').hidden) continue;
        const row=el('label','judgment');
        const box=el('input');
        box.type='checkbox';
        box.checked=marked.has(id);
        box.onchange=()=>{
          entry.edits.set(id,box.checked);
          if (box.checked) marked.add(id);
          else marked.delete(id);
          updateMarks();
        };
        row.append(box,el('span','',num(number)+'  '+line));
        $('review').append(row);
      }
    }
    function updateMarks() {
      const count=marked.size;
      for(const span of stories.querySelectorAll('.experience')) span.classList.toggle('crossed',marked.has(span.dataset.sentence));
      if(entry!==state)return;
      $('explain').textContent=!applied?'현재 지면의 실제 경험에서 기대와 반대되는 표현을 찾습니다. 문장별로 직접 수정할 수 있습니다.':
        !total?'현재 지면에는 비교할 경험 문장이 없습니다.':
        (count?'경험 '+total+'문장 중 '+count+'문장에 취소선을 표시했습니다.':'현재 표시된 취소선이 없습니다.')+' 체크한 문장에만 선이 그어집니다.';
    }
    updateMarks();
  }
  $('wish').oninput=()=>{
    state.draft=$('wish').value;
    $('apply').disabled=!state.draft.trim();
    $('clear').disabled=!state.wish&&!state.draft;
  };
  $('compare').onsubmit=e=>{
    e.preventDefault();
    state.wish=state.draft.trim();
    state.edits.clear();
    review();
    const list=$('review');
    [...list.children].filter(row=>row.querySelector('input').checked).reverse().forEach(row=>list.prepend(row));
    $('expect').scrollTop=0;
  };
  $('clear').onclick=()=>{
    state.wish=state.draft=$('wish').value='';
    state.edits.clear();
    review();
  };
  $('wish').onkeydown=e=>{
    if(e.key==='Enter'&&!e.isComposing&&!e.shiftKey&&state.draft.trim()) {
      e.preventDefault();$('compare').requestSubmit();
    }
  };

  // One light per visible line fragment. Measure only after typesetting
  // changes, never on each scroll event or frame of the pulse.
  function paintKeywords() {
    if(!stories || !reader.clientHeight)return;
    for(const article of stories.children) {
      const origin=article.getBoundingClientRect();
      const rays=[];
      for(const link of article.querySelectorAll('.keyword[href]')) {
        for(const rect of link.getClientRects()) {
          if(!rect.width)continue;
          const x=rect.left-origin.left, y=rect.top-origin.top-1;
          rays.push(`var(--ray) calc(${x}px - var(--falloff)) ${y}px /
            calc(${rect.width}px + 2 * var(--falloff)) ${rect.height+2}px no-repeat`);
        }
      }
      article.style.setProperty('--rays',rays.join(','));
    }
  }
  function schedule() {
    cancelAnimationFrame(frame);
    frame=requestAnimationFrame(()=>{progress();paintKeywords()});
  }
  function progress() {
    if(onCover()||!reader.clientHeight||!state)return;
    if(place&&reader.clientWidth!==place.width)restorePlace();
    place=rememberPlace(state,reader.getBoundingClientRect().top);
  }
  reader.addEventListener('scroll',progress,{passive:true});
  new ResizeObserver(schedule).observe($('sections'));
  window.addEventListener('resize',schedule);
  document.fonts.addEventListener('loadingdone',schedule);
  people.forEach(createChapter);
  createIndex();
  // The drawer ends on a page edge, even when the preview count changes.
  new ResizeObserver(([edge])=>{
    const width=edge.target.getBoundingClientRect().width;
    if(width) $('workshop').style.setProperty('--about-width',Math.max(1,Math.round(370/width))*width+'px');
  }).observe(stack.firstElementChild);
  resetType();
  reader.scrollTop=0;
  progress();
  new ResizeObserver(schedule).observe(reader);
  route();
  document.addEventListener('wheel',e=>{
    if(mapDialog.open||e.ctrlKey||e.target.closest('#reader,#front-scroll,#chapters,.panel,input,textarea')) return;
    const dy=e.deltaY*(e.deltaMode===1?16:1);
    if(!onCover()&&spread.hidden) {
      if(!e.deltaX&&stack.scrollWidth>stack.clientWidth)stack.scrollBy({left:dy});
      return;
    }
    (onCover()?front:reader).scrollBy({top:dy,behavior:'instant'});
  },{passive:true});
  stack.addEventListener('keydown',e=>{
    if(e.metaKey||e.ctrlKey||e.altKey)return;
    const link=e.target.closest('.page-edge');
    if(!link)return;
    const next={ArrowLeft:link.previousElementSibling,ArrowRight:link.nextElementSibling,
      Home:stack.firstElementChild,End:stack.lastElementChild}[e.key];
    if(!next)return;
    e.preventDefault();
    next.focus({preventScroll:true});
    next.scrollIntoView({block:'nearest',inline:'nearest',behavior:motion()});
  });
  document.addEventListener('keydown',e=>{
    if(mapDialog.open||e.target.closest('button,input,textarea,select,#reader,#front-scroll,#chapters,.panel')||e.metaKey||e.ctrlKey||e.altKey)return;
    const step=(onCover()?front:reader).clientHeight*.9;
    const delta=({ArrowUp:-44,ArrowDown:44,PageDown:step,PageUp:-step,' ':step})[e.key];
    if(delta){e.preventDefault();(onCover()?front:reader).scrollBy({top:delta,behavior:motion()});}
  });
})();
