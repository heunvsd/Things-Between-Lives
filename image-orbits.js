/* Closed image rings share an origin. Only successfully loaded images enter. */
export function orbitLayout(images, cardHeight=92){
 const groups=new Map();
 for(const image of images){
  if(!groups.has(image.person))groups.set(image.person,[]);
  groups.get(image.person).push(image);
 }
 const queues=[...groups.values()],order=[];
 for(let i=0;queues.some(q=>i<q.length);i++)for(const q of queues)if(q[i])order.push(q[i]);
 const counts=[Math.ceil(order.length/2),Math.floor(order.length/2)];
 const radius=Math.max(300,cardHeight*1.25/(2*Math.sin(Math.PI/Math.max(3,...counts))));
 const entries=order.map((image,index)=>{
  const ring=index%2,slot=Math.floor(index/2);
  return {image,ring,angle:slot/counts[ring]*Math.PI*2+(ring?Math.PI/counts[ring]:0)};
 });
 return {radius,entries};
}
export function keywordEdges(entries,keywords){
 const edges=[];
 for(const keyword of keywords){
  const members=entries.filter(e=>e.image.keywords.includes(keyword.id)).sort((a,b)=>a.angle-b.angle);
  for(let i=1;i<members.length;i++)edges.push({a:members[i-1],b:members[i],keyword});
  if(members.length>2)edges.push({a:members.at(-1),b:members[0],keyword});
 }
 return edges;
}
