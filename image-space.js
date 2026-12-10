/* Stationary images in a volume; only keyword relationships draw lines.
   CSS3D photos and WebGL connections use the same camera. */
import * as THREE from 'three';
import {CSS3DRenderer,CSS3DObject} from 'three/addons/CSS3DRenderer.js';
import {networkLayout,keywordEdges,imageReview} from './image-orbits.js?v=2';

const DATA=window.IMAGE_ARCHIVE,KEYWORDS=window.KeywordColors;
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
const K=4,CARD_H=104;
// 사진을 눌렀을 때의 동작은 withok.kr World View(webs-beta.js)의 select/deselect 와 같은 값입니다.
const SELECT_MS=1100,BACK_MS=700,FOLLOW=.18,PAGES_DELAY=800,FRONT_FILL=.68;
const cubicInOut=t=>t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2;   // TWEEN.Easing.Cubic.InOut
// 목록 칩 색: 참고 사이트 neon-colors.js 의 randomRgba 를 옮겼습니다(알파 0.88).
function neonRgba(){
 const hsv=(h,s,v)=>{h=((h%360)+360)%360/60;const i=Math.floor(h),f=h-i,p=v*(1-s),q=v*(1-f*s),t=v*(1-(1-f)*s);
  return [[v,t,p],[q,v,p],[p,v,t],[p,q,v],[t,p,v],[v,p,q]][i%6].map(n=>Math.round(n*255))};
 const r=Math.random();let rgb;
 if(r<.28)rgb=hsv(Math.random()*360+(Math.random()-.5)*22,.9+Math.random()*.1,.94+Math.random()*.06);
 else if(r<.48)rgb=hsv(Math.random()*360,1,1);
 else if(r<.62){const a=255,b=40+Math.floor(Math.random()*216),c=80+Math.floor(Math.random()*176),axis=Math.floor(Math.random()*3);
  rgb=axis===0?[a,b,c]:axis===1?[c,a,b]:[b,c,a]}
 else{const e=['#ff073a','#ff0080','#ff00dd','#d500f9','#8b00ff','#3d00ff','#0066ff','#00c8ff','#00ffff','#00ff9a','#39ff14','#9dff00','#eeff00','#ffcc00','#ff8800','#ff4400','#ff4081','#e040fb','#7c4dff','#448aff','#18ffff','#1de9b6','#76ff03','#c6ff00','#ff6e40','#bc13fe','#fe019a','#0ff0fc','#fff01f','#1fffbc','#ff1493','#00bfff','#7fff00','#ff69b4'];
  const h=e[Math.floor(Math.random()*e.length)];rgb=[1,3,5].map(i=>parseInt(h.slice(i,i+2),16))}
 return `rgba(${rgb.join(',')},0.88)`;
}
const ARROW='<svg class="ispace-arrow" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 10.5h12.3l-5.4-5.4L12 3l9 9-9 9-2.1-2.1 5.4-5.4H3z"/></svg>';
let space;
export function open(options={}){if(!space)space=build();space.show(options)}
// Read-only diagnostics keep network failures separate from reuse review and
// workshop-derived relations separate from evidence in each photo's record.
export function inspect(){return space?.inspect()||null}
function build(){
 const make=(tag,cls)=>{const e=document.createElement(tag);if(cls)e.className=cls;return e};
 const root=make('section');root.id='image-space';root.hidden=true;
 root.setAttribute('role','dialog');root.setAttribute('aria-modal','true');root.setAttribute('aria-label','사물들의 이미지 공간');
 const stage=make('div','ispace-stage');
 const close=make('button','ispace-close');close.type='button';close.setAttribute('aria-label','이미지 공간 닫기');
 const lists=[make('div','ispace-list ispace-list--left'),make('div','ispace-list ispace-list--right')];
 lists.forEach(l=>{l.setAttribute('aria-hidden','true');l.append(make('ul','ispace-list-items'))});
 // 모바일 정보 패널: 번호·제목·세부가 각각 테두리 있는 태그(참고 사이트 .webs-beta__panel)
 const panel=make('aside','ispace-panel');panel.setAttribute('aria-hidden','true');
 panel.innerHTML=`<button type="button" class="ispace-panel-close" aria-label="선택 해제"><svg viewBox="0 0 24 24" aria-hidden="true"><line x1="6" y1="6" x2="18" y2="18"/><line x1="18" y1="6" x2="6" y2="18"/></svg></button>
  <div class="ispace-tags"><span class="ispace-tag" data-ui="index"></span></div>
  <div class="ispace-tags"><span class="ispace-tag ispace-tag--title" data-ui="title-ko" lang="ko"></span><span class="ispace-tag ispace-tag--title" data-ui="title-en" lang="en"></span></div>
  <div class="ispace-tags" data-ui="meta"></div>
  <p class="ispace-desc" data-ui="desc"></p>
  <a class="ispace-tag ispace-open" data-ui="open" target="_blank" rel="noopener noreferrer">열기${ARROW}</a>`;
 const ui=Object.fromEntries([...panel.querySelectorAll('[data-ui]')].map(e=>[e.dataset.ui,e]));
 // 0.8초 뒤 떠오르는 브라우저 창들(참고 사이트의 '내지 창'). 여기서는 같은 사물의 다른 사진입니다.
 const pages=make('div','ispace-pages');pages.setAttribute('aria-hidden','true');
 root.append(stage,lists[0],lists[1],panel,pages,close);document.body.append(root);
 const scene=new THREE.Scene(),diagram=new THREE.Scene();
 const camera=new THREE.PerspectiveCamera(50,1,2,20000);
 let gl=null;
 try{
  gl=new THREE.WebGLRenderer({antialias:true,alpha:true});gl.domElement.className='ispace-gl';
  gl.outputColorSpace=THREE.SRGBColorSpace;gl.setClearColor(0x000000,0);
  gl.domElement.setAttribute('aria-hidden','true');stage.append(gl.domElement);
 }catch(error){console.warn('Image connections require WebGL.',error)}
 const css=new CSS3DRenderer();css.domElement.className='ispace-css';stage.append(css.domElement);
 // 나머지를 흐리게: 요소마다 opacity 를 주지 않고, 고른 사진 바로 뒤에 화면을 덮는 반투명 막 한 장을 세웁니다.
 // 막 뒤의 사진들은 한꺼번에 어두워지고, 막보다 카메라 쪽에 있는 사진은 잠깐 숨깁니다(.is-ghost).
 const veilEl=make('div','ispace-veil');veilEl.style.width=veilEl.style.height='100px';
 const veil=new CSS3DObject(veilEl);veilEl.style.pointerEvents='none';scene.add(veil);
 const state={open:false,focus:null,hover:null,dragging:false,raf:0,navigated:false,onClose:null,moving:false};
 let sel=null,back=null,pagesTimer=0;   // sel: 고른 사진과 카메라 전환, back: 바깥으로 돌아가는 전환
 const initialOrientation=new THREE.Quaternion().setFromEuler(new THREE.Euler(-.12,.2,0));
 const rig={target:new THREE.Vector3(),orientation:initialOrientation.clone(),dist:1500};
 const goal={target:new THREE.Vector3(),orientation:initialOrientation.clone(),dist:1500};
 const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
 const roll=new THREE.Quaternion(),deltaRotation=new THREE.Quaternion();
 const zAxis=new THREE.Vector3(0,0,1),xAxis=new THREE.Vector3(1,0,0),yAxis=new THREE.Vector3(0,1,0);
 const view=new THREE.Vector3(),side=new THREE.Vector3(),forward=new THREE.Vector3(),offset=new THREE.Vector3();
 let cards=[],edges=[],layoutTimer=0,last=performance.now(),returnFocus=null,background=[];
 let geometry=new THREE.BufferGeometry(),positions=new Float32Array(0),colors=new Float32Array(0);
 const material=new THREE.LineBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,toneMapped:false});
 const connections=new THREE.LineSegments(geometry,material);connections.frustumCulled=false;diagram.add(connections);
 const keywordRGB=new Map(KEYWORDS.list.map(k=>[k.id,new THREE.Color(k.color)]));
 const candidates=DATA.images.filter(image=>image.url&&imageReview(image).publicUse!=='denied');
 // Allocate once from the archive, before requests finish. Failure never shifts
 // another photo's coordinates. Only loaded entries become visible endpoints.
 const layout=networkLayout(candidates,CARD_H);
 const overviewCenter=new THREE.Vector3();let overview=1500;

 function updateOverview(orientation=initialOrientation){
  if(!cards.length){overviewCenter.set(0,0,0);overview=1500;return}
  const box=new THREE.Box3();
  for(const c of cards)box.expandByPoint(c.home);
  box.getCenter(overviewCenter);
  const inverse=orientation.clone().invert(),tan=Math.tan(camera.fov*Math.PI/360);
  overview=300;
  for(const c of cards){
   view.copy(c.home).sub(overviewCenter).applyQuaternion(inverse);
   const radius=Math.hypot(c.width,c.height)/2;
   overview=Math.max(overview,view.z+(Math.abs(view.y)+radius)/(tan*.88),view.z+(Math.abs(view.x)+radius)/(tan*camera.aspect*.88));
  }
 }
 function rebuild(){
  layoutTimer=0;cards=entries.filter(e=>e.status==='loaded');
  for(const c of cards)if(!c.object.parent)scene.add(c.object);
  edges=keywordEdges(cards,KEYWORDS.list);
  geometry.dispose();geometry=new THREE.BufferGeometry();connections.geometry=geometry;
  positions=new Float32Array(edges.length*6);colors=new Float32Array(edges.length*8);
  geometry.setAttribute('position',new THREE.BufferAttribute(positions,3).setUsage(THREE.DynamicDrawUsage));
  geometry.setAttribute('color',new THREE.BufferAttribute(colors,4));
  updateOverview();
  if(!state.navigated){goal.target.copy(overviewCenter);goal.dist=overview}
  buildLists();
  root.dataset.loaded=String(cards.length);root.dataset.omitted=String(entries.filter(e=>e.status==='failed').length);
  paint();start();
 }
 function scheduleRebuild(){if(!layoutTimer)layoutTimer=setTimeout(rebuild,100)}

 const entries=layout.entries.map(item=>{
  const {image,position,scale}=item,review=imageReview(image);
  const card=make('figure','ispace-card');card.tabIndex=0;card.setAttribute('role','button');
  card.setAttribute('aria-label',image.object+' 사진 확대');card.style.setProperty('--k',K);
  card.dataset.imageId=image.id;card.dataset.publicUse=review.publicUse;
  const img=make('img');img.alt='';img.referrerPolicy='no-referrer';img.decoding='async';img.draggable=false;
  card.append(img);
  const object=new CSS3DObject(card);object.scale.setScalar(1/K);object.position.set(position.x,position.y,position.z);
  const entry={...item,card,img,object,review,home:object.position.clone(),status:'pending',failure:null,width:0,height:0,ghost:false};
  const settle=(ok,reason)=>{
   if(entry.status!=='pending')return;
   clearTimeout(timeout);img.onload=null;img.onerror=null;
   if(!ok||!img.naturalWidth||!img.naturalHeight){
    entry.status='failed';entry.failure=reason||'empty-image';card.remove();img.removeAttribute('src');scheduleRebuild();return;
   }
   entry.status='loaded';const ratio=img.naturalWidth/img.naturalHeight;
   entry.height=Math.min(CARD_H*scale,CARD_H*scale*1.7/ratio);entry.width=entry.height*ratio;
   card.style.width=entry.width*K+'px';card.style.height=entry.height*K+'px';
   scheduleRebuild();
  };
  const timeout=setTimeout(()=>settle(false,'timeout'),20000);
  img.onload=()=>settle(true);img.onerror=()=>settle(false,'load-error');img.src=image.url;
  return entry;
 });
 function paint(){
  const active=state.hover||state.focus;
  cards.forEach(c=>{
   const related=active&&c.image.keywords.some(k=>active.image.keywords.includes(k));
   c.card.classList.toggle('is-dim',Boolean(!state.focus&&active&&c!==active&&!related));
   c.card.classList.toggle('is-active',c===active);
  });
  edges.forEach((edge,i)=>{
   const shared=active&&active.image.keywords.includes(edge.keyword.id);
   const alpha=active?(shared?1:.035):.55,color=keywordRGB.get(edge.keyword.id);
   colors.set([color.r,color.g,color.b,alpha,color.r,color.g,color.b,alpha],i*8);
  });
  if(geometry.attributes.color)geometry.attributes.color.needsUpdate=true;
 }
 // ── 고르기: 카메라가 앞으로 날아가고, 나머지는 막 뒤로 물러나며, 정보와 같은 사물의 사진 창이 열립니다 ──
 const lookM=new THREE.Matrix4(),upV=new THREE.Vector3(),dirV=new THREE.Vector3();
 const isMobile=()=>innerWidth<=768;
 function frontDistance(entry){
  // 고른 사진이 화면의 약 68%를 차지하는 거리(모바일은 폭 90%)
  const half=Math.tan(camera.fov*Math.PI/360);
  const byHeight=(entry.height/2)/half/FRONT_FILL;
  const byWidth=(entry.width/2)/(half*camera.aspect)/(isMobile()?.9:FRONT_FILL);
  return Math.max(byHeight,byWidth)+2;
 }
 function select(entry){
  if(entry.status!=='loaded'||sel?.entry===entry)return;
  if(sel)settle(sel.entry);
  hidePages();back=null;
  // 카메라가 있던 쪽에 그대로 서서 고른 사진을 똑바로(위는 위) 봅니다.
  dirV.copy(camera.position).sub(entry.home);if(dirV.lengthSq()<1e-6)dirV.set(0,0,1);dirV.normalize();
  upV.set(0,1,0).applyQuaternion(camera.quaternion);
  lookM.lookAt(dirV.clone().add(entry.home),entry.home,upV);
  const toward=new THREE.Quaternion().setFromRotationMatrix(lookM);
  const front=frontDistance(entry);
  sel={entry,front,dist:front,t:reduced?1:0,float:0,
   fromTarget:rig.target.clone(),fromOrientation:rig.orientation.clone(),fromDist:rig.dist,
   fromQ:entry.object.quaternion.clone(),cardQ:toward.clone()};
  goal.orientation.copy(toward);
  state.focus=entry;state.hover=null;state.navigated=true;
  entry.card.classList.add('is-focus');
  fillPanel(entry);markRow(entry);
  root.classList.add('is-open');panel.setAttribute('aria-hidden','false');lists.forEach(l=>l.setAttribute('aria-hidden','false'));
  pagesTimer=setTimeout(()=>{if(sel?.entry===entry)showPages(entry)},reduced?0:PAGES_DELAY);
  paint();start();
 }
 // 떠 있던 사진을 제자리에
 function settle(entry){
  entry.object.position.copy(entry.home);
  entry.card.classList.remove('is-focus');
 }
 function deselect(){
  if(!sel)return;
  settle(sel.entry);hidePages();clearGhosts();
  sel=null;state.focus=null;state.hover=null;
  // 카메라가 지금 바라보는 방향 그대로 전체가 보이는 거리로 0.7초 동안 물러납니다.
  updateOverview(rig.orientation);
  goal.target.copy(overviewCenter);goal.orientation.copy(rig.orientation);goal.dist=overview;
  back={t:reduced?1:0,fromTarget:rig.target.clone(),fromDist:rig.dist};
  markRow(null);
  root.classList.remove('is-open');panel.setAttribute('aria-hidden','true');lists.forEach(l=>l.setAttribute('aria-hidden','true'));
  paint();start();
 }
 // 아무것도 고르지 않은 상태의 빈 곳 누르기: 처음 전체 배치로
 function resetOverview(){
  state.hover=null;state.navigated=false;back=null;updateOverview();
  goal.target.copy(overviewCenter);goal.orientation.copy(initialOrientation);goal.dist=overview;paint();start();
 }

 // ── 막과 ghost: 고른 사진의 가장 먼 모서리보다 조금 뒤에 막을 세우고, 막에 걸치거나 그 앞의 사진은 숨깁니다 ──
 const ghostV=new THREE.Vector3(),viewDir=new THREE.Vector3();
 function setGhost(c,on){if(c.ghost===on)return;c.ghost=on;c.card.classList.toggle('is-ghost',on)}
 function clearGhosts(){cards.forEach(c=>setGhost(c,false))}
 function updateVeil(){
  camera.getWorldDirection(viewDir);
  if(!sel){veil.position.copy(camera.position).addScaledVector(viewDir,camera.far*.9);veil.quaternion.copy(camera.quaternion);return}
  const selDepth=ghostV.copy(sel.entry.object.position).sub(camera.position).dot(viewDir);
  const radius=Math.hypot(sel.entry.width,sel.entry.height)/2;
  const veilDepth=Math.max(8,selDepth+radius+6);
  veil.position.copy(camera.position).addScaledVector(viewDir,veilDepth);
  veil.quaternion.copy(camera.quaternion);
  const half=Math.tan(camera.fov*Math.PI/360)*veilDepth*Math.max(1,camera.aspect)*1.6;
  veil.scale.setScalar(half/50);
  for(const c of cards){
   if(c===sel.entry){setGhost(c,false);continue}
   const depth=ghostV.copy(c.object.position).sub(camera.position).dot(viewDir);
   setGhost(c,depth-Math.hypot(c.width,c.height)/2<veilDepth);
  }
 }

 // ── 정보: PC는 양옆 목록, 모바일은 아래 패널 ─────────────────────────────
 const pad2=n=>String(n).padStart(2,'0');
 const products=window.WORKSHOP_PRODUCTS||{};
 const keywordLabel=id=>KEYWORDS.byId.get(id)?.label;
 let order=[];const rowOf=new Map();
 function safeHref(url){try{const u=new URL(url);return /^https?:$/.test(u.protocol)?u.href:''}catch{return ''}}
 function shortAddress(url){try{const u=new URL(url);return (u.hostname.replace(/^www\./,'')+u.pathname).replace(/\/$/,'')}catch{return url||''}}
 function buildLists(){
  // 사물 단위로 묶어, 두 목록 중 짧은 쪽에 차례로 넣습니다(참고 사이트의 왼쪽 웹·오른쪽 책 두 줄기).
  const groups=new Map();
  for(const c of [...cards].sort((a,b)=>a.image.person-b.image.person||Number(a.image.id)-Number(b.image.id))){
   if(!groups.has(c.image.person))groups.set(c.image.person,[]);groups.get(c.image.person).push(c);
  }
  const sides=[[],[]];
  for(const g of groups.values())(sides[0].length<=sides[1].length?sides[0]:sides[1]).push(...g);
  order=[...sides[0],...sides[1]];rowOf.clear();
  sides.forEach((side,si)=>{
   const ul=lists[si].querySelector('ul');ul.replaceChildren();
   for(const c of side){
    const li=make('li','ispace-list-item'),color=c.rowColor||(c.rowColor=neonRgba());
    const chip=(text,cls)=>{const b=make('button','ispace-tag '+cls);b.type='button';b.textContent=text;b.tabIndex=-1;return b};
    li.append(chip(c.image.owner,'ispace-item-credit'),chip(c.image.object,'ispace-item-title'),chip(c.image.author,'ispace-item-size'));
    const href=safeHref(c.image.page||c.image.url);
    if(href){const a=make('a','ispace-tag ispace-item-open');a.href=href;a.target='_blank';a.rel='noopener noreferrer';a.innerHTML='열기'+ARROW;a.tabIndex=-1;li.append(a)}
    for(const el of li.children){el.style.backgroundColor=color;el.style.color='#000'}
    li.addEventListener('click',e=>{if(e.target.closest('a'))return;e.preventDefault();select(c)});
    ul.append(li);rowOf.set(c,li);
   }
  });
  if(sel)markRow(sel.entry);
 }
 function markRow(entry){
  rowOf.forEach(li=>li.classList.remove('is-selected'));
  lists.forEach(l=>l.querySelectorAll('button,a').forEach(el=>el.tabIndex=-1));
  const li=entry&&rowOf.get(entry);if(!li)return;
  li.classList.add('is-selected');li.querySelectorAll('button,a').forEach(el=>el.tabIndex=0);
  const box=li.parentNode,top=li.getBoundingClientRect().top-box.getBoundingClientRect().top+box.scrollTop;
  box.scrollTo({top:top-box.clientHeight/2+li.offsetHeight/2,behavior:reduced?'auto':'smooth'});
 }
 function setTags(container,items){
  container.replaceChildren();const seen=new Set();
  for(const text of items){if(!text||seen.has(text))continue;seen.add(text);container.append(Object.assign(make('span','ispace-tag'),{textContent:text}))}
 }
 function fillPanel(entry){
  const {image}=entry,i=order.indexOf(entry);
  ui.index.textContent='Image '+pad2(i+1)+' / '+order.length;
  ui['title-ko'].textContent=image.object||'';
  const en=products[image.person]?.name||'';ui['title-en'].textContent=en;ui['title-en'].hidden=!en||en===image.object;
  setTags(ui.meta,[image.owner,image.author,...image.keywords.map(keywordLabel)]);
  const phrases=[...new Set((image.keywordEvidence||[]).flatMap(e=>e.phrases))].slice(0,4);
  ui.desc.textContent=phrases.map(p=>'“'+p+'”').join(' ');ui.desc.hidden=!phrases.length;
  const href=safeHref(image.page||image.url);ui.open.hidden=!href;if(href)ui.open.href=href;
 }

 // ── 같은 사물의 사진 창: 에디토리얼 image-window 와 같은 크기·자리 규칙 ───────────
 function pageWindowSize(ratio){
  const W=innerWidth,H=innerHeight,mobile=W<=768,large=W>=1920,bar=mobile?28:36;
  const maxW=mobile?clamp(W*.38,120,160):clamp(W*.2,180,large?Math.round(W*.22):380);
  const maxH=mobile?clamp(H*.25,120,190):clamp(H*.3,200,large?Math.round(H*.38):400);
  const minW=mobile?120:150,minH=mobile?100:150;
  let w=maxW,h=w/ratio;
  if(h>maxH){h=maxH;w=h*ratio}if(w<minW){w=minW;h=w/ratio}if(h<minH){h=minH;w=h*ratio}
  return {w:Math.round(w),h:Math.round(h)+bar};
 }
 const rand=(a,b)=>a+Math.random()*(b-a);
 function pageWindowPosition(index,w,h){
  const W=innerWidth,H=innerHeight,insetX=clamp(W*.03,24,56),insetY=clamp(H*.04,24,56);
  const maxX=Math.max(insetX,W-w-insetX),maxY=Math.max(insetY,H-h-insetY);
  if(W<=768){
   // 가운데(고른 사진이 있는 곳)는 비워 두고 무작위로
   const gap=parseFloat(getComputedStyle(document.documentElement).fontSize)*(W<=599?8:12);
   for(let a=0;a<36;a++){
    const x=clamp(insetX+Math.random()*Math.max(0,maxX-insetX),insetX,maxX),y=clamp(insetY+Math.random()*Math.max(0,maxY-insetY),insetY,maxY);
    if(Math.abs(x+w/2-W/2)<gap&&Math.abs(y+h/2-H/2)<gap)continue;
    return {x:Math.round(x),y:Math.round(y)};
   }
   return {x:Math.round(insetX),y:Math.round(insetY)};
  }
  const upper=clamp(insetY+H*.02,insetY,maxY),lower=clamp(H-h-insetY-H*.02,insetY,maxY),middle=clamp((H-h)/2,insetY,maxY);
  const left=insetX,right=clamp(W-w-insetX,insetX,maxX),leftC=clamp(W*.18-w/2,insetX,maxX),rightC=clamp(W*.82-w/2,insetX,maxX);
  const spots=[{x:left,y:upper},{x:right,y:upper},{x:leftC,y:lower},{x:rightC,y:lower},{x:left,y:middle},{x:right,y:middle}];
  const s=spots[index%spots.length];
  return {x:Math.round(s.x+rand(-12,12)),y:Math.round(s.y+rand(-12,12))};
 }
 function hidePages(){clearTimeout(pagesTimer);pagesTimer=0;pages.replaceChildren();pages.setAttribute('aria-hidden','true')}
 function showPages(entry){
  hidePages();
  const siblings=cards.filter(c=>c!==entry&&c.image.person===entry.image.person).slice(0,isMobile()?4:5);
  if(!siblings.length)return;
  siblings.forEach((c,i)=>{
   const ratio=c.width&&c.height?c.width/c.height:.75,size=pageWindowSize(ratio),pos=pageWindowPosition(i,size.w,size.h);
   const win=make('div','ispace-pagewin');
   Object.assign(win.style,{width:size.w+'px',height:size.h+'px',left:pos.x+'px',top:pos.y+'px',zIndex:String(10+i)});
   win.innerHTML='<div class="ispace-pagewin-bar"><div class="ispace-pagewin-dots"><span></span><span></span><span></span></div><div class="ispace-pagewin-address"></div><div class="ispace-pagewin-meta"><span></span><span></span><span></span></div></div><div class="ispace-pagewin-stage"></div>';
   win.querySelector('.ispace-pagewin-address').textContent=shortAddress(c.image.page)||c.image.object+' / Detail '+pad2(i+1);
   const img=make('img');img.alt=c.image.object;img.referrerPolicy='no-referrer';img.decoding='async';img.draggable=false;img.src=c.image.url;
   win.querySelector('.ispace-pagewin-stage').append(img);
   makeDraggable(win);pages.append(win);
   setTimeout(()=>win.classList.add('is-visible'),60+i*90);
  });
  pages.setAttribute('aria-hidden','false');
 }
 // 사진 창은 끌어서 옮길 수 있습니다 — 무대의 회전 끌기와 섞이지 않게 이벤트를 막습니다.
 function makeDraggable(win){
  let d=null;
  win.addEventListener('pointerdown',e=>{
   if(e.button!==0)return;d={x:e.clientX-win.offsetLeft,y:e.clientY-win.offsetTop};win.style.zIndex='40';
   try{win.setPointerCapture(e.pointerId)}catch{}e.stopPropagation();
  });
  win.addEventListener('pointermove',e=>{if(!d)return;win.style.left=Math.round(e.clientX-d.x)+'px';win.style.top=Math.round(e.clientY-d.y)+'px';e.stopPropagation()});
  for(const type of ['pointerup','pointercancel'])win.addEventListener(type,e=>{d=null;e.stopPropagation()});
 }
 panel.querySelector('.ispace-panel-close').addEventListener('click',deselect);

 function cardAt(target){const el=target?.closest?.('.ispace-card');return cards.find(c=>c.card===el&&!c.ghost)||null}
 function hoverAt(target){
  const entry=cardAt(target);stage.classList.toggle('is-hovering',Boolean(entry));
  if(sel)return;   // 고른 뒤에는 커서만 바뀝니다(참고 사이트와 같음)
  if(entry!==state.hover){state.hover=entry;paint();start()}
 }
 function arcball(x,y){
  const rect=stage.getBoundingClientRect(),s=Math.min(rect.width,rect.height);
  const p=new THREE.Vector3((2*(x-rect.left)-rect.width)/s,(rect.height-2*(y-rect.top))/s,0);
  const d=p.lengthSq();if(d<=1)p.z=Math.sqrt(1-d);else p.normalize();return p;
 }
 function zoom(factor){
  // 고른 상태: 고른 사진 둘레에서 0.45~2.5배 거리. 아니면 사진 사이까지 들어갈 수 있습니다.
  if(sel){sel.dist=clamp(sel.dist*factor,sel.front*.45,sel.front*2.5);start();return}
  goal.dist=clamp(goal.dist*factor,18,overview*3);state.navigated=true;start();
 }
 const pointers=new Map();let down=null,pinch=0;
 stage.addEventListener('pointerdown',e=>{
  if(e.button!==0)return;
  stage.setPointerCapture(e.pointerId);pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(pointers.size===1)down={card:cardAt(e.target),moved:0};
  if(pointers.size===2){const [a,b]=[...pointers.values()];pinch=Math.hypot(a.x-b.x,a.y-b.y);down.moved=10}
 });
 stage.addEventListener('pointermove',e=>{
  if(!pointers.has(e.pointerId)){hoverAt(e.target);return}
  const prev=pointers.get(e.pointerId),dx=e.clientX-prev.x,dy=e.clientY-prev.y;
  pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});down.moved+=Math.abs(dx)+Math.abs(dy);
  if(pointers.size===2){
   const [a,b]=[...pointers.values()],distance=Math.hypot(a.x-b.x,a.y-b.y);
   if(pinch)zoom(pinch/Math.max(1,distance));pinch=distance;
  }else if(down.moved>4){
   state.dragging=true;state.navigated=true;stage.classList.add('is-dragging');
   if(state.hover){state.hover=null;paint()}
   if(e.shiftKey&&!sel){
    const units=2*goal.dist*Math.tan(camera.fov*Math.PI/360)/stage.clientHeight;
    offset.set(-dx*units,dy*units,0).applyQuaternion(goal.orientation);goal.target.add(offset);
   }else{
    deltaRotation.setFromUnitVectors(arcball(e.clientX,e.clientY),arcball(prev.x,prev.y));
    goal.orientation.multiply(deltaRotation).normalize();
   }
  }
  start();
 });
 function release(e){
  pointers.delete(e.pointerId);
  if(down&&!state.dragging&&down.moved<5&&e.type==='pointerup'){
   // 고른 상태에서는 고른 사진 자체를 눌러도 그대로, 그 밖은 어디든 바로 바깥으로(참고 사이트 endPointer)
   if(sel){if(down.card!==sel.entry)deselect()}
   else if(down.card)select(down.card);else resetOverview();
  }
  if(pointers.size<2)pinch=0;
  if(!pointers.size){down=null;state.dragging=false;stage.classList.remove('is-dragging')}
 }
 stage.addEventListener('pointerup',release);stage.addEventListener('pointercancel',release);
 stage.addEventListener('click',e=>{if(e.detail===0){const entry=cardAt(e.target);if(entry)select(entry)}});
 stage.addEventListener('pointerleave',()=>{if(state.hover){state.hover=null;paint();start()}});
 stage.addEventListener('wheel',e=>{
  e.preventDefault();const unit=e.deltaMode===1?24:e.deltaMode===2?stage.clientHeight:1;
  if(sel){sel.dist=clamp(sel.dist+clamp(e.deltaY*unit,-500,500)*.3,sel.front*.45,sel.front*2.5);start();return}
  zoom(Math.exp(clamp(e.deltaY*unit,-500,500)*.0015));
 },{passive:false});
 root.addEventListener('focusin',e=>hoverAt(e.target));
 root.addEventListener('keydown',e=>{
  if(e.key==='Tab'){
   const extra=sel?[...root.querySelectorAll('.ispace-list-item.is-selected > *, .ispace-panel button, .ispace-panel a:not([hidden])')].filter(el=>el.offsetParent):[];
   const stops=[close,...cards.filter(c=>c.object.visible&&!c.ghost).map(c=>c.card),...extra],i=stops.indexOf(document.activeElement);
   e.preventDefault();stops[e.shiftKey?(i<=0?stops.length-1:i-1):(i+1)%stops.length].focus();return;
  }
  if(e.key==='Escape'){e.preventDefault();sel?deselect():hide();return}
  if(e.key.startsWith('Arrow')){
   e.preventDefault();state.navigated=true;
   const horizontal=e.key==='ArrowLeft'||e.key==='ArrowRight';
   const sign=e.key==='ArrowLeft'||e.key==='ArrowUp'?-1:1;
   goal.orientation.multiply(deltaRotation.setFromAxisAngle(horizontal?yAxis:xAxis,sign*.12)).normalize();start();
  }
  if(e.key==='+'||e.key==='='){e.preventDefault();zoom(.85)}
  if(e.key==='-'){e.preventDefault();zoom(1/.85)}
  if(e.key==='Enter'||e.key===' '){const entry=cardAt(e.target);if(entry){e.preventDefault();select(entry)}}
 });
 close.addEventListener('click',hide);

 function drawConnections(){
  forward.set(0,0,1).applyQuaternion(camera.quaternion);
  edges.forEach((edge,i)=>{
   const a=edge.a.object.position,b=edge.b.object.position;
   side.subVectors(b,a).cross(forward);
   if(side.lengthSq()<1e-8)side.set(1,0,0).applyQuaternion(camera.quaternion);
   side.normalize().multiplyScalar(edge.lane);
   positions.set([a.x+side.x,a.y+side.y,a.z+side.z,b.x+side.x,b.y+side.y,b.z+side.z],i*6);
  });
  if(geometry.attributes.position)geometry.attributes.position.needsUpdate=true;
 }
 const floatV=new THREE.Vector3(),cardQ=new THREE.Quaternion();
 function tick(now){
  state.raf=0;const dt=Math.min(.05,Math.max(.001,(now-last)/1000));last=now;
  const step=dt*60;   // 참고 사이트처럼 60fps 기준 프레임 단위
  let moving;
  if(sel){
   const e=sel.entry;
   // 고른 사진은 둥둥 뜹니다: 진폭 10, 좌우 6, 앞뒤 4(에디토리얼의 floating 과 같은 값)
   if(!reduced)sel.float+=.01*step;
   floatV.set(Math.sin(sel.float*.7)*6,Math.sin(sel.float)*10,Math.cos(sel.float*.5)*4).applyQuaternion(sel.cardQ);
   e.object.position.copy(e.home).add(floatV);
   if(sel.t<1){
    // 처음 1.1초는 있던 자리에서 Cubic.InOut 으로 섞어 들어갑니다.
    sel.t=Math.min(1,sel.t+dt*1000/SELECT_MS);const k=cubicInOut(sel.t);
    rig.target.lerpVectors(sel.fromTarget,e.object.position,k);
    rig.orientation.slerpQuaternions(sel.fromOrientation,goal.orientation,k);
    rig.dist=sel.fromDist+(sel.dist-sel.fromDist)*k;
    cardQ.slerpQuaternions(sel.fromQ,sel.cardQ,k);
   }else{
    // 그 뒤로는 프레임마다 18%씩 따라붙어 살짝 늦습니다. 끌면 고른 사진 둘레를 돕니다.
    const k=reduced?1:1-Math.pow(1-FOLLOW,step);
    rig.target.lerp(e.object.position,k);rig.orientation.slerp(goal.orientation,k);rig.dist+=(sel.dist-rig.dist)*k;
    cardQ.copy(sel.cardQ);   // 고른 사진은 월드에서 방향을 지킵니다 — 둘레를 돌면 비스듬히 보입니다
   }
   moving=sel.t<1||rig.target.distanceTo(e.object.position)>1.5||rig.orientation.angleTo(goal.orientation)>.001||Math.abs(rig.dist-sel.dist)>.05;
  }else if(back&&back.t<1){
   // 바깥으로: 0.7초 동안 지금 방향 그대로 물러납니다.
   back.t=Math.min(1,back.t+dt*1000/BACK_MS);const k=cubicInOut(back.t);
   rig.target.lerpVectors(back.fromTarget,goal.target,k);rig.dist=back.fromDist+(goal.dist-back.fromDist)*k;rig.orientation.copy(goal.orientation);
   moving=true;
  }else{
   back=null;
   const ease=reduced?1:1-Math.exp(-dt*9);
   rig.target.lerp(goal.target,ease);rig.orientation.slerp(goal.orientation,ease);rig.dist+=(goal.dist-rig.dist)*ease;
   moving=rig.target.distanceToSquared(goal.target)>.0001||rig.orientation.angleTo(goal.orientation)>.00001||Math.abs(rig.dist-goal.dist)>.001;
   if(!moving){rig.target.copy(goal.target);rig.orientation.copy(goal.orientation);rig.dist=goal.dist}
  }
  state.moving=moving;
  camera.quaternion.copy(rig.orientation);
  camera.position.set(0,0,rig.dist).applyQuaternion(rig.orientation).add(rig.target);
  camera.updateMatrixWorld();
  for(const c of cards){
   if(sel&&c===sel.entry)c.object.quaternion.copy(cardQ);
   else{roll.setFromAxisAngle(zAxis,c.roll);c.object.quaternion.copy(camera.quaternion).multiply(roll)}
   view.copy(c.object.position).applyMatrix4(camera.matrixWorldInverse);
   // CSS3D has no near-plane clipping; explicitly hide photos behind the lens.
   c.object.visible=view.z<-camera.near-1;
   c.card.tabIndex=c.object.visible&&!c.ghost?0:-1;c.card.setAttribute('aria-hidden',String(!c.object.visible||c.ghost));
  }
  updateVeil();
  drawConnections();if(gl)gl.render(diagram,camera);css.render(scene,camera);
  // 고른 사진이 떠 있는 동안에만 계속 그립니다. 고르지 않은 상태는 정지하면 멈춥니다.
  if((moving||sel)&&state.open&&!document.hidden)state.raf=requestAnimationFrame(tick);
 }
 function start(){
  if(!state.open||document.hidden)return;
  state.moving=true;   // 입력이 생기면 다음 프레임까지는 전환 중으로 봅니다
  if(state.raf)return;
  state.raf=requestAnimationFrame(tick);
 }
 function resize(){
  const w=stage.clientWidth,h=stage.clientHeight;if(!w||!h)return;
  camera.aspect=w/h;camera.updateProjectionMatrix();css.setSize(w,h);
  if(gl){gl.setPixelRatio(Math.min(devicePixelRatio||1,1.5));gl.setSize(w,h)}
  updateOverview();
  if(sel){const f=frontDistance(sel.entry);sel.dist*=f/sel.front;sel.front=f}
  else if(!state.navigated){goal.target.copy(overviewCenter);goal.dist=overview}
  start();
 }
 new ResizeObserver(resize).observe(stage);
 function show({onClose}={}){
  if(state.open)return;
  state.open=true;state.onClose=onClose||null;returnFocus=document.activeElement;
  background=[...document.body.children].filter(e=>e!==root).map(e=>[e,e.inert]);background.forEach(([e])=>e.inert=true);
  root.hidden=false;document.documentElement.classList.add('ispace-open');
  state.focus=null;state.hover=null;state.navigated=false;sel=null;back=null;goal.orientation.copy(initialOrientation);
  resize();rig.target.copy(goal.target);rig.orientation.copy(goal.orientation);rig.dist=goal.dist;
  last=performance.now();paint();start();close.focus();
 }
 function hide(){
  if(!state.open)return;
  if(sel){settle(sel.entry);sel=null;state.focus=null;hidePages();clearGhosts();markRow(null);root.classList.remove('is-open');
   panel.setAttribute('aria-hidden','true');lists.forEach(l=>l.setAttribute('aria-hidden','true'))}
  back=null;
  state.open=false;cancelAnimationFrame(state.raf);state.raf=0;
  root.hidden=true;document.documentElement.classList.remove('ispace-open');
  background.forEach(([e,inert])=>e.inert=inert);background=[];
  pointers.clear();down=null;state.dragging=false;stage.classList.remove('is-dragging');
  const done=state.onClose;state.onClose=null;if(done)done();else returnFocus?.focus?.();
 }
 document.addEventListener('visibilitychange',()=>{
  cancelAnimationFrame(state.raf);state.raf=0;if(!document.hidden){last=performance.now();start()}
 });
 function inspectScene(){
  // animating: 카메라 전환이 진행 중인지. 고른 사진의 둥둥 뜨기(floating)는 따로 보고합니다.
  return {open:state.open,focus:state.focus?.image.id||null,hover:state.hover?.image.id||null,animating:Boolean(state.raf)&&state.moving,floating:Boolean(sel),
   selection:sel?{front:sel.front,distance:sel.dist,windows:pages.children.length,row:Boolean(rowOf.get(sel.entry)?.classList.contains('is-selected')),
    ghosts:cards.filter(c=>c.ghost).map(c=>c.image.id),veil:getComputedStyle(veilEl).opacity}:null,
   camera:{position:camera.position.toArray(),target:rig.target.toArray(),distance:rig.dist,overview},
   images:DATA.images.map(image=>{const e=entries.find(e=>e.image.id===image.id);return {
    id:image.id,load:e?.status||(image.url?'excluded':'missing-url'),failure:e?.failure||null,review:e?.review||imageReview(image),
    position:e?.home.toArray()||null,width:e?.width||0,height:e?.height||0,visible:Boolean(e?.object.visible&&e.status==='loaded')};}),
   edges:edges.map((e,i)=>({a:e.a.image.id,b:e.b.image.id,keyword:e.keyword.id,color:e.keyword.color,evidence:e.evidence,
    endpoints:Array.from(positions.slice(i*6,i*6+6)),alpha:colors[i*8+3]}))};
 }
 return {show,hide,inspect:inspectScene};
}
