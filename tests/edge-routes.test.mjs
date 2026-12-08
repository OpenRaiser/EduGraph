import test from 'node:test';
import assert from 'node:assert/strict';
import {routeCapsuleEdges} from '../web/edge-routes.mjs';

const node=(id,x,y,w=140,h=40)=>({id,key:`node-${id}`,x,y,w,h,role:id===0?'focus':'prerequisite'});
function points(path){
  const [sx,sy,c1x,c1y,c2x,c2y,ex,ey]=path.match(/-?\d+(?:\.\d+)?/g).map(Number);
  return Array.from({length:201},(_,i)=>{
    const t=i/200,u=1-t;
    return{x:u*u*u*sx+3*u*u*t*c1x+3*u*t*t*c2x+t*t*t*ex,y:u*u*u*sy+3*u*u*t*c1y+3*u*t*t*c2y+t*t*t*ey};
  });
}
function distance(p,n){return Math.hypot(Math.max(Math.abs(p.x-n.x)-(n.w-n.h)/2,0),p.y-n.y)-n.h/2;}

test('Capsule routes are curved, keep arrow ends outside labels, and preserve edge order',()=>{
  const a=node(0,100,100),b=node(1,500,180),c=node(2,300,450);
  const edges=[{a,b,type:'PREREQUISITE'},{a:c,b:a,type:'REFINES'}];
  const paths=routeCapsuleEdges([a,b,c],edges);
  assert.equal(paths.length,2);
  for(let i=0;i<paths.length;i++){
    assert.match(paths[i],/^M.*C/);
    const p=points(paths[i]);
    assert.ok(p.every(q=>Number.isFinite(q.x)&&Number.isFinite(q.y)));
    assert.ok(distance(p[0],edges[i].a)>2.9);
    assert.ok(distance(p.at(-1),edges[i].b)>4.9);
    assert.ok(p.every(q=>distance(q,edges[i].a)>2.8&&distance(q,edges[i].b)>4.8));
  }
  assert.equal(edges[0].a,a);assert.equal(edges[1].a,c);
});

test('A connection bends around an unrelated long pill in its direct path',()=>{
  const a=node(0,0,0),b=node(1,650,0),obstacle=node(2,325,0,250,54);
  const [path]=routeCapsuleEdges([a,b,obstacle],[{a,b,type:'PREREQUISITE'}]);
  const clearance=Math.min(...points(path).map(p=>distance(p,obstacle)));
  assert.ok(clearance>=9,`curve intersects the unrelated label: ${clearance}`);
});

test('Two obstacles leave a route on the clear side and coincident dragging stays finite',()=>{
  const a=node(0,0,0),b=node(1,650,0),center=node(2,325,0,240,50),above=node(3,325,-95,240,50);
  const nodes=[a,b,center,above],edges=[{a,b,type:'PREREQUISITE'}];
  const [path]=routeCapsuleEdges(nodes,edges),samples=points(path);
  assert.ok(samples[100].y>0);
  for(const n of [center,above])assert.ok(Math.min(...samples.map(p=>distance(p,n)))>=9);
  b.x=a.x;b.y=a.y;
  assert.ok(points(routeCapsuleEdges(nodes,edges)[0]).every(p=>Number.isFinite(p.x)&&Number.isFinite(p.y)));
});

test('Duplicate and opposite connections remain distinct and routing is deterministic',()=>{
  const a=node(0,0,0),b=node(1,500,0),nodes=[a,b];
  const edges=[{a,b,type:'PREREQUISITE'},{a:b,b:a,type:'REFINES'},{a,b,type:'REFINES'}];
  const paths=routeCapsuleEdges(nodes,edges);
  assert.deepEqual(paths,routeCapsuleEdges(nodes,edges));
  assert.ok(Math.abs(points(paths[0])[100].y-points(paths[1])[100].y)>10);
  assert.ok(Math.abs(points(paths[0])[100].y-points(paths[2])[100].y)>10);
});
