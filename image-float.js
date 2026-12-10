/* 랜딩 위를 둥둥 떠다니는 "Image" 글자.
   누르면 image-space.js(3D 사진 공간)를 그때 처음 불러옵니다 — 첫 화면을 가볍게 두기 위해서입니다. */
(()=>{
 const button=document.createElement('button');
 button.id='image-float';button.type='button';button.lang='en';button.textContent='Image';
 button.setAttribute('aria-label','Image — 모든 사물의 사진을 3D 공간에서 보기');
 document.body.append(button);

 const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
 const SPEED=34;                         // 초당 px. 느리게 떠다니는 속도
 let x=innerWidth*.58,y=innerHeight*.34; // 시작 위치
 let heading=Math.random()*Math.PI*2;    // 진행 방향(라디안)
 let last=performance.now(),running=false,frameId=0,spaceOpen=false,hover=false;

 function frame(now){
  const dt=Math.min(.05,(now-last)/1000);last=now;
  // 두 개의 느린 사인파로 방향을 조금씩 틀어서, 직선이 아니라 바람에 밀리듯 움직입니다.
  heading+=(Math.sin(now*.00031)+Math.sin(now*.00017+1.3))*.35*dt;
  x+=Math.cos(heading)*SPEED*dt;
  y+=Math.sin(heading)*SPEED*dt;
  // 화면 가장자리에 닿으면 당구공처럼 반사합니다(아래쪽 참여자 바는 피합니다).
  const nav=document.querySelector('#people-nav')?.offsetHeight||0;
  const maxX=innerWidth-button.offsetWidth,maxY=innerHeight-nav-button.offsetHeight;
  if(x<0){x=0;heading=Math.PI-heading}
  if(x>maxX){x=Math.max(0,maxX);heading=Math.PI-heading}
  if(y<0){y=0;heading=-heading}
  if(y>maxY){y=Math.max(0,maxY);heading=-heading}
  const bob=Math.sin(now*.0016)*6,tilt=Math.sin(now*.0007)*3;   // 위아래로 살짝 출렁이고 기울어짐
  button.style.transform=`translate(${x}px,${y+bob}px) rotate(${tilt}deg)`;
  frameId=requestAnimationFrame(frame);
 }
 function start(){if(running||reduce||spaceOpen||hover||document.hidden||document.activeElement===button)return;running=true;last=performance.now();frameId=requestAnimationFrame(frame)}
 function stop(){running=false;cancelAnimationFrame(frameId)}
 if(reduce)button.style.transform=`translate(${x}px,${y}px)`;
 start();
 document.addEventListener('visibilitychange',()=>document.hidden?stop():start());
 button.addEventListener('pointerenter',()=>{hover=true;stop()});
 button.addEventListener('pointerleave',()=>{hover=false;start()});
 button.addEventListener('focus',stop);button.addEventListener('blur',start);

 button.addEventListener('click',async()=>{
  stop();spaceOpen=true;button.hidden=true;
  try{
   const space=await import('./image-space.js?v=14');
   space.open({onClose(){spaceOpen=false;hover=false;button.hidden=false;button.focus()}});
  }catch(error){
   console.error(error);spaceOpen=false;button.hidden=false;start();
  }
 });
})();
