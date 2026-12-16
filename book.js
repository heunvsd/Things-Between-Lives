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
  const people = window.WORKSHOP_PARTICIPANTS;
  const colors = window.SiteColors;
  const compare = window.BookExperience;
  const reader = $('reader');
  const sheets = $('sheets');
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
  const onCover=()=>document.body.classList.contains('on-cover');
  const chapterY=node=>node.getBoundingClientRect().top-reader.getBoundingClientRect().top+reader.scrollTop;
  // The numbered edges travel with the sheet. Only the nearest ones remain
  // on screen once the page is open.
  function arrangePages(entry) {
    const index=sections.indexOf(entry);
    const pages=[];
    for(let offset=1;offset<=9;offset++) {
      const page=sections[(index+offset)%sections.length];
      const p=page.person;
      const edge=el('div','page-edge');
      edge.style.setProperty('--point',colors.pointColors[p.id]);
      const preview=el('div');
      preview.setAttribute('aria-hidden','true');
      preview.append(el('span','folio',num(p.id)),
        el('span','preview-copy',page.stories.querySelector('.owner p').textContent));
      edge.append(preview);
      if(offset<=2) {
        const link=el('a');
        link.href=page.photoLink.href;
        link.onclick=page.photoLink.onclick;
        link.setAttribute('aria-label',num(p.id)+' '+p.objectEn);
        link.title=p.objectEn;
        edge.append(link);
      }
      pages.push(edge);
    }
    stack.replaceChildren(...pages);
  }
  function slideOpen() {
    for(const sheet of [reader,stack]) {
      for(const animation of sheet.getAnimations()) animation.cancel();
      if(reduceMotion.matches)continue;
      const distance=sheet===reader?'100%':'var(--opened)';
      sheet.animate([{transform:'translateX(calc(-1 * '+distance+'))'},{transform:'translateX(0)'}],
        {duration:610,easing:'cubic-bezier(.22,.72,.2,1)'});
    }
  }
  function activate(entry) {
    document.title=entry.person.objectEn+' — Things Between Lives';
    if(entry===state) return;
    if(!$('expect').hidden) closePanel();
    if(state)state.node.hidden=true;
    state=entry;
    state.node.hidden=false;
    arrangePages(entry);
    ({person,stories}=state);
    const point=colors.pointColors[person.id];
    document.body.style.setProperty('--point',point);
    document.body.style.setProperty('--ink',colors.ink(point));
    $('wish').value=state.draft;
    $('expect-object').textContent=person.objectEn;
    for (const a of $('chapters').children) {
      if (+a.dataset.id===person.id) a.setAttribute('aria-current','page');
      else a.removeAttribute('aria-current');
    }
    review();
  }
  function createChapter(p) {
    const node=$('section-template').content.firstElementChild.cloneNode(true);
    node.id='chapter-'+p.id;
    node.hidden=true;
    const point=colors.pointColors[p.id];
    node.style.setProperty('--point',point);
    node.style.setProperty('--ink',colors.ink(point));
    node.querySelector('.folio').textContent=num(p.id);
    node.querySelector('.page-photo').src=photoURL(p.id);
    node.querySelector('.title').textContent=p.objectEn;
    node.querySelector('.subtitle').textContent=p.nameEn;
    const photoLink=createPhotoLink(p);
    const entry={
      person:p, node, photoLink, stories:node.querySelector('.stories'),...window.chapterData(p),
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
    if(compact.matches)setGallery(false);
    closePanel();
    const fromCover=onCover();
    const changed=state!==entry;
    place=null;
    document.body.classList.remove('on-cover');
    activate(entry);
    reader.scrollTop=0;
    if(fromCover||changed)slideOpen();
    revealPhoto(entry,fromCover?'instant':motion());
    reader.focus({preventScroll:true});
    progress();
  }
  function openCover(){
    const returning=!onCover();
    closePanel();
    highlightShared(false);
    document.body.classList.add('on-cover');
    document.title='Book — Things Between Lives';
    front.scrollTop=0;
    if(returning)$('begin').focus({preventScroll:true});
  }
  function returnToCover(){
    if(location.hash)history.pushState(null,'',location.pathname+location.search);
    openCover();
  }
  const gallery=$('chapters');
  const compact=matchMedia('(max-width:760px)');
  // One full name per loop, at a constant speed even when fonts or widths change.
  const captionSizes=new ResizeObserver(entries=>{
    const windows=new Set(entries.map(({target})=>target.closest('.caption-window')));
    for(const slot of windows) {
      const track=slot.firstElementChild, word=track.firstElementChild;
      const step=word.getBoundingClientRect().width;
      if(!step||!slot.clientWidth) continue;
      const count=Math.ceil(slot.clientWidth/step)+1;
      while(track.childElementCount>count) track.lastElementChild.remove();
      while(track.childElementCount<count) {
        const repeat=word.cloneNode(true);
        repeat.setAttribute('aria-hidden','true');
        track.append(repeat);
      }
      track.style.setProperty('--shift',-step+'px');
      track.style.setProperty('--duration',step/22+'s');
    }
  });
  function createPhotoLink(p) {
    const a=el('a');
    a.href='#person-'+p.id;
    a.dataset.id=p.id;
    const point=colors.pointColors[p.id];
    a.style.setProperty('--swatch',point);
    a.style.setProperty('--caption-ink',colors.ink(point));
    const label=el('span','object-title');
    label.lang='en';
    const slot=el('span','caption-window'), track=el('span','caption-track');
    const word=el('span','',p.objectEn);
    track.append(word);
    slot.append(track);
    label.append(slot);
    captionSizes.observe(slot);
    captionSizes.observe(word);
    const image=el('img','object-photo');
    Object.assign(image,{width:1680,height:1120,loading:'lazy',decoding:'async',alt:p.object,src:photoURL(p.id)});
    a.append(label,image);
    a.onclick=e=>{
      if(e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;
      e.preventDefault();
      if(location.hash!==a.hash) history.pushState(null,'',a.hash);
      showChapter(p.id);
    };
    gallery.append(a);
    const link=el('a');
    link.href=a.hash;
    link.lang='en';
    link.append(el('span','',num(p.id)),el('span','object-title',p.objectEn));
    link.onclick=a.onclick;
    $('cover-index').append(link);
    return a;
  }
  function revealPhoto(entry,behavior) {
    if(gallery.hidden||onCover())return;
    const photo=entry.photoLink.getBoundingClientRect();
    const box=gallery.getBoundingClientRect();
    if(photo.top<box.top-1||photo.bottom>box.bottom+1) {
      gallery.scrollBy({top:photo.top-box.top,behavior});
    }
  }
  function setGallery(open) {
    const toggle=$('toggle-gallery');
    gallery.hidden=!open;
    toggle.setAttribute('aria-expanded',open);
    toggle.textContent=open?'Collapse':compact.matches?'Objects':'Expand';
    $('book-view').classList.toggle('collapsed',!open);
    sheets.inert=open&&compact.matches;
    if(open&&state)revealPhoto(state,'instant');
  }
  setGallery(!compact.matches);
  compact.addEventListener('change',()=>setGallery(!compact.matches));
  $('toggle-gallery').onclick=()=>{ setGallery(gallery.hidden); progress(); };
  const hashId=()=>Number(location.hash.match(/^#person-(\d+)$/)?.[1]);
  const mapDialog=$('object-map');
  let mapView, beforeMap='';
  function exitMap(target) {
    const url=target ? '#story-'+target.chapter+'-'+target.id : beforeMap;
    history.replaceState(null,'',url||location.pathname+location.search);
    mapView.hide();
    if(target) readStory(target.chapter,target.id);
  }
  function openMap(chapter,id) {
    closePanel();
    // The map takes each owner's photograph from its Book element.
    mapView??=window.createObjectMap(sections.map(entry=>({...entry,node:entry.photoLink})),exitMap);
    mapView.show(chapter,id);
  }
  function readStory(chapter,id) {
    const section=states.get(chapter);
    id=section?.aliases.get(id)??id;
    if (!section?.records.has(id)) return openCover();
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
    if(mapDialog.open) {mapView.hide();if(location.hash===beforeMap)return;}
    if(match)readStory(chapter,id);
    else if(states.has(hashId()))showChapter(hashId());
    else openCover();
  }
  window.addEventListener('hashchange',route);
  for(const id of ['open-map','return','book-map']) $(id).onclick=e=>{
    if(e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;
    e.preventDefault();
    beforeMap=location.hash;
    history.pushState(null,'',$(id).hash);
    openMap(0);
  };
  $('begin').onclick=()=>$('cover-index').firstElementChild.click();
  $('back-cover').onclick=returnToCover;
  // Scrolling beyond the landing cover still enters the first story.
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
        if(!sentences.length) return parent.append(text.slice(lo,hi));
        for(const [a,b] of sentences) {
          const start=Math.max(lo,a),end=Math.min(hi,b);
          if(start>=end) continue;
          const fragment=el('span','experience',text.slice(start,end));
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
    if(compact.matches)setGallery(false);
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
  const editions=document.querySelectorAll('#edition button');
  function setLanguage(mode) {
    root.dataset.reading=mode;
    for(const button of editions)button.setAttribute('aria-pressed',button.dataset.edition===mode);
    for(const button of languages) {
      button.textContent=mode==='ko'?'Original':'KR';
      button.setAttribute('aria-label',mode==='ko'?'Original · 원문으로 전환':'KR · 한국어로 전환');
    }
  }
  let initial='original';
  try {
    const saved=localStorage.getItem('tbl-edition');
    if(saved==='ko')initial=saved;
  } catch {}
  setLanguage(initial);
  // Keep the same passage in view when the photo column changes width,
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
  for(const button of [...languages,...editions]) button.onclick=()=>{
    const next=button.dataset.edition || (root.dataset.reading==='ko'?'original':'ko');
    if(next===root.dataset.reading)return;
    progress();
    setLanguage(next);
    try { localStorage.setItem('tbl-edition',next); } catch {}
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
  const panels=[['type','settings'],['strike','expect'],['info','about']];
  function closePanel() {
    for(const [button,panel] of panels) {
      $(panel).hidden=true;
      $(button).setAttribute('aria-expanded','false');
    }
  }
  for (const [button,panel] of panels) {
    $(button).onclick=()=>{
      const open=$(panel).hidden;
      closePanel();
      if(!open) return;
      $(panel).hidden=false;
      $(button).setAttribute('aria-expanded','true');
      if(panel==='expect') {
        if(compact.matches)setGallery(false);
        review(); $('wish').focus();
      }
      else if(panel==='settings') $('size').focus();
      else $(panel).querySelector('button').focus();
    };
    $(panel).querySelector('[data-close]').onclick=()=>{ closePanel(); $(button).focus(); };
  }
  document.addEventListener('pointerdown',e=>{
    if(!e.target.closest('.panel,#strike,#type,#info')) closePanel();
  });
  document.addEventListener('keydown',e=>{
    if(mapDialog.open)return;
    if(e.key==='Escape'){
      const active=panels.find(([,panel])=>!$(panel).hidden);
      if (active) { closePanel(); $(active[0]).focus(); }
      else if(compact.matches&&!gallery.hidden) setGallery(false);
      else highlightShared(false);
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

  function schedule() {
    cancelAnimationFrame(frame);
    frame=requestAnimationFrame(progress);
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
  activate(sections[0]);
  resetType();
  reader.scrollTop=0;
  progress();
  new ResizeObserver(schedule).observe(reader);
  route();
  document.addEventListener('wheel',e=>{
    if(mapDialog.open||e.ctrlKey||e.target.closest('#reader,#front-scroll,#chapters,.panel,input,textarea')) return;
    (onCover()?front:reader).scrollBy({top:e.deltaY*(e.deltaMode===1?16:1),behavior:'instant'});
  },{passive:true});
  document.addEventListener('keydown',e=>{
    if(mapDialog.open||e.target.closest('button,input,textarea,select,#reader,#front-scroll,#chapters,.panel')||e.metaKey||e.ctrlKey||e.altKey)return;
    const step=(onCover()?front:reader).clientHeight*.9;
    const delta=({ArrowUp:-44,ArrowDown:44,PageDown:step,PageUp:-step,' ':step})[e.key];
    if(delta){e.preventDefault();(onCover()?front:reader).scrollBy({top:delta,behavior:motion()});}
  });
})();
