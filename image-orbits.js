/* The filename is retained for existing deployments. This is a volume, not an
   orbit: positions are deterministic, stationary and independent of load order. */
const distance2=(a,b)=>(a.x-b.x)**2+(a.y-b.y)**2+(a.z-b.z)**2;
const idOrder=(a,b)=>String(a.image.id).localeCompare(String(b.image.id),'en',{numeric:true});
function randomFor(key){
 let seed=2166136261;
 for(const c of String(key))seed=Math.imul(seed^c.charCodeAt(0),16777619);
 return ()=>{seed+=0x6D2B79F5;let t=seed;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return ((t^t>>>14)>>>0)/4294967296};
}
export function networkLayout(images,cardHeight=104){
 const ordered=images.map(image=>({image})).sort(idOrder),entries=[];
 const size=Math.max(.65,Math.cbrt(images.length/45));
 const extent={x:cardHeight*4.7*size,y:cardHeight*3.1*size,z:cardHeight*4.2*size};
 const spacing=cardHeight*1.6;
 for(const {image} of ordered){
  const random=randomFor('image-volume:'+image.id),scale=.82+random()*.42,roll=(random()-.5)*.18;
  let position,best=-Infinity;
  // Seeded dart throws fill the interior as well as the edges. Extra spacing
  // between the same object mixes objects without giving them spatial clusters.
  for(let attempt=0;attempt<96;attempt++){
   const p={x:(random()*2-1)*extent.x,y:(random()*2-1)*extent.y,z:(random()*2-1)*extent.z};
   let clearance=Infinity;
   for(const e of entries){
    const desired=spacing*(e.image.person===image.person?1.3:1);
    clearance=Math.min(clearance,Math.sqrt(distance2(p,e.position))/desired);
   }
   if(clearance>best){best=clearance;position=p}
   if(clearance>=1)break;
  }
  entries.push({image,position,scale,roll});
 }
 return {entries,extent};
}

// One Euclidean minimum spanning tree per meaning: N members use N-1 straight
// edges, including cross-object links. No edge is justified by object ID alone.
export function keywordEdges(entries,keywords){
 const edges=[];
 for(const keyword of keywords){
  const members=entries.filter(e=>e.image.keywords.includes(keyword.id)).sort(idOrder);
  if(members.length<2)continue;
  const visited=new Set([0]),best=members.map((b,i)=>({from:0,d:i?distance2(members[0].position,b.position):Infinity}));
  while(visited.size<members.length){
   let next=-1;
   for(let i=0;i<members.length;i++)if(!visited.has(i)&&(next<0||best[i].d<best[next].d))next=i;
   const a=members[best[next].from],b=members[next];
   const evidence=e=>({workshop:true,record:Boolean(e.image.record&&(e.image.recordKeywords||[]).includes(keyword.id)),recordId:e.image.record||null});
   edges.push({a,b,keyword,evidence:{basis:'workshop-keyword',a:evidence(a),b:evidence(b)}});
   visited.add(next);
   for(let i=0;i<members.length;i++)if(!visited.has(i)){
    const d=distance2(members[next].position,members[i].position);
    if(d<best[i].d)best[i]={from:next,d};
   }
  }
 }
 // Multiple meanings may connect the same pair. Separate their straight lines
 // slightly, with both endpoints still on the photos, so no color is overwritten.
 const pairs=new Map();
 for(const e of edges){
  const key=[e.a.image.id,e.b.image.id].sort().join(':');
  if(!pairs.has(key))pairs.set(key,[]);pairs.get(key).push(e);
 }
 for(const group of pairs.values())group.forEach((e,i)=>e.lane=(i-(group.length-1)/2)*3);
 return edges;
}

// Loading and permission to reuse are independent facts. A public URL or a
// successful load does not confirm permission; preserve the source note.
export function imageReview(image){
 const status=['confirmed','denied'].includes(image.publicUse?.status)?image.publicUse.status:'unverified';
 return {publicUse:status,note:image.publicUse?.note||image.rights||'',source:image.page||''};
}
