/* Three complete typesettings; their measured paragraphs partition the page. */
(()=>{
 const data=window.TYPESET_DATA,people=window.WORKSHOP_PARTICIPANTS,colors=window.SiteColors,tiles=window.TileSurface;
 const sheet=document.querySelector('#sheet'),stage=document.querySelector('#composition');
 const workshop=document.querySelector('#workshop'),nav=document.querySelector('#view-nav');
 const dialog=document.querySelector('#detail'),detail=document.querySelector('#detail-content');
 const peopleNav=document.querySelector('#people-nav'),readButton=document.querySelector('#read-button');
 const typeWidth=Number(sheet.dataset.typeWidth)||data.baselineWidth;
 const reference=window.ResponsiveReference.create();
 const lineHeight=typeWidth/128*1.53;
 const table=window.TableLayout,categoryTitles=['선택 당시의 상황과 마음','사물을 고르며 상상한 나의 모습','사물과 함께한 경험'];
 const clamp=(n,a=0,b=1)=>Math.min(b,Math.max(a,n));
 const svgNS='http://www.w3.org/2000/svg';
 const node=(tag,text,cls,lang)=>{const e=document.createElement(tag);if(text)e.textContent=text;if(cls)e.className=cls;if(lang)e.lang=lang;return e};
 const state={person:null,records:[],meanings:[],layers:[],reading:false,hover:null,focus:null,active:null,groups:new Map(),queued:false,revision:0,layoutKey:''};
 const view=()=>window.Visitor.view;
 const author=record=>{
  if(record.translated||/익명|\[deleted\]|not identified|미확인|확인.*(?:불가|못함)|^RTR Member\b|^Creemaユーザー|^eBay 인증 구매자/i.test(record.author||''))return '익명작성자';
  return (record.author||'').replace(/\([^)]*\)|（[^）]*）/g,'').split(/\s+[—–]\s+|\s*·\s*|\s+\/\s+/)[0].replace(/^(?:u\/|@)+/,'').replace(/\s+(?:운영진|운영자|작성자)$/,'').replace(/[:：]+$/,'').trim()||'익명작성자';
 };
 const safeLink=(text,url)=>{const a=node('a',text);try{const u=new URL(url);if(/^https?:$/.test(u.protocol)){a.href=u.href;a.target='_blank';a.rel='noopener noreferrer'}}catch{}return a};
 const selectedMeanings=()=>{
  if(view()===1)return state.meanings;
  const groups=window.Visitor.result?.groups||[],palette=colors.keywordColors(groups.map(g=>g.id));
  return groups.map(g=>({...g,color:palette.get(g.id),visitor:true}));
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
  const byline=node(interactive?'button':'span',author(record)+':','tile-author',record.translated?'ko':record.language);
  if(interactive){byline.type='button';byline.dataset.record=record.id;byline.setAttribute('aria-label',author(record)+' 기록 전체 읽기')}
  article.append(byline);
  record.sections.forEach((section,si)=>{
   const p=node('p',null,'tile-category');p.dataset.category=String(si);p.setAttribute('aria-label',section.title);p.hidden=!section.blocks.length;
   section.blocks.forEach((block,bi)=>{
    const wrap=node('span',null,'evidence-block '+block.kind,block.language);wrap.dataset.kind=block.kind;wrap.dataset.block=String(bi);
    const copy=node('span',null,'evidence-text');
    copy.append(markedText(block.text,blockRanges(record,si,bi),{interactive,strike:view()===2&&Boolean(window.Visitor.result)&&block.eligible}));
    wrap.append(copy);p.append(wrap,document.createTextNode(' '));
   });
   article.append(p);
  });
  return article;
 }
 function tableRow(record,interactive=true){
  const content=recordContent(record,interactive),row=node('div',null,'record-row');
  row.dataset.source=record.id;row.setAttribute('role','row');row.setAttribute('aria-label',author(record));
  const parts=[...content.querySelectorAll('.tile-category')],byline=content.querySelector('.tile-author');byline.textContent=author(record);
  const cells=parts.map((part,category)=>{
   const cell=node('div',null,'record-cell');cell.dataset.category=String(category);cell.setAttribute('role','cell');cell.setAttribute('aria-colindex',String(category+1));cell.setAttribute('aria-label',categoryTitles[category]);
   cell.append(node('div',categoryTitles[category],'cell-heading','ko'),byline.cloneNode(true),part);row.append(cell);return cell;
  });
  return {el:row,record,parts,cells};
 }
 function showDialog(title,content){
  detail.replaceChildren(node('h2',title));detail.firstChild.id='detail-title';detail.append(content);if(!dialog.open)dialog.showModal();
 }
 function appendFullSource(parent,record){
  const source=window.ORIGINAL_ACCOUNTS[record.id],translation=window.ACCOUNT_KOREAN[record.id];
  const extra=node('details',null,'full-source');extra.append(node('summary','수집한 전체 원문 읽기'));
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
  const point=colors.pointColors[person.id];document.documentElement.style.setProperty('--point-color',point);
  sheet.dataset.pointColor=point;
  window.Visitor.setPerson(person);
  state.records=Object.values(data.records).filter(r=>r.person===person.id&&r.included).sort((a,b)=>a.sheetRow-b.sheetRow);
  const meanings=Object.values(data.meanings).filter(m=>m.person===person.id&&m.ranges.length),palette=colors.keywordColors(meanings.map(m=>m.id));
  state.meanings=meanings.map(m=>({...m,color:palette.get(m.id)}));
  state.hover=null;state.focus=null;state.active=null;state.groups.clear();state.layoutKey='';
  if(dialog.open)dialog.close();
  sheet.dataset.participant=String(person.id);sheet.dataset.content='visible';sheet.dataset.effect='tiles';
  workshop.replaceChildren(workshopText(false));workshop.setAttribute('aria-hidden','true');workshop.inert=true;
  stage.replaceChildren(surface);state.layers=[];
  for(const [index,name] of ['A','B','C'].entries()){
   const layer=node('section',null,'type-layer');layer.dataset.copy=name;layer.dataset.category=String(index);
   layer.setAttribute('aria-label',['상황에 반응하는 조판','상상한 나를 중심에 두는 조판','경험마다 다른 조판'][index]);
   if(index)layer.setAttribute('aria-hidden','true');
   const intro=node('div',null,'tile-workshop');intro.append(workshopText());layer.append(intro);
   const recordTable=node('div',null,'record-table');recordTable.setAttribute('role','table');recordTable.setAttribute('aria-label','같은 사물에 관한 세 항목의 기록');recordTable.setAttribute('aria-colcount','3');recordTable.setAttribute('aria-rowcount',String(state.records.length+1));
   const head=node('div',null,'table-head');head.setAttribute('role','row');
   const headings=categoryTitles.map((title,category)=>{const h=node('h2',title,'table-heading','ko');h.setAttribute('role','columnheader');h.setAttribute('aria-colindex',String(category+1));head.append(h);return h});
   recordTable.append(head);
   const accounts=state.records.map((record,rowIndex)=>{const row=tableRow(record);row.el.setAttribute('aria-rowindex',String(rowIndex+2));recordTable.append(row.el);return row});
   layer.append(recordTable);
   if(!accounts.length)layer.append(node('p','아직 연결된 실제 기록이 없습니다.','tile-empty','ko'));
   if(index)layer.querySelectorAll('button,a').forEach(el=>el.tabIndex=-1);
   stage.append(layer);state.layers.push({el:layer,intro,accounts,head,headings});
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
 const surface=document.createElementNS(svgNS,'svg');surface.classList.add('tile-surfaces');surface.setAttribute('aria-hidden','true');
 // A single measured plan supplies every mask, gradient and glyph ink map.
 function tileMasks(width,height,top,paragraphs,point){
  const plan=tiles.plan(width,height,top,paragraphs,lineHeight),fragments=clips.map(()=>document.createDocumentFragment());state.tilePlan=plan;
  const rectFor=t=>{const r=document.createElementNS(svgNS,'rect');for(const k of ['x','y','width','height'])r.setAttribute(k,t[k]);return r};
  fragments[0].append(rectFor({x:0,y:0,width,height:top}));
  const paint=document.createDocumentFragment(),paintDefs=document.createElementNS(svgNS,'defs'),gradient=document.createElementNS(svgNS,'linearGradient');
  gradient.id='tile-point-gradient';gradient.setAttribute('gradientUnits','objectBoundingBox');gradient.setAttribute('x1','0');gradient.setAttribute('x2','0');gradient.setAttribute('y1','0');gradient.setAttribute('y2','1');gradient.setAttribute('color-interpolation','sRGB');
  for(const [offset,color] of [['0%',point],['100%','#000000']]){const stop=document.createElementNS(svgNS,'stop');stop.setAttribute('offset',offset);stop.setAttribute('stop-color',color);gradient.append(stop)}
  paintDefs.append(gradient);paint.append(paintDefs);
  for(const tile of plan.tiles){
   const rect=rectFor(tile);rect.dataset.tile=tile.id;rect.dataset.copy=['A','B','C'][tile.owner];fragments[tile.owner].append(rect);
   const background=rectFor(tile);background.dataset.tile=tile.id;background.dataset.copy=rect.dataset.copy;background.dataset.anchor=tile.anchor||'';background.dataset.surface=tile.point&&point!=='#000000'?'point':'black';background.setAttribute('fill',tile.point&&point!=='#000000'?'url(#tile-point-gradient)':'#000000');paint.append(background);
  }
  clips.forEach((clip,i)=>clip.replaceChildren(fragments[i]));surface.replaceChildren(paint);surface.setAttribute('width',width);surface.setAttribute('height',height);surface.setAttribute('viewBox',`0 0 ${width} ${height}`);
  sheet.dataset.tiles=String(plan.tiles.length);sheet.dataset.tileTop=String(top);
 }
 function measurePaper(){
  const origin=stage.getBoundingClientRect(),paragraphs=[],inkTargets=[];
  const bounds=el=>{const r=el.getBoundingClientRect();return {x:r.left-origin.left,y:r.top-origin.top,width:r.width,height:r.height}};
  state.layers.forEach((layer,copy)=>{
   if(layer.el.hidden)return;
   layer.accounts.forEach(({parts,cells,record})=>{
    cells.forEach((cell,category)=>{
     const part=parts[category],cellBox=bounds(cell),lines=[];
     // The visible cell and its actual paragraph lines are both layout anchors.
     // Overflowing preserved-width paragraphs are clipped by their own cell.
     if(!part.hidden){
      for(const span of part.querySelectorAll('.evidence-block'))for(const r of span.getClientRects()){
       const top=r.top-origin.top,bottom=r.bottom-origin.top,last=lines[lines.length-1];
       if(last&&Math.abs(last.top-top)<2)last.bottom=Math.max(last.bottom,bottom);else lines.push({top,bottom});
      }
      const paragraph=bounds(part);
      paragraphs.push({...paragraph,width:Math.min(paragraph.width,cellBox.width),source:record.id,copy,category,lines,cell:cellBox});
      inkTargets.push({el:part,...paragraph});
     }
     paragraphs.push({...cellBox,source:record.id,copy,category,lines:[],cell:cellBox});
    });
   });
   const empty=layer.el.querySelector('.tile-empty');if(empty)inkTargets.push({el:empty,...bounds(empty)});
  });
  return {origin,paragraphs,inkTargets};
 }
 function paintInk(targets,stop){
  for(const {el,...box} of targets){
   if(!box.width||!box.height)continue;
   const image=tiles.inkSVG(state.tilePlan,stop,box);
   el.style.setProperty('--tile-ink-image',`url("data:image/svg+xml,${encodeURIComponent(image)}")`);
   el.style.setProperty('--tile-ink-size',`${box.width}px ${box.height}px`);
  }
 }
 function layout(){
  const started=performance.now(),w=sheet.clientWidth;
  const metrics={width:innerWidth,outerWidth,availableWidth:screen.availWidth,screenWidth:screen.width,screenHeight:screen.height,dpr:devicePixelRatio,fullscreen:Boolean(document.fullscreenElement)};
  const frame=reference.update(metrics),baseline=frame.width;
  const referenceWidth=frame.aligned?w:baseline-(innerWidth-document.documentElement.clientWidth);
  sheet.dataset.baselineWidth=baseline.toFixed(2);sheet.dataset.referenceMetrics=JSON.stringify(metrics);
  const key=[w,innerHeight,baseline,view(),state.person.id,state.reading,state.revision].join(':');if(key===state.layoutKey)return;
  const contraction=frame.contraction,p=state.reading?0:contraction;
  sheet.dataset.aligned=String(state.reading||frame.aligned);
  sheet.dataset.reading=String(state.reading);sheet.dataset.mode=state.reading?'reading':'table';sheet.dataset.width=String(w);sheet.dataset.progress=p.toFixed(4);
  sheet.dataset.stacked=String(state.reading&&w<760);
  sheet.dataset.keywordBoxes='true';sheet.style.setProperty('--meaning-reveal',1);
  sheet.style.setProperty('--strike',view()===2&&window.Visitor.result?(state.reading?0:clamp(.18+contraction*.82)):0);
  // The reference paper is black. Point Color emerges only as it fragments.
  const strength=clamp(p*1.6),point=colors.shade(colors.pointColors[state.person.id],strength);
  sheet.dataset.gradientColor=point;sheet.dataset.gradientStrength=strength.toFixed(4);
  readButton.textContent=state.reading?'조판 탐색으로':'원문 보기';readButton.setAttribute('aria-pressed',String(state.reading));
  workshop.style.width=w+'px';
  const introHeight=Math.max(workshop.getBoundingClientRect().height,view()===2?document.querySelector('#participation').scrollHeight:0);
  nav.style.top=introHeight+'px';
  const headingTop=Math.ceil(introHeight+nav.getBoundingClientRect().height+24);
  const lengths=state.records.map(record=>record.sections[2].blocks.reduce((sum,b)=>sum+b.text.length,0));
  const measures=state.layers.map((layer,copy)=>table.measures(w,referenceWidth,copy,lengths,{reading:state.reading}));
  // Write widths first, measure heights together, then place all rows.
  state.layers.forEach((layer,copy)=>{
   const m=measures[copy];layer.el.hidden=state.reading&&copy>0;layer.intro.style.width=w+'px';
   layer.head.style.top=headingTop+'px';layer.head.hidden=m.stacked;
   layer.headings.forEach((h,category)=>{h.style.left=m.starts[category]+'px';h.style.width=m.frames[category]+'px'});
   layer.accounts.forEach(({cells,parts},row)=>cells.forEach((cell,category)=>{
    cell.style.width=(m.stacked?w-m.margin*2:m.frames[category])+'px';
    cell.style.left=(m.stacked?m.margin:m.starts[category])+'px';
    parts[category].style.width=m.textWidths[row][category]+'px';
    parts[category].style.setProperty('--body-scale',1);
   }));
  });
  const headerHeight=measures[0].stacked?0:Math.max(...state.layers[0].headings.map(h=>h.getBoundingClientRect().height));
  const contentTop=headingTop+headerHeight+(measures[0].stacked?0:28);
  const measured=state.layers.map(layer=>layer.accounts.map(a=>a.cells.map(cell=>cell.getBoundingClientRect().height)));
  let totalHeight=contentTop;
  state.layers.forEach((layer,copy)=>{
   const m=measures[copy],positions=table.rows(measured[copy],contentTop,p,copy,{rowGap:lineHeight*2.6,stacked:m.stacked});
   layer.accounts.forEach(({cells},row)=>cells.forEach((cell,category)=>{cell.style.top=positions.positions[row][category]+'px'}));
   layer.el.style.height=Math.ceil(positions.bottom+32)+'px';totalHeight=Math.max(totalHeight,positions.bottom);
   const empty=layer.el.querySelector('.tile-empty');if(empty)empty.style.top=contentTop+'px';
  });
  totalHeight=Math.ceil(Math.max(totalHeight+48,innerHeight-32));stage.style.height=totalHeight+'px';
  const {origin,paragraphs,inkTargets}=measurePaper();
  tileMasks(w,totalHeight,contentTop,paragraphs,point);
  const stop=colors.contrastStop(point);
  paintInk(inkTargets,stop);
  const strikes=[...stage.querySelectorAll('.visitor-unrelated')].map(el=>{const rect=el.getBoundingClientRect();return {el,ink:tiles.inkAt(state.tilePlan,rect.left+rect.width/2-origin.left,rect.top+rect.height/2-origin.top,stop)}});
  strikes.forEach(({el,ink})=>el.style.setProperty('--strike-rgb',ink));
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
 readButton.addEventListener('click',()=>{state.reading=!state.reading;state.layoutKey='';state.hover=null;state.focus=null;highlight();schedule()});
 people.forEach(person=>{const b=node('button',person.nameEn,null,'en');b.type='button';b.dataset.person=person.id;b.addEventListener('click',()=>{location.hash='person-'+person.id});peopleNav.append(b)});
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
