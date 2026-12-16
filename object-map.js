// Spatial reader. Paper and wires share one perspective camera in world units.
// Text stays in the DOM so a link has a real glyph position even across lines.
(() => {
  'use strict';
  const $=id=>document.getElementById(id);
  const el=(tag,cls,text)=>{
    const n=document.createElement(tag);
    if(cls)n.className=cls;
    if(text!=null)n.textContent=text;
    return n;
  };
  const clamp=(n,min,max)=>Math.min(max,Math.max(min,n));
  const number=i=>String(i).padStart(2,'0');
  const {sin,cos,hypot,PI}=Math;
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  const code=(chapter,id)=>chapter+'-'+id;

  // Initial neighbours reflect the material in the archive. Relax the seeds
  // using each object's actual population and each leaf's measured height.
  const seeds=[
    [0,0,0],[-1.5,-.6,-1],[1.16,-1.28,.4],[.94,1.36,-1],
    [-1.68,1.07,.8],[.12,-2.08,-.56],[1.79,-.35,-.4], [2.68,-1.5,.67],
    [1.93,1.1,-.08],[3.26,.08,-.7],[-.7,.98,-.28],[-3.38,-.14,.47],
    [-2.18,-2.26,-.32],[-3.64,-1.86,-.94],[.14,1.9,.62],[2.97,1.67,.35]
  ];

  function relax(nodes) {
    for(let k=0;k<65;k++) {
      for(let i=0;i<nodes.length;i++) {
        const a=nodes[i];
        for(let j=0;j<i;j++) {
          const b=nodes[j];
          const dx=a.x-b.x,dy=(a.y-b.y)*1.39,dz=(a.z-b.z)*.16;
          const d=hypot(dx,dy,dz)||1;
          const force=(a.r+b.r-d)/d;
          if(force<=0)continue;
          const step=force*(j===0 ? .7 : .36);
          a.x+=dx*step; a.y+=dy*step/1.39;
          if(j) {b.x-=dx*step; b.y-=dy*step/1.39;}
        }
        if(i) {a.x*=.996; a.y*=.996;}
      }
    }
  }

  function arrange(clusters) {
    clusters.forEach((group,i)=>{
      const [x,y,z]=seeds[i];
      Object.assign(group,{x:x*1470,y:y*1280,z:z*740,r:420+Math.sqrt(group.nodes.length)*235});
    });
    relax(clusters);
    for(const group of clusters) {
      const positions=group.nodes.map((node,i)=>{
        const angle=(i-1)*2.39996+group.chapter*.37-.26;
        const d= Math.sqrt(i)*448;
        return {x:cos(angle)*d,y:sin(angle)*d*.72,
          z:i ? -180-610*(.5+.5*cos(i*4.22+group.chapter*.41)):0,
          r:i ? 208+Math.min(96,node.h*.22):Math.max(313,node.h*.77)};
      });
      relax(positions);
      group.nodes.forEach((n,i)=>{
        const p=positions[i];
        n.x=group.x+p.x; n.y=group.y+p.y; n.z=group.z+p.z;
        // One short internal edge per additional story keeps busy groups sparse.
        let nearest=Infinity;
        for(let j=0;j<i;j++){
          const q=group.nodes[j], dist=hypot(n.x-q.x,n.y-q.y,n.z-q.z);
          if(dist<nearest) {nearest=dist;n.parent=q;}
        }
      });
    }
  }

  // Long accounts use complete source sentences around their links. No
  // generated caption or translation. The entire account is a click away.
  function passage(node,links) {
    const text=el('p','passage');
    text.lang=node.record.lang;
    const parts=node.record.parts;
    const long=!node.owner&&parts.join(' ').length>395;
    const pieces=[];
    parts.forEach((part,section)=>{
      if(!part)return;
      const marks=links.filter(m=>m.section===section).sort((a,b)=>a.start-b.start);
      let start=0,end=part.length;
      if(long) {
        if(!marks.length&&(links.length||pieces.length))return;
        const at=marks[0]?.start||0,last=marks.at(-1)?.end||0;
        const cuts=[0,...Array.from(part.matchAll(/[.!?。！？]+(?:\s+|$)/gu),m=>m.index+m[0].length),part.length];
        start=cuts.findLast(v=>v<=at);
        end=cuts.find(v=>v>=Math.max(last,start+140))||part.length;
        if(end-start>440 && last-at<280){
          start=Math.max(at-65,0);
          end=Math.min(Math.max(start+265,last+70),part.length);
          while(start>0&&!/\s/.test(part[start-1]))start--;
          while(end<part.length&&!/\s/.test(part[end]))end++;
        }
      }
      const span=el(section===1?'em':'span');
      let cursor=start;
      for(const m of marks){
        span.append(part.slice(cursor,m.start));
        const a=el('a','thread',m.phrase);
        a.href='#map-'+code(m.chapter,m.id);
        a.dataset.theme=m.theme;
        a.setAttribute('aria-label',m.phrase+' · '+m.theme+' 관련 글');
        a.setAttribute('aria-haspopup','true');
        m.anchor=a;
        m.node=node;
        span.append(a);
        cursor=m.end;
      }
      span.append(part.slice(cursor,end));
      if(pieces.length)text.append(' ');
      text.append(span);
      pieces.push(span);
    });
    return text;
  }

  window.createObjectMap=function(chapters,exit) {
    const dialog=$('object-map'),space=$('space'),leaves=$('leaves'),routes=$('routes');
    const canvas=$('wires'),ctx=canvas.getContext('2d');
    const {groups,index}=window.mapRelations(chapters);
    const nodes=[],lookup=new Map(),byElement=new WeakMap(),threads=new WeakMap();
    const clusters=chapters.map(({person,records})=>{
      const chapter=person.id,color=window.SiteColors.pointColors[chapter];
      const group={chapter,person,color,nodes:[]};
      // Bright yellow and cyan inks need a dark page when read close up.
      const paper=window.SiteColors.ink(color)==='#000000'?'#161616':'#ffffff';
      for(const record of records.values()) {
        const id=record.id,owner=id==='owner',key=code(chapter,id);
        const {links}=index.get(owner?'p'+chapter:id);
        const element=el('article',owner?'leaf owner':'leaf');
        const n={chapter,group,record,id,owner,element,links,key,paper,phase:nodes.length*2.147,dx:0,dy:0,dz:0};
        element.dataset.story=key;
        if(paper==='#161616')element.classList.add('light-ink');
        element.style.setProperty('--swatch',color);
        element.style.setProperty('--paper',paper);
        const head=el('header');
        head.append(el('span','',number(chapter)),el('span','name',person.object+'  /  '+number(record.number)));
        const read=el('a','read','Book ↗');
        read.href='#story-'+key;
        read.title='Book에서 이 글 읽기';
        read.onclick=e=>{if(!e.ctrlKey&&!e.metaKey){e.preventDefault();exit(n);}};
        head.append(read);
        element.append(head,passage(n,links));
        element.setAttribute('aria-label',person.object+' · 참여자 '+record.number);
        for(const m of links)threads.set(m.anchor,m);
        leaves.append(element);
        nodes.push(n);group.nodes.push(n);
        lookup.set(key,n);byElement.set(element,n);
      }
      const btn=el('button');
      btn.append(el('span','',number(chapter)),person.object);
      btn.style.setProperty('--swatch',color);
      btn.onclick=()=>fly(group.nodes[0]);
      $('objects').append(btn);
      group.button=btn;
      return group;
    });

    let width,height,focal,ratio,frame=0,then=0,clock=0,overview;
    let chosen=null,hover=null,relation=null,flight=null,locked=false;
    let camera={x:0,y:0,z:0,d:1300,yaw:0,pitch:0};
    let pinch,drag,moved=false,timer,resizeFrame;
    const pointers=new Map();
    const input=()=>width<=820;
    const readingScale=n=>Math.min(n.owner ? .9 : 1,(width-(input()?28:110))/n.w,(height-(input()?174:152))/n.h);
    const destination=n=>n ? {x:n.x+n.dx,y:n.y+n.dy,z:n.z+n.dz,d:focal/readingScale(n),yaw:0,pitch:0} : {...overview};

    // In the distant view the owner paragraphs act as the sixteen headings.
    // Give each heading its nearest free screen position. Store a world-space
    // correction per cluster, so all its text and edges move as one as we zoom.
    function overviewSpacing(w,h,fit=1) {
      const page=width<height;
      const zoom=fit*Math.min(.44,width/(page?1420:2780),(height-112)/1340);
      const bw=470*zoom,bh=145*zoom;
      const placed=[];
      for(const group of clusters) {
        const anchor=group.nodes[0];
        const scale=focal/(overview.d-anchor.z);
        const tx=(anchor.x-overview.x)/w*(width-bw-22);
        const ty=(anchor.y-overview.y)/h*(height-bh-134);
        const boundX=(width-bw)/2-10,boundY=(height-bh)/2-58;
        let x,y,found=false;
        for(let i=0;i<1800;i++) {
          const t=i*2.4, r=.13*Math.sqrt(i);
          x=clamp(tx+bw*cos(t)*r,-boundX,boundX);
          y=clamp(ty+bh*sin(t)*r*1.6,-boundY,boundY);
          if(!placed.some(a=>Math.abs(a.x-x)<bw+10&&Math.abs(a.y-y)<bh+10)){
            found=true;
            break;
          }
        }
        if(!found&&fit>.5)return overviewSpacing(w,h,fit*.9);
        placed.push({x,y});
        group.spread={x:x/scale-(anchor.x-overview.x),y:y/scale-(anchor.y-overview.y),zoom};
      }
    }

    function size() {
      width=space.clientWidth;height=space.clientHeight;
      if(!width||!height)return;
      ratio=Math.min(devicePixelRatio||1,2);
      canvas.width=Math.round(width*ratio);canvas.height=Math.round(height*ratio);
      ctx.setTransform(ratio,0,0,ratio,0,0);
      focal=Math.max(460,Math.min(height*1.16,width*.99));
      for(const n of nodes) {n.element.hidden=false;n.element.classList.remove('far');}
      for(const n of nodes) {n.w=n.element.offsetWidth;n.h=n.element.offsetHeight;}
      arrange(clusters);
      const range=axis=>{
        const values=nodes.map(n=>n[axis]);
        const a=Math.min(...values),b=Math.max(...values);
        return [(a+b)/2,b-a];
      };
      const [x,w]=range('x'),[y,h]=range('y');
      overview={x,y,z:0,yaw:0,pitch:0,d:900+focal*Math.max((w+500)/(width*.93),(h+500)/Math.max(140,height-112))};
      overviewSpacing(w,h);
    }

    function positionLabel(n) {
      $('map-name').textContent=n?n.group.person.object:'Things Between Lives';
      $('map-number').textContent=n?number(n.record.number)+' / '+number(n.group.nodes.length):'16';
      $('map-announce').textContent=n?$('map-name').textContent+' · 참여자 '+n.record.number:'사물 전체 보기';
      $('close-map').title=n?'Book에서 이 글 읽기':'Book으로 돌아가기';
      for(const group of clusters) {
        if(group===n?.group)group.button.setAttribute('aria-current','true');
        else group.button.removeAttribute('aria-current');
      }
    }

    let arrival;
    function arrive() {
      if(!arrival)return;
      const {anchor,node}=arrival;
      anchor.animate([{backgroundColor:node.group.color,color:node.paper,offset:0},
        {backgroundColor:node.group.color,color:node.paper,offset:.72},
        {backgroundColor:'transparent',color:node.group.color}],{duration:2600});
      arrival=null;
    }
    function fly(n,instant=false,destinationMark=null) {
      arrival=destinationMark;
      clearRelation();closeTools();hover=null;
      chosen?.element.classList.remove('chosen');
      chosen=n;
      n?.element.classList.add('chosen');
      positionLabel(n);
      const end=destination(n);
      const span=hypot(end.x-camera.x,end.y-camera.y,end.z-camera.z);
      flight={from:camera,to:end,start:performance.now(),duration:clamp(420+span*.09,480,1400),
        arc:Math.min(span*.45,overview.d*.57)};
      if(instant || motion.matches){camera=end;flight=null;arrive();}
      history.replaceState(null,'',n?'#map-'+n.key:'#map-all');
      requestDraw();
    }

    function stepCamera(now) {
      if(!flight)return;
      const {from,to,start,duration,arc}=flight;
      const t=clamp((now-start)/duration,0,1),s=t*t*(3-2*t);
      camera={};
      for(const k of Object.keys(from))camera[k]=from[k]+s*(to[k]-from[k]);
      camera.d+=arc*sin(s*PI);
      if(t===1){flight=null;arrive();}
    }

    function project(dt) {
      const {x,y,z,d,yaw,pitch}=camera;
      const cy=cos(yaw),sy=sin(yaw),cx=cos(pitch),sx=sin(pitch);
      const spread=clamp((d/overview.d-.62)/.38,0,1);
      const far=spread>.28,visible=[];
      for(const n of nodes){
        if(!motion.matches&&!relation&&n!==hover&&n!==chosen) {
          const t=clock+n.phase,drift=clock+n.chapter*1.4;
          const f=1-Math.exp(-dt*1.6);
          n.dx+=(sin(drift*.43)*19+sin(t*.53)*12-n.dx)*f;
          n.dy+=(cos(drift*.51)*15+cos(t*.69)*10-n.dy)*f;
          n.dz+=(sin(t*.38)*20-n.dz)*f;
        }
        const shift=n.group.spread;
        const a=n.x+n.dx-x+spread*shift.x,b=n.y+n.dy-y+spread*shift.y,c=n.z+n.dz-z;
        const u=cy*a-sy*c,v=sy*a+cy*c;
        const depth=d-(v*cx+b*sx);
        const scale=focal/Math.max(1,depth);
        const px=width/2+u*scale,py=height/2+(b*cx-v*sx)*scale;
        const detail=far&&n.owner;
        const zoom=detail?scale+(shift.zoom-scale)*spread:scale;
        const w=n.w*zoom,h=(detail?Math.min(n.h,133):n.h)*zoom;
        const inFront=depth>focal*.27;
        n.p={x:px,y:py,zoom,w,h,depth,inFront};
        n.drawn=false;
        if(!inFront||px+w/2<0||py+h/2<0||px-w/2>width||py-h/2>height)continue;
        if(n!==chosen&&((py-h/2<46&&(px-w/2<Math.min(430,width*.62)||px+w/2>width-100))||
          (py+h/2>height-52&&(px-w/2<106||px+w/2>width-91||Math.abs(px-width/2)<w/2+107))))continue;
        visible.push(n);
      }
      // Screen-space occlusion only affects visibility. It never changes the
      // stored position used on the next camera move.
      const priority=n=>far&&n.owner?0:n===chosen?1:n===hover?2:3;
      visible.sort((a,b)=>priority(a)-priority(b)||a.p.depth-b.p.depth);
      const placed=[];
      for(const n of visible) {
        const p=n.p;
        if(placed.some(q=>Math.abs(q.x-p.x)<(q.w+p.w)/2+4 && Math.abs(q.y-p.y)<(q.h+p.h)/2+5))continue;
        n.drawn=true;
        placed.push(p);
        const e=n.element;
        e.hidden=false;
        e.classList.toggle('far',far&&n.owner);
        const angle=n===chosen||far&&n.owner?0:clamp((p.x-width/2)/width,-1,1)*.12;
        e.classList.toggle('legible',!far&&p.zoom>.34);
        e.style.transform='translate3d('+(p.x-p.w/2).toFixed(2)+'px,'+(p.y-p.h/2).toFixed(2)+'px,0) scale('+p.zoom.toFixed(5)+') rotate('+angle.toFixed(4)+'rad)';
        e.style.opacity=n.owner||n===chosen||n===hover?1:clamp(.68+p.zoom*.5,.7,1);
        if(n.tabbable!==(n===chosen)) {
          n.tabbable=n===chosen;
          // Only the focussed text participates in keyboard traversal.
          // Peripheral text remains available to pointer and touch.
          for(const a of e.querySelectorAll('a'))a.tabIndex=n===chosen?0:-1;
        }
      }
      for(const n of nodes) if(!n.drawn&&!n.element.hidden)n.element.hidden=true;
    }

    // A sparse curved graticule turns with the view; the straight coloured
    // segments are actual relationships, independent of this reference frame.
    function grid() {
      const spacing=Math.max(145,Math.min(width,height)*.32);
      const right=width/2,bottom=height/2;
      const reach=Math.hypot(width,height);
      const ox=right-(camera.yaw*560+camera.x/camera.d*140)%spacing;
      const oy=bottom-(camera.pitch*520+camera.y/camera.d*130)%spacing;
      ctx.strokeStyle='rgba(255,255,255,.88)';
      ctx.lineWidth=.66;
      ctx.beginPath();
      for(let i=-Math.ceil(reach/spacing);i<=Math.ceil(reach/spacing);i++) {
        const x=ox+i*spacing,y=oy+i*spacing;
        const dx=.115*(x-right),dy=.27*(y-bottom);
        ctx.moveTo(x-dx,0);ctx.quadraticCurveTo(x+dx,height/2,x-dx,height);
        ctx.moveTo(0,y-dy);ctx.quadraticCurveTo(width/2,y+dy,width,y-dy);
      }
      ctx.stroke();
    }
    function edge(a,b) {
      const dx=b.x-a.x,dy=b.y-a.y;
      const fraction=p=>Math.min(p.w/(2*Math.abs(dx)||1),p.h/(2*Math.abs(dy)||1));
      const t=fraction(a),s=fraction(b);
      if(t+s>=1)return;
      ctx.moveTo(a.x+t*dx,a.y+t*dy);
      ctx.lineTo(b.x-s*dx,b.y-s*dy);
    }
    const occluded=node=>!node.drawn&&node.p.x>0&&node.p.x<width&&node.p.y>0&&node.p.y<height;
    function wires() {
      ctx.clearRect(0,0,width,height);
      grid();
      for(const group of clusters){
        const active=chosen && chosen.group===group;
        ctx.lineWidth=active?1:.78;
        ctx.strokeStyle=group.color;
        ctx.globalAlpha=relation ? .12 : active ? .82 : .62;
        ctx.beginPath();
        for(const n of group.nodes) {
          if(!n.parent||!n.p.inFront)continue;
          if(occluded(n))continue;
          let other=n.parent;
          while(other&&occluded(other))other=other.parent;
          if(!other?.p.inFront||(!n.drawn&&!other.drawn))continue;
          edge(n.p,other.p);
        }
        ctx.stroke();
      }
      ctx.globalAlpha=1;
    }

    function clearRelation() {
      clearTimeout(timer);
      if(!relation)return;
      relation.mark.anchor.classList.remove('lit');
      relation.mark.node.element.classList.remove('source-leaf');
      leaves.classList.remove('following');
      relation=null;locked=false;
      routes.replaceChildren();routes.hidden=true;
      requestDraw();
    }
    function leaveSoon() {
      if(!locked){clearTimeout(timer);timer=setTimeout(clearRelation,300);}
    }
    function trace(mark,pin=false) {
      clearTimeout(timer);
      if(relation?.mark===mark) {
        if(pin)locked=true;
        return;
      }
      clearRelation();
      const targets=new Map();
      for(const m of groups.get(mark.theme)) if(m.chapter!==mark.chapter&&!targets.has(m.node))targets.set(m.node,m);
      const branches=m=>new Set(m.node.links.map(l=>l.theme)).size;
      const ordered=[...targets.values()].sort((a,b)=>branches(b)-branches(a));
      // Show one example from each object before additional stories of that object.
      const first=new Set();
      const unique=[],more=[];
      for(const m of ordered){
        (first.has(m.chapter)?more:unique).push(m);
        first.add(m.chapter);
      }
      relation={mark,targets:[...unique,...more],page:0};
      locked=pin;
      leaves.classList.add('following');
      mark.node.element.classList.add('source-leaf');
      mark.anchor.classList.add('lit');
      routes.hidden=false;
      showRoutes();
    }
    function showRoutes() {
      const {mark,targets,page}=relation;
      routes.replaceChildren();
      const count=input()?Math.max(1,Math.min(3,Math.floor((height-150)/245))):Math.max(2,2*Math.floor((height-132)/126));
      const pages=Math.ceil(targets.length/count);
      const topic=el('div','topic');
      const close=el('button','','×');
      close.setAttribute('aria-label','연결 닫기');
      close.onclick=clearRelation;
      topic.append(el('span','',mark.theme));
      if(pages>1){
        const turn=(dir,label)=>{
          const b=el('button','turn',label);
          b.setAttribute('aria-label',dir<0?'이전 연결':'다음 연결');
          b.onclick=()=>{locked=true;relation.page=(pages+page+dir)%pages;showRoutes();};
          return b;
        };
        topic.append(turn(-1,'←'),el('span','',(page+1)+' / '+pages),turn(1,'→'));
      }
      topic.append(close);
      routes.append(topic);
      const columns=input()?[el('div','paths')]:[el('div','paths left'),el('div','paths right')];
      const rect=mark.anchor.getBoundingClientRect();
      if(input()&&rect.top>height*.5) {
        columns[0].style.top='86px';columns[0].style.bottom='auto';
      }
      const fromRight=rect.left<width*.5?1:0;
      for(const [i,m] of targets.slice(page*count,page*count+count).entries()) {
        const btn=el('button'),phrase=el('mark','',m.phrase);
        const n=m.node;
        btn.dataset.destination=n.key;
        btn.style.setProperty('--swatch',n.group.color);
        btn.style.setProperty('--paper',n.paper);
        btn.append(el('small','',number(n.chapter)+'  '+n.group.person.object+'  /  '+number(n.record.number)));
        const quote=el('span','quote');
        quote.lang=n.record.lang;
        quote.append(phrase);
        btn.append(quote);
        btn.onclick=()=>fly(n,false,m);
        columns[(i+fromRight)%columns.length].append(btn);
      }
      routes.append(...columns);
      // A separate line layer keeps the last few millimetres of a thread
      // visible on the reading sheet. Start at the actual wrapped underline.
      const wires=document.createElementNS('http://www.w3.org/2000/svg','svg');
      routes.prepend(wires);
      const sourceRects=[...mark.anchor.getClientRects()].filter(r=>r.width>1);
      for(const target of routes.querySelectorAll('mark')) {
        const tip=target.getBoundingClientRect();
        const left=tip.left+tip.width/2<rect.left+rect.width/2;
        const parts=sourceRects.filter(r=>r.top>=0&&r.bottom<=height);
        const line=(parts.length?parts:sourceRects).reduce((best,r)=>
          (left?r.left<best.left:r.right>best.right)?r:best);
        const page=mark.node.element.getBoundingClientRect();
        const fromX=left?line.left:line.right,fromY=line.bottom+1;
        const toX=left?tip.right:tip.left,toY=tip.bottom-2;
        const path=document.createElementNS(wires.namespaceURI,'path');
        path.setAttribute('stroke',mark.node.group.color);
        const side=left?Math.max(3,page.left+5):Math.min(width-3,page.right-5);
        const knee=input()?' V'+toY:'';
        path.setAttribute('d','M'+fromX+' '+fromY+' H'+side+knee+' L'+toX+' '+toY);
        wires.append(path);
      }
      requestDraw();
    }
    function pick(mark,keyboard=false){
      trace(mark,true);
      if(relation.targets.length===1) fly(relation.targets[0].node,false,relation.targets[0]);
      else if(keyboard)routes.querySelector('[data-destination]').focus({preventScroll:true});
    }

    function draw(now) {
      frame=0;
      if(!dialog.open||document.hidden)return;
      const dt=Math.min((now-then)*.001,.08);
      then=now;
      clock+=dt;
      stepCamera(now);
      project(dt);wires();
      if(flight||(!motion.matches&&!relation))requestDraw();
    }
    function requestDraw(){
      if(dialog.open&&!frame)frame=requestAnimationFrame(draw);
    }
    function closeTools(){
      for(const [id,button] of [['objects','map-index'],['map-guide','guide-toggle']]){
        $(id).hidden=true;
        $(button).setAttribute('aria-expanded','false');
      }
    }
    function toggleTool(id,button){
      const open=$(id).hidden;
      clearRelation();closeTools();
      $(id).hidden=!open;
      $(button).setAttribute('aria-expanded',open);
    }
    function walk(by) {
      const list=chosen?.group.nodes||clusters.map(g=>g.nodes[0]);
      const index=chosen?list.indexOf(chosen):by>0?-1:0;
      fly(list[(index+by+list.length)%list.length]);
    }
    $('prev-story').onclick=()=>walk(-1);
    $('next-story').onclick=()=>walk(1);
    $('map-index').onclick=()=>toggleTool('objects','map-index');
    $('guide-toggle').onclick=()=>toggleTool('map-guide','guide-toggle');
    $('overview').onclick=()=>fly(null);
    $('close-map').onclick=()=>exit(chosen);

    function cancelTravel() {
      clearRelation();closeTools();flight=null;
    }
    function pan(dx,dy) {
      const {d,yaw,pitch}=camera;
      const a=dx*d/focal,b=dy*d/focal;
      camera.x-=a*cos(yaw)-b*sin(pitch)*sin(yaw);
      camera.y-=b*cos(pitch);
      camera.z-= -a*sin(yaw)-b*sin(pitch)*cos(yaw);
    }
    function zoom(factor,x=width/2,y=height/2) {
      cancelTravel();
      const d=camera.d;
      const next=clamp(d*factor,focal*.41,overview.d*1.22);
      pan((x-width/2)*(next/d-1),(y-height/2)*(next/d-1));
      camera.d=next;
      requestDraw();
    }
    $('zoom-in').onclick=()=>zoom(.74);
    $('zoom-out').onclick=()=>zoom(1/.74);
    space.addEventListener('wheel',e=>{
      e.preventDefault();
      const speed=e.ctrlKey ? .008 : .0016;
      zoom(Math.exp(clamp(e.deltaY*(e.deltaMode===1?18:1)*speed,-.43,.43)),e.clientX,e.clientY);
    },{passive:false});
    space.oncontextmenu=e=>e.preventDefault();
    const leafOf=target=>byElement.get(target.closest?.('.leaf'));
    const threadOf=target=>threads.get(target.closest?.('.thread'));
    leaves.onpointerover=e=>{
      if(e.pointerType==='touch'||drag||flight)return;
      const n=leafOf(e.target);
      if(n)hover=n;
      const mark=threadOf(e.target);
      if(mark&&!locked&&n.element.classList.contains('legible'))trace(mark);
      requestDraw();
    };
    leaves.onpointerout=e=>{
      if(leafOf(e.target)!==leafOf(e.relatedTarget||space))hover=null;
      if(threadOf(e.target))leaveSoon();
    };
    routes.onpointerover=()=>clearTimeout(timer);
    routes.onfocusin=()=>clearTimeout(timer);
    routes.onpointerout=e=>{if(!routes.contains(e.relatedTarget))leaveSoon();};
    leaves.onfocusin=e=>{
      const mark=threadOf(e.target);
      if(mark&&!locked&&mark.node===chosen&&e.target.matches(':focus-visible'))trace(mark);
    };
    space.addEventListener('click',e=>{
      if(moved&&e.detail) {e.preventDefault();e.stopPropagation();}
    },true);
    space.onclick=e=>{
      if(e.target.closest('.read'))return;
      if(!$('objects').hidden||!$('map-guide').hidden){closeTools();return;}
      const n=leafOf(e.target),mark=threadOf(e.target);
      if(mark)e.preventDefault();
      if(flight)return;
      if(n&&mark&&(n===chosen||n.element.classList.contains('legible'))){pick(mark,!e.detail);return;}
      if(relation){clearRelation();return;}
      if(n===chosen&&n&&Math.abs(camera.d-destination(n).d)<2&&Math.abs(n.p.x-width/2)<2&&Math.abs(n.p.y-height/2)<2)return;
      fly(n||null);
    };
    const touchPair=()=>{
      const [a,b]=[...pointers.values()];
      return {d:hypot(a.x-b.x,a.y-b.y),x:(a.x+b.x)/2,y:(a.y+b.y)/2};
    };
    space.onpointerdown=e=>{
      if(e.button!==0&&e.button!==2)return;
      pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
      moved=false;
      drag={x:e.clientX,y:e.clientY,pan:e.shiftKey||e.button===2};
      if(pointers.size===2){
        for(const key of pointers.keys())space.setPointerCapture(key);
        pinch=touchPair();moved=true;
      }
    };
    space.onpointermove=e=>{
      if(!drag||!pointers.has(e.pointerId))return;
      const x=e.clientX,y=e.clientY;
      pointers.set(e.pointerId,{x,y});
      if(pointers.size===2){
        const next=touchPair();
        if(next.d&&pinch.d)zoom(pinch.d/next.d,next.x,next.y);
        pan(next.x-pinch.x,next.y-pinch.y);
        pinch=next;return;
      }
      const dx=x-drag.x,dy=y-drag.y;
      if(!moved&&hypot(dx,dy)<4)return;
      if(!moved){
        space.setPointerCapture(e.pointerId);space.classList.add('dragging');
        cancelTravel();moved=true;
      }
      if(drag.pan)pan(dx,dy);
      else {
        camera.yaw-=dx*.004;
        camera.pitch=clamp(camera.pitch+dy*.004,-1.48,1.48);
      }
      drag.x=x;drag.y=y;
      requestDraw();
    };
    function release(e) {
      if(!pointers.has(e.pointerId))return;
      pointers.delete(e.pointerId);
      if(pointers.size===0){drag=null;space.classList.remove('dragging');}
      else if(pointers.size===1)Object.assign(drag,[...pointers.values()][0]);
    }
    window.addEventListener('pointerup',release);
    window.addEventListener('pointercancel',release);
    dialog.oncancel=e=>{
      e.preventDefault();
      if(relation)clearRelation();
      else if(!$('objects').hidden||!$('map-guide').hidden)closeTools();
      else exit(null);
    };
    dialog.onkeydown=e=>{
      if(e.ctrlKey||e.metaKey||e.altKey)return;
      const key=e.key.toLowerCase();
      if(key==='arrowleft'||key==='arrowright')walk(key==='arrowleft'?-1:1);
      else if(['-','+','=','w','s'].includes(key))zoom(['-','s'].includes(key)?1.22:1/1.22);
      else if(key==='a'||key==='d'){cancelTravel();pan(key==='a'?85:-85,0);requestDraw();}
      else if(key==='c')fly(chosen);
      else if(key==='0')fly(null);
      else return;
      e.preventDefault();
    };
    function resize() {
      if(!dialog.open)return;
      cancelAnimationFrame(resizeFrame);
      resizeFrame=requestAnimationFrame(()=>{
        if(!dialog.open)return;
        clearRelation();size();camera=destination(chosen);flight=null;requestDraw();
      });
    }
    window.addEventListener('resize',resize);
    document.fonts.addEventListener('loadingdone',resize);
    document.addEventListener('visibilitychange',requestDraw);
    motion.addEventListener('change',requestDraw);
    return {
      show(chapter,id){
        if(!dialog.open){dialog.showModal();size();}
        fly(chapter===0?null:lookup.get(code(chapter,id))||lookup.get(code(chapter,'owner')),true);
      },
      hide(){
        clearRelation();closeTools();
        dialog.close();
        pointers.clear();drag=null;flight=null;
        cancelAnimationFrame(frame);frame=0;
      }
    };
  };
})();
