/* 랜딩 위를 둥둥 떠다니는 "Object Map" 글자(이탤릭, 외곽선).
   글자 자체는 글 위에서 색이 뒤집히고(difference), 외곽선은 따로 겹친 층이 같은 자리로 따라옵니다.
   누르면 image-space.js(3D 사진 공간)를 그때 처음 불러옵니다 — 첫 화면을 가볍게 두기 위해서입니다. */
(()=>{
 const button=document.createElement('button');
 button.id='image-float';button.type='button';button.lang='en';button.textContent='Object Map';
 button.setAttribute('aria-label','Object Map — 모든 사물의 사진을 3D 공간에서 보기');
 const line=document.createElement('span');line.id='image-float-line';line.textContent='Object Map';line.setAttribute('aria-hidden','true');
 document.body.append(button,line);
 const place=transform=>{button.style.transform=transform;line.style.transform=transform};
 const show=on=>{button.hidden=!on;line.hidden=!on};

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
  place(`translate(${x}px,${y+bob}px) rotate(${tilt}deg)`);
  frameId=requestAnimationFrame(frame);
 }
 function start(){if(running||reduce||spaceOpen||hover||document.hidden||document.activeElement===button)return;running=true;last=performance.now();frameId=requestAnimationFrame(frame)}
 function stop(){running=false;cancelAnimationFrame(frameId)}
 place(`translate(${x}px,${y}px)`);   // 첫 프레임 전에도 시작 자리에(왼쪽 위 구석에 잠깐 걸리지 않게)
 start();
 document.addEventListener('visibilitychange',()=>document.hidden?stop():start());
 button.addEventListener('pointerenter',()=>{hover=true;stop()});
 button.addEventListener('pointerleave',()=>{hover=false;start()});
 button.addEventListener('focus',stop);button.addEventListener('blur',start);

 button.addEventListener('click',async()=>{
  stop();spaceOpen=true;show(false);
  try{
   const space=await import('./image-space.js?v=15');
   space.open({onClose(){spaceOpen=false;hover=false;show(true);button.focus()}});
  }catch(error){
   console.error(error);spaceOpen=false;show(true);start();
  }
 });
})();
