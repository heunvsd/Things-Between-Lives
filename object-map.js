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

  // Median RGB of 9×9 pixels in assets/book/objects/NN.webp. The coordinates
  // below use the same 600×400 frame as Book's cutouts, excluding paper tags.
  const samples={
    1:'#666C84',  // leather, 210 131
    2:'#182C20',  // green stripe, 210 315
    3:'#02648A',  // spine, 244 250
    4:'#C39F77',  // cover, 205 95
    5:'#E5D290',  // bag, 309 186
    6:'#D08E65',  // kraft board, 278 276
    7:'#FFE44E',  // pumpkin, 313 128
    8:'#C74FBE',  // charm backing, 390 132
    9:'#79485A',  // printed cover, 271 180
    10:'#001713', // green tarpaulin, 290 265
    11:'#838183', // silver pendant, 208 202
    12:'#78292F', // bottle, 319 172
    13:'#09748E', // glass, 266 134
    14:'#4E0080', // tube, 386 160
    15:'#0836AB', // lens reflection, 416 157
    16:'#E8B85D'  // dog, 292 185
  };
  function objectLight(hex) {
    const channels=hex.slice(1).match(/../g).map(v=>parseInt(v,16));
    const peak=Math.max(...channels),range=peak-Math.min(...channels);
    const [r,g,b]=channels;
    const hue=(Math.atan2(Math.sqrt(3)*(g-b),2*r-g-b)+2*PI)%(2*PI);
    // Scale all channels about their shared peak. Raising the exposure of
    // a dark material must not move its hue toward a different object.
    const saturation=Math.min(1,1.18*range/(peak||1));
    const expose=value=>channels.map(v=>value*(1-saturation*(peak-v)/(range||1)));
    const css=rgb=>'#'+rgb.map(v=>Math.round(v).toString(16).padStart(2,'0')).join('');
    const track=css(expose(158+.38*peak));
    const [red,green,blue]=expose(255);
    return {hue,track,beam:css([red,green,blue]),r:red,g:green,b:blue};
  }

  // The closest point of a circular filament is at its radius in its
  // own plane. Only its normal changes as the orbit turns.
  function orientLight(g) {
    const {u,v,light}=g;
    const inv=1/(light.radius*light.radius);
    light.x=(u.y*v.z-u.z*v.y)*inv;
    light.y=(u.z*v.x-u.x*v.z)*inv;
    light.z=(u.x*v.y-u.y*v.x)*inv;
  }

  const spotRadius=155;
  function spatialField(lights,spots) {
    return (x,y,z,pixels,offset)=>{
      // Dispersion along a common oblique direction in world units. The
      // wavelength is independent of the paper's dimensions and camera.
      const depth=130*sin((z-.34*y)/58);
      const phase=2*PI/650*(x+.44*y-.08*z+depth+65*cos(y/52));
      const c=cos(phase),s=sin(phase),length2=x*x+y*y+z*z;
      let r=0,g=0,b=0;
      for(const light of lights) {
        const height=x*light.x+y*light.y+z*light.z;
        const radial=Math.sqrt(Math.max(0,length2-height*height))-light.radius;
        const distance2=height*height+radial*radial;
        // Short, overlapping spectral bands keep opposing hues separated.
        const band=.5+.5*(c*light.cos-s*light.sin);
        const fourth=band*band*band*band,eighth=fourth*fourth;
        // A narrow core carries the material's color along its own track.
        // Outside it the shared bands pass continuously across all papers.
        const core=1/(1+distance2/(48*48));
        const energy=1.5*core*core+eighth*eighth/(1+distance2/(185*185));
        r+=light.r*energy;g+=light.g*energy;b+=light.b*energy;
      }
      // Project this point onto each centre-to-page ray. The cone and its
      // soft pool of light stay attached to the orbit, even during a drag.
      let lightness=0;
      for(const n of spots) {
        const radius2=n.group.light.radius**2;
        const t=(x*n.x+y*n.y+z*n.z)/radius2;
        if(t<=0||t>=1.35)continue;
        const perpendicular2=Math.max(0,length2-t*t*radius2);
        const edge=1-perpendicular2/(t*spotRadius)**2;
        if(edge<=0)continue;
        const light=n.group.light;
        const focus=edge*edge*Math.min(1,(1.35-t)/.35);
        r+=light.r*focus*2;g+=light.g*focus*2;b+=light.b*focus*2;
        lightness=Math.max(lightness,.14*focus);
      }
      // Lift dark blues and purples toward white just enough for black type.
      // A common white component leaves the hue of the mixture intact.
      const scale=255/Math.max(r,g,b);
      const luma=scale*(.2126*r+.7152*g+.0722*b);
      if(luma<148)lightness=Math.max(lightness,(148-luma)/(255-luma));
      const gain=scale*(1-lightness);
      pixels[offset]=r*gain+255*lightness;
      pixels[offset+1]=g*gain+255*lightness;
      pixels[offset+2]=b*gain+255*lightness;
      pixels[offset+3]=255;
    };
  }

  // Measure after layout, without the camera transform. One clip contains
  // every printed fragment, including short lines and wrapped hyperlinks.
  function measurePaper(n,padding) {
    const passage=n.element.querySelector('.passage');
    const box=passage.getBoundingClientRect();
    const rects=[...passage.querySelector('.paper-lines').getClientRects()].filter(r=>r.width);
    if(!rects.length) return null;
    const top=Math.min(...rects.map(r=>r.top));
    const width=box.width,height=Math.max(...rects.map(r=>r.bottom))-top;
    const path=rects.map(r=>{
      const x=r.left-box.left,y=r.top-top;
      return 'M'+x+' '+y+'h'+r.width+'v'+r.height+'H'+x+'Z';
    }).join('');
    // Keep the centre of the original plane as the origin. Only the owner
    // and its lead excerpt expand from the short preview on the outer view.
    const initialHeight=n.owner||n.rank===0 ? n.preview : n.h;
    return {passage,path,width,height,top:top-box.top,origin:(initialHeight-padding)/2};
  }

  function paintPaper(n,field,axes,revision,preview) {
    const paper=n.paper;
    if(!paper||paper.revision===revision&&(!paper.partial||preview)) return;
    if(!paper.ctx) {
      const canvas=el('canvas','paper-field');
      canvas.setAttribute('aria-hidden','true');
      // A smooth field needs only a small texture. Clip its enlarged image
      // at CSS resolution so glyphs, ragged edges and hit targets stay sharp.
      canvas.width=Math.ceil(paper.width/14);
      canvas.height=Math.ceil(paper.height/14);
      canvas.style.top=paper.top+'px';
      canvas.style.height=paper.height+'px';
      canvas.style.clipPath='path("'+paper.path+'")';
      const ctx=canvas.getContext('2d',{alpha:false});
      if(!ctx||!canvas.style.clipPath) {n.paper=null;return;}
      paper.ctx=ctx;
      paper.image=ctx.createImageData(canvas.width,canvas.height);
      paper.passage.prepend(canvas);
    }
    const [right,down]=axes;
    const {data,width,height}=paper.image;
    const sx=paper.width/width,sy=paper.height/height;
    // While the rings turn, update only the rows exposed by the preview.
    // Include a margin for interpolation, preserving full-plane coordinates.
    const rows=preview?Math.min(height,Math.ceil(n.preview/sy)+1):height;
    for(let row=0;row<rows;row++) {
      const v=paper.top+(row+.5)*sy-paper.origin;
      for(let col=0;col<width;col++) {
        const u=(col+.5)*sx-paper.width/2;
        field(n.x+u*right.x+v*down.x,n.y+u*right.y+v*down.y,
          n.z+u*right.z+v*down.z,data,(row*width+col)*4);
      }
    }
    paper.ctx.putImageData(paper.image,0,0,0,0,width,rows);
    paper.partial=rows<height;
    paper.revision=revision;
  }

  // Each pair identifies the same printed phrase in the two editions. Keep
  // photo anchors separate from the ranked paths between passages.
  const photoPhrases={
    2:["Sean Lotman's books","션 로트먼의 책"],
    4:['a collection of photographs','서로 다른 사진들'],
    6:['無印の無地のダブルリングノート','무인양품 무지 더블링 노트'],
    7:['無印良品のベージュのA5','무인양품의 베이지 A5'],
    8:['無印良品のA5無地のダブルリングノート','무인양품의 A5 무지 더블링 노트'],
    11:['A6無地ダブルリングノート','A6 무지 더블링 노트'],
    18:['黄色いかぼちゃ','노란 호박'],
    44:['오일을 발라 주니까'],
    49:['한 번 펌핑한 양'],
    61:['イマジナシオン','이마지나시옹'],
    79:['イマジナシオン','이마지나시옹'],
    94:['Louis Vuitton Imagination','루이비통 이마지나시옹'],
    95:['LV Imagination','루이비통 이마지나시옹'],
    96:['Imagination','이마지나시옹'],
    119:['거미베어'],
    120:['거미베어'],
    121:['tube version','글로시한 버전'],
    124:['Gummy Bear','거미베어'],
    126:['Gummy Bear','거미베어'],
    257:['自由帳','자유장'],
    276:['Laneige Gummy Bear balm','라네즈 구미보이 베이스']
  };
  // From a workshop story a detail can also lead into a related review's
  // photographs of that object. The original site stays linked in the viewer.
  const workshopPhotos={
    4:[2,'폴라로이드 사진'],6:[8,'플레인 노트'],7:[18,'너무 귀여워서'],
    12:[49,'머릿결도 훨씬 부드러워진 느낌'],13:[94,'손목에 한 번 뿌리고'],14:[121,'립밤을 새로 구매']
  };

  function storyPhotos(chapters) {
    const photos=new Map();
    for(const image of window.IMAGE_ARCHIVE?.images||[]) {
      const source=window.ORIGINAL_ACCOUNTS[image.record];
      const chapter=chapters.find(c=>c.person.id===image.person);
      const record=chapter?.records.get(+image.record);
      // Chapter numbers and old spreadsheet IDs have been reused. Only
      // allow a file from this exact account, author, object and source URL.
      if(!source?.included||!record?.sources.includes(source)||source.owner!==image.owner||
         source.author!==image.author||source.url!==image.page||!/^https:\/\//.test(image.page)||
         image.publicUse?.status==='denied'||!/^https:\/\//.test(image.url)||
         /만료|후보|미리보기 제외/.test(image.rights)||
         ['preview.redd.it','miruyokko-art.com'].includes(new URL(image.url).hostname))continue;
      if(!photos.has(record))photos.set(record,[]);
      photos.get(record).push({...image,object:chapter.person.object});
    }
    const paths=new Map();
    for(const {person,records} of chapters) {
      for(const record of records.values()) {
        const [id,phrase]=record.id==='owner' ? workshopPhotos[person.id]||[] : [record.id];
        const slides=photos.get(records.get(id));
        const words=phrase?[phrase]:photoPhrases[id];
        if(slides&&words)paths.set(record,{slides,words});
      }
    }
    return paths;
  }

  function photoViewer() {
    const failed=new Set();
    const viewer=$('map-photos'),stage=$('photo-stage');
    const source=$('photo-source'),controls=$('photo-controls');
    let slides=[],current=0,startX,swiped=false;
    function show(index,direction=1) {
      current=(index+slides.length)%slides.length;
      const item=slides[current],img=new Image();
      source.href=item.page;
      viewer.dataset.publicUse=item.publicUse?.status||'unverified';
      controls.hidden=slides.length<2;
      $('photo-number').textContent=number(current+1)+' / '+number(slides.length);
      img.alt=item.alt||item.object+' · 원문 사진 '+(current+1);
      img.draggable=false;
      img.referrerPolicy='no-referrer';
      img.hidden=true;
      stage.replaceChildren(el('span','','불러오는 중…'),img);
      img.onload=()=>{
        if(!stage.contains(img))return;
        stage.firstElementChild.remove();
        img.hidden=false;
      };
      img.onerror=()=>{
        if(!stage.contains(img))return;
        failed.add(item.url);
        slides.splice(current,1);
        if(slides.length)return show(current+(direction<0?-1:0),direction);
        stage.textContent='사진을 불러오지 못했어요. 원문에서 확인해 주세요.';
        controls.hidden=true;
      };
      img.src=item.url;
    }
    function open(photos) {
      slides=photos.filter(item=>!failed.has(item.url));
      if(!slides.length)slides=photos.slice(); // Allow a retry after a network failure.
      swiped=false;
      startX=undefined;
      viewer.showModal();
      show(0);
    }
    const move=by=>{if(slides.length>1)show(current+by,by)};
    $('prev-photo').onclick=()=>move(-1);
    $('next-photo').onclick=()=>move(1);
    $('return-to-text').onclick=()=>viewer.close();
    viewer.onclick=e=>{if(!swiped&&(e.target===viewer||e.target===stage))viewer.close()};
    viewer.onkeydown=e=>{
      if(e.key!=='ArrowLeft'&&e.key!=='ArrowRight')return;
      e.preventDefault();
      move(e.key==='ArrowLeft'?-1:1);
    };
    viewer.onpointerdown=()=>{swiped=false};
    stage.onpointerdown=e=>{startX=e.clientX};
    stage.onpointercancel=()=>{startX=undefined};
    stage.onpointerup=e=>{
      if(startX!=null&&Math.abs(e.clientX-startX)>45) {
        swiped=true;
        move(e.clientX<startX?1:-1);
      }
      startX=undefined;
    };
    viewer.onclose=()=>{
      if(viewer.open)return;
      stage.replaceChildren();
    };
    return {open,close:()=>viewer.close()};
  }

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

  // Split the printed text after links have been placed. The breaks have
  // zero text length, so the same phrase and anchor can span two sentences.
  function breakSentences(lines) {
    const text=lines.textContent.replace(/\s/g,' ');
    const cuts=new Set(window.BookExperience.sentences(text).slice(1).map(([start])=>start));
    // The segmenter can miss a period before a lowercase word or a number.
    for(const match of text.matchAll(/\. +(?=[\p{L}\p{N}])/gu))cuts.add(match.index+match[0].length);
    if(!cuts.size)return;
    const walker=document.createTreeWalker(lines,NodeFilter.SHOW_TEXT);
    let node=walker.nextNode(),offset=0;
    for(const cut of [...cuts].sort((a,b)=>a-b)) {
      while(node&&offset+node.length<cut) {
        offset+=node.length;
        node=walker.nextNode();
      }
      if(!node)break;
      if(cut<offset+node.length)node.splitText(cut-offset);
      const edge=node.parentElement.matches('a')&&!node.nextSibling ? node.parentElement : node;
      edge.after(el('br'));
    }
  }

  // Clip only the moving preview. The selected plane contains the entire story.
  function passage(node) {
    const text=el('p','passage');
    const lines=el('span','paper-lines');
    text.append(lines);
    const {parts,lang,marks}=window.readingText(node.record,node.links);
    const links=marks.slice();
    text.lang=node.element.lang=lang;
    // Search the full typeset story, leaving existing text links intact.
    if(node.photo) {
      const {words}=node.photo;
      const phrase=lang==='ko' ? words[1]||words[0] : words[0];
      for(let section=0;section<parts.length;section++) {
        const start=parts[section].indexOf(phrase),end=start+phrase.length;
        if(start<0||links.some(m=>m.section===section&&start<m.end&&m.start<end))continue;
        links.push({section,start,end,phrase,photo:node.photo});
        break;
      }
    }
    parts.forEach((part,section)=>{
      if(!part)return;
      const marks=links.filter(m=>m.section===section).sort((a,b)=>a.start-b.start);
      const span=el(section===1?'em':'span');
      let cursor=0;
      for(const m of marks){
        span.append(part.slice(cursor,m.start));
        const a=el('a','thread',m.phrase);
        if(m.photo) {
          a.classList.add('photo-thread');
          a.href=m.photo.slides[0].page;
          a.setAttribute('aria-haspopup','dialog');
          a.setAttribute('aria-controls','map-photos');
          a.setAttribute('aria-label',m.phrase+' · 관련 원문 사진');
          a.tabIndex=node.tabbable?0:-1;
        } else {
          a.dataset.theme=m.theme;
          a.setAttribute('aria-label',m.phrase+' · '+m.theme+' 관련 글');
          const link=m.original||m;
          link.anchor=a;
          link.node=node;
        }
        span.append(a);
        cursor=m.end;
      }
      span.append(part.slice(cursor));
      if(lines.hasChildNodes())lines.append(node.record.narrative?'\n\n':' ');
      lines.append(span);
    });
    breakSentences(lines);
    return text;
  }

  window.createObjectMap=function(chapters,exit) {
    const dialog=$('object-map'),space=$('space'),leaves=$('leaves');
    const canvas=$('wires'),ctx=canvas.getContext('2d');
    const glow=el('canvas','orbit-glow'),spill=glow.getContext('2d');
    glow.setAttribute('aria-hidden','true');
    canvas.before(glow);
    const {matches,index}=window.mapRelations(chapters);
    const photos=storyPhotos(chapters),viewer=photoViewer();
    const nodes=[],lookup=new Map(),byElement=new WeakMap(),threads=new WeakMap();
    function typeset(n) {
      n.element.replaceChildren(passage(n));
      for(const mark of n.links) {
        threads.set(mark.anchor,mark);
        mark.anchor.tabIndex=n.tabbable ? 0 : -1;
        if(mark.target) mark.anchor.href='#map-'+mark.target.node.key;
      }
    }
    function createCluster({person,records,aliases}){
      const chapter=person.id;
      const light=objectLight(samples[chapter]);
      const group={chapter,person,nodes:[],time:0,color:light.track,light};
      const ink=window.SiteColors.shade(group.color,window.SiteColors.ink(group.color)==='#000000' ? .24 : .33);
      for(const record of records.values()) {
        const id=record.id,owner=id==='owner',key=code(chapter,id);
        const {links}=index.get(owner?'p'+chapter:id);
        const element=el('article',owner?'leaf owner':'leaf');
        const n={chapter,group,record,id,owner,element,links,key,photo:photos.get(record)};
        element.dataset.story=key;
        element.style.setProperty('--point',group.color);
        element.style.setProperty('--link-ink',ink);
        typeset(n);
        element.setAttribute('aria-label',person.object+' · 참여자 '+record.number);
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
    const clusters=chapters.map(createCluster);
    // Leave chapter navigation in book order.
    const wheel=[...clusters].sort((a,b)=>a.light.hue-b.light.hue);
    // Even spacing avoids several similar hues drowning out a single one.
    wheel.forEach(({light},i)=>{
      const phase=2*PI*i/wheel.length;
      light.cos=cos(phase);light.sin=sin(phase);
    });
    const homeSpots=[],spots=[];
    const fieldColor=spatialField(wheel.map(g=>g.light),spots);
    let revision=0;
    for(const n of nodes)linkPage(n);

    let width,height,focal,ratio,frame=0,then=0,overview;
    let chosen=null,hover=null,flight=null;
    // Screen-space key. Its links point to the same workshop stories as
    // the moving leaves, but never inherit the camera or the light field.
    const legend=$('orbit-index');
    const left=el('div'),right=el('div');
    legend.append(left,right);
    clusters.forEach((g,i)=>{
      const {person,color}=g,owner=g.nodes.find(n=>n.owner);
      const key=el('a','orbit-key');
      key.href='#map-'+owner.key;
      key.style.setProperty('--point',color);
      key.style.color=window.SiteColors.ink(color);
      key.append(el('span','',number(person.id)),el('span','',person.object),el('span','',person.name));
      key.onclick=e=>{
        e.stopPropagation();
        if(e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;
        e.preventDefault();
        fly(chosen===owner?null:owner);
      };
      key.onpointerenter=e=>{
        if(e.pointerType==='touch'||drag)return;
        pointAt(owner);
        if(!chosen)aimLights(owner);
      };
      key.onpointerleave=()=>{
        pointAt(null);
        if(!chosen)aimLights(null);
      };
      g.key=key;
      (i<clusters.length/2?left:right).append(key);
    });
    function pointAt(n) {
      if(n===hover)return;
      hover?.group.key.classList.remove('pointed');
      hover=n;
      hover?.group.key.classList.add('pointed');
      requestDraw();
    }
    let readTime=0;
    let camera={x:0,y:0,z:0,d:1300,yaw:0,pitch:0};
    let pinch,drag,moved=false,resizeFrame;
    const pointers=new Map();
    const destination=n=>n ? {x:n.x,y:n.y,z:n.z,d:focal,yaw:0,pitch:0} : {x:0,y:0,z:0,d:overview.d,yaw:0,pitch:0};

    // Stories keep their spacing as the orbit revolves in its own plane.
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
      // Keep the original sixteen 3D tracks, distributing their starting
      // positions clockwise by hue. Opposite halves turn in opposite senses.
      const tracks=clusters.map((_,i)=>{
        const band=i%2,slot=Math.floor(i/2),offset=slot-2;
        const [scale,roll,lean,anchor]=outer[i-10]||[
          (band ? .92 : .84)+.035*offset,
          (band ? -.43 : .26)+.047*offset,
          (band ? 1.26 : 1.19)+.056*offset,
          slot*2*PI/5+(band ? .64 : .16)
        ];
        const azimuth=roll+Math.atan2(sin(anchor)*cos(lean),cos(anchor));
        const speed=i<10 ? .155+.006*offset : .105+.009*(i-10);
        return {scale,roll,lean,anchor,speed,angle:(azimuth+PI*2)%(PI*2)};
      }).sort((a,b)=>a.angle-b.angle);
      wheel.forEach((g,i)=>{
        const {scale,roll,lean,anchor,speed}=tracks[i];
        const r=overview.radius*scale;
        g.light.radius=r;
        g.baseU=[r*cos(roll),r*sin(roll),0];
        g.baseV=[-r*sin(roll)*cos(lean),r*cos(roll)*cos(lean),r*sin(lean)];
        const direction=i<wheel.length/2 ? 1 : -1;
        g.speed=direction*speed;
        g.revolution=direction*.24;
        for(const n of g.nodes) n.startAngle=anchor+(n.rank===0 ? n.offset/scale : n.offset);
      });
      // The default lights follow three widely separated opening pages.
      homeSpots.length=0;
      for(const angle of [-141,-25,106]) {
        const score=t=>cos(t.angle-angle*PI/180);
        const i=tracks.reduce((best,t,j)=>score(t)>score(tracks[best])?j:best,0);
        homeSpots.push(wheel[i].nodes[0]);
      }
    }
    function aimLights(target) {
      // Move only one light on selection. Keep its target through rotation
      // and zoom, without chasing other moving stories under the pointer.
      spots.splice(0,spots.length,...homeSpots);
      if(target&&spots.length) {
        let slot=spots.findIndex(n=>n.group===target.group);
        if(slot<0) {
          const dist=n=>(n.x-target.x)**2+(n.y-target.y)**2+(n.z-target.z)**2;
          slot=spots.reduce((best,n,i)=>dist(n)<dist(spots[best])?i:best,0);
        }
        spots[slot]=target;
      }
      revision++;
      requestDraw();
    }
    function turnTracks(dt) {
      // Even stationary paper receives light from the other moving rings.
      if(dt) revision++;
      for(const g of clusters) {
        if(hover?.group!==g||g===chosen?.group) g.time+=dt;
        const t=g.time*g.speed;
        // A full turn takes about 26 seconds. Vary the pace gently without
        // introducing frame-rate dependence or shifting the initial layout.
        const phase=g.time*g.revolution + .13*sin(t*4);
        g.yaw=1.05*sin(t);
        g.pitch=.74*sin(t*1.37);
        g.roll=.38*sin(t*1.79);
        g.turn=rotation(g.yaw,g.pitch,g.roll);
        g.u=g.turn(...g.baseU);
        g.v=g.turn(...g.baseV);
        orientLight(g);
        for(const n of g.nodes) {
          n.angle=n.startAngle+phase;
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
      glow.width=Math.ceil(width/6);glow.height=Math.ceil(height/6);
      spill.setTransform(glow.width/width,0,0,glow.height/height,0,0);
      spill.lineWidth=24;
      spill.globalCompositeOperation='lighter';
      focal=Math.max(460,Math.min(height*1.16,width*.99));
      leaves.classList.add('measuring');
      for(const n of nodes) {
        n.paper?.ctx?.canvas.remove();
        n.element.hidden=false;
        n.element.classList.remove('far','excerpt');
        n.element.style.maxHeight='';
      }
      const style=getComputedStyle(nodes[0].element);
      const line=parseFloat(style.lineHeight),padding=parseFloat(style.paddingTop)+parseFloat(style.paddingBottom);
      for(const n of nodes) {
        n.w=n.element.offsetWidth;
        n.h=n.element.offsetHeight;
        n.preview=Math.min(n.h,padding+line*(n.owner?5:4));
        n.paper=measurePaper(n,padding);
      }
      leaves.classList.remove('measuring');
      const field=Math.max(150,Math.min(width,height-72));
      const zoom=clamp(field/2670,.115,.54);
      // Move the opening camera closer without changing the paths or the
      // full overview available by zooming out. Leave more room on phones.
      const magnification=1.1*clamp(1.1+.33*width/height,1.32,1.72);
      const distance=focal/zoom;
      overview={d:distance/magnification,far:distance*1.22,radius:field*.347/zoom};
      setTracks();
      turnTracks(0);
      const preview=hover?.group.key.matches(':hover') ? hover : null;
      aimLights(chosen||preview);
    }

    function positionLabel(n) {
      $('map-announce').textContent=n?n.group.person.object+' · 참여자 '+n.record.number:'사물 전체 보기';
    }

    let arrival;
    function arrive() {
      if(!arrival)return;
      const page=arrival.node.element;
      const passage=arrival.anchor.closest('.passage');
      page.scrollTop=passage.offsetTop+arrival.anchor.offsetTop-page.clientHeight/2;
      // Temporarily reverse the whole phrase, including its clipped ink.
      const reverse={backgroundClip:'border-box',backgroundImage:'none',backgroundColor:'#111',color:'#fff'};
      arrival.anchor.animate([reverse,reverse],{duration:1900});
      arrival=null;
    }
    function fly(n,instant=false,destinationMark=null) {
      const start=n?.drawn&&n!==chosen&&n.element.matches('.far,.excerpt');
      arrival=destinationMark;
      pointAt(null);
      // Start the next flight from the camera's current floating pose.
      if(chosen!==n) {
        const {dx,dy}=readingOffset();
        camera.x-=dx;
        camera.y-=dy;
        readTime=0;
        if(chosen) {
          chosen.group.key.removeAttribute('aria-current');
          chosen.element.scrollTop=0;
          chosen.element.classList.remove('chosen','legible');
          chosen.retained=chosen.drawn;
        }
        if(n) {
          n.group.key.setAttribute('aria-current','true');
          linkPage(n,chosen);
        }
      }
      chosen=n;
      aimLights(n);
      leaves.classList.toggle('reading',!!n);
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

    function advance(dt) {
      if(motion.matches||drag)return;
      if(!chosen) {
        turnTracks(dt*(flight ? .32+.68*(flight.progress||0) : 1));
        return;
      }
      // Travel with the orbit rather than pinning the page to the screen.
      // Following its displacement preserves the reader's own pan and zoom.
      const {x,y,z}=chosen;
      turnTracks(dt*.2);
      if(flight) {
        flight.to=destination(chosen);
      } else {
        camera.x+=chosen.x-x;
        camera.y+=chosen.y-y;
        camera.z+=chosen.z-z;
        readTime+=dt*(hover===chosen ? .24 : 1);
      }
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

    function readingOffset() {
      // Keep a smaller range of motion on narrow screens and tall pages.
      const room=chosen&&!motion.matches ? clamp(Math.min((width-chosen.w)/145,(height-chosen.h-96)/70),0,1) : 0;
      return {room,dx:room*18*sin(readTime*.54),dy:room*11*sin(readTime*.79)};
    }

    // Shared camera for the canvas paths and the DOM text planes.
    function view() {
      const {x,y,z,d,yaw,pitch}=camera;
      const turn=rotation(yaw,pitch);
      const {room,dx,dy}=readingOffset();
      function point(p) {
        const q=turn(p.x-x+dx,p.y-y+dy,p.z-z);
        const depth=d-q.z,zoom=focal/Math.max(.01,depth);
        return {x:width/2+q.x*zoom,y:height/2+q.y*zoom,zoom,depth};
      }
      return {turn,point,room};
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

    // Project a distant grid through the same camera as the paper. Its
    // meridians stay put while the rings turn inside it.
    let gridKey,grid;
    function backdrop(point) {
      const key=[width,height,camera.x,camera.y,camera.z,camera.d,camera.yaw,camera.pitch].join('/');
      if(gridKey!==key) {
        gridKey=key;
        grid=new Path2D();
        const radius=Math.max(overview.far*1.6,overview.radius*8);
        function arc(start,end,latitude,longitude) {
          let pen=false;
          for(let degree=start;degree<=end;degree+=2) {
            const a=(latitude??degree)*PI/180,b=(longitude??degree)*PI/180;
            const r=radius*cos(a);
            const p=point({x:r*sin(b),y:radius*sin(a),z:-r*cos(b)});
            if(p.depth<focal*.2){pen=false;continue;}
            if(pen)grid.lineTo(p.x,p.y);
            else grid.moveTo(p.x,p.y);
            pen=true;
          }
        }
        for(let i=-175;i<180;i+=10)arc(-89,89,null,i);
        for(let i=-85;i<90;i+=10)arc(-180,180,i,null);
      }
      ctx.save();
      ctx.globalAlpha=chosen ? .09 : .2;
      ctx.lineWidth=.7;
      ctx.strokeStyle='#fff';
      ctx.stroke(grid);
      ctx.restore();
    }

    // Each shaft and its pool share the color of the orbit they follow.
    const beam=el('canvas'),tint=el('canvas');
    beam.width=tint.width=384;
    beam.height=tint.height=192;
    const shaft=beam.getContext('2d'),lamp=tint.getContext('2d');
    const cone=shaft.createImageData(beam.width,beam.height);
    for(let i=0;i<beam.width;i++) {
      const t=(i+.5)/beam.width;
      const falloff=(.55+.45*Math.exp(-6*t))*clamp((1-t)*6,0,1);
      for(let j=0;j<beam.height;j++) {
        const v=((2*j+1)/beam.height-1)/(t+.016);
        cone.data[(j*beam.width+i)*4+3]=255*falloff*Math.exp(-3.6*v*v);
      }
    }
    shaft.putImageData(cone,0,0);
    function stage(point) {
      const source=point({x:0,y:0,z:0});
      if(source.depth<=focal*.1)return;
      const strength=(chosen ? .2 : 1)*clamp((source.depth/focal-.1)*4,0,1);
      function halo(x,y,r,color) {
        const pool=ctx.createRadialGradient(x,y,0,x,y,r);
        pool.addColorStop(0,color);
        pool.addColorStop(.23,color+'66');
        pool.addColorStop(.56,color+'1a');
        pool.addColorStop(1,color+'00');
        ctx.fillStyle=pool;
        ctx.fillRect(x-r,y-r,2*r,2*r);
      }
      ctx.save();
      ctx.globalCompositeOperation='lighter';
      for(const n of spots) {
        const end=point(n);
        if(end.depth<=focal*.25)continue;
        const dx=end.x-source.x,dy=end.y-source.y,length=hypot(dx,dy);
        const radius=spotRadius*end.zoom;
        const power=strength*clamp((end.depth/focal-.25)*3,0,1);
        const color=n.group.light.beam;
        lamp.globalCompositeOperation='copy';
        lamp.drawImage(beam,0,0);
        lamp.globalCompositeOperation='source-in';
        const light=lamp.createLinearGradient(0,0,beam.width,0);
        light.addColorStop(0,'white');
        light.addColorStop(.18,color);
        lamp.fillStyle=light;
        lamp.fillRect(0,0,beam.width,beam.height);
        ctx.save();
        ctx.translate(source.x,source.y);
        ctx.rotate(Math.atan2(dy,dx));
        ctx.globalAlpha=.58*power*clamp(length/radius,0,1);
        ctx.drawImage(tint,0,-radius*1.15,length*1.15,radius*2.3);
        ctx.restore();
        ctx.globalAlpha=.32*power;
        halo(end.x,end.y,radius,color);
      }
      ctx.globalAlpha=strength;
      halo(source.x,source.y,clamp(source.zoom*80,20,80),'#ffffff');
      halo(source.x,source.y,5,'#ffffff');
      ctx.restore();
    }

    function tracks(point) {
      const focus=hover?.group||chosen?.group;
      ctx.clearRect(0,0,width,height);
      spill.clearRect(0,0,width,height);
      backdrop(point);
      stage(point);
      compass(point);
      // Keep every visible arc at full opacity, including while following
      // a story. On low-density displays give each stroke one device pixel.
      ctx.globalAlpha=1;
      spill.globalAlpha=.55;
      const segments=camera.d<overview.d*.5?256:144;
      for(const g of clusters) {
        const active=g===focus;
        ctx.strokeStyle=g.color;
        ctx.lineWidth=active ? Math.max(1.3/ratio,.85) : Math.max(1/ratio,.55);
        const path=new Path2D();
        let pen=false;
        for(let i=0;i<=segments;i++) {
          const p=point(onTrack(g,2*PI*i/segments));
          if(p.depth<focal*.04){pen=false;continue;}
          if(pen)path.lineTo(p.x,p.y);
          else path.moveTo(p.x,p.y);
          pen=true;
        }
        spill.strokeStyle=g.color;
        spill.stroke(path);
        ctx.stroke(path);
      }
    }

    function paperAxes(n,exposure,room=0) {
      const sway=room*(1-exposure);
      const tilt=exposure*((n.owner ? .58 : .95)*sin(n.angle)+.17*sin(n.chapter))+sway*.22*sin(readTime*.52);
      const pitch=exposure*.27*sin(n.angle+n.chapter)+sway*.061*sin(readTime*.73);
      const roll=exposure*(.32*sin(n.angle)+.11*cos(n.chapter*1.4))-sway*.017*sin(readTime*.44);
      const a=cos(tilt),b=sin(tilt),c=cos(pitch),d=sin(pitch);
      // Rotate the printed plane with its ring, easing it face-on to read.
      const g=n.group;
      const orient=exposure===1 ? g.turn : rotation(g.yaw*exposure,g.pitch*exposure,g.roll*exposure);
      const axis=(x,y)=>orient(a*x-b*d*y,c*y,b*x+a*d*y);
      return [axis(cos(roll),sin(roll)),axis(-sin(roll),cos(roll))];
    }

    // Project both axes of each plane. The perspective terms in the fourth
    // row let the far edge contract and the whole page turn edge-on.
    function plane(n,p,turn,exposure,lines,room) {
      // Focus straightens the view only. The ink keeps the world axes.
      p.axes=paperAxes(n,1);
      const [right,down]=exposure===1?p.axes:paperAxes(n,exposure,room);
      const column=q=>{
        const v=turn(q.x,q.y,q.z);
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
      const {turn,point,room}=view();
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
        if(!plane(n,p,turn,1-n.front,lines,n===chosen?room:0))continue;
        const {x,y,w,h}=p;
        if(x+w/2<0||y+h/2<0||x-w/2>width||y-h/2>height)continue;
        if(chosen&&n!==chosen&&p.zoom>1.95)continue;
        n.p=p;
        visible.push(n);
      }
      const priority=n=>{
        if(n===chosen)return 0;
        if(n===hover)return 1;
        return (chosen?n.retained:n.owner) ? 2 : 3;
      };
      visible.sort((a,b)=>priority(a)-priority(b)||a.p.depth-b.p.depth);
      const placed=[];
      for(const n of visible) {
        const p=n.p;
        const heading=far&&!chosen;
        // Allow pages behind the selected text. Give visible pages more
        // overlap tolerance so they don't swap with neighbours each frame.
        const back=!!chosen&&n!==chosen;
        const gap=n.retained ? .36 : .5;
        const crowded=back&&(p.zoom>1.65||placed.some(q=>
          Math.abs(q.x-p.x)<(q.w+p.w)*gap && Math.abs(q.y-p.y)<(q.h+p.h)*gap));
        if(crowded&&!n.retained&&!n.fading)continue;
        n.retained=back&&!crowded;
        n.fading=crowded?(n.fading||0)+dt:0;
        if(crowded&&(motion.matches||n.element.hidden||n.fading>.32))continue;
        n.drawn=true;
        if(n.retained)placed.push(p);
        paintPaper(n,fieldColor,p.axes,revision,heading&&!motion.matches&&!flight);
        const e=n.element;
        e.classList.toggle('fading',crowded);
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
      for(const n of nodes) if(!n.drawn&&!n.element.hidden) {
        n.element.hidden=true;
        n.retained=false;
        n.fading=0;
      }
    }

    function draw(now) {
      frame=0;
      if(!dialog.open||document.hidden||$('map-photos').open)return;
      const dt=Math.min((now-then)*.001,.08);
      then=now;
      advance(dt);
      stepCamera(now);
      project(dt);
      if(!flight&&arrival)arrive();
      if(flight||!motion.matches)requestDraw();
    }
    function requestDraw(){
      if(dialog.open&&!frame)frame=requestAnimationFrame(draw);
    }
    function walk(by) {
      const list=chosen?.group.nodes||clusters.map(g=>g.nodes[0]);
      const index=chosen?list.indexOf(chosen):by>0?-1:0;
      fly(list[(index+by+list.length)%list.length]);
    }

    function cancelTravel() {
      flight=null;arrival=null;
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
      const next=clamp(d*factor,focal*.41,overview.far);
      pan((x-width/2)*(next/d-1),(y-height/2)*(next/d-1));
      camera.d=next;
      requestDraw();
    }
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
      pointAt(leafOf(e.target));
    };
    leaves.onpointerout=e=>{
      if(leafOf(e.target)!==leafOf(e.relatedTarget||space))pointAt(null);
    };
    space.addEventListener('click',e=>{
      if(moved&&e.detail) {e.preventDefault();e.stopPropagation();}
    },true);
    space.onclick=e=>{
      const n=leafOf(e.target),mark=threadOf(e.target);
      const photo=e.target.closest('.photo-thread');
      if((mark||photo)&&(e.metaKey||e.ctrlKey||e.shiftKey||e.altKey))return;
      if(mark||photo)e.preventDefault();
      if(flight)return;
      if(n&&(mark||photo)&&n===chosen&&n.tabbable) {
        if(photo)viewer.open(n.photo.slides);
        else fly(mark.target.node,false,mark.target);
        return;
      }
      if(n===chosen&&n&&!camera.yaw&&!camera.pitch&&Math.abs(camera.d-focal)<2&&
        hypot(camera.x-n.x,camera.y-n.y,camera.z-n.z)<2)return;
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
      if(chosen)fly(null);
      else exit();
    };
    dialog.onkeydown=e=>{
      if(e.ctrlKey||e.metaKey||e.altKey)return;
      const key=e.key.toLowerCase();
      // Repeated native dialog cancel events can be non-cancelable. Escape
      // from a story always returns to the map before leaving the dialog.
      if(key==='escape'&&chosen)fly(null);
      else if(key==='arrowleft'||key==='arrowright')walk(key==='arrowleft'?-1:1);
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
        size();camera=destination(chosen);flight=null;
        // Apply the measured masks in the same frame, before painting.
        project(0);
      });
    }
    window.addEventListener('resize',resize);
    document.fonts.addEventListener('loadingdone',resize);
    document.addEventListener('visibilitychange',requestDraw);
    $('map-photos').addEventListener('close',requestDraw);
    motion.addEventListener('change',requestDraw);
    return {
      changeLanguage(){
        // Reflow translated text in place without moving the camera or reranking links.
        const page=chosen?.element;
        const fraction=page ? page.scrollTop/Math.max(1,page.scrollHeight-page.clientHeight) : 0;
        for(const n of nodes)if(n.record.lang!=='ko')typeset(n);
        if(!dialog.open)return;
        size();
        if(page)page.scrollTop=fraction*(page.scrollHeight-page.clientHeight);
        requestDraw();
      },
      show(chapter,id){
        viewer.close();
        if(!dialog.open){dialog.showModal();size();}
        fly(chapter===0?null:lookup.get(code(chapter,id))||lookup.get(code(chapter,'owner')),true);
      },
      hide(){
        viewer.close();
        dialog.close();
        pointers.clear();drag=null;flight=null;
        cancelAnimationFrame(frame);frame=0;
      }
    };
  };
})();
