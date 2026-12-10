/* Image 공간 — withok.kr World View(webs-beta.js)와 같은 구조로 만들었습니다.
   ┌ WebGL 캔버스(뒤) : 궤도선과 키워드 연결선
   └ CSS3D 층(앞)     : 사진 카드(진짜 <img>)
   두 층이 같은 카메라를 씁니다.

   · 사진은 기울어진 두 개의 고리(궤도) 위에 놓여 쉬지 않고 돕니다. 고리 평면은 몇 초마다 새 축으로 천천히 비틀리고,
     도는 속도도 0.4~1.9배 사이를 오갑니다.
   · 사진은 참고 사이트의 웹 창처럼 신호등·주소 막대가 있는 브라우저 창입니다.
   · 사진마다 색은 하나입니다: 그 사물의 첫 번째 키워드 색. 같은 색의 사진끼리 그 색의 선으로 잇습니다.
   · 가만히 두면 카메라가 가운데를 보며 천천히 돕니다. 끌기 = 둘레 돌기, 휠 = 가까이/멀리.
   · 흰 바탕 위에 맵 격자·궤도선·XYZ 축·등록 십자 도식을 뒤에 깔고, 양옆 목록을 처음부터 앞에 띄웁니다.
   · 양옆 목록은 관계의 색인입니다: 화면에 뜬 사진 한 장 = 한 줄 [사물][키워드][그 키워드가 들어가는 문장], 세 상자 모두 그 키워드 색.
     문장은 image-sentences.js: 그 사진 출처 글에서 뽑은 구절(출처 글이 없는 사진은 키워드에 맞게 새로 지은 문장)이고,
     키워드는 그 문장의 키워드(그 사진의 키워드 중 하나)입니다. 문장이 없으면 첫 키워드와 워크숍 글의 구절로 채웁니다.
     같은 키워드의 줄은 이어서 놓습니다.
     키워드에 올리면 그 키워드에 근거가 있는 사진과 관계선만, 누르면 그 사진들이 한눈에 들어오게 카메라가 물러나 따라갑니다.
     사물·문장에 올리면 그 사물의 사진만(그 줄의 사진 강조), 누르면 그 사진으로 날아가고 같은 키워드의 관계선은 막 위에 남습니다.
   · 사진을 누르면 앞으로 날아가 고르고(막·목록·패널·같은 사물의 사진 창), Esc·바깥 클릭으로 돌아옵니다. */
import * as THREE from 'three';
import {CSS3DRenderer,CSS3DObject} from 'three/addons/CSS3DRenderer.js';
import {imageReview} from './image-orbits.js?v=2';

const DATA=window.IMAGE_ARCHIVE,KEYWORDS=window.KeywordColors,COLORS=window.SiteColors;
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;

// ── 크기·속도: 참고 사이트와 같은 값 ─────────────────────────────────────
const K=4;                                   // DOM 을 K배 크게 만들고 3D 에서 1/K 로 — 가까이 가도 선명하게
const CARD_H=58;                             // 사진 화면 높이(장면 단위). 너비는 원본 비율
const BAR_H=4.7;                             // 브라우저 창의 주소 막대 높이(참고 사이트와 같음)
const INK='#111111';                          // 흰 바탕: 가는 선은 검정
const ORBIT_SPEED=reduced?0:.002;            // 가만히 있어도 가운데를 돌며 보는 카메라(rad/프레임, 한 바퀴 ≈ 50초)
const FLY_SPEED=reduced?0:.004;              // 궤도를 따라 도는 기준 속도 — 2~6초마다 0.4~1.9배로 바뀝니다
const TWIST_SPEED=reduced?0:.0024;           // 궤도 평면이 비틀리는 기준 속도
const FACE_LAG=.012;                         // 카메라에 가장 가까울 때 정면을 따라 도는 비율(프레임당)
const FAR_SLOW=.92;                          // 가장 멀면 가까울 때의 8% 속도로 정면을 찾습니다
const SELECT_MS=1100,BACK_MS=700,FOLLOW=.18,PAGES_DELAY=800,FRONT_FILL=.68;
const cubicInOut=t=>t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2;   // TWEEN.Easing.Cubic.InOut
// 장식 선 색: 참고 사이트 neon-colors.js 의 randomHex 를 옮겼습니다.
function neonHex(){
 const hsv=(h,s,v)=>{h=((h%360)+360)%360/60;const i=Math.floor(h),f=h-i,p=v*(1-s),q=v*(1-f*s),t=v*(1-(1-f)*s);
  return '#'+[[v,t,p],[q,v,p],[p,v,t],[p,q,v],[t,p,v],[v,p,q]][i%6].map(n=>Math.round(n*255).toString(16).padStart(2,'0')).join('')};
 const r=Math.random();
 if(r<.28)return hsv(Math.random()*360+(Math.random()-.5)*22,.9+Math.random()*.1,.94+Math.random()*.06);
 if(r<.48)return hsv(Math.random()*360,1,1);
 if(r<.62){const a=255,b=40+Math.floor(Math.random()*216),c=80+Math.floor(Math.random()*176),axis=Math.floor(Math.random()*3);
  return '#'+(axis===0?[a,b,c]:axis===1?[c,a,b]:[b,c,a]).map(n=>n.toString(16).padStart(2,'0')).join('')}
 const e=['#ff073a','#ff0080','#ff00dd','#d500f9','#8b00ff','#3d00ff','#0066ff','#00c8ff','#00ffff','#00ff9a','#39ff14','#9dff00','#eeff00','#ffcc00','#ff8800','#ff4400','#ff4081','#e040fb','#7c4dff','#448aff','#18ffff','#1de9b6','#76ff03','#c6ff00','#ff6e40','#bc13fe','#fe019a','#0ff0fc','#fff01f','#1fffbc','#ff1493','#00bfff','#7fff00','#ff69b4'];
 return e[Math.floor(Math.random()*e.length)];
}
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
 const hint=make('p','ispace-hint');hint.textContent='끌어서 돌리기 · 키워드를 누르면 그 관계만 · 사물·문장·사진을 누르면 가까이 · 바깥을 누르면 목록 숨기기/보이기';
 root.append(stage,lists[0],lists[1],panel,pages,hint,close);document.body.append(root);
 // 목록은 처음부터 보입니다(참고 사이트의 .has-lists). 바깥을 누르면 숨겼다가 다시 보입니다.
 function setLists(on){root.classList.toggle('has-lists',on);lists.forEach(l=>l.setAttribute('aria-hidden',String(!on&&!selected)))}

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
 // 고른 뒤에도 같은 키워드의 관계선을 막 위에 남기는 얇은 2D 층(고른 사진 자리는 비웁니다)
 const links=make('canvas','ispace-links');links.setAttribute('aria-hidden','true');stage.append(links);
 const linkCtx=links.getContext('2d');

 // ── 사진 한 장 = 한 색: 그 사물의 첫 번째 키워드 색 ───────────────────────
 const keywordOf=image=>KEYWORDS.byId.get(image.keywords?.[0])||null;
 const keywordsOf=image=>(image.keywords||[]).map(id=>KEYWORDS.byId.get(id)).filter(Boolean);   // 그 사진에 근거가 있는 모든 키워드
 const hasKeyword=(c,id)=>Boolean(id&&c.image.keywords?.includes(id));
 const objectName=image=>String(image.object||'').split(' — ')[0].trim();                      // 판형·색 표기는 떼고 사물 이름만
 const byImageId=(a,b)=>Number(a.image.id)-Number(b.image.id)||String(a.image.id).localeCompare(String(b.image.id));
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
 // ── 도식(배경): 맵 격자 · 궤도선 · XYZ 축 · 등록 십자 (참고 사이트 diagram 과 같은 구성) ──
 // CSS3D 층 뒤의 WebGL 캔버스에 같은 카메라로 그리므로 사진과 함께 돕니다(사진이 늘 도식 위에 옵니다).
 // 가는 선은 글자색, 색 선은 형광 무작위 — 9초마다 새 색으로 다시 칠합니다. (떠다니던 글자 고리는 뺐습니다)
 const diag=(()=>{
  const Y=new THREE.Vector3(0,1,0),tmp=new THREE.Vector3(),hairs=[],neons=[],pulses=[];
  const mat=(color,opacity,solid)=>{
   const m=solid?new THREE.MeshBasicMaterial({color,transparent:true,opacity,depthWrite:false})
    :new THREE.LineBasicMaterial({color,transparent:true,opacity,depthWrite:false});
   pulses.push({mat:m,base:opacity});return m;
  };
  const hair=opacity=>{const m=mat(INK,opacity);hairs.push(m);return m};
  const neonMat=(opacity,solid)=>{const m=mat(new THREE.Color(neonHex()),opacity,solid);neons.push(m);return m};
  const circle=(R,seg)=>{const pts=[];for(let k=0;k<=seg;k++){const a=k/seg*Math.PI*2;pts.push(new THREE.Vector3(Math.cos(a)*R,0,Math.sin(a)*R))}return new THREE.BufferGeometry().setFromPoints(pts)};
  // 맵: 카메라를 감싸는 구의 위선·경선 — 가장 멀리 물러나도 그 안
  {
   const R=RADIUS+2600+450,LAT=24,LON=48,SEG=96,p=[];
   for(let i=1;i<LAT;i++){const th=i/LAT*Math.PI,y=Math.cos(th)*R,r=Math.sin(th)*R;
    for(let k=0;k<SEG;k++){const a0=k/SEG*Math.PI*2,a1=(k+1)/SEG*Math.PI*2;p.push(Math.cos(a0)*r,y,Math.sin(a0)*r,Math.cos(a1)*r,y,Math.sin(a1)*r)}}
   for(let m=0;m<LON;m++){const ph=m/LON*Math.PI*2;
    for(let k=0;k<SEG/2;k++){const t0=k/(SEG/2)*Math.PI,t1=(k+1)/(SEG/2)*Math.PI;
     p.push(Math.sin(t0)*Math.cos(ph)*R,Math.cos(t0)*R,Math.sin(t0)*Math.sin(ph)*R,Math.sin(t1)*Math.cos(ph)*R,Math.cos(t1)*R,Math.sin(t1)*Math.sin(ph)*R)}}
   const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(p,3));
   const grid=new THREE.LineSegments(geo,hair(.12));grid.frustumCulled=false;diagram.add(grid);
  }
  // 사진 고리를 따라가는 궤도 둘
  const follows=rings.map(()=>{const g=new THREE.Group();g.add(new THREE.Line(circle(RADIUS,180),neonMat(.85)));diagram.add(g);return g});
  // 제멋대로 나는 궤도 여섯 — 반지름·기울기·도는 속도가 저마다, 중심도 떠돕니다
  const fliers=Array.from({length:6},()=>{
   const g=new THREE.Group();g.add(new THREE.Line(circle(RADIUS*rand(.5,1.7),160),neonMat(.7)));
   g.quaternion.setFromAxisAngle(randomAxis(),rand(0,Math.PI));
   g.userData={axis:randomAxis(),spin:rand(.004,.014)*(Math.random()<.5?-1:1),phase:rand(0,Math.PI*2),wander:RADIUS*rand(.3,.75)};
   diagram.add(g);return g;
  });
  // XYZ 축: 가운데에 세 화살표
  const HEAD=new THREE.ConeGeometry(3.2,9.5,18);
  const aim=(mesh,pos,dir)=>{mesh.position.copy(pos);mesh.quaternion.setFromUnitVectors(Y,tmp.copy(dir).normalize())};
  for(const dir of [new THREE.Vector3(0,1,0),new THREE.Vector3(1,0,0),new THREE.Vector3(-.7,0,.7).normalize()]){
   const m=neonMat(1,true),len=RADIUS*.3;
   const shaft=new THREE.Mesh(new THREE.CylinderGeometry(.7,.7,len,10),m);aim(shaft,dir.clone().multiplyScalar(len/2),dir);
   const cone=new THREE.Mesh(HEAD,m);aim(cone,dir.clone().multiplyScalar(len+4),dir);
   diagram.add(shaft,cone);
  }
  // 등록 십자 — 깜빡입니다(랜딩 지면의 십자와 같은 표시)
  const crosses=[];
  {
   const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute([-6,0,0,6,0,0,0,-6,0,0,6,0],3));
   for(let k=0;k<90;k++){
    const m=new THREE.LineBasicMaterial({color:INK,transparent:true,opacity:.4,depthWrite:false});hairs.push(m);
    const c=new THREE.LineSegments(geo,m);c.position.copy(randomAxis().multiplyScalar(RADIUS*rand(1.2,2.9)));c.userData.phase=rand(0,Math.PI*2);
    diagram.add(c);crosses.push(c);
   }
  }
  let clock=0,nextRecolor=9,pulseAt=-10;
  return {tick(step){
   clock+=step/60;
   rings.forEach((ring,k)=>follows[k].quaternion.copy(ring.quaternion));
   if(!reduced){
    for(const f of fliers){const u=f.userData;f.rotateOnAxis(u.axis,u.spin*step);
     f.position.set(Math.sin(clock*.13+u.phase)*u.wander,Math.cos(clock*.17+u.phase*1.3)*u.wander*.6,Math.sin(clock*.11+u.phase*.7)*u.wander)}
    if(clock>=nextRecolor){neons.forEach(m=>m.color.set(neonHex()));pulseAt=clock;nextRecolor=clock+9}
    crosses.forEach(c=>{c.material.opacity=.12+.45*Math.max(0,Math.sin(clock*1.3+c.userData.phase))});
   }
   const p=Math.max(0,1-(clock-pulseAt)/1.4),pulse=p*p;
   pulses.forEach(it=>{it.mat.opacity=Math.min(1,it.base*(1+pulse*1.4))});
  }};
 })();

 // ── 카드 ─────────────────────────────────────────────────────────────
 let cards=[],edges=[],layoutTimer=0,order=[];
 const entries=sides.flatMap((side,ri)=>side.map((image,i)=>{
  const review=imageReview(image),keyword=keywordOf(image),color=keyword?.color||'#ffffff';
  const card=make('figure','ispace-card');card.tabIndex=0;card.setAttribute('role','button');
  card.setAttribute('aria-label',image.object+' 사진 확대');card.style.setProperty('--k',K);
  card.dataset.imageId=image.id;card.dataset.publicUse=review.publicUse;
  // 참고 사이트의 웹 창처럼: 위에 신호등·주소 막대, 아래에 화면
  const bar=make('div','ispace-bar');
  bar.innerHTML='<div class="ispace-dots"><span></span><span></span><span></span></div><div class="ispace-address"></div><div class="ispace-meta"><span></span><span></span><span></span></div>';
  bar.querySelector('.ispace-address').textContent=shortAddress(image.page||image.url);
  const screen=make('div','ispace-screen');
  const img=make('img');img.alt='';img.referrerPolicy='no-referrer';img.decoding='async';img.draggable=false;screen.append(img);
  card.append(bar,screen);
  const holder=new THREE.Group();                          // 궤도 위의 자리
  const object=new CSS3DObject(card);object.scale.setScalar(1/K);   // 자리 안에서 떠 있고 방향을 트는 카드
  holder.add(object);
  const entry={image,review,keyword,color,card,img,screen,holder,object,ring:rings[ri],ringIndex:ri,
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
   // 원본 비율 그대로: 화면 높이 CARD_H, 아주 넓은 사진은 폭이 높이의 1.7배를 넘지 않게. 창 높이 = 화면 + 주소 막대
   const screenH=Math.min(CARD_H,CARD_H*1.7/ratio);
   entry.width=screenH*ratio;entry.height=screenH+BAR_H;
   card.style.width=entry.width*K+'px';card.style.height=entry.height*K+'px';screen.style.height=screenH*K+'px';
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
 // 강조용 관계선: 고른 키워드에 근거가 있는 사진을 사물끼리 번갈아(같은 사물의 사진 사이가 아니라 사물과 사물 사이로) 잇습니다.
 const focusMaterial=new THREE.LineBasicMaterial({color:0xffffff,transparent:true,opacity:1,depthWrite:false,toneMapped:false});
 let focusGeometry=new THREE.BufferGeometry(),focusPositions=new Float32Array(0),focusEdges=[],focusKey=null,focusColor='#ffffff';
 const focusLines=new THREE.LineSegments(focusGeometry,focusMaterial);focusLines.frustumCulled=false;diagram.add(focusLines);
 function relationChain(members){
  const queues=[...members.reduce((m,c)=>m.set(c.image.person,[...(m.get(c.image.person)||[]),c]),new Map()).entries()]
   .sort((a,b)=>a[0]-b[0]).map(([,list])=>list.sort(byImageId));
  const chain=[];
  for(let k=0;queues.some(q=>k<q.length);k++)for(const q of queues)if(k<q.length)chain.push(q[k]);
  return chain;
 }
 function setFocusLines(keywordId,opacity){
  focusMaterial.opacity=opacity;
  if(keywordId===focusKey)return;
  focusKey=keywordId;
  const keyword=keywordId?KEYWORDS.byId.get(keywordId):null;
  const chain=keyword?relationChain(cards.filter(c=>hasKeyword(c,keywordId))):[];
  focusEdges=[];for(let i=1;i<chain.length;i++)focusEdges.push({a:chain[i-1],b:chain[i]});
  focusColor=keyword?.color||'#ffffff';focusMaterial.color.set(focusColor);
  focusGeometry.dispose();focusGeometry=new THREE.BufferGeometry();focusLines.geometry=focusGeometry;
  focusPositions=new Float32Array(focusEdges.length*6);
  focusGeometry.setAttribute('position',new THREE.BufferAttribute(focusPositions,3).setUsage(THREE.DynamicDrawUsage));
 }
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
  focusKey=undefined;buildLists();paint();
 }
 function scheduleRebuild(){if(!layoutTimer)layoutTimer=setTimeout(rebuild,100)}

 // ── 막(veil): 고른 사진 바로 뒤에 반투명 막 한 장, 그 앞의 사진은 잠깐 숨김(.is-ghost) ─────
 const veilEl=make('div','ispace-veil');veilEl.style.width=veilEl.style.height='100px';
 const veil=new CSS3DObject(veilEl);veilEl.style.pointerEvents='none';scene.add(veil);

 // ── 상태 ─────────────────────────────────────────────────────────────
 const state={open:false,hover:null,raf:0,onClose:null,time:0,rowHover:null,pinned:null,ctx:null};
 // grp: 키워드를 눌렀을 때 그 키워드의 사진 전부가 들어오게 따라가는 카메라. returnGroup: 그 상태에서 사진을 고르면 돌아올 키워드
 let grp=null,returnGroup=null;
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
 // 지금 강조할 것: 고른 사진(그 맥락 키워드) > 올린 사진(첫 키워드) > 목록에서 올린 줄 > 눌러 고정한 키워드
 function focusNow(){
  if(selected)return {keyword:state.ctx||selected.keyword?.id||null,person:null,entry:selected};
  if(state.hover)return {keyword:state.hover.keyword?.id||null,person:null,entry:state.hover};
  if(state.rowHover)return state.rowHover;
  return {keyword:state.pinned||null,person:null};
 }
 function paint(){
  const active=selected||state.hover,f=focusNow(),byObject=f.person!=null;
  cards.forEach(c=>{
   const lit=byObject?c.image.person===f.person:hasKeyword(c,f.keyword);
   c.card.classList.toggle('is-dim',Boolean(!selected&&(byObject||f.keyword)&&c!==active&&!lit));
   c.card.classList.toggle('is-active',c===active||c===f.entry);
   c.card.classList.toggle('is-kin',Boolean(selected&&c!==selected&&hasKeyword(c,f.keyword)));   // 고른 뒤에도 같은 키워드의 사진은 제 색
  });
  rows.forEach(r=>{
   r.li.classList.toggle('is-current',r.keyword.id===f.keyword);
   r.li.classList.toggle('is-hot',Boolean(f.entry&&r.entry===f.entry));
   r.chip.setAttribute('aria-pressed',String(r.keyword.id===state.pinned));
  });
  root.classList.toggle('has-pin',Boolean(!selected&&(f.keyword||byObject)));
  // 키워드를 강조하면 바탕 선은 모두 옅게, 그 키워드의 관계선을 또렷하게(사물명에 올리면 반쯤)
  edges.forEach((edge,i)=>{
   const alpha=f.keyword?.035:.6;
   colors.set([edge.color.r,edge.color.g,edge.color.b,alpha,edge.color.r,edge.color.g,edge.color.b,alpha],i*8);
  });
  if(geometry.attributes.color)geometry.attributes.color.needsUpdate=true;
  setFocusLines(f.keyword,byObject?.5:1);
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
  const half=Math.tan(camera.fov*Math.PI/360)/camera.zoom;   // 모바일 확대가 반영된 실제 시야각
  return Math.max((entry.height/2)/half/FRONT_FILL,(entry.width/2)/(half*camera.aspect)/(isMobile()?.9:FRONT_FILL))+2;
 }
 function select(entry,contextKeyword){
  if(entry.status!=='loaded')return;
  const ctx=contextKeyword||(grp&&hasKeyword(entry,grp.keyword)?grp.keyword:null)||entry.keyword?.id||null;
  if(selected===entry){if(ctx!==state.ctx){state.ctx=ctx;fillPanel(entry);markRow(entry);paint()}return}
  if(grp){returnGroup=grp.keyword;grp=null}else if(!selected)returnGroup=null;
  state.ctx=ctx;state.pinned=null;state.rowHover=null;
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
  selected=null;sel=null;state.ctx=null;
  // 카메라가 있던 방향에서 궤도로 바로 돌아갑니다(0.7초)
  const p=camState.pos;
  orbit.theta=Math.atan2(p.x,p.z);orbit.phi=clamp(Math.asin(p.y/Math.max(1,p.length())),-1.2,1.2);
  back={u:reduced?1:0,fromPos:camState.pos.clone(),fromTarget:camState.target.clone()};
  markRow(null);
  root.classList.remove('is-open');panel.setAttribute('aria-hidden','true');setLists(root.classList.contains('has-lists'));
  // 키워드 보기에서 골랐다면 그 키워드 보기로 돌아갑니다
  const again=returnGroup;returnGroup=null;
  if(again&&cards.some(c=>hasKeyword(c,again))){back=null;viewKeyword(again);return}
  paint();
 }
 // ── 키워드 보기: 그 키워드에 근거가 있는 사진이 모두 화면에 들어오도록 카메라가 물러나 그 무리를 따라갑니다 ──
 const grpCenter=new THREE.Vector3(),grpDest=new THREE.Vector3(),grpTmp=new THREE.Vector3();
 function viewKeyword(id){
  if(selected){returnGroup=null;deselect()}
  state.pinned=id;state.rowHover=null;back=null;
  const dir=camState.pos.clone().sub(camState.target);if(dir.lengthSq()<1e-6)dir.set(0,0,1);dir.normalize();
  grp={keyword:id,theta:Math.atan2(dir.x,dir.z),phi:clamp(Math.asin(clamp(dir.y,-1,1)),-1.2,1.2),zoom:1,dist:null,fit:0,
   u:reduced?1:0,fromPos:camState.pos.clone(),fromTarget:camState.target.clone()};
  setLists(true);paint();
 }
 function leaveGroup(){
  if(!grp)return;
  grp=null;state.pinned=null;
  const p=camState.pos;
  orbit.theta=Math.atan2(p.x,p.z);orbit.phi=clamp(Math.asin(p.y/Math.max(1,p.length())),-1.2,1.2);
  orbit.distance=clamp(p.length(),orbit.min,orbit.max);
  back={u:reduced?1:0,fromPos:camState.pos.clone(),fromTarget:camState.target.clone()};
  paint();
 }
 function followGroup(step,dt){
  const members=cards.filter(c=>hasKeyword(c,grp.keyword));
  if(!members.length){leaveGroup();return}
  grpCenter.set(0,0,0);
  for(const c of members)grpCenter.add(c.holder.getWorldPosition(grpTmp));
  grpCenter.multiplyScalar(1/members.length);
  let radius=0;for(const c of members)radius=Math.max(radius,c.holder.getWorldPosition(grpTmp).distanceTo(grpCenter)+Math.hypot(c.width,c.height)/2);
  // 세로·가로 모두 들어오게. PC 는 양옆 목록을 비켜 가운데 약 56% 폭 안에 넣습니다.
  const half=Math.tan(camera.fov*Math.PI/360)/camera.zoom;
  grp.fit=Math.max(radius/half,radius/(half*camera.aspect*(isMobile()?.95:.56)))*1.08+20;
  const want=clamp(grp.fit*grp.zoom,60,RADIUS+2600);
  grp.dist=grp.dist==null?want:grp.dist+(want-grp.dist)*(1-Math.pow(1-.05,step));
  if(!drag&&!reduced)grp.theta+=ORBIT_SPEED*.5*step;   // 천천히 둘레를 돌며 무리를 입체로 보여 줍니다
  const c=Math.cos(grp.phi);
  grpDest.set(Math.sin(grp.theta)*c,Math.sin(grp.phi),Math.cos(grp.theta)*c).multiplyScalar(grp.dist).add(grpCenter);
  if(grp.u<1){grp.u=Math.min(1,grp.u+dt*1000/SELECT_MS);const t=cubicInOut(grp.u);camState.pos.lerpVectors(grp.fromPos,grpDest,t);camState.target.lerpVectors(grp.fromTarget,grpCenter,t)}
  else{const k=reduced?1:1-Math.pow(1-FOLLOW,step);camState.pos.lerp(grpDest,k);camState.target.lerp(grpCenter,k)}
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
  veil.scale.setScalar(Math.tan(camera.fov*Math.PI/360)/camera.zoom*veilDepth*Math.max(1,camera.aspect)*1.6/50);
  for(const c of cards){
   if(c===selected){setGhost(c,false);continue}
   c.holder.getWorldPosition(ghostV);
   setGhost(c,ghostV.sub(camera.position).dot(viewDir)-Math.hypot(c.width,c.height)/2<veilDepth);
  }
 }

 // ── 정보: PC는 양옆 관계 색인, 모바일은 아래 패널 ─────────────────────────────
 const pad2=n=>String(n).padStart(2,'0');
 const products=window.WORKSHOP_PRODUCTS||{};
 const rows=[];   // {li,object,chip,title,open,keyword,person,entry,side} — 화면의 사진 한 장 = 한 줄
 function safeHref(url){try{const u=new URL(url);return /^https?:$/.test(u.protocol)?u.href:''}catch{return ''}}
 function shortAddress(url){try{const u=new URL(url);return (u.hostname.replace(/^www\./,'')+u.pathname).replace(/\/$/,'')}catch{return url||''}}
 // 관계 색인: 화면에 뜬 사진마다 한 줄 — [사물][키워드][그 키워드가 들어가는 문장]. 같은 키워드의 줄은 이어서.
 const SENTENCES=window.IMAGE_SENTENCES||{};
 function sentenceOf(c){
  const s=SENTENCES[c.image.id],keyword=s&&hasKeyword(c,s.keyword)?KEYWORDS.byId.get(s.keyword):null;
  if(keyword&&s.text)return {keyword,text:s.text,kind:s.kind||'excerpt'};
  // 문장이 없으면: 첫 키워드와 워크숍 글에서 그 키워드를 찾은 구절
  const phrases=[...new Set((c.image.keywordEvidence||[]).filter(e=>e.keyword===c.keyword?.id).flatMap(e=>e.phrases||[]))];
  return c.keyword?{keyword:c.keyword,text:phrases.join(' · '),kind:'workshop'}:null;
 }
 const KIND_NOTE={range:'출처 글에서 발췌',excerpt:'출처 글에서 발췌',invented:'출처 글이 없어 새로 지은 문장',workshop:'참여자 워크숍 글에서'};
 function relationIndex(){
  const groups=new Map(),count=new Map(),seen=new Map();
  for(const c of cards)count.set(c.image.person,(count.get(c.image.person)||0)+1);
  for(const c of [...cards].sort((a,b)=>a.image.person-b.image.person||byImageId(a,b))){
   const sentence=sentenceOf(c);if(!sentence)continue;
   const n=(seen.get(c.image.person)||0)+1;seen.set(c.image.person,n);
   const {keyword}=sentence;
   if(!groups.has(keyword.id))groups.set(keyword.id,{keyword,items:[]});
   // 같은 사물의 사진이 여럿이면 사물명 뒤에 그 사물 안의 번호를 붙여 줄을 구별합니다
   groups.get(keyword.id).items.push({entry:c,person:c.image.person,name:objectName(c.image)+(count.get(c.image.person)>1?' '+pad2(n):''),text:sentence.text,kind:sentence.kind});
  }
  // 줄이 많은 키워드부터, 같으면 키워드 정의 순서대로
  return [...groups.values()].sort((a,b)=>b.items.length-a.items.length||KEYWORDS.list.indexOf(a.keyword)-KEYWORDS.list.indexOf(b.keyword));
 }
 function buildLists(){
  order=[...cards].sort((a,b)=>a.ringIndex-b.ringIndex||a.image.person-b.image.person||byImageId(a,b));
  rows.length=0;
  const groups=relationIndex(),total=groups.reduce((n,g)=>n+g.items.length,0);
  // 묶음은 쪼개지 않고, 왼쪽·오른쪽 줄 수가 가장 비슷해지는 자리에서 나눕니다
  let cut=0,best=Infinity,run=0;
  for(let i=0;i<=groups.length;i++){const diff=Math.abs(total-2*run);if(diff<best){best=diff;cut=i}if(i<groups.length)run+=groups[i].items.length}
  [groups.slice(0,cut),groups.slice(cut)].forEach((side,ri)=>{
   const ul=lists[ri].querySelector('ul');ul.replaceChildren();
   for(const {keyword,items} of side)for(const item of items){
    const {entry,person,name,text,kind}=item;
    const li=make('li','ispace-list-item'+(item===items[0]?' is-group-start':''));
    li.dataset.keyword=keyword.id;li.dataset.person=String(person);li.dataset.imageId=entry.image.id;
    const object=make('button','ispace-tag ispace-item-object');object.type='button';object.textContent=name;
    object.setAttribute('aria-label',name+' — 이 사진 가까이 보기');
    const chip=make('button','ispace-tag ispace-item-keyword');chip.type='button';chip.textContent=keyword.label;
    chip.setAttribute('aria-label',keyword.label+' — 이 키워드로 이어진 사물들 한눈에 보기');chip.setAttribute('aria-pressed','false');
    const title=make('button','ispace-tag ispace-item-title');title.type='button';title.textContent=text||'…';title.title=text+' — '+(KIND_NOTE[kind]||'');title.dataset.kind=kind;
    title.setAttribute('aria-label',(text||keyword.label)+' — '+name+' 사진 가까이 보기');
    // 고른 사진의 줄에는 그 사진의 출처 열기가 붙습니다(참고 사이트의 열기 칩)
    const open=make('a','ispace-tag ispace-item-open');open.target='_blank';open.rel='noopener noreferrer';open.innerHTML='열기'+ARROW;open.tabIndex=-1;
    li.append(object,chip,title,open);
    // 세 상자 모두 그 사진(= 그 키워드)의 선 색 그대로
    for(const el of li.children){el.style.backgroundColor=keyword.color;el.style.color=COLORS?.ink?COLORS.ink(keyword.color):'#000'}
    const row={li,object,chip,title,open,keyword,person,entry,side:ri};
    const hoverOn=byPhoto=>()=>{state.rowHover={keyword:keyword.id,person:byPhoto?person:null,entry:byPhoto?entry:null};if(!selected)paint()};
    const hoverOff=()=>{state.rowHover=null;if(!selected)paint()};
    for(const [el,byPhoto] of [[object,true],[chip,false],[title,true]]){
     el.addEventListener('pointerenter',hoverOn(byPhoto));el.addEventListener('pointerleave',hoverOff);
     el.addEventListener('focus',hoverOn(byPhoto));el.addEventListener('blur',hoverOff);
    }
    chip.addEventListener('click',e=>{
     e.preventDefault();state.rowHover=null;
     // 누르면 그 키워드의 사물들이 한눈에 들어오도록 카메라가 옮겨 가고, 다시 누르면 풀립니다
     if(grp?.keyword===keyword.id&&!selected)leaveGroup();else viewKeyword(keyword.id);
    });
    // 사물·문장을 누르면 사진을 누른 것과 똑같이 그 사진으로 날아갑니다
    const fly=e=>{e.preventDefault();state.rowHover=null;if(entry.status==='loaded')select(entry,keyword.id)};
    object.addEventListener('click',fly);title.addEventListener('click',fly);
    ul.append(li);rows.push(row);
   }
  });
  if(selected)markRow(selected);
  paint();
 }
 function markRow(entry){
  rows.forEach(r=>r.li.classList.remove('is-selected'));
  lists.forEach(l=>l.querySelectorAll('a').forEach(el=>el.tabIndex=-1));
  const row=entry&&rows.find(r=>r.entry===entry);if(!row)return;
  const href=safeHref(entry.image.page||entry.image.url);
  if(href)row.open.href=href;else row.open.removeAttribute('href');
  row.li.classList.add('is-selected');row.open.tabIndex=0;
  const box=row.li.parentNode,top=row.li.getBoundingClientRect().top-box.getBoundingClientRect().top+box.scrollTop;
  box.scrollTo({top:top-box.clientHeight/2+row.li.offsetHeight/2,behavior:reduced?'auto':'smooth'});
 }
 function setTags(container,items){
  container.replaceChildren();const seen=new Set();
  for(const text of items){if(!text||seen.has(text))continue;seen.add(text);container.append(Object.assign(make('span','ispace-tag'),{textContent:text}))}
 }
 function fillPanel(entry){
  const {image}=entry;
  ui.index.textContent='Image '+pad2(order.indexOf(entry)+1)+' / '+order.length;
  ui.index.style.boxShadow=`inset 0 0 0 1px ${(KEYWORDS.byId.get(state.ctx)||entry.keyword)?.color||entry.color}`;
  ui['title-ko'].textContent=image.object||'';
  const en=products[image.person]?.name||'';ui['title-en'].textContent=en;ui['title-en'].hidden=!en||en===image.object;
  const ctx=KEYWORDS.byId.get(state.ctx)||entry.keyword;
  setTags(ui.meta,[image.owner,image.author,ctx?.label]);
  const phrases=[...new Set((image.keywordEvidence||[]).filter(e=>e.keyword===ctx?.id).flatMap(e=>e.phrases))].slice(0,4);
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
   if(touches.size===2){drag=null;stage.classList.remove('is-dragging');pinchStart={dist:pinchDistance(),distance:sel?sel.dist:grp?grp.zoom:orbit.distance};return}
  }
  const o=sel||grp||orbit;
  drag={x:e.clientX,y:e.clientY,moved:0,theta:o.theta,phi:o.phi,card:cardAt(e.target)};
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
     else if(grp)grp.zoom=clamp(pinchStart.distance*(pinchStart.dist/d),.4,3);
     else orbit.distance=clamp(pinchStart.distance*(pinchStart.dist/d),orbit.min,orbit.max);
    }
    return;
   }
  }
  if(drag){
   const dx=e.clientX-drag.x,dy=e.clientY-drag.y;drag.moved=Math.max(drag.moved,Math.abs(dx),Math.abs(dy));
   if(sel){sel.theta=drag.theta-dx*.006;sel.phi=clamp(drag.phi+dy*.005,-1.4,1.4)}        // 가까이서는 고른 것 둘레를 돕니다
   else if(grp){grp.theta=drag.theta-dx*.005;grp.phi=clamp(drag.phi+dy*.004,-1.2,1.2)}     // 키워드 보기에서는 그 무리 둘레를 돕니다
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
  if(selected){if(card!==selected){deselect();setLists(true)}return}   // 고른 사진 자체는 그대로, 그 밖은 바로 바깥으로(목록은 보인 채로)
  if(card)select(card);
  else if(grp)leaveGroup();                                                  // 키워드 보기에서 빈 곳: 전체 궤도로
  else setLists(!root.classList.contains('has-lists'));                      // 빈 곳: 목록 숨기기/보이기
 }
 stage.addEventListener('pointerup',endPointer);stage.addEventListener('pointercancel',endPointer);
 stage.addEventListener('pointerleave',()=>{if(state.hover){state.hover=null;paint()}});
 stage.addEventListener('click',e=>{if(e.detail===0){const entry=cardAt(e.target);if(entry)select(entry)}});
 stage.addEventListener('wheel',e=>{
  e.preventDefault();const unit=e.deltaMode===1?24:e.deltaMode===2?stage.clientHeight:1,dy=clamp(e.deltaY*unit,-500,500);
  if(sel)sel.dist=clamp(sel.dist+dy*.3,sel.front*.45,sel.front*2.5);
  else if(grp)grp.zoom=clamp(grp.zoom*(1+dy*.0012),.4,3);
  else orbit.distance=clamp(orbit.distance+dy*.9,orbit.min,orbit.max);
 },{passive:false});
 root.addEventListener('keydown',e=>{
  if(e.key==='Tab'){
   const extra=[...root.querySelectorAll('.ispace-list-item > button, .ispace-list-item.is-selected > a'),...(selected?root.querySelectorAll('.ispace-panel button, .ispace-panel a:not([hidden])'):[])].filter(el=>el.offsetParent&&getComputedStyle(el).pointerEvents!=='none');
   const stops=[close,...cards.filter(c=>!c.ghost).map(c=>c.card),...extra],i=stops.indexOf(document.activeElement);
   e.preventDefault();stops[e.shiftKey?(i<=0?stops.length-1:i-1):(i+1)%stops.length].focus();return;
  }
  if(e.key==='Escape'){e.preventDefault();selected?deselect():grp?leaveGroup():hide();return}
  if(e.key.startsWith('Arrow')){
   e.preventDefault();const o=sel||grp||orbit,horizontal=e.key==='ArrowLeft'||e.key==='ArrowRight';
   if(horizontal)o.theta+=(e.key==='ArrowLeft'?-1:1)*.12;else o.phi=clamp(o.phi+(e.key==='ArrowUp'?-1:1)*.12,sel?-1.4:-1.2,sel?1.4:1.2);
  }
  if(e.key==='+'||e.key==='='||e.key==='-'){
   e.preventDefault();const f=e.key==='-'?1/.85:.85;
   if(sel)sel.dist=clamp(sel.dist*f,sel.front*.45,sel.front*2.5);else if(grp)grp.zoom=clamp(grp.zoom*f,.4,3);else orbit.distance=clamp(orbit.distance*f,orbit.min,orbit.max);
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
  focusEdges.forEach((edge,i)=>{
   edge.a.object.getWorldPosition(posA);edge.b.object.getWorldPosition(posB);
   focusPositions.set([posA.x,posA.y,posA.z,posB.x,posB.y,posB.z],i*6);
  });
  if(focusGeometry.attributes.position)focusGeometry.attributes.position.needsUpdate=true;
 }
 // 고른 상태: 같은 키워드의 관계선을 막 위 2D 층에 다시 그립니다. 고른 사진 자리와 막 앞에서 숨은 사진으로 가는 선은 뺍니다.
 const projA=new THREE.Vector3(),projB=new THREE.Vector3();
 let linksDrawn=false;
 function drawLinks(){
  const W=links.width,H=links.height;
  if(!selected||!focusEdges.length){if(linksDrawn){linkCtx.clearRect(0,0,W,H);linksDrawn=false}return}
  linkCtx.clearRect(0,0,W,H);linksDrawn=true;
  const ratio=W/Math.max(1,stage.clientWidth),s=stage.getBoundingClientRect(),r=selected.card.getBoundingClientRect();
  linkCtx.save();
  linkCtx.beginPath();linkCtx.rect(0,0,W,H);linkCtx.rect((r.left-s.left)*ratio,(r.top-s.top)*ratio,r.width*ratio,r.height*ratio);linkCtx.clip('evenodd');
  linkCtx.strokeStyle=focusColor;linkCtx.globalAlpha=.9;linkCtx.lineWidth=Math.max(1,ratio);linkCtx.beginPath();
  for(const edge of focusEdges){
   if(edge.a.ghost||edge.b.ghost)continue;
   edge.a.object.getWorldPosition(projA).project(camera);edge.b.object.getWorldPosition(projB).project(camera);
   if(Math.abs(projA.z)>1||Math.abs(projB.z)>1)continue;
   linkCtx.moveTo((projA.x+1)/2*W,(1-projA.y)/2*H);linkCtx.lineTo((projB.x+1)/2*W,(1-projB.y)/2*H);
  }
  linkCtx.stroke();linkCtx.restore();
 }
 let last=performance.now();
 function tick(now){
  state.raf=0;
  const dt=Math.min(.05,Math.max(.001,(now-last)/1000));last=now;const step=dt*60;   // 속도는 60fps 기준 프레임 단위
  state.time+=dt;
  // 고른 뒤에도 궤도는 계속 돕니다
  rings.forEach(ring=>twist(ring,step));
  for(const c of entries){c.angle+=c.ring.userData.fly*c.ring.userData.dir*step;place(c)}
  diag.tick(step);
  if(selected&&!reduced)floatSelected(step);
  scene.updateMatrixWorld();
  for(const c of cards)if(c!==selected)faceCamera(c,step);
  if(selected&&sel)followSelected(step,dt);
  else if(grp)followGroup(step,dt);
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
  drawLinks();
  if(state.open&&!document.hidden)state.raf=requestAnimationFrame(tick);
 }
 function start(){if(!state.open||document.hidden||state.raf)return;last=performance.now();state.raf=requestAnimationFrame(tick)}
 function resize(){
  const w=stage.clientWidth,h=stage.clientHeight;if(!w||!h)return;
  // 궤도 거리는 유지하고 모바일은 2.5배 확대해 보입니다(참고 사이트와 같음)
  camera.aspect=w/h;camera.zoom=isMobile()?2.5:1;camera.updateProjectionMatrix();css.setSize(w,h);
  if(gl){gl.setPixelRatio(Math.min(devicePixelRatio||1,1.5));gl.setSize(w,h)}
  const ratio=Math.min(devicePixelRatio||1,2);links.width=Math.round(w*ratio);links.height=Math.round(h*ratio);linksDrawn=true;
  if(sel){const f=frontDistance(selected);sel.dist*=f/sel.front;sel.front=f}
 }
 new ResizeObserver(resize).observe(stage);
 document.addEventListener('visibilitychange',()=>{cancelAnimationFrame(state.raf);state.raf=0;if(!document.hidden)start()});

 function show({onClose}={}){
  if(state.open)return;
  state.open=true;state.onClose=onClose||null;returnFocus=document.activeElement;
  background=[...document.body.children].filter(e=>e!==root).map(e=>[e,e.inert]);background.forEach(([e])=>e.inert=true);
  root.hidden=false;document.documentElement.classList.add('ispace-open');
  setOrbitRange();orbitPosition(camState.pos);camState.target.set(0,0,0);back=null;setLists(true);
  resize();paint();start();close.focus();
 }
 function hide(){
  if(!state.open)return;
  if(selected){settleCard(selected);selected=null;sel=null;hidePages();clearGhosts();markRow(null);root.classList.remove('is-open');
   panel.setAttribute('aria-hidden','true')}
  grp=null;returnGroup=null;state.pinned=null;state.rowHover=null;state.ctx=null;linkCtx.clearRect(0,0,links.width,links.height);
  state.open=false;cancelAnimationFrame(state.raf);state.raf=0;back=null;
  root.hidden=true;document.documentElement.classList.remove('ispace-open');
  background.forEach(([e,inert])=>e.inert=inert);background=[];
  touches.clear();drag=null;stage.classList.remove('is-dragging');state.hover=null;
  const done=state.onClose;state.onClose=null;if(done)done();else returnFocus?.focus?.();
 }

 // 읽기 전용 진단: 화면에는 표시하지 않습니다.
 function inspectScene(){
  const world=new THREE.Vector3();
  return {open:state.open,animating:Boolean(state.raf),lists:root.classList.contains('has-lists'),pinned:state.pinned,
   rows:rows.map(r=>({keyword:r.keyword.id,person:r.person,image:r.entry?.image.id||null,side:r.side,text:[r.object.textContent,r.chip.textContent,r.title.textContent],
    colors:[r.object.style.backgroundColor,r.chip.style.backgroundColor,r.title.style.backgroundColor],chips:r.li.querySelectorAll('button').length,
    current:r.li.classList.contains('is-current'),selected:r.li.classList.contains('is-selected')})),
   group:grp?{keyword:grp.keyword,distance:camera.position.distanceTo(grpCenter),fit:grp.fit}:null,context:state.ctx,
   focusEdges:focusEdges.map(e=>({a:e.a.image.id,b:e.b.image.id,keyword:focusKey,color:focusColor})),focusAlpha:focusMaterial.opacity,radius:RADIUS,focus:selected?.image.id||null,hover:state.hover?.image.id||null,
   transition:Boolean((sel&&sel.u<1)||(back&&back.u<1)),
   camera:{position:camera.position.toArray(),target:camState.target.toArray(),orbit:{...orbit},distance:sel?camera.position.distanceTo(selected.holder.getWorldPosition(world)):orbit.distance},
   selection:sel?{front:sel.front,distance:sel.dist,windows:pages.children.length,row:rows.some(r=>r.li.classList.contains('is-selected')&&r.entry===selected),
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
