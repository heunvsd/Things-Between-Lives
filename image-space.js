/* Image-only world: closed orbits, a shared origin and keyword connections.
   A failed image never becomes a scene object or a connection endpoint. */
import * as THREE from 'three';
import {CSS3DRenderer,CSS3DObject} from 'three/addons/CSS3DRenderer.js';
import {orbitLayout,keywordEdges} from './image-orbits.js?v=1';

const DATA=window.IMAGE_ARCHIVE,KEYWORDS=window.KeywordColors;
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
const K=4,CARD_H=92,TAU=Math.PI*2,ARC_STEPS=18;
let space;
export function open(options={}){
 if(!space)space=build();
 space.show(options);
}
function build(){
 const make=(tag,cls)=>{const e=document.createElement(tag);if(cls)e.className=cls;return e};
 const root=make('section');root.id='image-space';root.hidden=true;
 root.setAttribute('role','dialog');root.setAttribute('aria-modal','true');root.setAttribute('aria-label','사물들의 이미지 공간');
 const stage=make('div','ispace-stage');
 const close=make('button','ispace-close');close.type='button';close.setAttribute('aria-label','이미지 공간 닫기');
 root.append(stage,close);document.body.append(root);
 const scene=new THREE.Scene(),diagram=new THREE.Scene();
 const camera=new THREE.PerspectiveCamera(50,1,1,20000);
 let gl=null;
 try{
  gl=new THREE.WebGLRenderer({antialias:true,alpha:true});gl.domElement.className='ispace-gl';
  gl.domElement.setAttribute('aria-hidden','true');stage.append(gl.domElement);
 }catch(error){console.warn('Image connections require WebGL.',error)}
 const css=new CSS3DRenderer();css.domElement.className='ispace-css';stage.append(css.domElement);
 const state={open:false,focus:null,hover:null,dragging:false,raf:0,time:0,lastInput:0,onClose:null};
 const rig={target:new THREE.Vector3(),theta:.45,phi:.32,dist:1050};
 const goal={target:new THREE.Vector3(),theta:.45,phi:.32,dist:1050};
 const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
 const ringQ=[new THREE.Quaternion(),new THREE.Quaternion()];
 const roll=new THREE.Quaternion(),zAxis=new THREE.Vector3(0,0,1),rotation=new THREE.Euler();
 const tmp=new THREE.Vector3(),p=new THREE.Vector3(),aUnit=new THREE.Vector3(),bUnit=new THREE.Vector3(),perpendicular=new THREE.Vector3();
 let radius=300,cards=[],edges=[],layoutTimer=0,last=performance.now(),returnFocus=null,background=[];

 // Image rings, globe and axes share the same camera and center, with no labels.
 const guideGroup=new THREE.Group();diagram.add(guideGroup);
 const lineMaterial=(color,opacity)=>new THREE.LineBasicMaterial({color,transparent:true,opacity,depthWrite:false});
 function circlePoints(segments=160){
  return Array.from({length:segments},(_,i)=>new THREE.Vector3(Math.cos(i/segments*TAU),0,Math.sin(i/segments*TAU)));
 }
 const orbitGuides=[0,1].map(()=>{
  const line=new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(circlePoints()),lineMaterial('#ffffff',.19));
  guideGroup.add(line);return line;
 });
 const cage=new THREE.Group();guideGroup.add(cage);
 const cageMaterial=lineMaterial('#ffffff',.075);
 for(let i=1;i<12;i++){
  const latitude=i/12*Math.PI;
  const points=circlePoints(96).map(v=>v.multiplyScalar(Math.sin(latitude)).setY(Math.cos(latitude)));
  cage.add(new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(points),cageMaterial));
 }
 for(let i=0;i<20;i++){
  const line=new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(circlePoints(96)),cageMaterial);
  line.rotation.set(Math.PI/2,i/20*Math.PI,0);cage.add(line);
 }
 const axes=new THREE.Group();guideGroup.add(axes);
 const axisColors=['#8b8b8b','#b5b5b5','#656565'];
 [new THREE.Vector3(1,0,0),new THREE.Vector3(0,1,0),new THREE.Vector3(0,0,1)].forEach((dir,i)=>{
  axes.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([dir.clone().multiplyScalar(-2.7),dir.clone().multiplyScalar(2.7)]),lineMaterial(axisColors[i],.28)));
  axes.add(new THREE.ArrowHelper(dir,new THREE.Vector3(),.29,axisColors[i],.035,.015));
 });
 const geometry=new THREE.BufferGeometry();
 const connections=new THREE.LineSegments(geometry,new THREE.LineBasicMaterial({vertexColors:true,transparent:true,depthWrite:false}));
 connections.frustumCulled=false;diagram.add(connections);
 let positions=new Float32Array(0),colors=new Float32Array(0);
 geometry.setAttribute('position',new THREE.BufferAttribute(positions,3));
 geometry.setAttribute('color',new THREE.BufferAttribute(colors,4));
 const keywordRGB=new Map(KEYWORDS.list.map(k=>[k.id,new THREE.Color(k.color)]));

 function overviewDistance(){
  const aspect=stage.clientWidth/Math.max(1,stage.clientHeight);
  return radius*(aspect<.8?4.2:2.9)+80;
 }
 function rebuild(){
  layoutTimer=0;
  // Archive order, not network completion order, determines the closed rings.
  const loaded=entries.filter(e=>e.status==='loaded');
  const layout=orbitLayout(loaded.map(e=>e.image),CARD_H);radius=layout.radius;
  const byId=new Map(loaded.map(e=>[e.image.id,e]));
  cards=layout.entries.map(item=>Object.assign(byId.get(item.image.id),{ring:item.ring,angle:item.angle}));
  for(const entry of cards)if(!entry.object.parent)scene.add(entry.object);
  edges=keywordEdges(cards,KEYWORDS.list);
  positions=new Float32Array(edges.length*ARC_STEPS*6);colors=new Float32Array(edges.length*ARC_STEPS*8);
  geometry.dispose();
  geometry.setAttribute('position',new THREE.BufferAttribute(positions,3).setUsage(THREE.DynamicDrawUsage));
  geometry.setAttribute('color',new THREE.BufferAttribute(colors,4));
  orbitGuides.forEach(line=>line.scale.setScalar(radius));cage.scale.setScalar(radius*5);axes.scale.setScalar(radius);
  paint();
  if(!state.focus){goal.target.set(0,0,0);goal.dist=overviewDistance()}
  root.dataset.loaded=String(cards.length);root.dataset.omitted=String(entries.filter(e=>e.status==='failed').length);
  start();
 }
 function scheduleRebuild(){if(!layoutTimer)layoutTimer=setTimeout(rebuild,90)}

 // No placeholder or failure text is mounted. Successful photos keep their full aspect ratio.
 const entries=DATA.images.filter(image=>image.url).map(image=>{
  const card=make('figure','ispace-card');card.tabIndex=0;card.setAttribute('role','button');
  card.setAttribute('aria-label',image.object+' 사진 확대');card.style.setProperty('--k',K);
  const img=make('img');img.alt='';img.referrerPolicy='no-referrer';img.decoding='async';img.draggable=false;
  card.append(img);
  const object=new CSS3DObject(card);object.scale.setScalar(1/K);
  const entry={image,card,img,object,status:'pending',ring:0,angle:0,width:0,height:0};
  const settle=ok=>{
   if(entry.status!=='pending')return;
   clearTimeout(timeout);img.onload=null;img.onerror=null;
   if(!ok||!img.naturalWidth||!img.naturalHeight){
    entry.status='failed';card.remove();img.removeAttribute('src');scheduleRebuild();return;
   }
   entry.status='loaded';const ratio=img.naturalWidth/img.naturalHeight;
   entry.height=Math.min(CARD_H,CARD_H*1.7/ratio);entry.width=entry.height*ratio;
   card.style.width=entry.width*K+'px';card.style.height=entry.height*K+'px';
   scheduleRebuild();
  };
  const timeout=setTimeout(()=>settle(false),20000);
  img.onload=()=>settle(true);img.onerror=()=>settle(false);img.src=image.url;
  return entry;
 });
 function paint(){
  const active=state.focus||state.hover,linked=new Set();
  if(active)for(const c of cards)if(c.image.keywords.some(k=>active.image.keywords.includes(k)))linked.add(c);
  cards.forEach(c=>{
   c.card.classList.toggle('is-dim',Boolean(active&&c!==active&&!linked.has(c)));
   c.card.classList.toggle('is-active',c===active);
  });
  edges.forEach((edge,i)=>{
   const shared=active&&active.image.keywords.includes(edge.keyword.id);
   const alpha=active?(shared?.95:.025):.36,color=keywordRGB.get(edge.keyword.id);
   for(let s=0;s<ARC_STEPS*2;s++)colors.set([color.r,color.g,color.b,alpha],(i*ARC_STEPS*2+s)*4);
  });
  if(geometry.attributes.color)geometry.attributes.color.needsUpdate=true;
 }
 function focusOn(entry){
  if(entry.status!=='loaded')return;
  state.focus=entry;state.lastInput=performance.now();goal.target.copy(entry.object.position);
  const halfFov=camera.fov*Math.PI/360;
  goal.dist=Math.max(entry.height/(2*Math.tan(halfFov)*.73),entry.width/(2*Math.tan(halfFov)*camera.aspect*.73));
  paint();start();
 }
 function unfocus(){
  state.focus=null;state.hover=null;goal.target.set(0,0,0);goal.dist=overviewDistance();paint();start();
 }
 function cardAt(target){const el=target?.closest?.('.ispace-card');return cards.find(c=>c.card===el)||null}
 function hoverAt(target){
  const entry=cardAt(target);if(entry!==state.hover){state.hover=entry;paint();start()}
 }
 const pointers=new Map();let down=null,pinch=0;
 stage.addEventListener('pointerdown',e=>{
  stage.setPointerCapture(e.pointerId);pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
  down={card:cardAt(e.target),moved:0};state.lastInput=performance.now();
  if(pointers.size===2){const [a,b]=[...pointers.values()];pinch=Math.hypot(a.x-b.x,a.y-b.y);down.moved=10}
 });
 stage.addEventListener('pointermove',e=>{
  if(!pointers.has(e.pointerId)){hoverAt(e.target);return}
  const prev=pointers.get(e.pointerId),dx=e.clientX-prev.x,dy=e.clientY-prev.y;
  pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});down.moved+=Math.abs(dx)+Math.abs(dy);
  if(pointers.size===2){
   const [a,b]=[...pointers.values()],distance=Math.hypot(a.x-b.x,a.y-b.y);
   if(pinch)goal.dist=clamp(goal.dist*pinch/Math.max(1,distance),state.focus?70:radius+120,radius*6);
   pinch=distance;
  }else if(down.moved>4){
   state.dragging=true;stage.classList.add('is-dragging');
   goal.theta-=dx*.005;goal.phi=clamp(goal.phi+dy*.004,-1.25,1.25);
  }
  state.lastInput=performance.now();start();
 });
 function release(e){
  pointers.delete(e.pointerId);
  if(down&&!state.dragging&&down.moved<5&&e.type==='pointerup')down.card?focusOn(down.card):unfocus();
  if(pointers.size<2)pinch=0;
  if(!pointers.size){down=null;state.dragging=false;stage.classList.remove('is-dragging')}
 }
 stage.addEventListener('pointerup',release);stage.addEventListener('pointercancel',release);
 stage.addEventListener('click',e=>{if(e.detail===0){const entry=cardAt(e.target);if(entry)focusOn(entry)}});
 stage.addEventListener('pointerleave',()=>{if(state.hover){state.hover=null;paint()}});
 stage.addEventListener('wheel',e=>{
  e.preventDefault();const delta=e.deltaMode===1?e.deltaY*24:e.deltaY;
  goal.dist=clamp(goal.dist*Math.exp(delta*.001),state.focus?70:radius+120,radius*6);
  state.lastInput=performance.now();start();
 },{passive:false});
 root.addEventListener('focusin',e=>hoverAt(e.target));
 root.addEventListener('keydown',e=>{
  if(e.key==='Tab'){
   const stops=[close,...cards.map(c=>c.card)],i=stops.indexOf(document.activeElement);
   const next=e.shiftKey?(i<=0?stops.length-1:i-1):(i+1)%stops.length;
   e.preventDefault();stops[next].focus();return;
  }
  if(e.key==='Escape'){e.preventDefault();state.focus?unfocus():hide();return}
  if(e.key.startsWith('Arrow')){
   e.preventDefault();
   if(e.key==='ArrowLeft')goal.theta-=.12;if(e.key==='ArrowRight')goal.theta+=.12;
   if(e.key==='ArrowUp')goal.phi=clamp(goal.phi+.08,-1.25,1.25);
   if(e.key==='ArrowDown')goal.phi=clamp(goal.phi-.08,-1.25,1.25);
   state.lastInput=performance.now();start();
  }
  if(e.key==='Enter'||e.key===' '){const entry=cardAt(e.target);if(entry){e.preventDefault();focusOn(entry)}}
 });
 close.addEventListener('click',hide);

 function placeScene(){
  const t=state.time;
  ringQ[0].setFromEuler(rotation.set(.42+Math.sin(t*.13)*.1,0,-.25));
  ringQ[1].setFromEuler(rotation.set(-.57,Math.sin(t*.11)*.14,.35));
  for(let ring=0;ring<2;ring++)orbitGuides[ring].quaternion.copy(ringQ[ring]);
  for(const c of cards){
   const angle=c.angle+t*(c.ring===0?.045:-.032);
   c.object.position.set(Math.cos(angle)*radius,0,Math.sin(angle)*radius).applyQuaternion(ringQ[c.ring]);
  }
 }
 function drawConnections(){
  edges.forEach((edge,index)=>{
   aUnit.copy(edge.a.object.position).normalize();bUnit.copy(edge.b.object.position).normalize();
   const omega=Math.acos(clamp(aUnit.dot(bUnit),-1,1)),sin=Math.sin(omega);
   for(let s=0;s<=ARC_STEPS;s++){
    const t=s/ARC_STEPS;
    if(Math.abs(sin)>.01)p.copy(aUnit).multiplyScalar(Math.sin((1-t)*omega)/sin).addScaledVector(bUnit,Math.sin(t*omega)/sin);
    else if(omega>Math.PI/2){
     perpendicular.set(Math.abs(aUnit.y)<.9?0:1,Math.abs(aUnit.y)<.9?1:0,0).cross(aUnit).normalize();
     p.copy(aUnit).multiplyScalar(Math.cos(t*omega)).addScaledVector(perpendicular,Math.sin(t*omega));
    }else p.copy(aUnit).lerp(bUnit,t).normalize();
    p.multiplyScalar(radius*(1+.07*Math.sin(t*Math.PI)));
    if(s>0){
     const offset=(index*ARC_STEPS+s-1)*6;
     positions[offset]=tmp.x;positions[offset+1]=tmp.y;positions[offset+2]=tmp.z;
     positions[offset+3]=p.x;positions[offset+4]=p.y;positions[offset+5]=p.z;
    }
    tmp.copy(p);
   }
  });
  if(geometry.attributes.position)geometry.attributes.position.needsUpdate=true;
 }
 function tick(now){
  state.raf=0;const dt=Math.min(.05,(now-last)/1000);last=now;
  if(!reduced&&!state.focus&&!state.dragging){
   state.time+=dt;if(now-state.lastInput>3500)goal.theta+=dt*.025;
  }
  placeScene();
  if(state.focus)goal.target.copy(state.focus.object.position);
  const ease=reduced?1:1-Math.exp(-dt*7);
  rig.target.lerp(goal.target,ease);rig.theta+=(goal.theta-rig.theta)*ease;
  rig.phi+=(goal.phi-rig.phi)*ease;rig.dist+=(goal.dist-rig.dist)*ease;
  camera.position.set(Math.sin(rig.theta)*Math.cos(rig.phi)*rig.dist,Math.sin(rig.phi)*rig.dist,Math.cos(rig.theta)*Math.cos(rig.phi)*rig.dist).add(rig.target);
  camera.lookAt(rig.target);
  for(const c of cards){
   roll.setFromAxisAngle(zAxis,state.focus===c?0:Math.sin(c.angle)*.09+(c.ring?-.045:.045));
   c.object.quaternion.copy(camera.quaternion).multiply(roll);
  }
  drawConnections();if(gl)gl.render(diagram,camera);css.render(scene,camera);
  if(!reduced)start();
 }
 function start(){
  if(!state.open||document.hidden||state.raf)return;
  state.raf=requestAnimationFrame(tick);
 }
 function resize(){
  const w=stage.clientWidth,h=stage.clientHeight;if(!w||!h)return;
  camera.aspect=w/h;camera.updateProjectionMatrix();css.setSize(w,h);
  if(gl){gl.setPixelRatio(Math.min(devicePixelRatio||1,1.5));gl.setSize(w,h)}
  if(!state.focus)goal.dist=overviewDistance();start();
 }
 new ResizeObserver(resize).observe(stage);
 function show({onClose}={}){
  if(state.open)return;
  state.open=true;state.onClose=onClose||null;returnFocus=document.activeElement;
  background=[...document.body.children].filter(e=>e!==root).map(e=>[e,e.inert]);
  background.forEach(([e])=>e.inert=true);
  root.hidden=false;document.documentElement.classList.add('ispace-open');
  state.focus=null;state.hover=null;goal.target.set(0,0,0);goal.theta=.45;goal.phi=.32;
  resize();rig.target.copy(goal.target);rig.theta=goal.theta;rig.phi=goal.phi;rig.dist=goal.dist;
  last=performance.now();state.lastInput=last;paint();start();close.focus();
 }
 function hide(){
  if(!state.open)return;
  state.open=false;cancelAnimationFrame(state.raf);state.raf=0;
  root.hidden=true;document.documentElement.classList.remove('ispace-open');
  background.forEach(([e,inert])=>e.inert=inert);background=[];
  pointers.clear();down=null;state.dragging=false;stage.classList.remove('is-dragging');
  const done=state.onClose;state.onClose=null;if(done)done();else returnFocus?.focus?.();
 }
 document.addEventListener('visibilitychange',()=>{
  cancelAnimationFrame(state.raf);state.raf=0;
  if(!document.hidden){last=performance.now();start()}
 });
 return {show,hide};
}
