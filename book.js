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
  const states = new Map(), owner = 'owner';
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const motion = () => reduceMotion.matches ? 'instant' : 'smooth';
  let person, stories, state, occurrences = [], selectedIndex = 0;
  let noticeTimer, frame;

  function announce(message) {
    clearTimeout(noticeTimer);
    $('status').textContent = message;
    noticeTimer = setTimeout(() => { $('status').textContent = ''; }, 3200);
  }

  const sections=[];
  const stack=$('page-stack');
  const photoURL=id=>'assets/book/objects/'+num(id)+'.webp';
  const onCover=()=>document.body.classList.contains('on-cover');
  const menu=$('toc');
  const chapterY=node=>node.getBoundingClientRect().top-reader.getBoundingClientRect().top+reader.scrollTop;
  function activate(entry) {
    document.title=entry.person.object+' — Things Between Lives';
    if(entry===state) return;
    if(!$('expect').hidden) closePanel();
    state=entry;
    ({person,stories}=state);
    occurrences=[];
    selectedIndex=0;
    const point=colors.pointColors[person.id];
    document.body.style.setProperty('--point',point);
    document.body.style.setProperty('--ink',colors.ink(point));
    $('wish').value=state.draft;
    for (const a of $('chapters').children) {
      if (+a.dataset.id===person.id) a.setAttribute('aria-current','page');
      else a.removeAttribute('aria-current');
    }
    refresh();
  }
  function createChapter(p) {
    const node=$('section-template').content.firstElementChild.cloneNode(true);
    node.id='chapter-'+p.id;
    const point=colors.pointColors[p.id];
    node.style.setProperty('--point',point);
    node.style.setProperty('--ink',colors.ink(point));
    const title=node.querySelector('.title');
    for (const word of p.object.split(' ')) {
      if (title.hasChildNodes()) title.append(' ');
      if (/^[A-Za-z]/.test(word)) {
        const english=el('i','',word);
        english.lang='en';
        title.append(english);
      } else title.append(el('span','oblique',word));
    }
    node.querySelector('.subtitle').textContent=p.nameEn;
    const image=node.querySelector('.object-photo');
    image.src=photoURL(p.id);
    image.alt=p.object;
    const entry={
      person:p, node, stories:node.querySelector('.stories'),...window.chapterData(p),
      path:[{id:owner}], wish:'', draft:'', edits:new Map(),
      all:false,savedOffset:0
    };
    states.set(p.id,entry);
    sections.push(entry);
    $('sections').append(node);
    // A partly visible chapter can also receive a link click.
    node.addEventListener('click',()=>activate(entry),true);
    state=entry;
    ({person,stories}=state);
    render();
  }
  function showChapter(id) {
    const entry=states.get(Number(id));
    if(!entry)return;
    menu.close();
    closePanel();
    const opening=onCover();
    document.body.classList.remove('on-cover');
    activate(entry);
    reader.scrollTop=chapterY(entry.node);
    if(opening&&!reduceMotion.matches) {
      const edge=stack.querySelector('[href="#person-'+entry.person.id+'"]').getBoundingClientRect();
      const from=edge.left+edge.width/2;
      const shift=from>=stack.getBoundingClientRect().left && from<=innerWidth ? from-innerWidth/2 : 0;
      const inset=Math.max(0,(volume.clientWidth-edge.width)/2);
      volume.animate([
        {translate:shift+'px 0',clipPath:'inset(0 '+inset+'px)',opacity:.7},
        {translate:'0 0',clipPath:'inset(0 0)',opacity:1}
      ],{duration:380,easing:'cubic-bezier(.18,.7,.25,1)'});
    }
    reader.focus({preventScroll:true});
    progress();
  }
  function openCover(){
    menu.close();
    closePanel();
    setPen(false);
    document.body.classList.add('on-cover');
    document.title='Book — Things Between Lives';
    updateTurns();
  }
  function returnToCover(){
    if(location.hash)history.pushState(null,'',location.pathname+location.search);
    openCover();
    const page=stack.querySelector('[href="#person-'+person.id+'"]');
    page.focus({preventScroll:true});
    page.scrollIntoView({block:'nearest',inline:'nearest'});
  }
  function updateTurns(){
    const pitch=stack.firstElementChild.getBoundingClientRect().width;
    const right=stack.scrollLeft+stack.clientWidth;
    const left=stack.scrollLeft;
    for(const [i,page] of [...stack.children].entries()){
      const center=(i+.5)*pitch;
      page.classList.toggle('off-stage',center>right || center<left);
      page.classList.toggle('turn-in',center+pitch*1.5>right+1);
    }
    $('stack-prev').disabled=stack.scrollLeft<1;
    $('stack-next').disabled=stack.scrollLeft+stack.clientWidth>=stack.scrollWidth-1;
  }
  function turn(direction){
    const pitch=stack.firstElementChild.getBoundingClientRect().width;
    const count=Math.max(1,Math.round(stack.clientWidth/pitch)-1);
    stack.scrollBy({left:direction*count*pitch,behavior:motion()});
  }
  $('stack-prev').onclick=()=>turn(-1);
  $('stack-next').onclick=()=>turn(1);
  stack.addEventListener('scroll',updateTurns,{passive:true});
  new ResizeObserver(updateTurns).observe(stack);
  stack.addEventListener('wheel',e=>{
    if(e.ctrlKey||Math.abs(e.deltaX)>=Math.abs(e.deltaY))return;
    e.preventDefault();
    stack.scrollLeft+=e.deltaY*(e.deltaMode===1?16:1);
  },{passive:false});
  for(const p of people){
    const a=el('a');
    a.href='#person-'+p.id;
    a.dataset.id=p.id;
    a.style.setProperty('--swatch',colors.pointColors[p.id]);
    a.append(el('span','chapter-no',num(p.id)+'.'),el('span','',p.object));
    a.onclick=e=>{
      if(e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;
      e.preventDefault();
      if(location.hash!==a.hash) history.pushState(null,'',a.hash);
      showChapter(p.id);
    };
    $('chapters').append(a);
    const link=el('a');
    link.href=a.hash;
    link.append(el('span','',num(p.id)),el('span','',p.object));
    link.onclick=a.onclick;
    $('cover-index').append(link);

    const page=el('a','page-preview');
    page.href=a.hash;
    page.setAttribute('aria-label',num(p.id)+' '+p.object);
    page.onclick=a.onclick;
    const crop=el('span','page-crop');
    const text=el('span','page-excerpt',p.original.filter(Boolean).join(' '));
    crop.append(text);
    const photo=el('img');
    photo.alt='';
    photo.loading='lazy';
    photo.decoding='async';
    photo.src=photoURL(p.id);
    page.append(el('span','page-number',num(p.id)),crop,photo);
    stack.append(page);
    // Keep the index in sync with the edge being inspected.
    for(const [from,to] of [[page,link],[link,page]]){
      const pair=()=>{
        to.classList.add('paired');
        to.scrollIntoView({block:'nearest',inline:'nearest'});
      };
      from.onpointerenter=e=>{ if(e.pointerType==='mouse')pair(); };
      from.onpointerleave=from.onblur=()=>to.classList.remove('paired');
      from.onfocus=()=>{if(from.matches(':focus-visible'))pair();};
    }
  }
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
    menu.close();
    mapView??=window.createObjectMap(sections,exitMap);
    mapView.show(chapter,id);
  }
  function readStory(chapter,id) {
    const section=states.get(chapter);
    if (!section?.records.has(id)) return openCover();
    showChapter(chapter);
    if (id===owner) return;
    if(!state.all&&!state.path.some(item=>item.id===id)){
      state.path.push({id});
      render();
    }
    const article=$('story-'+chapter+'-'+id);
    reader.scrollTop=chapterY(article)-80;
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
  for(const id of ['open-map','return','home']) $(id).onclick=e=>{
    if(e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;
    e.preventDefault();
    beforeMap=location.hash;
    history.pushState(null,'',$(id).hash);
    openMap(0);
  };
  $('begin').onclick=()=>$('cover-index').firstElementChild.click();
  $('back-cover').onclick=$('front').onclick=returnToCover;
  $('contents').onclick=()=>{
    if(menu.open) return menu.close();
    closePanel();
    menu.show();
    $('contents').setAttribute('aria-expanded','true');
    menu.querySelector('[aria-current]')?.scrollIntoView({block:'nearest'});
  };
  menu.onclose=()=>$('contents').setAttribute('aria-expanded','false');
  document.addEventListener('pointerdown',e=>{
    if(menu.open&&!e.target.closest('#toc,#contents'))menu.close();
  });
  function activePath(entry=state) {
    return entry.all ? [...entry.records.keys()].map(id=>({id})) : entry.path;
  }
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
  function follow(next) {
    if(state.all || state.path.some(item=>item.id===next)) return;
    const item={id:next};
    state.path.push(item);
    const article=makeStory(item,stories.querySelectorAll('.source').length+1);
    stories.append(article);
    occurrences=[];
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
      const caption=translatedTitle||sourceLabel(source);
      const label=source.adapted?caption+' · 출처 기반 한국어 의역':caption;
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
      a.append(symbol,title);
      notes.append(a);
    });
    return notes;
  }

  // Align the two editions by source sentence even when a translation
  // needs several sentences. Edits always refer to the original offset.
  function experiences(record,text) {
    const translation=window.READING_KO[record.id];
    if(!translation) return compare.sentences(text).map(([a,b])=>[a,b,a]);
    const offsets=[[0,0],...(translation.experience||[]),[record.parts[2].length,translation.parts[2].length]];
    const col=root.dataset.reading==='ko'?1:0;
    return offsets.slice(0,-1).map((pair,i)=>[pair[col],offsets[i+1][col],pair[0],offsets[i+1][0]]);
  }

  function makeStory(item,first,{records,person}=state) {
    const record=records.get(item.id);
    const view=window.readingText(record);
    const article=el('article','story');
    article.id='story-'+person.id+'-'+item.id;
    article.tabIndex=-1;
    const isOwner=record.id===owner;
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
      if(paragraph.hasChildNodes()) paragraph.append(' ');
      const part=el('span',section===1?'imagined':'');
      const marks=view.marks.filter(m=>m.section===section).sort((a,b)=>a.start-b.start);
      const sentences=section===2?experiences(record,text):[];
      // Make a single anchor even when an editorial keyword straddles sentences.
      // Split only the decoration inside that anchor. The source stays untouched.
      function appendText(parent,lo,hi) {
        if(lo>=hi) return;
        if(!sentences.length) return parent.append(text.slice(lo,hi));
        for(const [a,b,sourceStart] of sentences) {
          const start=Math.max(lo,a),end=Math.min(hi,b);
          if(start>=end) continue;
          const fragment=el('span','experience',text.slice(start,end));
          fragment.dataset.sentence=record.id+':'+sourceStart;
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
    restoreMarks(paragraph);
    if(record.sources.length) article.append(sourceNotes(record,body,first,view.title));
    return article;
  }

  function render(entry=state) {
    let first=1;
    entry.stories.replaceChildren(...activePath(entry).map(item=>{
      const article=makeStory(item,first,entry);
      first+=entry.records.get(item.id).sources.length;
      return article;
    }));
    refresh(entry);
  }
  function refresh(entry=state) {
    const {person,meanings,stories}=entry;
    const shown=new Set(activePath(entry).map(item=>item.id));
    const next=continuations(shown,entry);
    const shared=new Set();
    for(const [key,ids] of meanings) {
      if(ids.includes(owner)&&ids.some(id=>id!==owner&&shown.has(id))) shared.add(key);
    }
    for(const a of stories.querySelectorAll('.keyword')) {
      const key=a.dataset.key;
      a.classList.toggle('shared',shared.has(key));
      if(next.has(key)) {
        const id=next.get(key);
        a.href='#story-'+person.id+'-'+id;
        a.onclick=e=>{
          if(e.metaKey||e.ctrlKey||e.shiftKey||e.altKey) return;
          e.preventDefault();
          follow(id);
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
    $('originals').setAttribute('aria-pressed',state.all);
    $('originals').textContent=state.all?'엮은 글 보기':root.dataset.reading==='ko'?'전체 글':'전체 원문';
    review();
    schedule();
  }
  function toggleOriginals(){
    const y=chapterY(state.node);
    if(!state.all) state.savedOffset=Math.max(0,reader.scrollTop-y);
    state.all=!state.all;
    render();
    reader.scrollTop=y+(state.all?0:state.savedOffset);
  };
  $('originals').onclick=toggleOriginals;
  // Reader marks are independent of the semantic links. Store positions
  // within the printed paragraph, excluding the byline and footnotes.
  const highlights=new Map();
  const pen=$('highlight');
  const marking=()=>pen.getAttribute('aria-pressed')==='true';
  const markKey=p=>'tbl-mark-v1-'+p.closest('article').id+'-'+p.parentElement.lang;
  function marksFor(p) {
    const key=markKey(p);
    if(!highlights.has(key)){
      let ranges=[];
      try {
        const saved=JSON.parse(localStorage.getItem(key));
        if(Array.isArray(saved)) ranges=saved.filter(r=>Array.isArray(r)&&r.length===2&&
          r.every(Number.isInteger)&&r[0]>=0&&r[0]<r[1]&&r[1]<=p.textContent.length);
      } catch {}
      highlights.set(key,ranges);
    }
    return highlights.get(key);
  }
  function restoreMarks(p) {
    const ranges=marksFor(p);
    if(!ranges.length)return;
    // Wrap only text nodes so links, line breaks and strike spans survive.
    const walker=document.createTreeWalker(p,NodeFilter.SHOW_TEXT);
    const nodes=[];
    while(walker.nextNode())nodes.push(walker.currentNode);
    let base=0;
    for(const node of nodes) {
      const end=base+node.length;
      for(let i=ranges.length-1;i>=0;i--){
        const [a,b]=ranges[i];
        if(b<=base||a>=end)continue;
        const range=new Range();
        range.setStart(node,Math.max(a-base,0));
        range.setEnd(node,Math.min(b,end)-base);
        const mark=el('mark');
        mark.dataset.index=i;
        range.surroundContents(mark);
      }
      base=end;
    }
  }
  function saveMarks(p,ranges) {
    const key=markKey(p);
    highlights.set(key,ranges);
    try {
      if(ranges.length)localStorage.setItem(key,JSON.stringify(ranges));
      else localStorage.removeItem(key);
    } catch {}
    for(const mark of p.querySelectorAll('mark'))mark.replaceWith(...mark.childNodes);
    p.normalize();
    restoreMarks(p);
  }
  function markSelection() {
    const selection=window.getSelection();
    if(!selection.rangeCount||selection.isCollapsed)return false;
    const range=selection.getRangeAt(0);
    if(!reader.contains(range.commonAncestorContainer))return false;
    const edits=[];
    for(const p of reader.querySelectorAll('.copy p')){
      if(!range.intersectsNode(p))continue;
      const prefix=new Range();
      prefix.selectNodeContents(p);
      const offset=(node,n,fallback)=>{
        if(!p.contains(node))return fallback;
        prefix.setEnd(node,n);
        return prefix.toString().length;
      };
      const from=offset(range.startContainer,range.startOffset,0);
      const to=offset(range.endContainer,range.endOffset,p.textContent.length);
      if(!p.textContent.slice(from,to).trim())continue;
      const merged=[];
      for(const [a,b] of [...marksFor(p),[from,to]].sort((x,y)=>x[0]-y[0])){
        const last=merged.at(-1);
        if(last&&a<last[1])last[1]=Math.max(b,last[1]);
        else merged.push([a,b]);
      }
      edits.push([p,merged]);
    }
    if(!edits.length)return false;
    selection.removeAllRanges();
    for(const [p,ranges] of edits)saveMarks(p,ranges);
    return true;
  }
  function setPen(active) {
    pen.setAttribute('aria-pressed',active);
    reader.classList.toggle('marking',active);
    clearTimeout(noticeTimer);
    $('status').textContent='';
    if(active) announce(matchMedia('(pointer:coarse)').matches
      ? '본문을 길게 눌러 선택한 뒤 하이라이팅을 누르세요. 표시한 곳을 누르면 지워집니다.'
      : '본문을 드래그해 표시하세요. 표시한 곳을 누르면 지워집니다.');
  }
  pen.onmousedown=e=>e.preventDefault();
  pen.onclick=()=>{
    if(markSelection())return;
    setPen(!marking());
  };
  reader.addEventListener('click',e=>{
    if(!marking()||!e.target.closest('.copy p'))return;
    const mark=e.target.closest('mark');
    if(!markSelection()&&!mark)return;
    e.preventDefault();
    e.stopPropagation();
    if(!mark?.isConnected)return;
    const p=mark.closest('p');
    saveMarks(p,marksFor(p).filter((_,i)=>i!==Number(mark.dataset.index)));
  },true);
  reader.addEventListener('pointerup',e=>{
    if(marking()&&e.button===0&&e.pointerType!=='touch')requestAnimationFrame(markSelection);
  });

  const controls=[
    ['weight','Type Weight','글자 굵기',200,900,50,400,''],
    ['size','Type Size','글자 크기',9,34,.1,null,'px'],
    ['tracking','Letter Spacing','자간',-.07,.14,.001,-.02,'em'],
    ['leading','Line Spacing','행간',1.25,2.5,.05,1.8,''],
    ['margin','Margin','지면 여백',2,24,1,5,'%']
  ];
  const presets={leading:[2.2,1.8,1.4],margin:[13,5,2]};
  const root=document.documentElement;
  const languages=document.querySelectorAll('.reading-language select');
  function setLanguage(mode) {
    root.dataset.reading=mode;
    for(const select of languages) {
      select.value=mode;
      const label=select.previousElementSibling;
      label.textContent=mode==='ko'?'한국어':'원문';
      label.dataset.label=select.selectedOptions[0].textContent;
    }
  }
  let initial='original';
  try { if(localStorage.getItem('tbl-reading')==='ko') initial='ko'; } catch {}
  setLanguage(initial);
  for(const select of languages) select.onchange=()=>{
    const y=reader.getBoundingClientRect().top+reader.clientHeight*.2;
    const anchor=[...reader.querySelectorAll('.opening,.story')].find(n=>n.getBoundingClientRect().bottom>y);
    const before=anchor?.getBoundingClientRect();
    const fraction=before?Math.max(0,(y-before.top)/before.height):0;
    setLanguage(select.value);
    try { localStorage.setItem('tbl-reading',select.value); } catch {}
    for(const entry of sections) if(entry===state||entry.all||entry.path.length>1) render(entry);
    if(anchor&&!document.body.classList.contains('on-cover')) {
      const after=(anchor.id?$(anchor.id):anchor).getBoundingClientRect();
      reader.scrollTop+=after.top-before.top+fraction*(after.height-before.height);
    }
    mapView?.changeLanguage();
    progress();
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
  function preserveLine(change) {
    const y=reader.getBoundingClientRect().top+Math.min(134,reader.clientHeight*.25);
    const anchor=[...reader.querySelectorAll('.opening,.copy p')].find(n=>n.getBoundingClientRect().bottom>=y);
    const top=anchor?.getBoundingClientRect().top;
    const cover=onCover();
    change();
    if(anchor&&!cover) reader.scrollTop+=anchor.getBoundingClientRect().top-top;
  }
  for(const [id,en,ko,min,max,step] of controls) {
    const row=el('label','control');
    row.append(el('span','axis',en));
    const field=el('input');
    Object.assign(field,{type:'range',id,min,max,step});
    field.setAttribute('aria-label',ko);
    field.oninput=()=>preserveLine(()=>setControl(id,field.valueAsNumber));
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
        b.onclick=()=>preserveLine(()=>setControl(id,v));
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
  $('reset-type').onclick=()=>preserveLine(resetType);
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
    preserveLine(()=>{
      document.body.dataset.format=b.dataset.format;
      for(const other of $('formats').children)other.setAttribute('aria-pressed',other===b);
      if(b.dataset.format==='custom') resizeBook(volume.clientWidth,volume.clientHeight);
    });
  };
  let start;
  $('resize').onpointerdown=e=>{
    start=[e.clientX,e.clientY,volume.clientWidth,volume.clientHeight];
    $('resize').setPointerCapture(e.pointerId);
  };
  $('resize').onpointermove=e=>{
    if(!$('resize').hasPointerCapture(e.pointerId))return;
    const [x,y,w,h]=start;
    preserveLine(()=>resizeBook(w+2*(e.clientX-x),h+2*(e.clientY-y)));
  };
  $('resize').onkeydown=e=>{
    const [dx,dy]=({ArrowUp:[0,-12],ArrowDown:[0,12],ArrowLeft:[-12,0],ArrowRight:[12,0]})[e.key]||[];
    if(dx==null)return;
    e.preventDefault();
    preserveLine(()=>resizeBook(volume.clientWidth+dx,volume.clientHeight+dy));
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
      if(panel==='expect') { review(); $('wish').focus(); }
      else if(panel==='settings') $('size').focus();
      else $(panel).querySelector('button').focus();
    };
    $(panel).querySelector('[data-close]').onclick=()=>{ closePanel(); $(button).focus(); };
  }
  $('toc').querySelector('[data-close]').onclick=()=> $('toc').close();
  document.addEventListener('pointerdown',e=>{
    if(!e.target.closest('.panel,#strike,#type,#info')) closePanel();
  });
  document.addEventListener('keydown',e=>{
    if(mapDialog.open)return;
    if(e.key==='Escape' && menu.open) { menu.close(); return; }
    if(e.key==='Escape'){
      const active=panels.find(([,panel])=>!$(panel).hidden);
      if (active) { closePanel(); $(active[0]).focus(); }
      else if(marking())setPen(false);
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
    if(applied) for(const item of activePath(entry)) {
      const record=records.get(item.id);
      const {number}=record;
      const text=window.readingText(record).parts[2];
      if (!text) continue;
      for(const [a,b,start,end] of experiences(record,text)) {
        const line=text.slice(a,b), id=item.id+':'+start;
        if(!/[\p{L}\p{N}]/u.test(line)) continue;
        total++;
        const predicted=!!compare.reason(entry.wish,record.parts[2].slice(start,end));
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

  // The reader is the sole scrolling surface. Measure actual fragments only
  // after layout, not in the scroll handler.
  function schedule() {
    cancelAnimationFrame(frame);
    frame=requestAnimationFrame(measure);
  }
  function measure() {
    const before=occurrences[selectedIndex];
    occurrences=[...stories.querySelectorAll('.keyword.shared')];
    const top=reader.getBoundingClientRect().top;
    const length=$('rail').clientHeight;
    const scale=length/Math.max(reader.scrollHeight,1);
    const coords=occurrences.map(a=>(a.getClientRects()[0].top-top+reader.scrollTop)*scale);
    const gap=Math.min(13,(length-12)/Math.max(1,coords.length));
    let last=0;
    const ticks=coords.map((y,i)=>{
      const tick=el('button','tick');
      tick.title=occurrences[i].textContent;
      tick.setAttribute('aria-label',num(i+1)+' '+tick.title);
      // Separate near-coincident hits just enough for individual navigation.
      last=Math.min(length-6-(coords.length-1-i)*gap,Math.max(6,y,last+gap));
      tick.style.top=last+'px';
      tick.onclick=()=>locate(i);
      return tick;
    });
    $('ticks').replaceChildren(...ticks);
    const lastArticle=occurrences.findIndex(a=>a.closest('article')===stories.lastElementChild);
    selectedIndex=occurrences.includes(before) ? occurrences.indexOf(before) : Math.max(0,lastArticle);
    showMatch();
    progress();
  }
  function showMatch() {
    [...$('ticks').children].forEach((tick,i)=>tick.classList.toggle('current',selectedIndex===i));
  }
  function locate(index) {
    if(!occurrences.length)return;
    selectedIndex=(index+occurrences.length)%occurrences.length;
    showMatch();
    jump(occurrences[selectedIndex]);
  }
  function progress() {
    const h=reader.clientHeight, total=reader.scrollHeight, y=Math.max(0,reader.scrollTop);
    if(!sections.length || !h || onCover())return;
    const viewTop=reader.getBoundingClientRect().top;
    const current=sections.findLast(entry=>entry.node.getBoundingClientRect().top<=viewTop+h*.18) || sections[0];
    if(current!==state) activate(current);
    if($('folio').textContent!==num(person.id)) $('folio').textContent=num(person.id);
    $('rail').style.visibility=total<=h && !occurrences.length?'hidden':'visible';
    $('thumb').style.height=(h/total*100)+'%';
    $('thumb').style.top=(y/total*100)+'%';
  }
  const rail=$('rail');
  let grip=0;
  function drag(e) {
    const y=e.clientY-rail.getBoundingClientRect().top-grip;
    reader.scrollTop=y*reader.scrollHeight/rail.clientHeight;
  }
  rail.onpointerdown=e=>{
    if(e.button!==0||e.target.closest('.tick')) return;
    const thumb=$('thumb').getBoundingClientRect();
    grip=e.clientY>=thumb.top && e.clientY<=thumb.bottom?e.clientY-thumb.top:thumb.height/2;
    rail.setPointerCapture(e.pointerId);
    drag(e);
  };
  rail.onpointermove=e=>{if(rail.hasPointerCapture(e.pointerId)) drag(e);};
  rail.onwheel=e=>{reader.scrollTop+=e.deltaY;};
  reader.addEventListener('scroll',progress,{passive:true});
  new ResizeObserver(schedule).observe($('paper'));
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
    if(onCover()||mapDialog.open||e.ctrlKey||e.target.closest('#reader,.panel,#rail,#toc,input,textarea')) return;
    reader.scrollBy({top:e.deltaY*(e.deltaMode===1?16:1),behavior:'instant'});
  },{passive:true});
  document.addEventListener('keydown',e=>{
    if(onCover()&&!mapDialog.open){
      if(e.target.closest('select,input,textarea,.panel'))return;
      if(e.key==='ArrowRight'||e.key==='ArrowLeft'){
        e.preventDefault();
        const target=e.key==='ArrowRight'?e.target.nextElementSibling:e.target.previousElementSibling;
        if(e.target.matches('.page-preview')&&target)target.focus();
        else turn(e.key==='ArrowRight'?1:-1);
      }
      return;
    }
    if(mapDialog.open||e.target.closest('button,input,textarea,select,#reader,#toc,.panel')||e.metaKey||e.ctrlKey||e.altKey)return;
    const delta=({ArrowUp:-44,ArrowDown:44,PageDown:reader.clientHeight*.9,PageUp:-reader.clientHeight*.9,' ':reader.clientHeight*.9})[e.key];
    if(delta){e.preventDefault();reader.scrollBy({top:delta,behavior:motion()});}
  });
})();
