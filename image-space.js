/* Image 공간 — 모든 사물의 사진을 z축(깊이) 방향으로 늘어놓고,
   같은 키워드를 가진 사진끼리 그 키워드의 색 선으로 잇습니다.

   참고한 구조(withok.kr/editorial-web-worldview-beta)와 같은 방식:
   ┌ WebGL 캔버스(뒤)  : 색 선만 그립니다. three.js LineSegments
   └ CSS3D 층(앞)      : 사진 카드. 진짜 DOM <img> 를 3D 행렬로 배치합니다
   두 층이 같은 카메라를 쓰므로 선과 사진이 같은 공간에 있는 것처럼 보입니다.

   조작: 끌기 = 회전 · 휠/위아래 화살표 = 깊이 이동 · Ctrl/Shift+휠, 두 손가락 = 가까이/멀리
         사진 누르기 = 그 앞으로 날아가 정보 보기 · 범례 누르기 = 한 키워드만 보기 · Esc = 닫기 */
import * as THREE from 'three';
import {CSS3DRenderer,CSS3DObject} from 'three/addons/CSS3DRenderer.js';

const DATA=window.IMAGE_ARCHIVE,KEYWORDS=window.KeywordColors;
const reduceMotion=matchMedia('(prefers-reduced-motion: reduce)').matches;

// ── 크기 ──────────────────────────────────────────────────────────────
const K=4;          // DOM 을 K배 크게 만들고 3D 에서 1/K 로 줄입니다 → 카메라가 다가가도 선명함
const CARD_H=84;    // 사진 높이(장면 단위)
const CAPTION_H=10; // 캡션 높이(장면 단위)
const DZ=32;        // 사진 사이의 z 간격 — 이것이 "z축으로 늘어놓기"의 핵심
const RADIUS=360;   // 축에서 떨어진 정도
const GOLDEN=Math.PI*(3-Math.sqrt(5));   // 황금각: 나선으로 돌려 놓으면 겹치지 않고 고르게 퍼집니다

let space=null;
export function open(options={}){
 if(!space)space=build();
 space.show(options);
}

function build(){
 const el=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e};
 // 0~1 사이의 고정된 난수. Math.random() 대신 써서 열 때마다 같은 배치가 나옵니다.
 const hash=n=>{const s=Math.sin((n+1)*12.9898)*43758.5453;return s-Math.floor(s)};

 // ── 화면 뼈대 ────────────────────────────────────────────────────────
 const root=el('section');root.id='image-space';root.hidden=true;
 root.setAttribute('role','dialog');root.setAttribute('aria-modal','true');root.setAttribute('aria-label','Image — 모든 사물의 사진');
 const stage=el('div','ispace-stage');
 const head=el('header','ispace-head');
 const title=el('h2','ispace-title','Image');title.lang='en';
 const count=el('p','ispace-count',`${DATA.images.length} images · ${new Set(DATA.images.map(i=>i.person)).size} objects`);count.lang='en';
 const legend=el('div','ispace-legend');legend.setAttribute('role','group');legend.setAttribute('aria-label','워크숍 키워드별 보기');
 const close=el('button','ispace-close','Close ×');close.type='button';close.lang='en';
 const hint=el('p','ispace-hint','끌어서 돌리기 · 휠로 깊이 이동 · 사진을 누르면 가까이');

 const info=el('aside','ispace-info');info.hidden=true;info.setAttribute('aria-live','polite');
 head.append(title,count,legend,close);
 root.append(stage,head,hint,info);
 document.body.append(root);

 // ── three.js: 장면·카메라·두 렌더러 ───────────────────────────────────
 const scene=new THREE.Scene();          // CSS3D 사진 카드용 장면
 const lineScene=new THREE.Scene();      // WebGL 선 전용 장면
 const camera=new THREE.PerspectiveCamera(50,1,1,20000);
 let gl=null;
 try{gl=new THREE.WebGLRenderer({antialias:true,alpha:true});gl.domElement.className='ispace-gl';stage.append(gl.domElement)}
 catch(error){console.warn('WebGL 을 쓸 수 없어 선 없이 사진만 보여 줍니다.',error)}
 const css=new CSS3DRenderer();css.domElement.className='ispace-css';stage.append(css.domElement);

 // ── 배치: 사물이 섞이도록 참여자별로 번갈아 뽑아 z 순서를 정합니다 ─────────
 // (같은 사물이 중심이 아니라, 모든 사물이 한 줄기 깊이 안에 섞여 있도록)
 const byPerson=new Map();
 for(const im of DATA.images){if(!byPerson.has(im.person))byPerson.set(im.person,[]);byPerson.get(im.person).push(im)}
 const queues=[...byPerson.values()].sort((a,b)=>b.length-a.length);
 const order=[];
 while(queues.some(q=>q.length))for(const q of queues)if(q.length)order.push(q.shift());

 const cards=order.map((image,i)=>{
  const angle=i*GOLDEN,r=RADIUS*(.35+.65*hash(i));
  const base=new THREE.Vector3(Math.cos(angle)*r*1.35,Math.sin(angle)*r*.8,-i*DZ);

  const card=el('figure','ispace-card');card.tabIndex=0;card.setAttribute('role','button');
  card.setAttribute('aria-label',`${image.object} — ${image.author}`);
  card.style.setProperty('--k',K);
  const frame=el('div','ispace-frame');
  const img=el('img');img.alt='';img.referrerPolicy='no-referrer';img.decoding='async';img.draggable=false;
  const caption=el('figcaption');
  const name=el('span','ispace-object',image.object);
  const dots=el('span','ispace-dots');
  for(const p of image.keywords){const dot=el('i');dot.style.background=KEYWORDS.byId.get(p).color;dot.title=KEYWORDS.byId.get(p).label;dots.append(dot)}
  caption.append(name,dots);frame.append(img);card.append(frame,caption);

  const object=new CSS3DObject(card);
  object.scale.setScalar(1/K);
  object.position.copy(base);
  scene.add(object);
  const entry={image,card,img,object,base,index:i,phase:hash(i+99)*Math.PI*2,width:CARD_H*4/3};
  setWidth(entry,4/3);
  img.addEventListener('load',()=>setWidth(entry,img.naturalWidth/img.naturalHeight||4/3));
  img.addEventListener('error',()=>{card.classList.add('is-broken');frame.replaceChildren(el('span','ispace-broken',image.object+' — 사진을 불러오지 못했습니다'))});
  img.src=image.url;
  return entry;
 });
 function setWidth(entry,ratio){
  ratio=Math.min(1.8,Math.max(.6,ratio));
  entry.width=CARD_H*ratio;
  entry.card.style.width=entry.width*K+'px';
  entry.card.querySelector('.ispace-frame').style.height=CARD_H*K+'px';
  entry.card.querySelector('figcaption').style.height=CAPTION_H*K+'px';
 }
 const DEPTH=(cards.length-1)*DZ;

 // ── 선: 키워드마다, 그 키워드를 가진 사진들을 z 순서대로 한 줄로 꿰어 잇습니다 ──
 // 모든 사진 쌍을 잇는 대신, 깊이를 따라 지나가는 한 가닥으로 연결합니다.
 const segments=[];   // {a,b,keyword}
 KEYWORDS.list.forEach((keyword,pi)=>{
  const members=cards.filter(c=>c.image.keywords.includes(keyword.id));
  for(let i=1;i<members.length;i++)segments.push({a:members[i-1],b:members[i],keyword,offset:((pi%7)-3)*1.2});
 });
 const positions=new Float32Array(segments.length*2*3);
 const colors=new Float32Array(segments.length*2*4);   // RGBA — 선마다 따로 밝기를 바꾸기 위해 알파까지
 const geometry=new THREE.BufferGeometry();
 geometry.setAttribute('position',new THREE.BufferAttribute(positions,3));
 geometry.setAttribute('color',new THREE.BufferAttribute(colors,4));
 const lineMaterial=new THREE.LineBasicMaterial({vertexColors:true,transparent:true,depthWrite:false});
 lineScene.add(new THREE.LineSegments(geometry,lineMaterial));
 const rgb=new Map(KEYWORDS.list.map(p=>[p.id,new THREE.Color(p.color)]));

 // ── 범례: 누르면 그 키워드만 남깁니다 ─────────────────────────────────────
 const state={open:false,onClose:null,hover:null,focus:null,only:null,dragging:false,lastInput:0,raf:0,time:0};
 for(const keyword of KEYWORDS.list){
  const n=cards.filter(c=>c.image.keywords.includes(keyword.id)).length;if(!n)continue;
  const b=el('button','ispace-key');b.type='button';b.dataset.keyword=keyword.id;b.setAttribute('aria-pressed','false');
  b.style.setProperty('--c',keyword.color);b.style.setProperty('--ink',window.SiteColors.ink(keyword.color));
  b.append(el('i'),el('span',null,keyword.label),el('small',null,String(n)));
  b.addEventListener('click',()=>{state.only=state.only===keyword.id?null:keyword.id;paint()});
  legend.append(b);
 }

 // ── 카메라: 목표점(target) 둘레를 도는 구면 좌표. 실제 값은 goal 을 향해 매 프레임 조금씩 다가갑니다 ──
 const overviewDistance=1550;
 const rig={target:new THREE.Vector3(0,0,-DEPTH*.45),theta:.2,phi:.08,dist:overviewDistance};
 const goal={target:rig.target.clone(),theta:rig.theta,phi:rig.phi,dist:rig.dist};
 const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
 function placeCamera(){
  const {theta,phi,dist,target}=rig;
  camera.position.set(target.x+Math.sin(theta)*Math.cos(phi)*dist,target.y+Math.sin(phi)*dist,target.z+Math.cos(theta)*Math.cos(phi)*dist);
  camera.lookAt(target);
 }

 // ── 입력 ─────────────────────────────────────────────────────────────
 const pointers=new Map();let down=null,pinch=0;
 stage.addEventListener('pointerdown',e=>{
  stage.setPointerCapture(e.pointerId);pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
  // 포인터 캡처 후에는 e.target 이 무대가 되므로, 누른 순간의 카드를 기억해 둡니다.
  down={x:e.clientX,y:e.clientY,card:e.target.closest?.('.ispace-card'),moved:0};
  if(pointers.size===2){const [p,q]=[...pointers.values()];pinch=Math.hypot(p.x-q.x,p.y-q.y)}
 });
 stage.addEventListener('pointermove',e=>{
  if(!pointers.has(e.pointerId)){hoverAt(e.target);return}
  const prev=pointers.get(e.pointerId),dx=e.clientX-prev.x,dy=e.clientY-prev.y;
  pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
  if(down)down.moved+=Math.abs(dx)+Math.abs(dy);
  if(pointers.size===2){
   const [p,q]=[...pointers.values()],d=Math.hypot(p.x-q.x,p.y-q.y);
   if(pinch)goal.dist=clamp(goal.dist*pinch/d,90,5000);pinch=d;
  }else if(down&&down.moved>4){
   if(!state.dragging){state.dragging=true;stage.classList.add('is-dragging');if(state.hover){state.hover=null;paint()}}
   goal.theta-=dx*.005;goal.phi=clamp(goal.phi+dy*.004,-1.25,1.25);
  }
  state.lastInput=performance.now();
 });
 const release=e=>{
  pointers.delete(e.pointerId);if(pointers.size<2)pinch=0;
  if(down&&!state.dragging&&e.type==='pointerup'){   // 거의 움직이지 않았으면 "누르기"
   const entry=down.card&&cards.find(c=>c.card===down.card);
   entry?focusOn(entry):unfocus();
  }
  if(!pointers.size){down=null;state.dragging=false;stage.classList.remove('is-dragging')}
 };
 stage.addEventListener('pointerup',release);stage.addEventListener('pointercancel',release);
 // Assistive activation fires click without pointer events.
 stage.addEventListener('click',e=>{
  if(e.detail!==0)return;
  const card=e.target.closest?.('.ispace-card'),entry=cards.find(c=>c.card===card);
  if(entry)focusOn(entry);
 });
 stage.addEventListener('wheel',e=>{
  e.preventDefault();state.lastInput=performance.now();
  if(state.hover){state.hover=null;paint()}   // 움직이면 마우스 아래 카드가 바뀌므로 강조를 풉니다
  const delta=e.deltaMode===1?e.deltaY*32:e.deltaY;
  if(e.ctrlKey||e.shiftKey)goal.dist=clamp(goal.dist*Math.exp(delta*.0015),90,5000);
  else{state.focus=null;info.hidden=true;goal.target.z=clamp(goal.target.z-delta*1.4,-DEPTH,0);paint()}   // 휠 = z축으로 들어가기/나오기
 },{passive:false});
 function hoverAt(target){
  const card=target?.closest?.('.ispace-card'),entry=card?cards.find(c=>c.card===card):null;
  if(entry!==state.hover){state.hover=entry;paint()}
 }
 stage.addEventListener('pointerleave',()=>{if(state.hover){state.hover=null;paint()}});
 root.addEventListener('keydown',e=>{
  if(e.key==='Tab'){
   const stops=[...root.querySelectorAll('button,a[href],[tabindex="0"]')].filter(el=>!el.disabled&&!el.closest('[hidden]'));
   const index=stops.indexOf(document.activeElement),next=e.shiftKey?(index<=0?stops.length-1:index-1):(index+1)%stops.length;
   if(stops[next]){e.preventDefault();stops[next].focus()}return;
  }
  if(e.key==='Escape'){e.preventDefault();state.focus?unfocus():hide();return}
  if(e.key==='ArrowUp'||e.key==='ArrowDown'){
   e.preventDefault();goal.target.z=clamp(goal.target.z+(e.key==='ArrowUp'?-1:1)*DZ*2,-DEPTH,0);state.lastInput=performance.now();
  }
  if((e.key==='Enter'||e.key===' ')&&e.target.classList?.contains('ispace-card')){e.preventDefault();const entry=cards.find(c=>c.card===e.target);if(entry)focusOn(entry)}
 });
 root.addEventListener('focusin',e=>{const entry=cards.find(c=>c.card===e.target);if(entry&&entry!==state.hover){state.hover=entry;paint()}});
 close.addEventListener('click',hide);

 // ── 사진 하나에 다가가기 ───────────────────────────────────────────────
 function focusOn(entry){
  state.focus=entry;
  goal.target.copy(entry.base);
  goal.dist=190;goal.phi=clamp(goal.phi,-.25,.25);
  showInfo(entry);paint();
 }
 function unfocus(){
  if(!state.focus)return;
  state.focus=null;info.hidden=true;goal.dist=overviewDistance;paint();
 }
 function chip(id,filled){
  const p=KEYWORDS.byId.get(id),c=el('span','ispace-chip'+(filled?' is-record':''),p.label);c.style.setProperty('--c',p.color);c.style.setProperty('--ink',window.SiteColors.ink(p.color));return c;
 }
 function showInfo({image}){
  info.replaceChildren();
  info.append(el('h3',null,image.object),el('p','ispace-meta',`${image.owner}님의 사물 · ${image.author}`));
  const keywords=el('div','ispace-chips');keywords.append(el('span','ispace-label','워크숍 글의 키워드'));
  image.keywords.forEach(p=>keywords.append(chip(p,image.recordKeywords.includes(p))));
  info.append(keywords);
  if(image.recordKeywords.length)info.append(el('p','ispace-small','채운 칸은 이 사진이 달린 기록에도 같은 키워드가 표시된 경우입니다.'));
  const evidence=el('p','ispace-caption');evidence.textContent=[...new Set((image.keywordEvidence||[]).flatMap(e=>e.phrases))].map(p=>'“'+p+'”').join(' · ');info.append(evidence);
  if(image.caption)info.append(el('p','ispace-caption',image.caption));
  if(image.rights)info.append(el('p','ispace-small',image.rights));
  const links=el('p','ispace-links');
  try{const u=new URL(image.page||image.url);const a=el('a',null,'사진 출처 ↗');a.href=u.href;a.target='_blank';a.rel='noopener noreferrer';links.append(a)}catch{}
  const story=el('button','ispace-story','이 사물의 이야기 읽기');story.type='button';
  story.addEventListener('click',()=>{hide();location.hash='person-'+image.person});
  links.append(story);info.append(links);info.hidden=false;
 }

 // ── 강조 상태를 카드 class 와 선의 알파값으로 그립니다 ─────────────────────
 function paint(){
  const active=state.focus||state.hover;
  const linked=new Set();
  if(active)for(const s of segments){if(s.a===active)linked.add(s.b);if(s.b===active)linked.add(s.a)}
  for(const c of cards){
   const outOfKeyword=state.only&&!c.image.keywords.includes(state.only);
   c.card.classList.toggle('is-dim',Boolean(outOfKeyword||(active&&c!==active&&!linked.has(c))));
   c.card.classList.toggle('is-active',c===active);
  }
  legend.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.keyword===state.only)));
  root.dataset.only=state.only||'';
  segments.forEach((s,i)=>{
   let alpha=.32;
   if(state.only)alpha=s.keyword.id===state.only?.95:.04;
   if(active)alpha=(s.a===active||s.b===active)&&(!state.only||s.keyword.id===state.only)?1:alpha*.25;
   const color=rgb.get(s.keyword.id);
   for(const k of [0,1]){const o=(i*2+k)*4;colors[o]=color.r;colors[o+1]=color.g;colors[o+2]=color.b;colors[o+3]=alpha}
  });
  geometry.attributes.color.needsUpdate=true;
 }

 // ── 매 프레임 ─────────────────────────────────────────────────────────
 const tmp=new THREE.Vector3();
 let last=performance.now();
 function tick(now){
  const step=Math.min(3,(now-last)/16.667);last=now;state.time+=step;
  // 아무것도 하지 않으면 천천히 돌며 둘러봅니다(참고 사이트의 ORBIT_SPEED 와 같은 역할)
  if(!reduceMotion&&!state.dragging&&!state.focus&&now-state.lastInput>2500)goal.theta+=.0012*step;
  const ease=reduceMotion?1:1-Math.pow(1-.08,step);
  rig.target.lerp(goal.target,ease);
  rig.theta+=(goal.theta-rig.theta)*ease;rig.phi+=(goal.phi-rig.phi)*ease;rig.dist+=(goal.dist-rig.dist)*ease;
  placeCamera();
  for(const c of cards){
   // 둥둥: 사진마다 다른 위상으로 위아래로 출렁입니다
   const bob=reduceMotion?0:Math.sin(state.time*.02+c.phase)*4;
   c.object.position.set(c.base.x,c.base.y+bob,c.base.z);
   // 카메라를 정면으로 보되, 살짝 늦게 따라 돕니다(빌보드)
   c.object.quaternion.slerp(camera.quaternion,reduceMotion?1:1-Math.pow(1-.08,step));
  }
  // 선의 양 끝을 카드의 현재 위치에 맞춥니다. 키워드마다 옆으로 조금씩 비켜서 가닥이 겹치지 않게 합니다.
  segments.forEach((s,i)=>{
   for(const [k,entry] of [[0,s.a],[1,s.b]]){
    tmp.set(s.offset,0,0).applyQuaternion(entry.object.quaternion).add(entry.object.position);
    positions.set([tmp.x,tmp.y,tmp.z],(i*2+k)*3);
   }
  });
  geometry.attributes.position.needsUpdate=true;
  if(gl)gl.render(lineScene,camera);
  css.render(scene,camera);
  state.raf=requestAnimationFrame(tick);
 }
 function resize(){
  const w=stage.clientWidth,h=stage.clientHeight;if(!w||!h)return;
  camera.aspect=w/h;camera.updateProjectionMatrix();
  css.setSize(w,h);
  if(gl){gl.setPixelRatio(Math.min(devicePixelRatio||1,2));gl.setSize(w,h)}
 }
 new ResizeObserver(resize).observe(stage);

 let returnFocus=null,background=[];
 function show({onClose}={}){
  if(state.open)return;
  state.open=true;state.onClose=onClose||null;returnFocus=document.activeElement;
  background=[...document.body.children].filter(el=>el!==root).map(el=>[el,el.inert]);
  for(const [el] of background)el.inert=true;
  root.hidden=false;document.documentElement.classList.add('ispace-open');
  resize();paint();last=performance.now();state.lastInput=performance.now();
  state.raf=requestAnimationFrame(tick);
  close.focus();
 }
 function hide(){
  if(!state.open)return;
  state.open=false;cancelAnimationFrame(state.raf);
  root.hidden=true;document.documentElement.classList.remove('ispace-open');
  for(const [el,inert] of background)el.inert=inert;background=[];
  state.focus=null;state.hover=null;info.hidden=true;goal.dist=overviewDistance;
  const done=state.onClose;state.onClose=null;
  if(done)done();else returnFocus?.focus?.();
 }
 document.addEventListener('visibilitychange',()=>{
  cancelAnimationFrame(state.raf);
  if(state.open&&!document.hidden){last=performance.now();state.raf=requestAnimationFrame(tick)}
 });
 return {show,hide};
}
