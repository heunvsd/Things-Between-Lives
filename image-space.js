/* Stationary images in a volume; only keyword relationships draw lines.
   CSS3D photos and WebGL connections use the same camera. */
import * as THREE from 'three';
import {CSS3DRenderer,CSS3DObject} from 'three/addons/CSS3DRenderer.js';
import {networkLayout,keywordEdges,imageReview} from './image-orbits.js?v=2';

const DATA=window.IMAGE_ARCHIVE,KEYWORDS=window.KeywordColors;
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
const K=4,CARD_H=104;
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
 root.append(stage,close);document.body.append(root);
 const scene=new THREE.Scene(),diagram=new THREE.Scene();
 const camera=new THREE.PerspectiveCamera(50,1,2,20000);
 let gl=null;
 try{
  gl=new THREE.WebGLRenderer({antialias:true,alpha:true});gl.domElement.className='ispace-gl';
  gl.outputColorSpace=THREE.SRGBColorSpace;gl.setClearColor(0x000000,0);
  gl.domElement.setAttribute('aria-hidden','true');stage.append(gl.domElement);
 }catch(error){console.warn('Image connections require WebGL.',error)}
 const css=new CSS3DRenderer();css.domElement.className='ispace-css';stage.append(css.domElement);
 const state={open:false,focus:null,hover:null,dragging:false,raf:0,navigated:false,onClose:null};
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

 function updateOverview(){
  if(!cards.length){overviewCenter.set(0,0,0);overview=1500;return}
  const box=new THREE.Box3();
  for(const c of cards)box.expandByPoint(c.object.position);
  box.getCenter(overviewCenter);
  const inverse=initialOrientation.clone().invert(),tan=Math.tan(camera.fov*Math.PI/360);
  overview=300;
  for(const c of cards){
   view.copy(c.object.position).sub(overviewCenter).applyQuaternion(inverse);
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
  const entry={...item,card,img,object,review,status:'pending',failure:null,width:0,height:0};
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
   c.card.classList.toggle('is-dim',Boolean(active&&c!==active&&!related));
   c.card.classList.toggle('is-active',c===active);
  });
  edges.forEach((edge,i)=>{
   const shared=active&&active.image.keywords.includes(edge.keyword.id);
   const alpha=active?(shared?1:.035):.55,color=keywordRGB.get(edge.keyword.id);
   colors.set([color.r,color.g,color.b,alpha,color.r,color.g,color.b,alpha],i*8);
  });
  if(geometry.attributes.color)geometry.attributes.color.needsUpdate=true;
 }
 function focusOn(entry){
  if(entry.status!=='loaded')return;
  state.focus=entry;state.hover=null;state.navigated=true;goal.target.copy(entry.object.position);
  const tan=Math.tan(camera.fov*Math.PI/360);
  // About half of the view: connected photographs and edges retain context.
  goal.dist=Math.max(100,entry.height/(2*tan*.48),entry.width/(2*tan*camera.aspect*.48));
  paint();start();
 }
 function unfocus(){
  state.focus=null;state.hover=null;state.navigated=false;
  goal.target.copy(overviewCenter);goal.orientation.copy(initialOrientation);goal.dist=overview;paint();start();
 }
 function cardAt(target){const el=target?.closest?.('.ispace-card');return cards.find(c=>c.card===el)||null}
 function hoverAt(target){
  const entry=cardAt(target);if(entry!==state.hover){state.hover=entry;paint();start()}
 }
 function arcball(x,y){
  const rect=stage.getBoundingClientRect(),s=Math.min(rect.width,rect.height);
  const p=new THREE.Vector3((2*(x-rect.left)-rect.width)/s,(rect.height-2*(y-rect.top))/s,0);
  const d=p.lengthSq();if(d<=1)p.z=Math.sqrt(1-d);else p.normalize();return p;
 }
 function zoom(factor){
  // No outer-shell restriction: the camera may travel between photographs.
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
   if(e.shiftKey){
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
  if(down&&!state.dragging&&down.moved<5&&e.type==='pointerup')down.card?focusOn(down.card):unfocus();
  if(pointers.size<2)pinch=0;
  if(!pointers.size){down=null;state.dragging=false;stage.classList.remove('is-dragging')}
 }
 stage.addEventListener('pointerup',release);stage.addEventListener('pointercancel',release);
 stage.addEventListener('click',e=>{if(e.detail===0){const entry=cardAt(e.target);if(entry)focusOn(entry)}});
 stage.addEventListener('pointerleave',()=>{if(state.hover){state.hover=null;paint();start()}});
 stage.addEventListener('wheel',e=>{
  e.preventDefault();const unit=e.deltaMode===1?24:e.deltaMode===2?stage.clientHeight:1;
  zoom(Math.exp(clamp(e.deltaY*unit,-500,500)*.0015));
 },{passive:false});
 root.addEventListener('focusin',e=>hoverAt(e.target));
 root.addEventListener('keydown',e=>{
  if(e.key==='Tab'){
   const stops=[close,...cards.filter(c=>c.object.visible).map(c=>c.card)],i=stops.indexOf(document.activeElement);
   e.preventDefault();stops[e.shiftKey?(i<=0?stops.length-1:i-1):(i+1)%stops.length].focus();return;
  }
  if(e.key==='Escape'){e.preventDefault();state.focus?unfocus():hide();return}
  if(e.key.startsWith('Arrow')){
   e.preventDefault();state.navigated=true;
   const horizontal=e.key==='ArrowLeft'||e.key==='ArrowRight';
   const sign=e.key==='ArrowLeft'||e.key==='ArrowUp'?-1:1;
   goal.orientation.multiply(deltaRotation.setFromAxisAngle(horizontal?yAxis:xAxis,sign*.12)).normalize();start();
  }
  if(e.key==='+'||e.key==='='){e.preventDefault();zoom(.85)}
  if(e.key==='-'){e.preventDefault();zoom(1/.85)}
  if(e.key==='Enter'||e.key===' '){const entry=cardAt(e.target);if(entry){e.preventDefault();focusOn(entry)}}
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
 function tick(now){
  state.raf=0;const dt=Math.min(.05,Math.max(.001,(now-last)/1000));last=now;
  const ease=reduced?1:1-Math.exp(-dt*9);
  rig.target.lerp(goal.target,ease);rig.orientation.slerp(goal.orientation,ease);rig.dist+=(goal.dist-rig.dist)*ease;
  const moving=rig.target.distanceToSquared(goal.target)>.0001||rig.orientation.angleTo(goal.orientation)>.00001||Math.abs(rig.dist-goal.dist)>.001;
  if(!moving){rig.target.copy(goal.target);rig.orientation.copy(goal.orientation);rig.dist=goal.dist}
  camera.quaternion.copy(rig.orientation);
  camera.position.set(0,0,rig.dist).applyQuaternion(rig.orientation).add(rig.target);
  camera.updateMatrixWorld();
  for(const c of cards){
   roll.setFromAxisAngle(zAxis,state.focus===c?0:c.roll);
   c.object.quaternion.copy(camera.quaternion).multiply(roll);
   view.copy(c.object.position).applyMatrix4(camera.matrixWorldInverse);
   // CSS3D has no near-plane clipping; explicitly hide photos behind the lens.
   c.object.visible=view.z<-camera.near-1;
   c.card.tabIndex=c.object.visible?0:-1;c.card.setAttribute('aria-hidden',String(!c.object.visible));
  }
  drawConnections();if(gl)gl.render(diagram,camera);css.render(scene,camera);
  if(moving)start(); // No perpetual animation, orbit or idle camera rotation.
 }
 function start(){
  if(!state.open||document.hidden||state.raf)return;
  state.raf=requestAnimationFrame(tick);
 }
 function resize(){
  const w=stage.clientWidth,h=stage.clientHeight;if(!w||!h)return;
  camera.aspect=w/h;camera.updateProjectionMatrix();css.setSize(w,h);
  if(gl){gl.setPixelRatio(Math.min(devicePixelRatio||1,1.5));gl.setSize(w,h)}
  updateOverview();
  if(state.focus)focusOn(state.focus);
  else if(!state.navigated){goal.target.copy(overviewCenter);goal.dist=overview}
  start();
 }
 new ResizeObserver(resize).observe(stage);
 function show({onClose}={}){
  if(state.open)return;
  state.open=true;state.onClose=onClose||null;returnFocus=document.activeElement;
  background=[...document.body.children].filter(e=>e!==root).map(e=>[e,e.inert]);background.forEach(([e])=>e.inert=true);
  root.hidden=false;document.documentElement.classList.add('ispace-open');
  state.focus=null;state.hover=null;state.navigated=false;goal.orientation.copy(initialOrientation);
  resize();rig.target.copy(goal.target);rig.orientation.copy(goal.orientation);rig.dist=goal.dist;
  last=performance.now();paint();start();close.focus();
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
  cancelAnimationFrame(state.raf);state.raf=0;if(!document.hidden){last=performance.now();start()}
 });
 function inspectScene(){
  return {open:state.open,focus:state.focus?.image.id||null,hover:state.hover?.image.id||null,animating:Boolean(state.raf),
   camera:{position:camera.position.toArray(),target:rig.target.toArray(),distance:rig.dist,overview},
   images:DATA.images.map(image=>{const e=entries.find(e=>e.image.id===image.id);return {
    id:image.id,load:e?.status||(image.url?'excluded':'missing-url'),failure:e?.failure||null,review:e?.review||imageReview(image),
    position:e?.object.position.toArray()||null,width:e?.width||0,height:e?.height||0,visible:Boolean(e?.object.visible&&e.status==='loaded')};}),
   edges:edges.map((e,i)=>({a:e.a.image.id,b:e.b.image.id,keyword:e.keyword.id,color:e.keyword.color,evidence:e.evidence,
    endpoints:Array.from(positions.slice(i*6,i*6+6)),alpha:colors[i*8+3]}))};
 }
 return {show,hide,inspect:inspectScene};
}
