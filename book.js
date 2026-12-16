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
  let person, stories, state, records, meanings, occurrences = [], selectedIndex = 0;
  let noticeTimer, frame;

  function announce(message) {
    clearTimeout(noticeTimer);
    $('status').textContent = message;
    noticeTimer = setTimeout(() => { $('status').textContent = ''; }, 3200);
  }

  const sections=[];
  const menu=$('toc');
  const inChapter=cls=>state.node.querySelector('.'+cls);
  const chapterY=node=>node.getBoundingClientRect().top-reader.getBoundingClientRect().top+reader.scrollTop;
  function activate(entry) {
    if(entry===state) return;
    if(!$('expect').hidden) closePanel();
    state=entry;
    ({person,records,meanings,stories}=state);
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
    document.title=person.object+' — Things Between Lives';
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
    const entry={
      person:p, node, stories:node.querySelector('.stories'),...window.chapterData(p),
      path:[{id:owner,depth:0}], key:'', highlight:false, wish:'', draft:'', edits:new Map(),
      all:false,savedOffset:0
    };
    states.set(p.id,entry);
    sections.push(entry);
    $('sections').append(node);
    // A chapter on either side of the current running head is still clickable.
    node.addEventListener('click',()=>activate(entry),true);
    node.querySelector('.undo').onclick=undo;
    node.querySelector('.back').onclick=toggleOriginals;
    state=entry;
    ({person,records,meanings,stories}=state);
    render();
  }
  function showChapter(id) {
    const entry=states.get(Number(id));
    if(!entry)return;
    menu.close();
    closePanel();
    activate(entry);
    reader.scrollTop=chapterY(entry.node);
    reader.focus({preventScroll:true});
    progress();
  }
  function openCover(){
    menu.close();
    reader.scrollTop=0;
    $('begin').focus({preventScroll:true});
    progress();
  }
  for(const p of people){
    const a=el('a');
    a.href='#person-'+p.id;
    a.dataset.id=p.id;
    a.style.setProperty('--swatch',colors.pointColors[p.id]);
    a.append(el('span','chapter-no',num(p.id)+'.'),el('span','',p.object));
    a.onclick=e=>{
      e.preventDefault();
      if(location.hash!==a.hash) history.pushState(null,'',a.hash);
      showChapter(p.id);
    };
    $('chapters').append(a);
    const link=el('a');
    link.href=a.href;
    link.append(el('span','',num(p.id)),el('span','',p.object));
    link.onclick=a.onclick;
    $('cover-index').append(link);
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
      state.path.push({id,depth:1});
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
  $('begin').onclick=()=>showChapter(sections[0].person.id);
  $('front').onclick=$('to-cover').onclick=openCover;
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
  function activePath() {
    return state.all ? [...records.keys()].map(id=>({id,depth:0})) : state.path;
  }
  function unseen(key) {
    const visited=new Set(state.path.map(item=>item.id));
    return meanings.get(key).filter(id=>!visited.has(id));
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
  function follow(key, origin, trigger) {
    const previous=state.key;
    state.key=key;
    const choices=unseen(key);
    if(state.all || !choices.length) {
      refresh();
      measure();
      const i=occurrences.indexOf(trigger);
      locate(i+1);
      if(!state.all && previous!==key) announce('이 키워드의 이야기를 모두 연결했습니다.');
      return;
    }
    // Prefer a fresh branch, not a dead end, while preserving source order on ties.
    const next = choices.find(id=>records.get(id).marks.some(m=>m.key!==key && unseen(m.key).some(other=>other!==id))) ?? choices[0];
    const item={id:next,key,depth:Math.min(3,origin.depth+1)};
    state.path.push(item);
    const article=makeStory(item);
    stories.append(article);
    occurrences=[];
    refresh();
    jump(article,true);
  }
  // Separate the speaker from editorial credits, dates and review IDs.
  // Keep the complete attribution on the source link.
  function speaker(record) {
    const name=record.name.trim();
    if(record.id===owner)return name;
    if(/^(?:익명|작성자 핸들 미확인|닉네임 표시 없음|\[deleted\]|eBay 인증 구매자)/i.test(name))
      return ({en:'Anonymous',ja:'匿名',de:'Anonym',zh:'匿名'})[record.lang]||'익명작성자';
    const handle=name.match(/(?:^|[ (])(@[^ )]+)/);
    return handle?.[1]||name.split(/\s+[—·]| \/ |[（(]/)[0].trim();
  }
  function sourceNotes(record) {
    const notes=el('aside','notes');
    notes.setAttribute('aria-label','출처');
    record.sources.forEach((source,i)=>{
      const a=el('a','source');
      a.href=source.url;
      a.target='_blank';
      a.rel='noopener noreferrer';
      const site=new URL(source.url).hostname.replace(/^www\./,'');
      const label=site==='renttherunway.com'?'Rent the Runway':site;
      const hasTitle=source.title&&!/제목 (없음|생략)/.test(source.title);
      a.title=[source.author,hasTitle&&source.title,source.scope].filter(Boolean).join(' · ');
      const symbol=el('span','note-mark',i===0?'*':'†');
      symbol.setAttribute('aria-hidden','true');
      const title=el('span','note-title',hasTitle?source.title:label);
      title.lang=hasTitle?source.language:'en';
      a.append(symbol,title);
      if(hasTitle) a.append(el('span','note-site',label));
      notes.append(a);
    });
    return notes;
  }

  function makeStory(item) {
    const record=records.get(item.id);
    const article=el('article','story');
    article.id='story-'+person.id+'-'+item.id;
    article.tabIndex=-1;
    article.style.setProperty('--depth',item.depth);
    const name=speaker(record);
    article.setAttribute('aria-label',name);
    if(item.key) {
      const heading=el('h3','story-title');
      const note=el('button','via',item.key);
      note.title='연결된 구절 찾기';
      note.onclick=()=>{ state.key=item.key; refresh(); measure(); locate(0); };
      heading.append(note);
      article.append(heading);
    }
    const body=el('div','copy');
    body.lang=record.lang;
    body.append(el('bdi','author',name),' ');
    record.parts.forEach((text,section)=>{
      if(!text) return;
      const para=el('p',section===1?'imagined':'');
      const marks=(record.marks||[]).filter(m=>m.section===section).sort((a,b)=>a.start-b.start);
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
          fragment.dataset.sentence=record.id+':'+a;
          parent.append(fragment);
        }
      }
      let pos=0;
      for(const m of marks) {
        appendText(para,pos,m.start);
        const a=el('a','keyword');
        a.dataset.key=m.key;
        a.href='#story-'+person.id+'-'+meanings.get(m.key).find(id=>id!==item.id);
        a.onclick=e=>{e.preventDefault(); follow(m.key,item,a);};
        appendText(a,m.start,m.end);
        para.append(a);
        pos=m.end;
      }
      appendText(para,pos,text.length);
      body.append(para);
    });
    article.append(body);
    if(record.sources.length) {
      const symbols=record.sources.length>1?'*†':'*';
      body.lastElementChild.dataset.note=symbols;
      article.append(sourceNotes(record));
    }
    return article;
  }

  function render() {
    stories.replaceChildren(...activePath().map(makeStory));
    refresh();
  }
  function refresh() {
    const path=activePath();
    const shown=new Set(path.map(item=>item.id));
    const shared=new Set([...meanings].filter(([,ids])=>ids.includes(owner)&&ids.some(id=>id!==owner&&shown.has(id))).map(([k])=>k));
    for(const a of stories.querySelectorAll('.keyword')) {
      const key=a.dataset.key;
      const remaining=state.all?[]:unseen(key);
      a.title=key+' · '+(remaining.length?'다음 이야기 연결 ('+remaining.length+')':'해당 구절 찾기');
      a.classList.toggle('shared',state.highlight&&shared.has(key));
      a.classList.toggle('selected',key===state.key);
      a.classList.toggle('spent',!state.all&&!remaining.length);
    }
    $('originals').setAttribute('aria-pressed',state.all);
    $('originals').textContent=state.all?'엮은 글 보기':'전체 원문';
    $('highlight').setAttribute('aria-pressed',state.highlight);
    inChapter('undo').hidden=state.all||path.length===1;
    inChapter('back').hidden=!state.all;
    inChapter('hint').textContent=state.all
      ? '이 장에 수집된 원문 '+path.length+'편'
      : records.size===1?'이 장은 원래 주인의 기록만 있습니다.'
      : path.length===1?'밑줄 친 구절을 누르면 다음 이야기가 이어집니다.'
      : path.some(it=>records.get(it.id).marks?.some(m=>unseen(m.key).length))?path.length+'편의 이야기가 이어졌습니다.':'연결할 수 있는 이야기를 모두 읽었습니다.';
    review();
    schedule();
  }
  function undo(){
    if(state.path.length<2) return;
    state.key=state.path.pop().key;
    stories.lastElementChild.remove();
    refresh();
    jump(stories.lastElementChild);
  };
  function toggleOriginals(){
    const y=chapterY(state.node);
    if(!state.all) state.savedOffset=Math.max(0,reader.scrollTop-y);
    state.all=!state.all;
    render();
    reader.scrollTop=y+(state.all?0:state.savedOffset);
  };
  $('originals').onclick=toggleOriginals;
  $('highlight').onclick=()=>{
    state.highlight=!state.highlight;
    refresh();
    if (state.highlight && !stories.querySelector('.shared')) {
      announce(meanings.size?'이야기를 연결하면 원래 주인과 공통된 구절이 표시됩니다.':'비교할 다른 원문이 없습니다.');
    }
  };

  const controls=[
    ['weight','Type Weight','글자 굵기',200,900,50,400,''],
    ['size','Type Size','글자 크기',9,34,.1,null,'px'],
    ['tracking','Letter Spacing','자간',-.07,.14,.001,-.01,'em'],
    ['leading','Line Spacing','행간',1.25,2.5,.05,1.8,''],
    ['margin','Margin','지면 여백',2,24,1,5,'%']
  ];
  const presets={leading:[2.2,1.8,1.4],margin:[13,5,2]};
  const root=document.documentElement;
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
    const anchor=[...reader.querySelectorAll('.opening,.copy p,.tail')].find(n=>n.getBoundingClientRect().bottom>=y);
    const top=anchor?.getBoundingClientRect().top;
    const cover=reader.scrollTop<$('cover').offsetHeight*.9;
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
      else $('deselect').click();
    }
  });

  function review() {
    const applied=!!state.wish;
    $('strike').setAttribute('aria-pressed',applied);
    $('clear').disabled=!applied&&!state.draft;
    $('apply').disabled=!state.draft.trim();
    $('review').replaceChildren();
    let total=0;
    const marked=new Set();
    if(applied) for(const item of activePath()) {
      const {parts,number}=records.get(item.id);
      const text=parts[2];
      if (!text) continue;
      for(const [a,b] of compare.sentences(text)) {
        const line=text.slice(a,b), id=item.id+':'+a;
        if(!/[\p{L}\p{N}]/u.test(line)) continue;
        total++;
        const predicted=!!compare.reason(state.wish,line);
        if (state.edits.get(id)??predicted) marked.add(id);
        if ($('expect').hidden) continue;
        const row=el('label','judgment');
        const box=el('input');
        box.type='checkbox';
        box.checked=marked.has(id);
        box.onchange=()=>{
          state.edits.set(id,box.checked);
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
  // Measure the first actual line, including the speaker’s natural width
  // and the space before the prose. Long handles can push it to the next line.
  function alignHeadings() {
    const offsets=[...reader.querySelectorAll('.story-title')].map(heading=>{
      const body=heading.nextElementSibling;
      const line=body.querySelector('p')?.getClientRects()[0];
      const indent=line ? Math.max(0,line.left-body.getBoundingClientRect().left) : 0;
      return [heading,indent];
    });
    for (const [heading,indent] of offsets) heading.style.paddingInlineStart=indent+'px';
  }
  function measure() {
    alignHeadings();
    const before=occurrences[selectedIndex];
    occurrences=[...stories.querySelectorAll('.keyword.selected')];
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
    $('locator').hidden=!occurrences.length;
    $('query').textContent=state.key;
    const lastArticle=occurrences.findIndex(a=>a.closest('article')===stories.lastElementChild);
    selectedIndex=occurrences.includes(before) ? occurrences.indexOf(before) : Math.max(0,lastArticle);
    showMatch();
    progress();
  }
  function showMatch() {
    $('match-count').textContent=(selectedIndex+1)+' / '+occurrences.length;
    [...$('ticks').children].forEach((tick,i)=>tick.classList.toggle('current',selectedIndex===i));
  }
  function locate(index) {
    if(!occurrences.length)return;
    selectedIndex=(index+occurrences.length)%occurrences.length;
    showMatch();
    const a=occurrences[selectedIndex];
    jump(a);
    if(!reduceMotion.matches) a.animate([{backgroundColor:'var(--point)',color:'var(--ink)'},{backgroundColor:'transparent',color:'inherit'}],{duration:850});
  }
  $('find-prev').onclick=()=>locate(selectedIndex-1);
  $('find-next').onclick=()=>locate(selectedIndex+1);
  $('deselect').onclick=()=>{state.key=''; refresh();};
  function progress() {
    const h=reader.clientHeight, total=reader.scrollHeight, y=Math.max(0,reader.scrollTop);
    if(!sections.length || !h)return;
    const cover=y<h*.82;
    document.body.classList.toggle('on-cover',cover);
    const viewTop=reader.getBoundingClientRect().top;
    const current=sections.findLast(entry=>entry.node.getBoundingClientRect().top<=viewTop+h*.18) || sections[0];
    if(!cover && current!==state) activate(current);
    const text=cover?'Table of Contents':person.object;
    if($('contents').textContent!==text) $('contents').textContent=text;
    $('folio').textContent=num(person.id);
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
  // The object selected on the site opens the volume. Continue through all 16.
  const first=Math.max(0,people.findIndex(p=>p.id===hashId()));
  [...people.slice(first),...people.slice(0,first)].forEach(createChapter);
  activate(sections[0]);
  resetType();
  reader.scrollTop=0;
  progress();
  new ResizeObserver(schedule).observe(reader);
  if(/^#(map|story)(-|$)/.test(location.hash)) route();
  document.addEventListener('wheel',e=>{
    if(mapDialog.open||e.ctrlKey||e.target.closest('#reader,.panel,#rail,#toc,input,textarea')) return;
    reader.scrollBy({top:e.deltaY*(e.deltaMode===1?16:1),behavior:'instant'});
  },{passive:true});
  document.addEventListener('keydown',e=>{
    if(mapDialog.open||e.target.closest('button,input,textarea,#reader,#toc,.panel')||e.metaKey||e.ctrlKey||e.altKey)return;
    const delta=({ArrowUp:-44,ArrowDown:44,PageDown:reader.clientHeight*.9,PageUp:-reader.clientHeight*.9,' ':reader.clientHeight*.9})[e.key];
    if(delta){e.preventDefault();reader.scrollBy({top:delta,behavior:motion()});}
  });
})();
