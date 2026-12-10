/* Three complete typesettings; their measured paragraphs partition the page. */
(()=>{
 const data=window.TypesetDisplay.data,people=window.WORKSHOP_PARTICIPANTS,colors=window.SiteColors,tiles=window.TileSurface;
 const sheet=document.querySelector('#sheet'),stage=document.querySelector('#composition');
 const workshop=document.querySelector('#workshop'),nav=document.querySelector('#view-nav');
 const dialog=document.querySelector('#detail'),detail=document.querySelector('#detail-content');
 const peopleNav=document.querySelector('#people-nav'),readButton=document.querySelector('#read-button');
 const typeWidth=Number(sheet.dataset.typeWidth)||data.baselineWidth;
 const reference=window.ResponsiveReference.create();
 const lineHeight=typeWidth/128*1.53;
 const grid=window.CrossGrid.create(stage);
 let baselineGrid=null;
 const stories=window.StoryLayout;
 const clamp=(n,a=0,b=1)=>Math.min(b,Math.max(a,n));
 const svgNS='http://www.w3.org/2000/svg';
 const node=(tag,text,cls,lang)=>{const e=document.createElement(tag);if(text)e.textContent=text;if(cls)e.className=cls;if(lang)e.lang=lang;return e};
 const state={person:null,records:[],meanings:[],layers:[],reading:false,hover:null,focus:null,active:null,groups:new Map(),queued:false,revision:0,layoutKey:''};
 const view=()=>window.Visitor.view;
 const author=window.TypesetDisplay.author;
 const safeLink=(text,url)=>{const a=node('a',text);try{const u=new URL(url);if(/^https?:$/.test(u.protocol)){a.href=u.href;a.target='_blank';a.rel='noopener noreferrer'}}catch{}return a};
 const selectedMeanings=()=>{
  if(view()===1)return state.meanings;
  const groups=window.Visitor.result?.groups||[];
  return groups.map(g=>({...g,ranges:g.ranges.map(window.TypesetDisplay.range).filter(Boolean),color:window.KeywordColors.themeColor(g.id),visitor:true}));
 };
 function blockRanges(record,section,block){
  if(!record.sections[section].blocks[block].eligible)return [];
  return selectedMeanings().flatMap(m=>m.ranges.filter(r=>r.source===record.id&&r.section===section&&r.block===block).map(r=>({...r,id:m.id,color:m.color}))).sort((a,b)=>a.start-b.start||b.end-a.end);
 }
 function markedText(text,ranges,{interactive=true,strike=false}={}){
  const frag=document.createDocumentFragment();let cursor=0;
  const context=value=>{if(!value)return;frag.append(strike?node('span',value,'visitor-unrelated'):document.createTextNode(value))};
  for(const r of ranges){
   if(r.start<cursor||text.slice(r.start,r.end)!==r.text)continue;
   context(text.slice(cursor,r.start));
   const mark=node(interactive?'button':'mark',text.slice(r.start,r.end),'meaning');
   if(interactive){mark.type='button';mark.setAttribute('aria-label',r.text+' — 연결된 기록 함께 읽기')}
   mark.dataset.meaning=r.id;mark.style.setProperty('--meaning-color',r.color);mark.style.setProperty('--meaning-ink',colors.ink(r.color));frag.append(mark);cursor=r.end;
  }
  context(text.slice(cursor));return frag;
 }
 function workshopText(interactive=true){
  const el=node('div',null,'tile-workshop-copy','ko'),text=state.person.original.join(' '),ranges=[];
  if(view()===1)for(const m of state.meanings)for(const phrase of m.workshop){
   let start=text.indexOf(phrase);while(start!==-1){ranges.push({start,end:start+phrase.length,text:phrase,id:m.id,color:m.color});start=text.indexOf(phrase,start+phrase.length)}
  }
  // A workshop phrase can support several fine meanings. The visible mark keeps
  // all memberships, while lower phrases retain their own exact meaning.
  const unique=new Map();
  for(const r of ranges){const k=r.start+':'+r.end;if(!unique.has(k))unique.set(k,{...r,ids:[r.id]});else unique.get(k).ids.push(r.id)}
  const sorted=[...unique.values()].sort((a,b)=>a.start-b.start||b.end-a.end);
  el.append(markedText(text,sorted,{interactive}));
  for(const mark of el.querySelectorAll('.meaning')){const r=sorted.find(r=>r.id===mark.dataset.meaning&&r.text===mark.textContent);if(r)mark.dataset.meanings=r.ids.join(' ')}
  return el;
 }
 function recordContent(record,interactive=true){
  const article=node('article',null,'tile-account');article.dataset.source=record.id;
  const story=node('p',null,'story-text');article.append(story);
  const byline=node(interactive?'button':'span',author(record)+':','tile-author',record.language);
  if(interactive){byline.type='button';byline.dataset.record=record.id;byline.setAttribute('aria-label',author(record)+' 기록 전체 읽기')}
  story.append(byline,document.createTextNode(' '));
  const narrative=node('span',null,'story-narrative');story.append(narrative);
  record.sections.forEach((section,si)=>{
   const p=node('span',null,'tile-category');p.dataset.category=String(si);p.hidden=!section.blocks.length;
   section.blocks.forEach((block,bi)=>{
    const wrap=node('span',null,'evidence-block '+block.kind,block.language);wrap.dataset.kind=block.kind;wrap.dataset.block=String(bi);
    const copy=node('span',null,'evidence-text');
    copy.append(markedText(block.text,blockRanges(record,si,bi),{interactive,strike:view()===2&&Boolean(window.Visitor.result)&&block.eligible}));
    wrap.append(copy);p.append(wrap);
   });
   // Preserve the selected display narrative, including Japanese no-space joins.
   // Original E–G boundaries and their translated counterparts stay inline.
   narrative.append(document.createTextNode(section.before),p);
  });
  narrative.append(document.createTextNode(record.narrativeAfter));
  return article;
 }
 function storyRecord(record){
  const el=recordContent(record);el.classList.add('record-story');
  el.setAttribute('aria-label',author(record));
  return {el,record,story:el.querySelector('.story-text'),parts:[...el.querySelectorAll('.tile-category')]};
 }
 function showDialog(title,content){
  detail.replaceChildren(node('h2',title));detail.firstChild.id='detail-title';detail.append(content);if(!dialog.open)dialog.showModal();
 }
 function appendFullSource(parent,record){
  const source=window.ORIGINAL_ACCOUNTS[record.id],translation=window.ACCOUNT_KOREAN[record.id];
  parent.append(node('p',record.disclosure,'provenance narrative-disclosure','ko'));
  const extra=node('details',null,'full-source');extra.append(node('summary','수집한 전체 원문 읽기'));
  if(record.translatedFrom)extra.append(node('p','번역 전 웹 서사','provenance','ko'),node('p',window.TYPESET_DATA.records[record.id].narrative,'full-source-text',record.translatedFrom));
  extra.append(node('p',source.text.join(' '),'full-source-text',source.language));
  if(translation){extra.append(node('p','한국어 번역','provenance','ko'),node('p',translation.text.join(' '),'full-source-text','ko'))}
  extra.append(safeLink('출처에서 전체 맥락 읽기 ↗',record.url));parent.append(extra);
 }
 function showRecord(id){
  const record=data.records[id];if(!record?.included)return;
  const content=node('div',null,'record-detail');content.append(recordContent(record,false));appendFullSource(content,record);
  showDialog('기록 전체 읽기',content);
 }
 function showMeaning(id){
  const meaning=selectedMeanings().find(m=>m.id===id);if(!meaning)return;
  const pair=node('div',null,'connection-reading');
  const source=node('section');source.append(node('h3',view()===1?'워크숍 참여자의 이야기':'내가 상상한 일상'));
  if(view()===1){
   source.append(workshopText(false));
   source.querySelectorAll('.meaning').forEach(m=>{
    const related=(m.dataset.meanings||m.dataset.meaning).split(' ').includes(id);m.classList.toggle('is-related',related);
    if(related){m.style.setProperty('--meaning-color',meaning.color);m.style.setProperty('--meaning-ink',colors.ink(meaning.color))}
   });
  }else source.append(node('p',window.Visitor.result.text));
  const related=node('section');related.append(node('h3','같은 의미가 드러난 기록'));
  for(const sourceId of new Set(meaning.ranges.map(r=>r.source))){
   const record=data.records[sourceId];if(!record?.included)continue;
   const copy=recordContent(record,false);copy.querySelectorAll('.meaning').forEach(m=>m.classList.toggle('is-related',m.dataset.meaning===id));
   related.append(copy);appendFullSource(related,record);
  }
  pair.append(source,related);showDialog('함께 읽기',pair);
 }
 function render(id){
  const person=people.find(p=>p.id===id)||people[12];state.person=person;
  const point=colors.pointColors[person.id];
  document.documentElement.style.setProperty('--point-color',point);
  sheet.dataset.pointColor=point;
  window.Visitor.setPerson(person);
  state.records=Object.values(data.records).filter(r=>r.person===person.id&&r.included).sort((a,b)=>a.sheetRow-b.sheetRow);
  const meanings=Object.values(data.meanings).filter(m=>m.person===person.id&&m.ranges.length);
  // 같은 워크숍 키워드는 참여자와 사물이 달라도 같은 색입니다.
  state.meanings=meanings.map(m=>({...m,color:window.KeywordColors.meaningColor(m.id)}));
  state.hover=null;state.focus=null;state.active=null;state.groups.clear();state.layoutKey='';baselineGrid=null;
  if(dialog.open)dialog.close();
  sheet.dataset.participant=String(person.id);sheet.dataset.content='visible';sheet.dataset.effect='tiles';
  workshop.replaceChildren(workshopText(false));workshop.setAttribute('aria-hidden','true');workshop.inert=true;
  stage.replaceChildren();state.layers=[];
  for(const [index,name] of ['A','B','C'].entries()){
   const layer=node('section',null,'type-layer');layer.dataset.copy=name;layer.dataset.category=String(index);
   layer.setAttribute('aria-label',['상황에 반응하는 조판','상상한 나를 중심에 두는 조판','경험마다 다른 조판'][index]);
   if(index)layer.setAttribute('aria-hidden','true');
   const intro=node('div',null,'tile-workshop');intro.append(workshopText(false));layer.append(intro);
   const stream=node('div',null,'record-stream');stream.setAttribute('aria-label','같은 사물에 관한 사람들의 이야기');
   const columns=Array.from({length:5},()=>{const column=node('div',null,'story-column');stream.append(column);return column});
   const accounts=state.records.map((record,i)=>{
    const account=storyRecord(record);
    columns[i%5].append(account.el);return account;
   });
   layer.append(stream);
   if(!accounts.length)layer.append(node('p','아직 공개된 이야기가 없습니다.','tile-empty','ko'));
   if(index)layer.querySelectorAll('button,a').forEach(el=>el.tabIndex=-1);
   stage.append(layer);state.layers.push({el:layer,intro,accounts,stream,columns});
  }
  for(const mark of stage.querySelectorAll('.meaning'))for(const id of (mark.dataset.meanings||mark.dataset.meaning).split(' ')){
   if(!state.groups.has(id))state.groups.set(id,[]);state.groups.get(id).push(mark);
  }
  peopleNav.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(Number(b.dataset.person)===person.id)));
  schedule();
 }
 const masks=node('div',null,'tile-mask-definitions');masks.setAttribute('aria-hidden','true');
 const svg=document.createElementNS(svgNS,'svg'),defs=document.createElementNS(svgNS,'defs');svg.append(defs);masks.append(svg);sheet.append(masks);
 const clips=['A','B','C'].map(name=>{const clip=document.createElementNS(svgNS,'clipPath');clip.id='tile-mask-'+name;clip.setAttribute('clipPathUnits','userSpaceOnUse');defs.append(clip);return clip});
 // Masks only select a copy. They never paint or carry a color/gradient.
 function tileMasks(width,height,top,paragraphs){
  const plan=tiles.plan(width,height,top,paragraphs,lineHeight),fragments=clips.map(()=>document.createDocumentFragment());
  const rectFor=t=>{const r=document.createElementNS(svgNS,'rect');for(const k of ['x','y','width','height'])r.setAttribute(k,t[k]);return r};
  fragments[0].append(rectFor({x:0,y:0,width,height:top}));
  for(const tile of plan.tiles){
   const rect=rectFor(tile);rect.dataset.tile=tile.id;rect.dataset.copy=['A','B','C'][tile.owner];rect.dataset.anchor=tile.anchor||'';fragments[tile.owner].append(rect);
  }
  clips.forEach((clip,i)=>clip.replaceChildren(fragments[i]));
  sheet.dataset.tiles=String(plan.tiles.length);sheet.dataset.tileTop=String(top);
  return plan;
 }
 function measurePaper(){
  const origin=stage.getBoundingClientRect(),paragraphs=[];
  const bounds=el=>{const r=el.getBoundingClientRect();return {x:r.left-origin.left,y:r.top-origin.top,width:r.width,height:r.height}};
  state.layers.forEach((layer,copy)=>{
   if(layer.el.hidden)return;
   layer.accounts.forEach(({el,parts,record})=>{
    const band=bounds(el);
    parts.forEach((part,category)=>{
     if(part.hidden)return;
     const lines=[];
     // Inline fragment edges come from the browser's one continuous paragraph.
     // A section has no independent width, top, clipping or forced line break.
     for(const r of part.getClientRects()){
      if(!r.width||!r.height)continue;
      const top=r.top-origin.top,bottom=r.bottom-origin.top,left=r.left-origin.left,right=r.right-origin.left,last=lines[lines.length-1];
      if(last&&Math.abs(last.top-top)<2){last.bottom=Math.max(last.bottom,bottom);last.left=Math.min(last.left,left);last.right=Math.max(last.right,right)}
      else lines.push({top,bottom,left,right});
     }
     paragraphs.push({...bounds(part),source:record.id,copy,category,lines,cell:band});
    });
   });
  });
  return paragraphs;
 }
 function applyStoryRules(layer,copy,width,referenceWidth,contentTop,lengths,progress,reading=false){
  const m=stories.measures(width,referenceWidth,copy,lengths,{reading,progress,packed:true});
  layer.stream.style.paddingTop=contentTop+'px';
  layer.stream.style.setProperty('--story-columns',m.columns);layer.stream.style.columnGap=m.gutter+'px';
  if(layer.columns.length!==m.columns){
   layer.columns=Array.from({length:m.columns},()=>node('div',null,'story-column'));
   layer.stream.replaceChildren(...layer.columns);layer.accounts.forEach((a,i)=>layer.columns[i%m.columns].append(a.el));
  }
  layer.accounts.forEach(({el,story,parts},index)=>{
   const rule=m.records[index];el.style.width=rule.width+'px';el.style.marginLeft=rule.left+'px';el.style.marginBottom=lineHeight*rule.gap+'px';
   story.style.lineHeight=lineHeight+'px';
   parts.forEach((part,category)=>{
    const type=rule.sections[category];part.style.setProperty('--body-scale',type.scale);
    part.style.lineHeight=lineHeight*type.leading+'px';part.style.setProperty('--tracking-adjust',type.tracking+'em');
   });
  });
 }
 function layoutCorners(layer,origin){
  const bounds=[...layer.columns,...layer.accounts.map(a=>a.el)].map(el=>{
   const r=el.getBoundingClientRect();return {x:r.left-origin.left,y:r.top-origin.top,width:r.width,height:r.height};
  });
  return window.CrossGrid.distinct(window.CrossGrid.corners(bounds));
 }
 function referenceGrid(width,lengths,key){
  if(baselineGrid?.key===key)return baselineGrid.points;
  // A first visit may already be narrow: measure a complete reference-width
  // copy offscreen once, using the same DOM and exact zero-contraction rules.
  const el=state.layers[0].el.cloneNode(true);el.classList.add('cross-reference-probe');
  el.style.width=width+'px';el.style.height='auto';el.inert=true;el.setAttribute('aria-hidden','true');
  const stream=el.querySelector('.record-stream'),intro=el.querySelector('.tile-workshop');intro.style.width=width+'px';
  const byId=new Map([...el.querySelectorAll('.record-story')].map(item=>[item.dataset.source,item]));
  const layer={el,stream,intro,columns:[...stream.children],accounts:state.records.map(record=>{
   const item=byId.get(record.id);return {el:item,story:item.querySelector('.story-text'),parts:[...item.querySelectorAll('.tile-category')]};
  })};
  // These temporary inert clones preserve the UI's exact reference-width
  // height (including the Step 2 prompt); they are removed before returning.
  const participation=document.querySelector('#participation').cloneNode(true),navigation=nav.cloneNode(true);
  participation.style.width=width+'px';navigation.style.width=width+'px';
  el.append(participation,navigation);sheet.append(el);
  const introHeight=Math.max(intro.getBoundingClientRect().height,view()===2?participation.scrollHeight:0);
  const top=Math.ceil(introHeight+navigation.getBoundingClientRect().height);
  participation.remove();navigation.remove();applyStoryRules(layer,0,width,width,top,lengths,0);
  const points=layoutCorners(layer,el.getBoundingClientRect());el.remove();
  baselineGrid={key,points};return points;
 }
 function layout(){
  const started=performance.now(),w=sheet.clientWidth;
  const metrics={width:innerWidth,outerWidth,availableWidth:screen.availWidth,screenWidth:screen.width,screenHeight:screen.height,dpr:devicePixelRatio,fullscreen:Boolean(document.fullscreenElement)};
  const frame=reference.update(metrics),baseline=frame.width;
  const referenceWidth=frame.aligned?w:baseline-(innerWidth-document.documentElement.clientWidth);
  sheet.dataset.baselineWidth=baseline.toFixed(2);sheet.dataset.referenceMetrics=JSON.stringify(metrics);
  const key=[w,innerHeight,baseline,view(),state.person.id,state.reading,state.revision].join(':');if(key===state.layoutKey)return;
  const contraction=frame.contraction,p=state.reading?0:contraction;
  // Fade only the paper paint; glyphs and semantic keyword boxes stay opaque.
  // Smoothstep starts gently, and the same width always restores the same color.
  const paintProgress=clamp(p/.65),paintReveal=paintProgress*paintProgress*(3-2*paintProgress);
  sheet.style.setProperty('--paper-cover-alpha',String(1-paintReveal));
  sheet.dataset.colorReveal=paintReveal.toFixed(5);
  sheet.dataset.aligned=String(state.reading||frame.aligned);
  sheet.dataset.reading=String(state.reading);sheet.dataset.mode=state.reading?'reading':'stories';sheet.dataset.width=String(w);sheet.dataset.progress=p.toFixed(4);
  sheet.dataset.keywordBoxes='true';sheet.style.setProperty('--meaning-reveal',1);
  sheet.style.setProperty('--strike',view()===2&&window.Visitor.result?(state.reading?0:clamp(.18+contraction*.82)):0);
  sheet.dataset.surfaceMode='cross-grid';
  if(readButton){readButton.textContent=state.reading?'조판 탐색으로':'원문 보기';readButton.setAttribute('aria-pressed',String(state.reading))}
  workshop.style.width=w+'px';
  const introHeight=Math.max(workshop.getBoundingClientRect().height,view()===2?document.querySelector('#participation').scrollHeight:0);
  nav.style.top=introHeight+'px';
  const contentTop=Math.ceil(introHeight+nav.getBoundingClientRect().height);
  const lengths=state.records.map(record=>record.sections.map(section=>section.blocks.reduce((sum,b)=>sum+b.text.length,0)));
  // The same inline rules and mask planner remain in control of typesetting.
  state.layers.forEach((layer,copy)=>{
   layer.el.hidden=state.reading&&copy>0;layer.intro.style.width=w+'px';
   applyStoryRules(layer,copy,w,referenceWidth,contentTop,lengths,p,state.reading);
  });
  const totalHeights=state.layers.filter(layer=>!layer.el.hidden).map(layer=>layer.stream.getBoundingClientRect().height);
  let totalHeight=Math.max(contentTop,...totalHeights);
  state.layers.forEach(layer=>{
   layer.el.style.height=Math.ceil(totalHeight+48)+'px';
   const empty=layer.el.querySelector('.tile-empty');if(empty)empty.style.top=contentTop+'px';
  });
  totalHeight=Math.ceil(Math.max(totalHeight+48,innerHeight-32));stage.style.height=totalHeight+'px';
  const paragraphs=measurePaper();
  const plan=tileMasks(w,totalHeight,contentTop,paragraphs);
  const gridKey=[state.person.id,view(),referenceWidth,state.revision].join(':');
  const aligned=state.reading||frame.aligned;
  let current;
  if(aligned){
   current=layoutCorners(state.layers[0],stage.getBoundingClientRect());baselineGrid={key:gridKey,points:current};
  }else current=window.CrossGrid.distinct(window.CrossGrid.corners(plan.tiles));
  const baselinePoints=aligned?current:referenceGrid(referenceWidth,lengths,gridKey);
  grid.update({width:w,height:totalHeight,top:contentTop,baseline:baselinePoints,points:current,aligned});
  sheet.dataset.layoutMs=(performance.now()-started).toFixed(2);sheet.dataset.geometryRevision=String(state.revision);
  state.layoutKey=key;
 }
 function schedule(){if(state.queued)return;state.queued=true;requestAnimationFrame(()=>{state.queued=false;layout()})}
 function highlight(){
  const id=state.hover||state.focus;if(id===state.active)return;
  const meanings=selectedMeanings();
  const colorMark=(el,meaning)=>{if(meaning){el.style.setProperty('--meaning-color',meaning.color);el.style.setProperty('--meaning-ink',colors.ink(meaning.color))}};
  for(const el of state.groups.get(state.active)||[]){el.classList.remove('is-related');colorMark(el,meanings.find(m=>m.id===el.dataset.meaning))}
  state.active=id;for(const el of state.groups.get(id)||[]){el.classList.add('is-related');colorMark(el,meanings.find(m=>m.id===id))}
  if(id)sheet.dataset.meaning=id;else delete sheet.dataset.meaning;
 }
 const meaningAt=target=>target instanceof Element?target.closest('.meaning')?.dataset.meaning||null:null;
 stage.addEventListener('pointerover',e=>{if(e.pointerType!=='touch'){state.hover=meaningAt(e.target);highlight()}});
 stage.addEventListener('pointerout',e=>{state.hover=meaningAt(e.relatedTarget);highlight()});
 stage.addEventListener('focusin',e=>{state.focus=meaningAt(e.target);highlight()});
 stage.addEventListener('focusout',e=>{state.focus=meaningAt(e.relatedTarget);highlight()});
 function openDetail(e){const mark=e.target.closest('button.meaning');if(mark){showMeaning(mark.dataset.meaning);return}const byline=e.target.closest('[data-record]');if(byline)showRecord(byline.dataset.record)}
 stage.addEventListener('click',openDetail);detail.addEventListener('click',openDetail);
 window.addEventListener('blur',()=>{state.hover=null;state.focus=null;highlight()});
 readButton?.addEventListener('click',()=>{state.reading=!state.reading;state.layoutKey='';state.hover=null;state.focus=null;highlight();schedule()});
 people.forEach(person=>{const b=node('button',person.object,null,/[가-힣]/.test(person.object)?'ko':'en');b.type='button';b.dataset.person=person.id;b.addEventListener('click',()=>{location.hash='person-'+person.id});peopleNav.append(b)});
 peopleNav.addEventListener('keydown',event=>{
  const buttons=[...peopleNav.querySelectorAll('button')],i=buttons.indexOf(document.activeElement);if(i<0)return;
  const next=event.key==='ArrowRight'?(i+1)%buttons.length:event.key==='ArrowLeft'?(i-1+buttons.length)%buttons.length:event.key==='Home'?0:event.key==='End'?buttons.length-1:-1;
  if(next<0)return;event.preventDefault();buttons[next].focus();buttons[next].scrollIntoView({block:'nearest',inline:'nearest'});
 });
 const fromURL=()=>Number(location.hash.match(/^#person-(\d+)$/)?.[1]||13);
 window.addEventListener('hashchange',()=>{render(fromURL());window.scrollTo({top:0,behavior:'instant'})});
 window.addEventListener('visitorchange',()=>render(state.person.id));
 new ResizeObserver(schedule).observe(sheet);window.addEventListener('resize',schedule);window.addEventListener('fullscreenchange',schedule);
 // Moving a window to a differently sized display does not always fire resize.
 const displayChange=()=>{if(!document.hidden)schedule()};window.addEventListener('focus',displayChange);document.addEventListener('visibilitychange',displayChange);
 setInterval(displayChange,1200);
 const fontChange=()=>{state.revision++;state.layoutKey='';schedule()};
 document.fonts.ready.then(fontChange);document.fonts.addEventListener('loadingdone',fontChange);
 document.querySelector('.close').addEventListener('click',()=>dialog.close());
 document.documentElement.style.setProperty('--text-size',(typeWidth/128)+'px');
 document.title='Things Between Lives';render(fromURL());
})();
