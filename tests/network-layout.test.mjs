import test from 'node:test';
import assert from 'node:assert/strict';
import {capsuleLabel,capsuleBoundary,layoutCapsules,capsuleFit,relationLabel,capsuleInitialView} from '../web/network.mjs';

test('Long Chinese and Latin names fit two lines while preserving full source names',()=>{
  const name='关于整数、小数与分数之间运算关系的综合应用和学习方法以及跨学科迁移';
  const label=capsuleLabel(name);
  assert.equal(label.lines.length,2);assert.ok(label.lines[1].endsWith('…'));
  assert.ok(label.w>=92&&label.w<=238);assert.equal(label.h,54);
  assert.ok(capsuleLabel('Mathematical induction and its applications').lines.length<=2);
  const data={nodes:[{id:0,key:'test',name,role:'focus',depth:0}],edges:[]};
  assert.equal(layoutCapsules(data,300,300).nodes[0].name,name);
});

test('Edges terminate outside the pill rather than crossing its text',()=>{
  const n={x:200,y:100,w:180,h:40};
  const horizontal=capsuleBoundary(n,100,0,3),vertical=capsuleBoundary(n,0,-100,3);
  assert.ok(Math.abs(horizontal.x-293)<.001);assert.equal(horizontal.y,100);
  assert.equal(vertical.x,200);assert.ok(Math.abs(vertical.y-77)<.001);
  for(const [dx,dy]of [[1,1],[-2,1],[2,-1],[-1,-2]]){
    const p=capsuleBoundary(n,dx,dy),qx=Math.max(Math.abs(p.x-n.x)-(n.w-n.h)/2,0),qy=p.y-n.y;
    assert.ok(Math.abs(qx*qx+qy*qy-(n.h/2)**2)<.01);
  }
});

test('Dense capsule neighborhoods do not overlap and fit narrow and wide viewports',()=>{
  const nodes=Array.from({length:36},(_,id)=>({id,key:`node-${id}`,name:id%3===0?'知识点的前置条件与多步骤运算关系':`知识点 ${id}`,role:id===0?'focus':id%4===0?'topic':id%2?'successor':'prerequisite',depth:id===0?0:id<10?1:2}));
  const data={nodes,edges:nodes.slice(1).map(n=>({from:0,to:n.id,type:'PREREQUISITE'}))};
  for(const [width,height]of [[320,400],[900,620]]){
    const layout=layoutCapsules(data,width,height),fitted=capsuleFit(layout.nodes,width,height);
    assert.equal(layout.nodes.length,36);assert.equal(layout.edges.length,35);
    for(let i=0;i<layout.nodes.length;i++){
      const a=layout.nodes[i];
      assert.ok((a.x-a.w/2)*fitted.zoom+fitted.pan.x>=0);
      assert.ok((a.x+a.w/2)*fitted.zoom+fitted.pan.x<=width);
      assert.ok((a.y-a.h/2)*fitted.zoom+fitted.pan.y>=0);
      assert.ok((a.y+a.h/2)*fitted.zoom+fitted.pan.y<=height);
      for(let j=i+1;j<layout.nodes.length;j++){
        const b=layout.nodes[j],ox=(a.w+b.w)/2+60-Math.abs(a.x-b.x),oy=(a.h+b.h)/2+60-Math.abs(a.y-b.y);
        assert.ok(ox<=0||oy<=0,`overlap at ${width}: ${a.id} / ${b.id}`);
      }
    }
  }
});

test('Capsule helpers guard missing names, non-positive padding, duplicate edges, and RELATED labels',()=>{
  assert.deepEqual(capsuleLabel(undefined).lines,['']);
  assert.deepEqual(capsuleLabel(null,true).lines,['']);
  const n={x:200,y:100,w:180,h:40};
  const zero=capsuleBoundary(n,100,0,0);
  assert.deepEqual(capsuleBoundary(n,100,0,-25),zero);
  assert.deepEqual(capsuleBoundary(n,100,0,NaN),zero);
  const nodes=[{id:0,key:'k:0',role:'focus',depth:0},{id:1,key:'k:1',name:'相关点',role:'successor',depth:1}];
  const unique=layoutCapsules({nodes,edges:[{from:0,to:1,type:'RELATED'}]},400,300);
  const duped=layoutCapsules({nodes,edges:[{from:0,to:1,type:'RELATED'},{from:0,to:1,type:'RELATED'}]},400,300);
  assert.equal(duped.edges.length,1);
  assert.deepEqual(duped.nodes.map(x=>[x.x,x.y,x.w,x.h]),unique.nodes.map(x=>[x.x,x.y,x.w,x.h]));
  assert.equal(relationLabel('REFINES'),'属于主题');
  assert.equal(relationLabel('RELATED'),'相关概念');
  assert.equal(relationLabel('PREREQUISITE'),'先修关系');
});

test('Opening a dense graph preserves readable labels and centers the selected concept',()=>{
  const nodes=[{id:0,role:'focus',x:500,y:400,w:200,h:48},{id:1,x:1400,y:900,w:200,h:48}];
  const initial=capsuleInitialView(nodes,380,460),all=capsuleFit(nodes,380,460);
  assert.ok(initial.zoom>=.9);assert.ok(all.zoom<initial.zoom);
  assert.equal(nodes[0].x*initial.zoom+initial.pan.x,190);
  assert.ok(nodes[0].y*initial.zoom+initial.pan.y>60);
});
