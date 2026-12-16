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

  // Resting positions of the sixteen workshop accounts in the overview.
  const seeds=[
    [0,0,0],[-1.5,-.6,-1],[1.16,-1.28,.4],[.94,1.36,-1],
    [-1.68,1.07,.8],[.12,-2.08,-.56],[1.79,-.35,-.4], [2.68,-1.5,.67],
    [1.93,1.1,-.08],[3.26,.08,-.7],[-.7,.98,-.28],[-3.38,-.14,.47],
    [-2.18,-2.26,-.32],[-3.64,-1.86,-.94],[.14,1.9,.62],[2.97,1.67,.35]
  ];

  // A track and every text on it use the same world-space circle.
  function onTrack(g,t) {
    const a=cos(t),b=sin(t);
    return {x:g.x+g.u.x*a+g.v.x*b,y:g.y+g.u.y*a+g.v.y*b,z:g.z+g.v.z*b};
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
        a.dataset.theme=m.theme;
        a.setAttribute('aria-label',m.phrase+' · '+m.theme+' 관련 글');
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
      const chapter=person.id;
      const group={chapter,person,nodes:[],time:0};
      for(const record of records.values()) {
        const id=record.id,owner=id==='owner',key=code(chapter,id);
        const {links}=index.get(owner?'p'+chapter:id);
        const element=el('article',owner?'leaf owner':'leaf');
        const n={chapter,group,record,id,owner,element,links,key};
        element.dataset.story=key;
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
      // Spread the linked excerpts evenly around the track before filling gaps.
      const satellites=group.nodes.filter(n=>!n.owner).sort((a,b)=>
        Number(!!b.links.length)-Number(!!a.links.length)||b.record.number-a.record.number);
      group.nodes[0].offset=0;
      satellites.forEach((n,i)=>{
        n.rank=i;
        const count=2**Math.floor(Math.log2(i+1));
        n.offset=PI*(2*(i+1-count)+1)/count;
      });
      const btn=el('button');
      btn.append(el('span','',number(chapter)),person.object);
      btn.onclick=()=>fly(group.nodes[0]);
      $('objects').append(btn);
      group.button=btn;
      return group;
    });

    // A tap on the underlined words travels immediately. The small arrow
    // beside them opens a choice of destinations, including on touchscreens.
    for(const marks of groups.values()) for(const mark of marks) {
      const targets=new Map();
      for(const m of marks) if(m.chapter!==mark.chapter&&!targets.has(m.node))targets.set(m.node,m);
      const branches=m=>new Set(m.node.links.map(l=>l.theme)).size;
      // Follow the editorial sequence, wrapping past the last object. The
      // same keyword can thus be followed again without a two-story loop.
      const order=[...new Set(marks.map(m=>m.chapter))];
      const next=m=>(order.indexOf(m.chapter)-order.indexOf(mark.chapter)+order.length)%order.length;
      const ordered=[...targets.values()].sort((a,b)=>next(a)-next(b)||branches(b)-branches(a));
      // Show one example from each object before additional stories of that object.
      const first=new Set();
      const unique=[],more=[];
      for(const m of ordered){
        (first.has(m.chapter)?more:unique).push(m);
        first.add(m.chapter);
      }
      mark.targets=[...unique,...more];
      mark.anchor.href='#map-'+mark.targets[0].node.key;
      mark.anchor.title=mark.targets[0].node.group.person.object+' 글로 이동';
      if(mark.targets.length>1) {
        const arrow=el('button','branch','↗');
        arrow.setAttribute('aria-label',mark.theme+' · 연결된 글 선택');
        arrow.setAttribute('aria-controls','routes');
        arrow.title='연결된 글 선택';
        threads.set(arrow,mark);
        mark.anchor.after(arrow);
      }
    }

    let width,height,focal,ratio,frame=0,then=0,overview;
    let chosen=null,hover=null,relation=null,flight=null,locked=false;
    let camera={x:0,y:0,z:0,d:1300,yaw:0,pitch:0};
    let pinch,drag,moved=false,timer,resizeFrame;
    const pointers=new Map();
    const input=()=>width<=820;
    const readingScale=n=>Math.min(n.owner ? .9 : 1,(width-(input()?28:110))/n.w,(height-(input()?174:152))/n.h);
    const destination=n=>n ? {x:n.x,y:n.y,z:n.z,d:focal/readingScale(n),yaw:0,pitch:0} : {...overview};

    function overviewSpacing() {
      const portrait=width<height;
      const available=Math.max(120,height-118);
      const unit=overview.d/focal;
      for(const g of clusters){
        const i=g.chapter,[x,y,z]=seeds[i-1];
        const cx=portrait?y/4.1:x/7.2,cy=portrait?x/7.3:y/4.35;
        const roll=(portrait?PI/2:0)+.67*sin(i*2.43);
        const tilt=.43+.23*cos(i*1.61);
        const r=unit*Math.min(portrait?available:width,1.9*Math.min(available,width))*(.153+.036*sin(i*1.23));
        g.u={x:r*cos(roll),y:r*sin(roll)};
        g.v={x:-r*sin(roll)*sin(tilt),y:r*cos(roll)*sin(tilt),z:r*cos(tilt)};
        // Aim the far side of each orbit into the spread.
        g.phase=Math.atan2(cy*cos(roll)-cx*sin(roll),cx*cos(roll)+cy*sin(roll))+.33*sin(i*5);
        const depth=overview.d*(1-z*.17);
        g.x=g.y=g.z=0;
        const start=onTrack(g,g.phase);
        g.center={x:cx*(width-260/unit)*depth/focal-start.x,
                  y:cy*(available-126/unit)*depth/focal-start.y,z:overview.d-depth-start.z};
      }
      floatGroups(0,true);
    }

    const identity=(x,y,z)=>({x,y,z});
    function floatGroups(dt,reset=false) {
      const areaH=Math.max(1,height-118);
      const fixed=reset ? null : hover?.group;
      for(const g of clusters) {
        if(g===fixed)continue;
        g.time+=dt*(.042+.012*(g.chapter%4))*(g.chapter%2?1:-1);
        Object.assign(g,g.center);
        const head=onTrack(g,g.phase+g.time);
        const depth=clamp(overview.d-head.z,overview.d*.82,overview.d*1.28);
        const zoom=focal/depth;
        const follow=reset?1:1-Math.exp(-dt*5);
        const ease=(key,value)=>reset?value:g.goal[key]+follow*(value-g.goal[key]);
        const x=ease('x',head.x*zoom),y=ease('y',head.y*zoom);
        const owner=g.nodes[0];
        owner.angle=g.phase+g.time;
        const box={x:x+width/2,y:y+height/2,zoom};
        plane(owner,box,identity,1,132);
        g.goal={x,y,w:box.w,h:box.h,depth};
      }
      const bound=g=>{
        const a=g.goal;
        const x=Math.max(0,(width-a.w)/2-10),y=Math.max(0,(areaH-a.h)/2);
        a.x=clamp(a.x,-x,x);a.y=clamp(a.y,-y,y);
      };
      // Keep the projected bounds of the workshop excerpts apart.
      for(let k=0;k<20;k++) {
        for(let i=0;i<clusters.length;i++) {
          const g=clusters[i], a=g.goal;
          bound(g);
          for(let j=0;j<i;j++){
            const h=clusters[j],b=h.goal;
            const dx=a.x-b.x,dy=a.y-b.y;
            const ox=(a.w+b.w)/2+14-Math.abs(dx),oy=(a.h+b.h)/2+14-Math.abs(dy);
            if(ox<=0||oy<=0)continue;
            const horizontal=ox<oy&&a.w+b.w+35<width;
            const axis=horizontal?'x':'y';
            const push=horizontal?Math.sign(dx||1)*ox:Math.sign(dy||1)*oy;
            const share=g===fixed?0:h===fixed?1:.5;
            a[axis]+=push*share;b[axis]-=push*(1-share);
          }
        }
      }
      for(const g of clusters) {
        if(g===fixed)continue;
        bound(g);
        const {x,y,depth}=g.goal;
        const head=onTrack(g,g.phase+g.time);
        g.x+=x*depth/focal-head.x;
        g.y+=y*depth/focal-head.y;
        g.z+=overview.d-depth-head.z;
        for(const n of g.nodes) {
          n.angle=g.phase+g.time+n.offset;
          Object.assign(n,onTrack(g,n.angle));
        }
      }
    }

    function size() {
      width=space.clientWidth;height=space.clientHeight;
      if(!width||!height)return;
      ratio=Math.min(devicePixelRatio||1,2);
      canvas.width=Math.round(width*ratio);canvas.height=Math.round(height*ratio);
      ctx.setTransform(ratio,0,0,ratio,0,0);
      focal=Math.max(460,Math.min(height*1.16,width*.99));
      for(const n of nodes) {n.element.hidden=false;n.element.classList.remove('far','excerpt');n.element.style.maxHeight='';}
      for(const n of nodes) {n.w=n.element.offsetWidth;n.h=n.element.offsetHeight;}
      const portrait=width<height;
      const zoom=clamp(Math.min(width/(portrait?1510:2880),(height-116)/(portrait?1830:1360)),.12,.52);
      overview={x:0,y:0,z:0,yaw:0,pitch:0,d:focal/zoom};
      overviewSpacing();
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
      arrival.anchor.animate([{backgroundColor:'#111',color:'#fff',offset:0},
        {backgroundColor:'#111',color:'#fff',offset:.72},
        {backgroundColor:'transparent',color:'#111'}],{duration:2600});
      arrival=null;
    }
    function fly(n,instant=false,destinationMark=null) {
      const start=n?.drawn&&camera.d>overview.d*.72&&n!==chosen;
      arrival=destinationMark;
      clearRelation();closeTools();hover=null;
      chosen?.element.classList.remove('chosen');
      chosen=n;
      n?.element.classList.add('chosen');
      positionLabel(n);
      const end=destination(n);
      const span=hypot(end.x-camera.x,end.y-camera.y,end.z-camera.z);
      flight={from:camera,to:end,start:performance.now(),preview:start,duration:start||!n ? 930 : clamp(520+span*.09,620,1400),
        arc:start||!n ? 0 : Math.min(span*.45,overview.d*.57)};
      if(instant || motion.matches){camera=end;flight=null;arrive();}
      history.replaceState(null,'',n?'#map-'+n.key:'#map-all');
      requestDraw();
    }

    function stepCamera(now) {
      if(!flight)return;
      const {from,to,start,duration,arc}=flight;
      const t=clamp((now-start)/duration,0,1),s=t*t*(3-2*t);
      flight.progress=s;
      camera={};
      for(const k of Object.keys(from))camera[k]=from[k]+s*(to[k]-from[k]);
      camera.d+=arc*sin(s*PI);
      if(t===1){flight=null;arrive();}
    }

    // Shared camera for the canvas paths and the DOM text planes.
    function view() {
      const {x,y,z,d,yaw,pitch}=camera;
      const cy=cos(yaw),sy=sin(yaw),cx=cos(pitch),sx=sin(pitch);
      function turn(a,b,c) {
        const v=sy*a+cy*c;
        return {x:cy*a-sy*c,y:b*cx-v*sx,z:v*cx+b*sx};
      }
      function point(p) {
        const q=turn(p.x-x,p.y-y,p.z-z);
        const depth=d-q.z,zoom=focal/Math.max(.01,depth);
        return {x:width/2+q.x*zoom,y:height/2+q.y*zoom,zoom,depth};
      }
      return {turn,point};
    }

    function tracks(point) {
      const focus=hover?.group||chosen?.group;
      ctx.clearRect(0,0,width,height);
      ctx.strokeStyle='#111';
      const segments=camera.d<overview.d*.5?256:144;
      for(const g of clusters) {
        const active=g===focus||relation?.targets.some(m=>m.node.group===g);
        ctx.lineWidth=active?1.1:.8;
        ctx.globalAlpha=active ? .88 : focus ? .19 : .54;
        ctx.beginPath();
        let pen=false;
        for(let i=0;i<=segments;i++) {
          const p=point(onTrack(g,2*PI*i/segments));
          if(p.depth<focal*.04){pen=false;continue;}
          if(pen)ctx.lineTo(p.x,p.y);
          else ctx.moveTo(p.x,p.y);
          pen=true;
        }
        ctx.stroke();
      }
      ctx.globalAlpha=1;
    }

    // Project both axes of each plane. The perspective terms in the fourth
    // row let the far edge contract and the whole page turn edge-on.
    function plane(n,p,turn,exposure,lines) {
      const tilt=exposure*((n.owner ? .91 : 1.28)*cos(n.angle)+.12*sin(n.chapter));
      const pitch=exposure*.27*sin(n.angle+n.chapter);
      const roll=exposure*.16*cos(n.angle+n.chapter*1.4);
      const a=cos(tilt),b=sin(tilt),c=cos(pitch),d=sin(pitch);
      const axis=(x,y)=>turn(a*x-b*d*y,c*y,b*x+a*d*y);
      const right=axis(cos(roll),sin(roll)),down=axis(-sin(roll),cos(roll));
      const column=v=>{
        const w=-v.z*p.zoom/focal;
        return [v.x*p.zoom-(p.x-width/2)*w,v.y*p.zoom-(p.y-height/2)*w,0,w];
      };
      let u=column(right);
      const v=column(down);
      // Use the readable side of the paper after crossing its edge.
      if(u[0]*v[1]<u[1]*v[0])u=u.map(x=>-x);
      const near=1-(Math.abs(u[3])*n.w+Math.abs(v[3])*lines)/2;
      if(near<.15)return false;
      p.w=(Math.abs(u[0])*n.w+Math.abs(v[0])*lines)/near;
      p.h=(Math.abs(u[1])*n.w+Math.abs(v[1])*lines)/near;
      p.matrix=[...u,...v,0,0,1,0,0,0,0,1];
      return true;
    }

    function project(dt) {
      if(!chosen&&!relation&&!flight&&!drag&&!motion.matches)floatGroups(dt);
      const {turn,point}=view();
      tracks(point);
      const far=camera.d>overview.d*.72,visible=[];
      for(const n of nodes) {
        n.drawn=false;
        const excerpt=far&&!n.owner&&n!==chosen;
        if(excerpt&&n.rank>=(width<600?2:6))continue;
        const p=point(n);
        if(p.depth<focal*.27)continue;
        const target=n===chosen?1:0;
        n.front=motion.matches||(!flight&&n===chosen)?target:
          (n.front||0)+(target-(n.front||0))*(1-Math.exp(-dt*5));
        const opening=n===chosen&&flight?.preview;
        const amount=opening?flight.progress:far&&n!==chosen?0:1;
        const initial=Math.min(n.h,n.owner?133:65);
        const lines=initial+amount*(n.h-initial);
        if(!n.owner)p.zoom*=.6+.4*amount;
        p.clip=opening ? lines+'px' : '';
        if(!plane(n,p,turn,1-n.front,lines))continue;
        const {x,y,w,h}=p;
        if(x+w/2<0||y+h/2<0||x-w/2>width||y-h/2>height)continue;
        const heading=far&&n.owner&&!chosen&&!camera.yaw&&!camera.pitch;
        if(!heading&&n!==chosen&&((y-h/2<46&&(x-w/2<Math.min(430,width*.62)||x+w/2>width-100))||
          (y+h/2>height-52&&(x-w/2<106||x+w/2>width-91||Math.abs(x-width/2)<w/2+107))))continue;
        n.p=p;
        visible.push(n);
      }
      const priority=n=>n===chosen?0:n===hover?1:far&&n.owner?2:3;
      visible.sort((a,b)=>priority(a)-priority(b)||a.p.depth-b.p.depth);
      const placed=[];
      for(const n of visible) {
        const p=n.p;
        const heading=far&&n.owner&&!chosen&&!camera.yaw&&!camera.pitch;
        if(!heading&&placed.some(q=>Math.abs(q.x-p.x)<(q.w+p.w)/2+4 && Math.abs(q.y-p.y)<(q.h+p.h)/2+5))continue;
        n.drawn=true;
        placed.push(p);
        const e=n.element;
        e.hidden=false;
        e.classList.toggle('far',far&&n.owner&&n!==chosen);
        e.classList.toggle('excerpt',far&&!n.owner&&n!==chosen);
        e.style.maxHeight=p.clip;
        const reading=n===chosen&&!flight&&p.zoom>=readingScale(n)*.68;
        e.classList.toggle('legible',reading);
        e.style.transform='translate3d('+p.x+'px,'+p.y+'px,0) matrix3d('+p.matrix+') translate(-50%,-50%)';
        e.style.opacity=n.owner||n===chosen||n===hover?1:clamp(.66+p.zoom*.5,.68,1);
        if(n.tabbable!==reading) {
          n.tabbable=reading;
          for(const a of e.querySelectorAll('a,button'))a.tabIndex=reading?0:-1;
        }
      }
      for(const n of nodes) if(!n.drawn&&!n.element.hidden)n.element.hidden=true;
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
      relation={mark,targets:mark.targets,page:0};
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
        btn.append(el('small','',number(n.chapter)+'  '+n.group.person.object+'  /  '+number(n.record.number)));
        const quote=el('span','quote');
        quote.lang=n.record.lang;
        quote.append(phrase);
        btn.append(quote);
        btn.onclick=()=>fly(n,false,m);
        columns[(i+fromRight)%columns.length].append(btn);
      }
      routes.append(...columns);
      requestDraw();
    }
    function pick(mark,menu,keyboard){
      if(!menu) {
        const target=mark.targets[0];
        fly(target.node,false,target);
        return;
      }
      trace(mark,true);
      if(keyboard)routes.querySelector('[data-destination]').focus({preventScroll:true});
    }

    function draw(now) {
      frame=0;
      if(!dialog.open||document.hidden)return;
      const dt=Math.min((now-then)*.001,.08);
      then=now;
      stepCamera(now);
      project(dt);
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
      clearRelation();closeTools();flight=null;arrival=null;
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
    const threadOf=target=>threads.get(target.closest?.('.thread,.branch'));
    leaves.onpointerover=e=>{
      if(e.pointerType==='touch'||drag||flight)return;
      const n=leafOf(e.target);
      if(n)hover=n;
      const mark=threadOf(e.target);
      if(mark&&!locked&&n===chosen&&n.tabbable)trace(mark);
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
      if(mark&&!locked&&mark.node===chosen&&chosen.tabbable&&e.target.matches(':focus-visible'))trace(mark);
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
      if(n&&mark&&n===chosen&&n.tabbable){pick(mark,e.target.closest('.branch'),!e.detail);return;}
      if(relation){clearRelation();return;}
      if(n===chosen&&n&&!camera.yaw&&!camera.pitch&&Math.abs(camera.d-destination(n).d)<2&&Math.abs(n.p.x-width/2)<2&&Math.abs(n.p.y-height/2)<2)return;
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
