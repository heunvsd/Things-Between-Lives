/* Image 공간 — withok.kr World View(webs-beta.js)와 같은 구조로 만들었습니다.
   ┌ WebGL 캔버스(뒤) : 궤도선과 키워드 연결선
   └ CSS3D 층(앞)     : 사진 카드(진짜 <img>)
   두 층이 같은 카메라를 씁니다.

   · 사진은 기울어진 두 개의 고리(궤도) 위에 놓여 쉬지 않고 돕니다. 고리 평면은 몇 초마다 새 축으로 천천히 비틀리고,
     도는 속도도 0.4~1.9배 사이를 오갑니다.
   · 사진마다 색은 하나입니다: 그 사물의 첫 번째 키워드 색. 같은 색의 사진끼리 그 색의 선으로 잇습니다.
   · 가만히 두면 카메라가 가운데를 보며 천천히 돕니다. 끌기 = 둘레 돌기, 휠 = 가까이/멀리.
   · 사진을 누르면 앞으로 날아가 고르고(막·목록·패널·같은 사물의 사진 창), Esc·바깥 클릭으로 돌아옵니다. */
import * as THREE from 'three';
import {CSS3DRenderer,CSS3DObject} from 'three/addons/CSS3DRenderer.js';
import {imageReview} from './image-orbits.js?v=2';

const DATA=window.IMAGE_ARCHIVE,KEYWORDS=window.KeywordColors,COLORS=window.SiteColors;
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;

// ── 크기·속도: 참고 사이트와 같은 값 ─────────────────────────────────────
const K=4;                                   // DOM 을 K배 크게 만들고 3D 에서 1/K 로 — 가까이 가도 선명하게
const CARD_H=58;                             // 사진 높이(장면 단위). 너비는 원본 비율
const ORBIT_SPEED=reduced?0:.002;            // 가만히 있어도 가운데를 돌며 보는 카메라(rad/프레임, 한 바퀴 ≈ 50초)
const FLY_SPEED=reduced?0:.004;              // 궤도를 따라 도는 기준 속도 — 2~6초마다 0.4~1.9배로 바뀝니다
const TWIST_SPEED=reduced?0:.0024;           // 궤도 평면이 비틀리는 기준 속도
const FACE_LAG=.012;                         // 카메라에 가장 가까울 때 정면을 따라 도는 비율(프레임당)
const FAR_SLOW=.92;                          // 가장 멀면 가까울 때의 8% 속도로 정면을 찾습니다
const SELECT_MS=1100,BACK_MS=700,FOLLOW=.18,PAGES_DELAY=800,FRONT_FILL=.68;
const cubicInOut=t=>t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2;   // TWEEN.Easing.Cubic.InOut
const ARROW='<svg class="ispace-arrow" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 10.5h12.3l-5.4-5.4L12 3l9 9-9 9-2.1-2.1 5.4-5.4H3z"/></svg>';

let space;
export function open(options={}){if(!space)space=build();space.show(options)}
export function inspect(){return space?.inspect()||null}

function build(){
 const make=(tag,cls)=>{const e=document.createElement(tag);if(cls)e.className=cls;return e};
 const rand=(a,b)=>a+Math.random()*(b-a);
 const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
 const randomAxis=()=>new THREE.Vector3(rand(-1,1),rand(-1,1),rand(-1,1)).normalize();
 const isMobile=()=>innerWidth<=768;

 // ── 화면 뼈대 ────────────────────────────────────────────────────────
 const root=make('section');root.id='image-space';root.hidden=true;
 root.setAttribute('role','dialog');root.setAttribute('aria-modal','true');root.setAttribute('aria-label','사물들의 이미지 공간');
 const stage=make('div','ispace-stage');
 const close=make('button','ispace-close');close.type='button';close.setAttribute('aria-label','이미지 공간 닫기');
 const lists=[make('div','ispace-list ispace-list--left'),make('div','ispace-list ispace-list--right')];
 lists.forEach(l=>{l.setAttribute('aria-hidden','true');l.append(make('ul','ispace-list-items'))});
 const panel=make('aside','ispace-panel');panel.setAttribute('aria-hidden','true');
 panel.innerHTML=`<button type="button" class="ispace-panel-close" aria-label="선택 해제"><svg viewBox="0 0 24 24" aria-hidden="true"><line x1="6" y1="6" x2="18" y2="18"/><line x1="18" y1="6" x2="6" y2="18"/></svg></button>
  <div class="ispace-tags"><span class="ispace-tag" data-ui="index"></span></div>
  <div class="ispace-tags"><span class="ispace-tag ispace-tag--title" data-ui="title-ko" lang="ko"></span><span class="ispace-tag ispace-tag--title" data-ui="title-en" lang="en"></span></div>
  <div class="ispace-tags" data-ui="meta"></div>
  <p class="ispace-desc" data-ui="desc"></p>
  <a class="ispace-tag ispace-open" data-ui="open" target="_blank" rel="noopener noreferrer">열기${ARROW}</a>`;
 const ui=Object.fromEntries([...panel.querySelectorAll('[data-ui]')].map(e=>[e.dataset.ui,e]));
 const pages=make('div','ispace-pages');pages.setAttribute('aria-hidden','true');
 root.append(stage,lists[0],lists[1],panel,pages,close);document.body.append(root);

 // ── 장면·카메라·렌더러 ─────────────────────────────────────────────────
 const scene=new THREE.Scene(),diagram=new THREE.Scene();
 const camera=new THREE.PerspectiveCamera(50,1,1,20000);
 let gl=null;
 try{
  gl=new THREE.WebGLRenderer({antialias:true,alpha:true});gl.domElement.className='ispace-gl';
  gl.outputColorSpace=THREE.SRGBColorSpace;gl.setClearColor(0x000000,0);
  gl.domElement.setAttribute('aria-hidden','true');stage.append(gl.domElement);
 }catch(error){console.warn('Image connections require WebGL.',error)}
 const css=new CSS3DRenderer();css.domElement.className='ispace-css';stage.append(css.domElement);

 // ── 사진 한 장 = 한 색: 그 사물의 첫 번째 키워드 색 ───────────────────────
 const keywordOf=image=>KEYWORDS.byId.get(image.keywords?.[0])||null;
 const candidates=DATA.images.filter(image=>image.url&&imageReview(image).publicUse!=='denied');

 // ── 궤도 두 개: 사물 단위로 묶어 짧은 쪽 고리에 차례로 넣습니다(참고 사이트의 웹 고리·책 고리) ──
 const groups=new Map();
 for(const image of [...candidates].sort((a,b)=>a.person-b.person||Number(a.id)-Number(b.id))){
  if(!groups.has(image.person))groups.set(image.person,[]);groups.get(image.person).push(image);
 }
 const sides=[[],[]];
 for(const g of groups.values())(sides[0].length<=sides[1].length?sides[0]:sides[1]).push(...g);
 // 고리 안에서는 사물끼리 번갈아 놓아, 한 사물의 사진들이 고리 둘레에 고르게 흩어지게 합니다(같은 색 선이 고리 안을 가로지릅니다).
 sides.forEach((side,i)=>{
  const queues=[...side.reduce((m,im)=>m.set(im.person,[...(m.get(im.person)||[]),im]),new Map()).values()].sort((a,b)=>b.length-a.length);
  // 사물마다 자기 사진 수에 비례한 간격으로 자리를 받습니다.
  const slots=queues.flatMap(q=>q.map((im,k)=>({im,at:(k+.5)/q.length})));
  slots.sort((a,b)=>a.at-b.at||Number(a.im.id)-Number(b.im.id));
  sides[i]=slots.map(s=>s.im);
 });
 const ringRadius=(count,chord,min)=>Math.max(min,chord/(2*Math.sin(Math.PI/Math.max(3,count))));
 // 이웃 간격을 사진 높이의 1.35배로(사진 폭보다 조금 좁아 살짝 겹칩니다)
 const RADIUS=Math.max(ringRadius(sides[0].length,CARD_H*1.35,120),ringRadius(sides[1].length,CARD_H*1.35,100));
 const rings=[0,1].map(k=>{
  const group=new THREE.Group();
  group.setRotationFromAxisAngle(randomAxis(),k===0?rand(.5,.9):rand(-.9,-.5));
  group.userData={axis:randomAxis(),targetAxis:randomAxis(),speed:TWIST_SPEED*(k===0?1:-1),targetSpeed:TWIST_SPEED*(k===0?1:-1),
   retargetIn:rand(3,8)*60,radius:RADIUS,dir:k===0?1:-1,fly:FLY_SPEED,targetFly:FLY_SPEED,flyRetargetIn:rand(2,6)*60};
  scene.add(group);
  return group;
 });
 // 몇 초마다 새 축·비틀림 속도와 도는 속도를 뽑고, 그쪽으로 조금씩 옮겨 갑니다 — 회전이 예측되지 않게
 function twist(ring,step){
  const u=ring.userData;
  u.retargetIn-=step;
  if(u.retargetIn<=0){
   u.targetAxis=randomAxis();
   u.targetSpeed=TWIST_SPEED*rand(.4,1.8)*(Math.random()<.35?-1:1)*Math.sign(u.speed||1);
   u.retargetIn=rand(3,8)*60;
  }
  u.flyRetargetIn-=step;
  if(u.flyRetargetIn<=0){u.targetFly=FLY_SPEED*rand(.4,1.9);u.flyRetargetIn=rand(2,6)*60}
  u.axis.lerp(u.targetAxis,1-Math.pow(1-.01,step)).normalize();
  u.speed+=(u.targetSpeed-u.speed)*(1-Math.pow(1-.02,step));
  u.fly+=(u.targetFly-u.fly)*(1-Math.pow(1-.015,step));
  ring.rotateOnAxis(u.axis,u.speed*step);
 }
 // 궤도선: 고리마다 원 하나(WebGL). 매 프레임 고리의 기울기를 따라갑니다.
 const ringLines=rings.map(()=>{
  const pts=[];for(let i=0;i<=180;i++){const a=i/180*Math.PI*2;pts.push(new THREE.Vector3(Math.cos(a)*RADIUS,0,Math.sin(a)*RADIUS))}
  const line=new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts),new THREE.LineBasicMaterial({color:0xffffff,transparent:true,opacity:.32,depthWrite:false}));
  line.frustumCulled=false;diagram.add(line);return line;
 });

 // ── 카드 ─────────────────────────────────────────────────────────────
 let cards=[],edges=[],layoutTimer=0,order=[];
 const entries=sides.flatMap((side,ri)=>side.map((image,i)=>{
  const review=imageReview(image),keyword=keywordOf(image),color=keyword?.color||'#ffffff';
  const card=make('figure','ispace-card');card.tabIndex=0;card.setAttribute('role','button');
  card.setAttribute('aria-label',image.object+' 사진 확대');card.style.setProperty('--k',K);
  card.dataset.imageId=image.id;card.dataset.publicUse=review.publicUse;
  const img=make('img');img.alt='';img.referrerPolicy='no-referrer';img.decoding='async';img.draggable=false;card.append(img);
  const holder=new THREE.Group();                          // 궤도 위의 자리
  const object=new CSS3DObject(card);object.scale.setScalar(1/K);   // 자리 안에서 떠 있고 방향을 트는 카드
  holder.add(object);
  const entry={image,review,keyword,color,card,img,holder,object,ring:rings[ri],ringIndex:ri,
   angle:i/Math.max(1,side.length)*Math.PI*2,lag:FACE_LAG*rand(.6,1.5),faced:false,
   status:'pending',failure:null,width:0,height:0,ghost:false};
  place(entry);
  const settle=(ok,reason)=>{
   if(entry.status!=='pending')return;
   clearTimeout(timeout);img.onload=null;img.onerror=null;
   if(!ok||!img.naturalWidth||!img.naturalHeight){
    entry.status='failed';entry.failure=reason||'empty-image';card.remove();img.removeAttribute('src');scheduleRebuild();return;
   }
   entry.status='loaded';const ratio=img.naturalWidth/img.naturalHeight;
   // 원본 비율 그대로: 높이 CARD_H, 아주 넓은 사진은 폭이 높이의 1.7배를 넘지 않게
   entry.height=Math.min(CARD_H,CARD_H*1.7/ratio);entry.width=entry.height*ratio;
   card.style.width=entry.width*K+'px';card.style.height=entry.height*K+'px';
   scheduleRebuild();
  };
  const timeout=setTimeout(()=>settle(false,'timeout'),20000);
  img.onload=()=>settle(true);img.onerror=()=>settle(false,'load-error');img.src=image.url;
  return entry;
 }));
 // 궤도 위 각도에 맞춰 놓습니다(궤도 평면은 고리의 기울기가 정합니다)
 function place(entry){const r=entry.ring.userData.radius;entry.holder.position.set(Math.cos(entry.angle)*r,0,Math.sin(entry.angle)*r)}

 // ── 선: 같은 색(같은 첫 키워드)의 사진끼리 아카이브 순서대로 한 가닥으로 잇습니다.
 //    고리 순서로 이으면 선이 고리를 따라가며 사진 뒤에 숨으므로, 사물이 섞인 아카이브 순서로 고리 안쪽을 가로지르게 합니다. ──
 let geometry=new THREE.BufferGeometry(),positions=new Float32Array(0),colors=new Float32Array(0);
 const lineMaterial=new THREE.LineBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,toneMapped:false});
 const connections=new THREE.LineSegments(geometry,lineMaterial);connections.frustumCulled=false;diagram.add(connections);
 function colorEdges(list){
  const out=[],byKeyword=new Map();
  for(const c of list){if(!c.keyword)continue;if(!byKeyword.has(c.keyword.id))byKeyword.set(c.keyword.id,[]);byKeyword.get(c.keyword.id).push(c)}
  for(const [id,members] of byKeyword){
   members.sort((a,b)=>Number(a.image.id)-Number(b.image.id)||String(a.image.id).localeCompare(String(b.image.id)));
   for(let i=1;i<members.length;i++)out.push({a:members[i-1],b:members[i],keyword:members[i].keyword,color:new THREE.Color(members[i].keyword.color)});
  }
  return out;
 }
 function rebuild(){
  layoutTimer=0;cards=entries.filter(e=>e.status==='loaded');
  for(const c of cards){if(!c.holder.parent)c.ring.add(c.holder)}
  edges=colorEdges(cards);
  geometry.dispose();geometry=new THREE.BufferGeometry();connections.geometry=geometry;
  positions=new Float32Array(edges.length*6);colors=new Float32Array(edges.length*8);
  geometry.setAttribute('position',new THREE.BufferAttribute(positions,3).setUsage(THREE.DynamicDrawUsage));
  geometry.setAttribute('color',new THREE.BufferAttribute(colors,4));
  root.dataset.loaded=String(cards.length);root.dataset.omitted=String(entries.filter(e=>e.status==='failed').length);
  buildLists();paint();
 }
 function scheduleRebuild(){if(!layoutTimer)layoutTimer=setTimeout(rebuild,100)}

 // ── 막(veil): 고른 사진 바로 뒤에 반투명 막 한 장, 그 앞의 사진은 잠깐 숨김(.is-ghost) ─────
 const veilEl=make('div','ispace-veil');veilEl.style.width=veilEl.style.height='100px';
 const veil=new CSS3DObject(veilEl);veilEl.style.pointerEvents='none';scene.add(veil);

 // ── 상태 ─────────────────────────────────────────────────────────────
 const state={open:false,hover:null,raf:0,onClose:null,time:0};
 let selected=null,sel=null,back=null,pagesTimer=0,returnFocus=null,background=[];
 const orbit={theta:rand(0,Math.PI*2),phi:.18,distance:0,min:0,max:0};
 function setOrbitRange(){
  orbit.min=RADIUS+220;orbit.max=RADIUS+2600;
  orbit.distance=RADIUS+(isMobile()?820:320);   // 처음 보는 거리 — 가깝게. 휠로 축소하면 두 궤도 전체가 보입니다
 }
 setOrbitRange();
 const camState={pos:new THREE.Vector3(),target:new THREE.Vector3()};
 function orbitPosition(out){const d=orbit.distance,c=Math.cos(orbit.phi);return out.set(Math.sin(orbit.theta)*c*d,Math.sin(orbit.phi)*d,Math.cos(orbit.theta)*c*d)}
 orbitPosition(camState.pos);

 // ── 강조: 마우스를 올린 사진과 같은 색의 사진·선만 또렷하게 ──────────────────
 function paint(){
  const active=selected||state.hover;
  cards.forEach(c=>{
   const same=active&&c.keyword&&active.keyword&&c.keyword.id===active.keyword.id;
   c.card.classList.toggle('is-dim',Boolean(!selected&&active&&c!==active&&!same));
   c.card.classList.toggle('is-active',c===active);
  });
  edges.forEach((edge,i)=>{
   const alpha=active?(active.keyword&&edge.keyword.id===active.keyword.id?1:.035):.6;
   colors.set([edge.color.r,edge.color.g,edge.color.b,alpha,edge.color.r,edge.color.g,edge.color.b,alpha],i*8);
  });
  if(geometry.attributes.color)geometry.attributes.color.needsUpdate=true;
 }

 // ── 정면 보기: 카메라에서 멀수록 천천히 ─────────────────────────────────────
 const facer=new THREE.Object3D(),faceWorld=new THREE.Vector3(),parentQ=new THREE.Quaternion(),wantQ=new THREE.Quaternion();
 function faceCamera(entry,step){
  entry.holder.getWorldPosition(faceWorld);
  facer.position.copy(faceWorld);facer.lookAt(camera.position);
  entry.holder.getWorldQuaternion(parentQ);
  wantQ.copy(parentQ).invert().multiply(facer.quaternion);
  if(!entry.faced||reduced){entry.faced=true;entry.object.quaternion.copy(wantQ);return}
  const camR=camera.position.length(),d=faceWorld.distanceTo(camera.position);
  const near=Math.max(1,camR-RADIUS),t=clamp((d-near)/Math.max(1,camR+RADIUS-near),0,1);
  const lag=entry.lag*(1-FAR_SLOW*t);
  entry.object.quaternion.slerp(wantQ,1-Math.pow(1-lag,step));
 }

 // ── 고르기 ─────────────────────────────────────────────────────────────
 const selPos=new THREE.Vector3(),selQ=new THREE.Quaternion(),selWorldQ=new THREE.Quaternion(),selOff=new THREE.Vector3(),selDest=new THREE.Vector3();
 let floatTime=0;
 function frontDistance(entry){
  // 고른 사진이 화면의 약 68%를 차지하는 거리(모바일은 폭 90%)
  const half=Math.tan(camera.fov*Math.PI/360);
  return Math.max((entry.height/2)/half/FRONT_FILL,(entry.width/2)/(half*camera.aspect)/(isMobile()?.9:FRONT_FILL))+2;
 }
 function select(entry){
  if(entry.status!=='loaded'||selected===entry)return;
  if(selected)settleCard(selected);
  hidePages();back=null;selected=entry;state.hover=null;
  // 궤도는 멈추지 않습니다 — 카메라가 고른 사진을 따라갑니다. 카메라가 있던 쪽에 서서 똑바로 봅니다.
  const fd=frontDistance(entry);
  entry.holder.getWorldPosition(selPos);
  const dir=camState.pos.clone().sub(selPos).normalize();
  facer.position.copy(selPos);facer.lookAt(selPos.clone().add(dir));
  sel={theta:Math.atan2(dir.x,dir.z),phi:clamp(Math.asin(clamp(dir.y,-1,1)),-1.4,1.4),front:fd,dist:fd,u:reduced?1:0,t:reduced?1:0,
   fromPos:camState.pos.clone(),fromTarget:camState.target.clone(),
   fromQ:entry.object.getWorldQuaternion(new THREE.Quaternion()),toQ:facer.quaternion.clone()};
  entry.card.classList.add('is-focus');
  floatTime=0;
  fillPanel(entry);markRow(entry);
  root.classList.add('is-open');panel.setAttribute('aria-hidden','false');lists.forEach(l=>l.setAttribute('aria-hidden','false'));
  pagesTimer=setTimeout(()=>{if(selected===entry)showPages(entry)},reduced?0:PAGES_DELAY);
  paint();
 }
 // 떠 있던 사진을 제자리에(방향은 그대로 두고, 정면은 천천히 다시 찾아옵니다)
 function settleCard(entry){entry.object.position.set(0,0,0);entry.card.classList.remove('is-focus')}
 function deselect(){
  if(!selected)return;
  settleCard(selected);hidePages();clearGhosts();
  selected=null;sel=null;
  // 카메라가 있던 방향에서 궤도로 바로 돌아갑니다(0.7초)
  const p=camState.pos;
  orbit.theta=Math.atan2(p.x,p.z);orbit.phi=clamp(Math.asin(p.y/Math.max(1,p.length())),-1.2,1.2);
  back={u:reduced?1:0,fromPos:camState.pos.clone(),fromTarget:camState.target.clone()};
  markRow(null);
  root.classList.remove('is-open');panel.setAttribute('aria-hidden','true');lists.forEach(l=>l.setAttribute('aria-hidden','true'));
  paint();
 }
 function floatSelected(step){
  // 진폭 10, 좌우 6, 앞뒤 4(에디토리얼의 floating 과 같은 값)
  floatTime+=.01*step;
  selected.object.position.set(Math.sin(floatTime*.7)*6,Math.sin(floatTime)*10,Math.cos(floatTime*.5)*4);
 }
 // 고른 것을 따라가는 카메라: 처음 1.1초는 있던 자리에서 섞어 들어가고, 그 뒤로는 프레임마다 18%씩 따라붙습니다.
 function followSelected(step,dt){
  if(sel.u<1){sel.u=Math.min(1,sel.u+dt*1000/SELECT_MS);sel.t=cubicInOut(sel.u)}
  selected.holder.getWorldPosition(selPos);
  if(sel.t<1)selWorldQ.slerpQuaternions(sel.fromQ,sel.toQ,sel.t);else selWorldQ.copy(sel.toQ);
  selected.holder.getWorldQuaternion(selQ);
  selected.object.quaternion.copy(selQ.invert()).multiply(selWorldQ);   // 고른 사진은 월드에서 방향을 지킵니다
  const c=Math.cos(sel.phi);
  selOff.set(Math.sin(sel.theta)*c,Math.sin(sel.phi),Math.cos(sel.theta)*c).multiplyScalar(sel.dist);
  selDest.copy(selPos).add(selOff);
  if(sel.t<1){camState.pos.lerpVectors(sel.fromPos,selDest,sel.t);camState.target.lerpVectors(sel.fromTarget,selPos,sel.t)}
  else{const k=reduced?1:1-Math.pow(1-FOLLOW,step);camState.pos.lerp(selDest,k);camState.target.lerp(selPos,k)}
 }

 const ghostV=new THREE.Vector3(),viewDir=new THREE.Vector3();
 function setGhost(c,on){if(c.ghost===on)return;c.ghost=on;c.card.classList.toggle('is-ghost',on)}
 function clearGhosts(){cards.forEach(c=>setGhost(c,false))}
 function updateVeil(){
  camera.getWorldDirection(viewDir);
  if(!selected){veil.position.copy(camera.position).addScaledVector(viewDir,camera.far*.9);veil.quaternion.copy(camera.quaternion);return}
  selected.object.getWorldPosition(ghostV);
  const selDepth=ghostV.sub(camera.position).dot(viewDir);
  const veilDepth=Math.max(8,selDepth+Math.hypot(selected.width,selected.height)/2+6);
  veil.position.copy(camera.position).addScaledVector(viewDir,veilDepth);
  veil.quaternion.copy(camera.quaternion);
  veil.scale.setScalar(Math.tan(camera.fov*Math.PI/360)*veilDepth*Math.max(1,camera.aspect)*1.6/50);
  for(const c of cards){
   if(c===selected){setGhost(c,false);continue}
   c.holder.getWorldPosition(ghostV);
   setGhost(c,ghostV.sub(camera.position).dot(viewDir)-Math.hypot(c.width,c.height)/2<veilDepth);
  }
 }

 // ── 정보: PC는 양옆 목록(고리마다 하나), 모바일은 아래 패널 ─────────────────────
 const pad2=n=>String(n).padStart(2,'0');
 const products=window.WORKSHOP_PRODUCTS||{};
 const rowOf=new Map();
 const rgba=(hex,a)=>`rgba(${[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)).join(',')},${a})`;
 function safeHref(url){try{const u=new URL(url);return /^https?:$/.test(u.protocol)?u.href:''}catch{return ''}}
 function shortAddress(url){try{const u=new URL(url);return (u.hostname.replace(/^www\./,'')+u.pathname).replace(/\/$/,'')}catch{return url||''}}
 function buildLists(){
  order=[];rowOf.clear();
  [0,1].forEach(ri=>{
   const ul=lists[ri].querySelector('ul');ul.replaceChildren();
   for(const c of cards.filter(c=>c.ringIndex===ri).sort((a,b)=>a.image.person-b.image.person||Number(a.image.id)-Number(b.image.id))){
    order.push(c);
    const li=make('li','ispace-list-item');
    const chip=(text,cls)=>{const b=make('button','ispace-tag '+cls);b.type='button';b.textContent=text;b.tabIndex=-1;return b};
    li.append(chip(c.image.owner,'ispace-item-credit'),chip(c.image.object,'ispace-item-title'),chip(c.image.author,'ispace-item-size'));
    const href=safeHref(c.image.page||c.image.url);
    if(href){const a=make('a','ispace-tag ispace-item-open');a.href=href;a.target='_blank';a.rel='noopener noreferrer';a.innerHTML='열기'+ARROW;a.tabIndex=-1;li.append(a)}
    // 줄 색 = 그 사진의 색(한 사진에 한 색). 참고 사이트처럼 알파 0.88.
    for(const el of li.children){el.style.backgroundColor=rgba(c.color,.88);el.style.color=COLORS?.ink?COLORS.ink(c.color):'#000'}
    li.addEventListener('click',e=>{if(e.target.closest('a'))return;e.preventDefault();select(c)});
    ul.append(li);rowOf.set(c,li);
   }
  });
  if(selected)markRow(selected);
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
  const {image}=entry;
  ui.index.textContent='Image '+pad2(order.indexOf(entry)+1)+' / '+order.length;
  ui.index.style.boxShadow=`inset 0 0 0 1px ${entry.color}`;
  ui['title-ko'].textContent=image.object||'';
  const en=products[image.person]?.name||'';ui['title-en'].textContent=en;ui['title-en'].hidden=!en||en===image.object;
  setTags(ui.meta,[image.owner,image.author,entry.keyword?.label]);
  const phrases=[...new Set((image.keywordEvidence||[]).filter(e=>e.keyword===entry.keyword?.id).flatMap(e=>e.phrases))].slice(0,4);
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
 function pageWindowPosition(index,w,h){
  const W=innerWidth,H=innerHeight,insetX=clamp(W*.03,24,56),insetY=clamp(H*.04,24,56);
  const maxX=Math.max(insetX,W-w-insetX),maxY=Math.max(insetY,H-h-insetY);
  if(W<=768){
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
   const size=pageWindowSize(c.width&&c.height?c.width/c.height:.75),pos=pageWindowPosition(i,size.w,size.h);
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

 // ── 입력: 끌기(사방 궤도), 휠·두 손가락(거리), 누르기(고르기) ─────────────────
 function cardAt(target){const el=target?.closest?.('.ispace-card');return cards.find(c=>c.card===el&&!c.ghost)||null}
 const touches=new Map();let drag=null,pinchStart=null;
 const pinchDistance=()=>{const [a,b]=[...touches.values()];return a&&b?Math.hypot(a.x-b.x,a.y-b.y):0};
 stage.addEventListener('pointerdown',e=>{
  if(e.button!==0)return;
  if(e.pointerType==='touch'){
   touches.set(e.pointerId,{x:e.clientX,y:e.clientY});
   if(touches.size===2){drag=null;stage.classList.remove('is-dragging');pinchStart={dist:pinchDistance(),distance:sel?sel.dist:orbit.distance};return}
  }
  drag={x:e.clientX,y:e.clientY,moved:0,theta:sel?sel.theta:orbit.theta,phi:sel?sel.phi:orbit.phi,card:cardAt(e.target)};
  stage.classList.add('is-dragging');
  try{stage.setPointerCapture(e.pointerId)}catch{}
 });
 stage.addEventListener('pointermove',e=>{
  if(e.pointerType==='touch'&&touches.has(e.pointerId)){
   touches.set(e.pointerId,{x:e.clientX,y:e.clientY});
   if(pinchStart&&touches.size>=2){
    const d=pinchDistance();
    if(d>0&&pinchStart.dist>0){
     if(sel)sel.dist=clamp(pinchStart.distance*(pinchStart.dist/d),sel.front*.45,sel.front*2.5);
     else orbit.distance=clamp(pinchStart.distance*(pinchStart.dist/d),orbit.min,orbit.max);
    }
    return;
   }
  }
  if(drag){
   const dx=e.clientX-drag.x,dy=e.clientY-drag.y;drag.moved=Math.max(drag.moved,Math.abs(dx),Math.abs(dy));
   if(sel){sel.theta=drag.theta-dx*.006;sel.phi=clamp(drag.phi+dy*.005,-1.4,1.4)}        // 가까이서는 고른 것 둘레를 돕니다
   else{orbit.theta=drag.theta-dx*.005;orbit.phi=clamp(drag.phi+dy*.004,-1.2,1.2)}
   if(state.hover){state.hover=null;paint()}
   return;
  }
  const over=cardAt(e.target);stage.classList.toggle('is-hovering',Boolean(over));
  if(!selected&&over!==state.hover){state.hover=over;paint()}
 });
 function endPointer(e){
  if(e.pointerType==='touch'){touches.delete(e.pointerId);if(touches.size<2)pinchStart=null}
  if(!drag)return;
  const {moved,card}=drag;drag=null;stage.classList.remove('is-dragging');
  if(moved>6||e.type!=='pointerup')return;
  if(selected){if(card!==selected)deselect();return}   // 고른 사진 자체는 눌러도 그대로, 그 밖은 바로 바깥으로
  if(card)select(card);
 }
 stage.addEventListener('pointerup',endPointer);stage.addEventListener('pointercancel',endPointer);
 stage.addEventListener('pointerleave',()=>{if(state.hover){state.hover=null;paint()}});
 stage.addEventListener('click',e=>{if(e.detail===0){const entry=cardAt(e.target);if(entry)select(entry)}});
 stage.addEventListener('wheel',e=>{
  e.preventDefault();const unit=e.deltaMode===1?24:e.deltaMode===2?stage.clientHeight:1,dy=clamp(e.deltaY*unit,-500,500);
  if(sel)sel.dist=clamp(sel.dist+dy*.3,sel.front*.45,sel.front*2.5);
  else orbit.distance=clamp(orbit.distance+dy*.9,orbit.min,orbit.max);
 },{passive:false});
 root.addEventListener('keydown',e=>{
  if(e.key==='Tab'){
   const extra=selected?[...root.querySelectorAll('.ispace-list-item.is-selected > *, .ispace-panel button, .ispace-panel a:not([hidden])')].filter(el=>el.offsetParent):[];
   const stops=[close,...cards.filter(c=>!c.ghost).map(c=>c.card),...extra],i=stops.indexOf(document.activeElement);
   e.preventDefault();stops[e.shiftKey?(i<=0?stops.length-1:i-1):(i+1)%stops.length].focus();return;
  }
  if(e.key==='Escape'){e.preventDefault();selected?deselect():hide();return}
  if(e.key.startsWith('Arrow')){
   e.preventDefault();const o=sel||orbit,horizontal=e.key==='ArrowLeft'||e.key==='ArrowRight';
   if(horizontal)o.theta+=(e.key==='ArrowLeft'?-1:1)*.12;else o.phi=clamp(o.phi+(e.key==='ArrowUp'?-1:1)*.12,sel?-1.4:-1.2,sel?1.4:1.2);
  }
  if(e.key==='+'||e.key==='='||e.key==='-'){
   e.preventDefault();const f=e.key==='-'?1/.85:.85;
   if(sel)sel.dist=clamp(sel.dist*f,sel.front*.45,sel.front*2.5);else orbit.distance=clamp(orbit.distance*f,orbit.min,orbit.max);
  }
  if(e.key==='Enter'||e.key===' '){const entry=cardAt(e.target);if(entry){e.preventDefault();select(entry)}}
 });
 root.addEventListener('focusin',e=>{const entry=cardAt(e.target);if(entry&&!selected&&entry!==state.hover){state.hover=entry;paint()}});
 close.addEventListener('click',hide);

 // ── 매 프레임 ─────────────────────────────────────────────────────────
 const posA=new THREE.Vector3(),posB=new THREE.Vector3(),forward=new THREE.Vector3(),sideV=new THREE.Vector3();
 function drawConnections(){
  edges.forEach((edge,i)=>{
   edge.a.object.getWorldPosition(posA);edge.b.object.getWorldPosition(posB);
   positions.set([posA.x,posA.y,posA.z,posB.x,posB.y,posB.z],i*6);
  });
  if(geometry.attributes.position)geometry.attributes.position.needsUpdate=true;
 }
 let last=performance.now();
 function tick(now){
  state.raf=0;
  const dt=Math.min(.05,Math.max(.001,(now-last)/1000));last=now;const step=dt*60;   // 속도는 60fps 기준 프레임 단위
  state.time+=dt;
  // 고른 뒤에도 궤도는 계속 돕니다
  rings.forEach(ring=>twist(ring,step));
  for(const c of entries){c.angle+=c.ring.userData.fly*c.ring.userData.dir*step;place(c)}
  rings.forEach((ring,i)=>ringLines[i].quaternion.copy(ring.quaternion));
  if(selected&&!reduced)floatSelected(step);
  scene.updateMatrixWorld();
  for(const c of cards)if(c!==selected)faceCamera(c,step);
  if(selected&&sel)followSelected(step,dt);
  else if(back&&back.u<1){
   back.u=Math.min(1,back.u+dt*1000/BACK_MS);const k=cubicInOut(back.u);
   if(!drag)orbit.theta+=ORBIT_SPEED*step;
   camState.pos.lerpVectors(back.fromPos,orbitPosition(posA),k);camState.target.lerpVectors(back.fromTarget,posB.set(0,0,0),k);
  }else{
   back=null;
   if(!drag)orbit.theta+=ORBIT_SPEED*step;   // 가만히 있어도 가운데를 돌며 봅니다
   orbitPosition(camState.pos);camState.target.set(0,0,0);
  }
  camera.position.copy(camState.pos);camera.lookAt(camState.target);camera.updateMatrixWorld();
  if(selected)updateVeil();else{camera.getWorldDirection(viewDir);veil.position.copy(camera.position).addScaledVector(viewDir,camera.far*.9);veil.quaternion.copy(camera.quaternion)}
  drawConnections();
  if(gl)gl.render(diagram,camera);
  css.render(scene,camera);
  if(state.open&&!document.hidden)state.raf=requestAnimationFrame(tick);
 }
 function start(){if(!state.open||document.hidden||state.raf)return;last=performance.now();state.raf=requestAnimationFrame(tick)}
 function resize(){
  const w=stage.clientWidth,h=stage.clientHeight;if(!w||!h)return;
  camera.aspect=w/h;camera.updateProjectionMatrix();css.setSize(w,h);
  if(gl){gl.setPixelRatio(Math.min(devicePixelRatio||1,1.5));gl.setSize(w,h)}
  if(sel){const f=frontDistance(selected);sel.dist*=f/sel.front;sel.front=f}
 }
 new ResizeObserver(resize).observe(stage);
 document.addEventListener('visibilitychange',()=>{cancelAnimationFrame(state.raf);state.raf=0;if(!document.hidden)start()});

 function show({onClose}={}){
  if(state.open)return;
  state.open=true;state.onClose=onClose||null;returnFocus=document.activeElement;
  background=[...document.body.children].filter(e=>e!==root).map(e=>[e,e.inert]);background.forEach(([e])=>e.inert=true);
  root.hidden=false;document.documentElement.classList.add('ispace-open');
  setOrbitRange();orbitPosition(camState.pos);camState.target.set(0,0,0);back=null;
  resize();paint();start();close.focus();
 }
 function hide(){
  if(!state.open)return;
  if(selected){settleCard(selected);selected=null;sel=null;hidePages();clearGhosts();markRow(null);root.classList.remove('is-open');
   panel.setAttribute('aria-hidden','true');lists.forEach(l=>l.setAttribute('aria-hidden','true'))}
  state.open=false;cancelAnimationFrame(state.raf);state.raf=0;back=null;
  root.hidden=true;document.documentElement.classList.remove('ispace-open');
  background.forEach(([e,inert])=>e.inert=inert);background=[];
  touches.clear();drag=null;stage.classList.remove('is-dragging');state.hover=null;
  const done=state.onClose;state.onClose=null;if(done)done();else returnFocus?.focus?.();
 }

 // 읽기 전용 진단: 화면에는 표시하지 않습니다.
 function inspectScene(){
  const world=new THREE.Vector3();
  return {open:state.open,animating:Boolean(state.raf),radius:RADIUS,focus:selected?.image.id||null,hover:state.hover?.image.id||null,
   transition:Boolean((sel&&sel.u<1)||(back&&back.u<1)),
   camera:{position:camera.position.toArray(),target:camState.target.toArray(),orbit:{...orbit},distance:sel?camera.position.distanceTo(selected.holder.getWorldPosition(world)):orbit.distance},
   selection:sel?{front:sel.front,distance:sel.dist,windows:pages.children.length,row:Boolean(rowOf.get(selected)?.classList.contains('is-selected')),
    ghosts:cards.filter(c=>c.ghost).map(c=>c.image.id),veil:getComputedStyle(veilEl).opacity}:null,
   rings:rings.map(r=>({quaternion:r.quaternion.toArray(),fly:r.userData.fly,dir:r.userData.dir})),
   images:DATA.images.map(image=>{const e=entries.find(e=>e.image.id===image.id);return {
    id:image.id,load:e?.status||(image.url?'excluded':'missing-url'),failure:e?.failure||null,review:e?.review||imageReview(image),
    ring:e?.ringIndex??null,angle:e?.angle??null,color:e?.color||null,keyword:e?.keyword?.id||null,
    position:e&&e.status==='loaded'?e.holder.getWorldPosition(new THREE.Vector3()).toArray():null,width:e?.width||0,height:e?.height||0};}),
   edges:edges.map((e,i)=>({a:e.a.image.id,b:e.b.image.id,keyword:e.keyword.id,color:e.keyword.color,
    endpoints:Array.from(positions.slice(i*6,i*6+6)),alpha:colors[i*8+3]}))};
 }
 return {show,hide,inspect:inspectScene};
}
