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

  // Stroke and typeset from the exact same 3D curve.
  function onTrack(g,t) {
    const {u,v}=g,c=cos(t),s=sin(t);
    return {x:u.x*c+v.x*s,y:u.y*c+v.y*s,z:u.z*c+v.z*s};
  }

  function rotation(yaw,pitch,roll=0) {
    const cy=cos(yaw),sy=sin(yaw),cx=cos(pitch),sx=sin(pitch),cr=cos(roll),sr=sin(roll);
    return (a,b,c)=>{
      const x=cy*a-sy*c,v=sy*a+cy*c,y=b*cx-v*sx;
      return {x:x*cr-y*sr,y:x*sr+y*cr,z:v*cx+b*sx};
    };
  }

  // Keep context around links in longer excerpts. Full accounts are
  // available in the book in either language.
  function passage(node) {
    const text=el('p','passage');
    const lines=el('span','paper-lines');
    text.append(lines);
    const {parts,lang,marks:links}=window.readingText(node.record,node.links);
    text.lang=node.element.lang=lang;
    const long=!node.owner&&!node.record.narrative&&parts.join(' ').length>395;
    parts.forEach((part,section)=>{
      if(!part)return;
      const marks=links.filter(m=>m.section===section).sort((a,b)=>a.start-b.start);
      let start=0,end=part.length;
      if(long) {
        if(!marks.length&&(links.length||lines.hasChildNodes()))return;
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
        const link=m.original||m;
        link.anchor=a;
        link.node=node;
        span.append(a);
        cursor=m.end;
      }
      span.append(part.slice(cursor,end));
      if(lines.hasChildNodes())lines.append(node.record.narrative?'\n\n':' ');
      lines.append(span);
    });
    return text;
  }

  window.createObjectMap=function(chapters,exit) {
    const dialog=$('object-map'),space=$('space'),leaves=$('leaves');
    const canvas=$('wires'),ctx=canvas.getContext('2d');
    let matches,index,clusters=[];
    const nodes=[],lookup=new Map(),byElement=new WeakMap(),threads=new WeakMap();
    function createCluster({person,records,aliases},i){
      const chapter=person.id;
      const group={chapter,person,nodes:[],time:clusters[i]?.time||0,color:window.SiteColors.pointColors[chapter]};
      const ink=window.SiteColors.ink(group.color);
      for(const record of records.values()) {
        const id=record.id,owner=id==='owner',key=code(chapter,id);
        const {links}=index.get(owner?'p'+chapter:id);
        const element=el('article',owner?'leaf owner':'leaf');
        const n={chapter,group,record,id,owner,element,links,key};
        element.dataset.story=key;
        element.style.setProperty('--point',group.color);
        element.style.setProperty('--ink',ink);
        element.append(passage(n));
        element.setAttribute('aria-label',person.objectEn+' · 참여자 '+record.number);
        for(const m of links)threads.set(m.anchor,m);
        leaves.append(element);
        nodes.push(n);group.nodes.push(n);
        lookup.set(key,n);byElement.set(element,n);
      }
      for(const [id,first] of aliases)lookup.set(code(chapter,id),lookup.get(code(chapter,first)));
      // The lead excerpt travels with its workshop text on the same orbit.
      const satellites=group.nodes.filter(n=>!n.owner).sort((a,b)=>
        Number(!!b.links.length)-Number(!!a.links.length)||b.record.number-a.record.number);
      group.nodes[0].offset=0;
      satellites.forEach((n,i)=>{
        n.rank=i;
        n.offset=i===0 ? .48 : i*PI*(3-Math.sqrt(5));
      });
      const btn=el('button');
      btn.lang='en';
      btn.append(el('span','',number(chapter)),el('i','',person.objectEn));
      btn.onclick=()=>fly(group.nodes[0]);
      $('objects').append(btn);
      group.button=btn;
      return group;
    }

    // Give each phrase a single real link. Break ties in favour of
    // continuing the reading rather than immediately retracing a step.
    function linkPage(n,previous) {
      for(const mark of n.links) {
        const ranked=matches.get(mark),best=ranked[0];
        const next=ranked.find(m=>m.specific===best.specific&&m.shared===best.shared&&
          m.sameSection===best.sameSection&&m.mark.node!==previous) || best;
        mark.target=next.mark;
        mark.anchor.href='#map-'+mark.target.node.key;
      }
    }
    function typeset(){
      // Distinct narrative edits may share one source in the excerpt edition.
      ({matches,index}=window.mapRelations(chapters));
      nodes.length=0;
      lookup.clear();
      leaves.replaceChildren();
      $('objects').replaceChildren();
      clusters=chapters.map(createCluster);
      for(const n of nodes)linkPage(n);
    }
    typeset();

    let width,height,focal,ratio,frame=0,then=0,overview;
    let chosen=null,hover=null,flight=null;
    let camera={x:0,y:0,z:0,d:1300,yaw:0,pitch:0};
    let pinch,drag,moved=false,resizeFrame;
    const pointers=new Map();
    const destination=n=>n ? {x:n.x,y:n.y,z:n.z,d:focal,yaw:0,pitch:0} : {x:0,y:0,z:0,d:overview.d,yaw:0,pitch:0};

    // Every story has a fixed position in its orbit's local frame.
    // The two inner bands and the outer rings tilt through the same centre.
    const outer=[
      // radius, roll, inclination, anchor angle
      [1.18, -.86, .68,  2.42],
      [1.06,  .68, .78,  4.94],
      [1.20, 1.43, 1.24, 3.15],
      [1.14, -.20, .54,  5.98],
      [1.24,  .38, .95,  3.62],
      [1.10, -1.10,.86,   .22]
    ];
    function setTracks() {
      clusters.forEach((g,i)=>{
        const band=i%2,slot=Math.floor(i/2),offset=slot-2;
        const [scale,roll,lean,anchor]=outer[i-10]||[
          (band ? .92 : .84)+.035*offset,
          (band ? -.43 : .26)+.047*offset,
          (band ? 1.26 : 1.19)+.056*offset,
          slot*2*PI/5+(band ? .64 : .16)
        ];
        const r=overview.radius*scale;
        g.baseU=[r*cos(roll),r*sin(roll),0];
        g.baseV=[-r*sin(roll)*cos(lean),r*cos(roll)*cos(lean),r*sin(lean)];
        g.time??=0;
        g.speed=(band?-1:1)*(i<10 ? .155+.006*offset : .105+.009*(i-10));
        g.scale=scale;
        for(const n of g.nodes) n.angle=anchor+(n.rank===0 ? n.offset/scale : n.offset);
      });
    }
    function turnTracks(dt) {
      for(const g of clusters) {
        if(hover?.group!==g) g.time+=dt;
        const t=g.time*g.speed;
        g.yaw=1.05*sin(t);
        g.pitch=.74*sin(t*1.37);
        g.roll=.38*sin(t*1.79);
        g.turn=rotation(g.yaw,g.pitch,g.roll);
        g.u=g.turn(...g.baseU);
        g.v=g.turn(...g.baseV);
        for(const n of g.nodes) Object.assign(n,onTrack(g,n.angle));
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
      const style=getComputedStyle(nodes[0].element);
      const line=parseFloat(style.lineHeight),padding=parseFloat(style.paddingTop)+parseFloat(style.paddingBottom);
      for(const n of nodes) {
        n.w=n.element.offsetWidth;
        n.h=n.element.offsetHeight;
        n.preview=Math.min(n.h,padding+line*(n.owner?5:4));
      }
      const field=Math.max(150,Math.min(width,height-72));
      const zoom=clamp(field/2670,.115,.54);
      overview={d:focal/zoom,radius:field*.347/zoom};
      setTracks();
      turnTracks(0);
    }

    function positionLabel(n) {
      $('map-number').textContent=n?number(n.record.number)+' / '+number(n.group.nodes.length):'16';
      $('map-announce').textContent=n?n.group.person.objectEn+' · 참여자 '+n.record.number:'사물 전체 보기';
      $('close-map').title=n?'Book에서 이 글 읽기':'Book으로 돌아가기';
      for(const group of clusters) {
        if(group===n?.group)group.button.setAttribute('aria-current','true');
        else group.button.removeAttribute('aria-current');
      }
    }

    let arrival;
    function arrive() {
      if(!arrival)return;
      const page=arrival.node.element;
      page.scrollTop=arrival.anchor.offsetTop-page.clientHeight/2;
      // Temporarily reverse the whole phrase, including its clipped ink.
      const reverse={backgroundClip:'border-box',backgroundImage:'none',backgroundColor:'#111',color:'#fff'};
      arrival.anchor.animate([reverse,reverse],{duration:1900});
      arrival=null;
    }
    function fly(n,instant=false,destinationMark=null) {
      const start=n?.drawn&&n!==chosen&&n.element.matches('.far,.excerpt');
      arrival=destinationMark;
      closeTools();hover=null;
      if(chosen&&chosen!==n) chosen.element.scrollTop=0;
      chosen?.element.classList.remove('chosen');
      if(n&&n!==chosen)linkPage(n,chosen);
      chosen=n;
      n?.element.classList.add('chosen');
      positionLabel(n);
      const end=destination(n);
      const span=hypot(end.x-camera.x,end.y-camera.y,end.z-camera.z);
      flight={from:camera,to:end,start:performance.now(),preview:start,duration:start||!n ? 930 : clamp(520+span*.09,620,1400),
        arc:start||!n ? 0 : Math.min(span*.45,overview.d*.57)};
      if(instant || motion.matches){camera=end;flight=null;}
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
      if(t===1)flight=null;
    }

    // Shared camera for the canvas paths and the DOM text planes.
    function view() {
      const {x,y,z,d,yaw,pitch}=camera;
      const turn=rotation(yaw,pitch);
      function point(p) {
        const q=turn(p.x-x,p.y-y,p.z-z);
        const depth=d-q.z,zoom=focal/Math.max(.01,depth);
        return {x:width/2+q.x*zoom,y:height/2+q.y*zoom,zoom,depth};
      }
      return {turn,point};
    }

    // A fixed frame of reference at the shared centre of the moving orbits.
    // An oblique start keeps the depth axis visible before the first drag.
    const basis=rotation(.69,-.38,-.035);
    const axes=[basis(1,0,0),basis(0,-1,0),basis(0,0,1)];
    function compass(point) {
      const centre=point({x:0,y:0,z:0});
      if(centre.depth<focal*.1)return;
      const radius=overview.radius;
      const project=(axis,t)=>point({x:t*axis.x,y:t*axis.y,z:t*axis.z});
      const weight=clamp(centre.zoom*radius/230,.7,1.35);
      ctx.save();
      ctx.fillStyle=ctx.strokeStyle='#fff';
      ctx.globalAlpha=chosen ? .10 : .23;
      ctx.lineWidth=.5;
      const guides=new Path2D();
      for(const axis of axes) {
        const p=project(axis,radius*.025),dx=p.x-centre.x,dy=p.y-centre.y;
        const k=2*hypot(width,height)/(hypot(dx,dy)||1);
        guides.moveTo(centre.x-dx*k,centre.y-dy*k);
        guides.lineTo(centre.x+dx*k,centre.y+dy*k);
        for(let i=-5;i<=5;i++) {
          if(!i)continue;
          const tick=project(axis,radius*i*.32);
          if(tick.depth<focal*.16)continue;
          const h=2.6*weight;
          guides.moveTo(tick.x-h,tick.y);guides.lineTo(tick.x+h,tick.y);
          guides.moveTo(tick.x,tick.y-h);guides.lineTo(tick.x,tick.y+h);
        }
      }
      ctx.stroke(guides);
      ctx.globalAlpha=chosen ? .22 : .92;
      ctx.lineWidth=1.1*weight;
      for(const axis of axes) {
        const tip=project(axis,.41*radius);
        if(tip.depth<focal*.1)continue;
        const x=tip.x-centre.x,y=tip.y-centre.y,length=hypot(x,y);
        if(length<10*weight)continue;
        const vx=x/length,vy=y/length,h=9*weight;
        const baseX=tip.x-vx*h,baseY=tip.y-vy*h;
        const line=new Path2D();
        line.moveTo(centre.x,centre.y);
        line.lineTo(baseX+vx,baseY+vy);
        ctx.stroke(line);
        const head=new Path2D();
        head.moveTo(tip.x,tip.y);
        head.lineTo(baseX-vy*h*.36,baseY+vx*h*.36);
        head.lineTo(baseX+vy*h*.36,baseY-vx*h*.36);
        ctx.fill(head);
      }
      ctx.restore();
    }

    function tracks(point) {
      const focus=hover?.group||chosen?.group;
      ctx.clearRect(0,0,width,height);
      compass(point);
      const segments=camera.d<overview.d*.5?256:144;
      for(const g of clusters) {
        const active=g===focus;
        ctx.strokeStyle=g.color;
        ctx.lineWidth=active ? .85 : .55;
        ctx.globalAlpha=active ? 1 : focus ? .25 : g.scale>1 ? .95 : .85;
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
      const tilt=exposure*((n.owner ? .58 : .95)*sin(n.angle)+.17*sin(n.chapter));
      const pitch=exposure*.27*sin(n.angle+n.chapter);
      const roll=exposure*(.32*sin(n.angle)+.11*cos(n.chapter*1.4));
      const a=cos(tilt),b=sin(tilt),c=cos(pitch),d=sin(pitch);
      // Rotate the printed plane with its ring, easing it face-on to read.
      const g=n.group;
      const orient=exposure===1 ? g.turn : rotation(g.yaw*exposure,g.pitch*exposure,g.roll*exposure);
      const axis=(x,y)=>{
        const q=orient(a*x-b*d*y,c*y,b*x+a*d*y);
        return turn(q.x,q.y,q.z);
      };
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
      if(!chosen&&!flight&&!drag&&!motion.matches)turnTracks(dt);
      const {turn,point}=view();
      tracks(point);
      // Zooming through the rings keeps the same pages in place until a story opens.
      const far=!chosen||camera.d>overview.d*.72,visible=[];
      for(const n of nodes) {
        n.drawn=false;
        const excerpt=far&&!n.owner&&n!==chosen;
        if(excerpt&&n.rank>0)continue;
        const p=point(n);
        if(p.depth<focal*.27)continue;
        const target=n===chosen?1:0;
        n.front=motion.matches||(!flight&&n===chosen)?target:
          (n.front||0)+(target-(n.front||0))*(1-Math.exp(-dt*5));
        const opening=n===chosen&&flight?.preview;
        const amount=opening?flight.progress:far&&n!==chosen?0:1;
        const initial=n.preview;
        const lines=initial+amount*(n.h-initial);
        if(!n.owner)p.zoom*=.84+.16*amount;
        p.clip=opening ? lines+'px' : '';
        if(!plane(n,p,turn,1-n.front,lines))continue;
        const {x,y,w,h}=p;
        if(x+w/2<0||y+h/2<0||x-w/2>width||y-h/2>height)continue;
        const heading=far&&!chosen;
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
        const heading=far&&!chosen;
        if(!heading&&placed.some(q=>Math.abs(q.x-p.x)<(q.w+p.w)/2+4 && Math.abs(q.y-p.y)<(q.h+p.h)/2+5))continue;
        n.drawn=true;
        placed.push(p);
        const e=n.element;
        e.hidden=false;
        e.classList.toggle('far',far&&n.owner&&n!==chosen);
        e.classList.toggle('excerpt',far&&!n.owner&&n!==chosen);
        e.style.maxHeight=p.clip;
        const reading=n===chosen&&!flight&&p.zoom>=.68;
        e.classList.toggle('legible',reading);
        e.style.transform='translate3d('+p.x+'px,'+p.y+'px,0) matrix3d('+p.matrix+') translate(-50%,-50%)';
        e.style.zIndex=n===chosen ? 30000 : n===hover ? 20000 : Math.round(10000-p.depth);
        if(n.tabbable!==reading) {
          n.tabbable=reading;
          for(const a of e.querySelectorAll('a,button'))a.tabIndex=reading?0:-1;
        }
      }
      for(const n of nodes) if(!n.drawn&&!n.element.hidden)n.element.hidden=true;
    }

    function draw(now) {
      frame=0;
      if(!dialog.open||document.hidden)return;
      const dt=Math.min((now-then)*.001,.08);
      then=now;
      stepCamera(now);
      project(dt);
      if(!flight&&arrival)arrive();
      if(flight||(!chosen&&!motion.matches))requestDraw();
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
      closeTools();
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
      closeTools();flight=null;arrival=null;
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
    const scrollablePage=target=>{
      const page=target.closest('.leaf.legible');
      return page&&page.scrollHeight>page.clientHeight;
    };
    space.addEventListener('wheel',e=>{
      if(!e.ctrlKey&&scrollablePage(e.target))return;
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
      requestDraw();
    };
    leaves.onpointerout=e=>{
      if(leafOf(e.target)!==leafOf(e.relatedTarget||space))hover=null;
      requestDraw();
    };
    space.addEventListener('click',e=>{
      if(moved&&e.detail) {e.preventDefault();e.stopPropagation();}
    },true);
    space.onclick=e=>{
      if(!$('objects').hidden||!$('map-guide').hidden){closeTools();return;}
      const n=leafOf(e.target),mark=threadOf(e.target);
      if(mark&&(e.metaKey||e.ctrlKey||e.shiftKey||e.altKey))return;
      if(mark)e.preventDefault();
      if(flight)return;
      if(n&&mark&&n===chosen&&n.tabbable) {
        fly(mark.target.node,false,mark.target);
        return;
      }
      if(n===chosen&&n&&!camera.yaw&&!camera.pitch&&Math.abs(camera.d-destination(n).d)<2&&Math.abs(n.p.x-width/2)<2&&Math.abs(n.p.y-height/2)<2)return;
      fly(n||null);
    };
    const touchPair=()=>{
      const [a,b]=[...pointers.values()];
      return {d:hypot(a.x-b.x,a.y-b.y),x:(a.x+b.x)/2,y:(a.y+b.y)/2};
    };
    space.onpointerdown=e=>{
      if(e.button!==0&&e.button!==2)return;
      if(e.button===0&&scrollablePage(e.target))return;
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
      if(!$('objects').hidden||!$('map-guide').hidden)closeTools();
      else exit(null);
    };
    dialog.onkeydown=e=>{
      if(e.ctrlKey||e.metaKey||e.altKey||e.target.closest('select'))return;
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
        size();camera=destination(chosen);flight=null;requestDraw();
      });
    }
    window.addEventListener('resize',resize);
    document.fonts.addEventListener('loadingdone',resize);
    document.addEventListener('visibilitychange',requestDraw);
    motion.addEventListener('change',requestDraw);
    return {
      changeLanguage(){
        const key=chosen?.key;
        chosen=hover=flight=arrival=null;
        typeset();
        if(!dialog.open)return;
        size();
        if(key)fly(lookup.get(key),true);
        else requestDraw();
      },
      show(chapter,id){
        if(!dialog.open){dialog.showModal();size();}
        fly(chapter===0?null:lookup.get(code(chapter,id))||lookup.get(code(chapter,'owner')),true);
      },
      hide(){
        closeTools();
        dialog.close();
        pointers.clear();drag=null;flight=null;
        cancelAnimationFrame(frame);frame=0;
      }
    };
  };
})();
