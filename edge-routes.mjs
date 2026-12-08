// Geometry-only routing: the supplied edges and their directions remain unchanged.
// Curves choose a quiet side of the connection and clear unrelated node labels.
function boundary(n,dx,dy,padding){
  const length=Math.hypot(dx,dy)||1,ux=dx/length,uy=dy/length;
  const radius=n.h/2+padding,straight=Math.max(0,(n.w-n.h)/2);
  let lo=0,hi=Math.hypot(n.w/2+padding,radius)+1;
  for(let i=0;i<24;i++){
    const t=(lo+hi)/2,x=Math.max(Math.abs(ux*t)-straight,0),y=uy*t;
    if(x*x+y*y<=radius*radius)lo=t;else hi=t;
  }
  return{x:n.x+ux*lo,y:n.y+uy*lo};
}
function pointAt(c,t){
  const u=1-t;
  return{x:u*u*u*c.start.x+3*u*u*t*c.c1.x+3*u*t*t*c.c2.x+t*t*t*c.end.x,
    y:u*u*u*c.start.y+3*u*u*t*c.c1.y+3*u*t*t*c.c2.y+t*t*t*c.end.y};
}
function signedDistance(p,n){
  const x=Math.max(Math.abs(p.x-n.x)-Math.max(0,(n.w-n.h)/2),0);
  return Math.hypot(x,p.y-n.y)-n.h/2;
}
function curve(a,b,bend){
  const dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy)||1,nx=-dy/d,ny=dx/d;
  const c1={x:a.x+dx*.32+nx*bend,y:a.y+dy*.32+ny*bend};
  const c2={x:a.x+dx*.68+nx*bend,y:a.y+dy*.68+ny*bend};
  const start=boundary(a,c1.x-a.x,c1.y-a.y,a.role==='focus'?7:3);
  const end=boundary(b,c2.x-b.x,c2.y-b.y,b.role==='focus'?8:5);
  const c={start,c1,c2,end,bend};
  // Samples are close enough to catch the smallest supported capsules.
  const count=Math.min(96,Math.max(24,Math.ceil((d+Math.abs(bend)*1.5)/16)));
  c.samples=Array.from({length:count+1},(_,i)=>pointAt(c,i/count));
  return c;
}
function intersects(a,b,c,d){
  const side=(p,q,r)=>(q.x-p.x)*(r.y-p.y)-(q.y-p.y)*(r.x-p.x);
  return side(a,b,c)*side(a,b,d)<-.01&&side(c,d,a)*side(c,d,b)<-.01;
}
function crossings(candidate,previous){
  let count=0;
  const sparse=c=>Array.from({length:9},(_,i)=>pointAt(c,i/8));
  const a=sparse(candidate);
  for(const prior of previous){
    const b=prior.sparse;
    let crossed=false;
    for(let i=1;i<a.length&&!crossed;i++)for(let j=1;j<b.length;j++){
      if(intersects(a[i-1],a[i],b[j-1],b[j])){crossed=true;break;}
    }
    if(crossed)count++;
  }
  return count;
}
function score(c,obstacles,previous){
  let collision=0,near=0;
  for(const n of obstacles){
    let clearance=Infinity;
    for(const p of c.samples)clearance=Math.min(clearance,signedDistance(p,n));
    if(clearance<10)collision+=100000+(10-clearance)*1000;
    else if(clearance<24)near+=(24-clearance)*2;
  }
  return collision+near+Math.abs(c.bend)*.6+crossings(c,previous)*45;
}
const fmt=n=>Number(n.toFixed(2));
function path(c){return`M${fmt(c.start.x)} ${fmt(c.start.y)}C${fmt(c.c1.x)} ${fmt(c.c1.y)} ${fmt(c.c2.x)} ${fmt(c.c2.y)} ${fmt(c.end.x)} ${fmt(c.end.y)}`;}

/** Return one smooth SVG path per edge, in the original edge order. */
export function routeCapsuleEdges(nodes,edges){
  const result=Array(edges.length),previous=[],lanes=new Map();
  const ordered=edges.map((edge,index)=>({edge,index})).sort((x,y)=>{
    const focus=e=>e.a.role==='focus'||e.b.role==='focus'?0:1;
    return focus(x.edge)-focus(y.edge)||Math.hypot(x.edge.b.x-x.edge.a.x,x.edge.b.y-x.edge.a.y)-Math.hypot(y.edge.b.x-y.edge.a.x,y.edge.b.y-y.edge.a.y)||x.index-y.index;
  });
  for(const {edge:e,index}of ordered){
    const {a,b}=e,d=Math.hypot(b.x-a.x,b.y-a.y);
    if(a===b||d<.01){
      // A finite outward loop also makes temporary coincident drag positions safe.
      const start=boundary(a,1,-1,4),end=boundary(b,1,1,5),right=Math.max(a.x+a.w/2,b.x+b.w/2)+65;
      result[index]=`M${fmt(start.x)} ${fmt(start.y)}C${fmt(right)} ${fmt(a.y-70)} ${fmt(right)} ${fmt(b.y+70)} ${fmt(end.x)} ${fmt(end.y)}`;
      continue;
    }
    const obstacles=nodes.filter(n=>n!==a&&n!==b);
    const pair=[String(a.key??a.id),String(b.key??b.id)].sort().join('\u0000');
    const occupied=lanes.get(pair)??[];
    // Express existing lanes in canonical endpoint order, including reverse edges.
    const sign=String(a.key??a.id).localeCompare(String(b.key??b.id))<=0?1:-1;
    const gentle=Math.min(36,Math.max(14,d*.055));
    const bends=[sign*gentle,-sign*gentle,sign*55,-sign*55,sign*95,-sign*95,sign*150,-sign*150,sign*225,-sign*225,sign*320,-sign*320];
    let best=null,bestScore=Infinity;
    for(const bend of bends){
      const c=curve(a,b,bend),lanePenalty=occupied.some(v=>Math.abs(v-bend*sign)<20)?1000:0;
      const s=score(c,obstacles,previous)+lanePenalty;
      if(s<bestScore){best=c;bestScore=s;}
    }
    result[index]=path(best);
    lanes.set(pair,[...occupied,best.bend*sign]);
    previous.push({sparse:Array.from({length:9},(_,i)=>pointAt(best,i/8))});
  }
  return result;
}
