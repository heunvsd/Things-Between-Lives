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
      // Retain a few readable satellite excerpts at book-wide scale. Select
      // from the outside in so they clear the enlarged owner's paragraph.
      const satellites=group.nodes.filter(n=>!n.owner).sort((a,b)=>
        Number(!!b.links.length)-Number(!!a.links.length)||b.record.number-a.record.number);
      satellites.forEach((n,i)=>n.rank=i);
      const btn=el('button');
      btn.append(el('span','',number(chapter)),person.object);
      btn.style.setProperty('--swatch',color);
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

    // The far view is a graph of objects. A bridge represents evidence from
    // either the owner or a contributor. Only a close reading links phrases.
    // Keep a short chain per theme and merge repeated object pairs.
    const bridges=new Map();
    for(const [theme,marks] of groups) {
      const members=[...new Set(marks.map(m=>m.node.group))];
      const connected=[members.shift()];
      while(members.length) {
        let best=Infinity,left,right;
        for(const a of connected) for(const b of members) {
          const [x,y,z]=seeds[a.chapter-1], [u,v,w]=seeds[b.chapter-1];
          const distance=hypot(x-u,y-v,z-w);
          if(distance<best){best=distance;left=a;right=b;}
        }
        connected.push(right);
        members.splice(members.indexOf(right),1);
        const pair=[left.chapter,right.chapter].sort((a,b)=>a-b).join('-');
        if(!bridges.has(pair))bridges.set(pair,{left,right,themes:[]});
        bridges.get(pair).themes.push(theme);
      }
    }

    let width,height,focal,ratio,frame=0,then=0,overview;
    let chosen=null,hover=null,relation=null,flight=null,locked=false;
    let camera={x:0,y:0,z:0,d:1300,yaw:0,pitch:0};
    let pinch,drag,moved=false,timer,resizeFrame;
    const pointers=new Map();
    const input=()=>width<=820;
    const readingScale=n=>Math.min(n.owner ? .9 : 1,(width-(input()?28:110))/n.w,(height-(input()?174:152))/n.h);
    const destination=n=>n ? {x:n.x+n.dx,y:n.y+n.dy,z:n.z+n.dz,d:focal/readingScale(n),yaw:0,pitch:0} : {...overview};

    // Drift the object groups on inclined, out-of-phase paths. Resolve the
    // large headings in the overview plane, then lift their positions back
    // into 3D so the smaller texts and all the lines travel with them.
    function overviewSpacing() {
      const portrait=width<height;
      const zoom=clamp(Math.min(width/(portrait?1510:2880),(height-116)/(portrait?1830:1360)),.12,.52);
      for(const g of clusters) {
        const [x,y]=seeds[g.chapter-1];
        g.time??=0;
        g.spread={x:0,y:0,z:0,zoom};
        g.home={x:portrait?y/4.1:x/7.2,y:portrait?x/7.3:y/4.35};
      }
      floatGroups(0,true);
    }

    function floatGroups(dt,reset=false) {
      const areaH=Math.max(1,height-118);
      const amount=motion.matches?0:1;
      const fixed=reset ? null : hover?.group;
      const f=reset ? 1 : 1-Math.exp(-dt*5);
      for(const g of clusters) {
        if(g===fixed&&!reset)continue;
        const phase=g.chapter*2.4;
        g.time+=dt*amount*(.23+.043*(g.chapter%4));
        const t=g.time+phase;
        const old=g.goal;
        const ease=(k,v)=>reset ? v : old[k]+(v-old[k])*f;
        const z=ease('z',amount*.125*sin(t+.6));
        const zoom=g.spread.zoom;
        const w=470*zoom*(1+z),h=134*zoom*(1+z);
        const x=g.home.x*(width-w*.67)+amount*width*.069*cos(t);
        const y=g.home.y*(areaH-h*.67)+amount*areaH*.09*sin(t*1.23);
        g.goal={x:ease('x',x),y:ease('y',y),w,h,z};
      }
      const bound=g=>{
        const a=g.goal;
        const x=Math.max(0,(width-a.w)/2-10),y=Math.max(0,(areaH-a.h)/2);
        a.x=clamp(a.x,-x,x);a.y=clamp(a.y,-y,y);
      };
      // Dampen the drift before solving collisions so text cannot pass
      // through another heading en route to its next free position.
      for(let k=0;k<12;k++) {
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
        if(g===fixed&&!reset)continue;
        bound(g);
        const {x,y,z}=g.goal,shift=g.spread;
        const depth=(overview.d-g.z)/(1+z);
        shift.x=x*depth/focal+overview.x-g.x;
        shift.y=y*depth/focal+overview.y-g.y;
        shift.z=overview.d-g.z-depth;
        shift.factor=1+z;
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
      arrange(clusters);
      const range=axis=>{
        const values=nodes.map(n=>n[axis]);
        const a=Math.min(...values),b=Math.max(...values);
        return [(a+b)/2,b-a];
      };
      const [x,w]=range('x'),[y,h]=range('y');
      overview={x,y,z:0,yaw:0,pitch:0,d:900+focal*Math.max((w+500)/(width*.93),(h+500)/Math.max(140,height-112))};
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
      const {anchor,node}=arrival;
      anchor.animate([{backgroundColor:node.group.color,color:node.paper,offset:0},
        {backgroundColor:node.group.color,color:node.paper,offset:.72},
        {backgroundColor:'transparent',color:node.group.color}],{duration:2600});
      arrival=null;
    }
    function fly(n,instant=false,destinationMark=null) {
      const start=n?.drawn&&camera.d>overview.d*.62 ? n.p : null;
      arrival=destinationMark;
      clearRelation();closeTools();hover=null;
      chosen?.element.classList.remove('chosen');
      chosen=n;
      n?.element.classList.add('chosen');
      positionLabel(n);
      const end=destination(n);
      const span=hypot(end.x-camera.x,end.y-camera.y,end.z-camera.z);
      flight={from:camera,to:end,start:performance.now(),duration:start||!n ? 930 : clamp(520+span*.09,620,1400),
        arc:start||!n ? 0 : Math.min(span*.45,overview.d*.57),startView:start};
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

    function project(dt) {
      const {x,y,z,d,yaw,pitch}=camera;
      const cy=cos(yaw),sy=sin(yaw),cx=cos(pitch),sx=sin(pitch);
      const spread=clamp((d/overview.d-.62)/.38,0,1);
      const far=spread>.28,visible=[];
      if(spread&&!relation&&!flight&&!drag&&!motion.matches)floatGroups(dt);
      for(const n of nodes){
        if(!motion.matches&&!relation&&n!==hover&&n!==chosen) {
          n.time=(n.time||0)+dt;
          const t=n.time+n.phase,drift=n.time+n.chapter*1.4;
          const f=1-Math.exp(-dt*1.6);
          n.dx+=(sin(drift*.43)*19+sin(t*.53)*12-n.dx)*f;
          n.dy+=(cos(drift*.51)*15+cos(t*.69)*10-n.dy)*f;
          n.dz+=(sin(t*.38)*20-n.dz)*f;
        }
        const shift=n.group.spread;
        const local=n.owner ? 1-spread : 1;
        const a=n.x+n.dx*local-x+spread*shift.x;
        const b=n.y+n.dy*local-y+spread*shift.y;
        const c=n.z+n.dz*local-z+spread*shift.z;
        const u=cy*a-sy*c,v=sy*a+cy*c;
        const depth=d-(v*cx+b*sx);
        const scale=focal/Math.max(1,depth);
        let px=width/2+u*scale,py=height/2+(b*cx-v*sx)*scale;
        const detail=far&&n.owner;
        const excerpt=far&&!n.owner&&n!==chosen;
        const overviewZoom=shift.zoom*shift.factor;
        let zoom=detail?scale+(overviewZoom-scale)*spread:scale;
        let lines=detail?Math.min(n.h,133):n.h;
        if(excerpt) {
          zoom=Math.max(scale,overviewZoom*.56*spread);
          lines=Math.min(n.h,65);
        }
        // Follow the selected fragment as the distant layout opens into
        // the reading view. Its hit box and wires use this same projection.
        if(n===chosen&&flight?.startView) {
          const {startView:from,progress:s}=flight;
          px=from.x+(width/2-from.x)*s;
          py=from.y+(height/2-from.y)*s;
          zoom=from.zoom+(readingScale(n)-from.zoom)*s;
          lines=from.h/from.zoom+(n.h-from.h/from.zoom)*s;
        }
        const w=n.w*zoom,h=lines*zoom;
        const inFront=depth>focal*.27;
        n.p={x:px,y:py,zoom,w,h,depth,inFront};
        n.drawn=false;
        if(excerpt&&n.rank>=(width<600 ? 2 : 6))continue;
        if(!inFront||px+w/2<0||py+h/2<0||px-w/2>width||py-h/2>height)continue;
        if(n!==chosen&&((py-h/2<46&&(px-w/2<Math.min(430,width*.62)||px+w/2>width-100))||
          (py+h/2>height-52&&(px-w/2<106||px+w/2>width-91||Math.abs(px-width/2)<w/2+107))))continue;
        visible.push(n);
      }
      // Screen-space occlusion only affects visibility. It never changes the
      // stored position used on the next camera move.
      const priority=n=>n===hover?0:n===chosen?1:far&&n.owner?2:3;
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
        e.classList.toggle('far',far&&n.owner&&!(n===chosen&&flight?.startView));
        e.classList.toggle('excerpt',far&&!n.owner&&n!==chosen);
        e.style.maxHeight=n===chosen&&flight?.startView ? (p.h/p.zoom)+'px' : '';
        const angle=n===chosen ? 0 : far&&n.owner ? .048*sin(n.group.time+n.chapter*1.7) : clamp((p.x-width/2)/width,-1,1)*.12;
        const reading=n===chosen&&!flight&&!far&&p.zoom>=readingScale(n)*.68;
        e.classList.toggle('legible',reading);
        e.style.transform='translate3d('+(p.x-p.w/2).toFixed(2)+'px,'+(p.y-p.h/2).toFixed(2)+'px,0) scale('+p.zoom.toFixed(5)+') rotate('+angle.toFixed(4)+'rad)';
        e.style.opacity=n.owner||n===chosen||n===hover?1:clamp(.68+p.zoom*.5,.7,1);
        if(n.tabbable!==reading) {
          n.tabbable=reading;
          // Only the focussed text participates in keyboard traversal.
          // Peripheral text remains available to pointer and touch.
          for(const a of e.querySelectorAll('a,button'))a.tabIndex=reading?0:-1;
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
      const fraction=p=>Math.min(p.w/(2*Math.abs(dx)),p.h/(2*Math.abs(dy)));
      const t=fraction(a),s=fraction(b);
      if(t+s>=1)return;
      ctx.moveTo(a.x+t*dx,a.y+t*dy);
      ctx.lineTo(b.x-s*dx,b.y-s*dy);
    }
    const occluded=node=>!node.drawn&&node.p.x>0&&node.p.x<width&&node.p.y>0&&node.p.y<height;
    function wires() {
      ctx.clearRect(0,0,width,height);
      grid();
      // Anchor the web on visible headings, never on a culled satellite.
      // In the close-up the highlighted threads use exact source ranges.
      const wide=clamp((camera.d/overview.d-.18)/.65,0,1);
      for(const {left,right,themes} of bridges.values()) {
        const a=left.nodes[0],b=right.nodes[0];
        if(!a.p.inFront||!b.p.inFront||occluded(a)||occluded(b)||(!a.drawn&&!b.drawn))continue;
        const focus=hover?.group||chosen?.group;
        const related=left===focus||right===focus;
        const ink=ctx.createLinearGradient(a.p.x,a.p.y,b.p.x,b.p.y);
        ink.addColorStop(0,left.color);ink.addColorStop(1,right.color);
        ctx.strokeStyle=ink;
        ctx.globalAlpha=relation ? .07 : focus&&!related ? .18 : .46+.4*wide;
        ctx.lineWidth=(related?1.45:.88)+Math.min(3,themes.length-1)*.19;
        ctx.beginPath();
        edge(a.p,b.p);
        ctx.stroke();
      }
      for(const group of clusters){
        const active=chosen && chosen.group===group;
        ctx.lineWidth=active?1.25:1;
        ctx.strokeStyle=group.color;
        ctx.globalAlpha=relation ? .12 : active ? .92 : .8;
        ctx.beginPath();
        for(const n of group.nodes) {
          if(!n.parent||!n.p.inFront)continue;
          if(wide>.82) {
            const head=group.nodes[0];
            if(n.drawn&&head.drawn)edge(n.p,head.p);
            continue;
          }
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
