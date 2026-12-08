import test from 'node:test';
import assert from 'node:assert/strict';
import {chapterLabel,chapterPresentation,catalogOutline} from '../web/textbook-views.mjs';

const chapter=(id,order,parent_id=null,extra={})=>({chapter_id:id,textbook_id:'book',order,parent_id,level:parent_id?2:1,...extra});
const selected=(chapters,chapterConcepts={})=>({book:{textbook_id:'book'},chapters,chapterConcepts});

test('Catalog labels retain actual titles and numbers without reinterpreting ordering ids',()=>{
  assert.equal(chapterLabel({display_title:'第十六章 二次根式',display_number:'第十六章',order:1}),'第十六章 二次根式');
  assert.equal(chapterLabel({display_title:'第 十 六 章 二次根式',display_number:'第十六章',order:1}),'第 十 六 章 二次根式');
  assert.equal(chapterLabel({display_title:'二次根式',display_number:'第十六章',order:1}),'第十六章 二次根式');
  assert.equal(chapterLabel({title:'16.1 二次根式',order:2}),'16.1 二次根式');
  assert.equal(chapterLabel({chapter_id:'renjiao-ct0001.math.c001',order:8,level:1}),'章节');
  assert.equal(chapterLabel({chapter_id:'renjiao-2013.math.c16',order:1,level:2}),'节');
  assert.equal(chapterLabel({order:21,level:3}),'小节');
  assert.equal(chapterLabel({}),'目录条目');
});

test('Catalog presentation distinguishes original titles from associated knowledge summaries',()=>{
  const names=['函数','常量与变量','函数图象'],nameOf=id=>names[id];
  const record={chapter_id:'book.c19',order:19,level:1,directConcepts:[{id:0},{id:1},{id:0}],concepts:[{id:2}]};
  const before=JSON.stringify(record);
  assert.deepEqual(chapterPresentation(record,nameOf),{title:'关联内容：函数、常量与变量',kind:'章',inferred:true});
  assert.deepEqual(chapterPresentation({...record,title:'第十九章 一次函数'},nameOf),{title:'第十九章 一次函数',kind:'章',inferred:false});
  assert.deepEqual(chapterPresentation({...record,display_number:'19.1',level:2},nameOf),{title:'19.1',kind:'节',inferred:false});
  assert.equal(JSON.stringify(record),before);
});

test('Catalog summaries use unique valid names and never expose IDs or invent numbering',()=>{
  const nameOf=id=>({0:'函数',1:' 常量 ',2:'变量',3:'函数',4:'  ',5:undefined})[id];
  const record={order:21,chapter_id:'book.c19.s1.ss1',level:3,directConcepts:[{id:5}],concepts:[0,1,2,3,4,5].map(id=>({id}))};
  assert.deepEqual(chapterPresentation(record,nameOf),{title:'关联内容：函数、常量等',kind:'小节',inferred:true});
  assert.deepEqual(chapterPresentation({level:1,order:19}),{title:'章节内容',kind:'章',inferred:true});
  assert.deepEqual(chapterPresentation({level:2,directConcepts:[{id:29}]},id=>id),{title:'节内容',kind:'节',inferred:true});
  assert.deepEqual(chapterPresentation(null),{title:'目录条目内容',kind:'目录条目',inferred:true});
});

test('Parent chapter aggregates and deduplicates its own and descendant Concept mappings',()=>{
  const input=selected([chapter('c',1),chapter('s1',2,'c'),chapter('s2',3,'c')],{
    c:[{id:5,role:'mentioned'}],s1:[{id:5,role:'primary'},{id:6,role:'review'}],s2:[{id:5,role:'review'},{id:7,role:'primary'}]
  });
  const before=JSON.stringify(input),outline=catalogOutline(input,7),root=outline.roots[0];
  assert.equal(root.directConcepts.length,1);assert.equal(root.concepts.length,3);
  assert.equal(root.containsCurrent,true);assert.equal(root.directCurrent,false);
  assert.deepEqual(root.concepts.find(c=>c.id===5).chapterIds,['c','s1','s2']);
  assert.equal(root.concepts.find(c=>c.id===5).role,'primary');
  assert.deepEqual(outline.nodes.map(c=>c.chapter_id),['c','s1','s2']);
  assert.deepEqual([...outline.currentIds],['s2']);
  assert.equal(JSON.stringify(input),before);
});

test('Context includes every current root and each adjacent root without losing the full outline',()=>{
  const rows=[];for(let i=1;i<=7;i++){rows.push(chapter(`r${i}`,i*10));rows.push(chapter(`s${i}`,i*10+1,`r${i}`));}
  const input=selected(rows,{s2:[{id:1,role:'primary'}],s6:[{id:1,role:'review'}]});
  const outline=catalogOutline(input,1);
  assert.deepEqual([...outline.contextIds],['r1','r2','r3','r5','r6','r7']);
  assert.deepEqual([...outline.currentIds],['s2','s6']);
  assert.ok(outline.openIds.has('s2')&&outline.openIds.has('r2')&&outline.openIds.has('r1')&&outline.openIds.has('r7'));
  assert.equal(outline.total,14);assert.equal(outline.roots.length,7);
});

test('Context opens previous and next sections along the selected chapter path',()=>{
  const outline=catalogOutline(selected([chapter('root',1),chapter('a',2,'root'),chapter('b',3,'root'),chapter('c',4,'root'),chapter('d',5,'root')],{b:[{id:2}]}),2);
  assert.deepEqual([...outline.openIds],['b','a','c','root']);
  assert.ok(!outline.openIds.has('d'));
});

test('Catalogs preserve unmapped chapters and cannot mix another book or source into aggregates',()=>{
  const input=selected([chapter('one',1),chapter('empty',2),chapter('foreign',3,null,{textbook_id:'other'})],{foreign:[{id:1}],one:[{id:2}]});
  const outline=catalogOutline(input,1);
  assert.equal(outline.total,2);assert.equal(outline.currentIds.size,0);assert.equal(outline.openIds.size,0);
  assert.equal(outline.nodes.find(c=>c.chapter_id==='empty').concepts.length,0);
  assert.deepEqual([...outline.contextIds],['one','empty']);
  const other=catalogOutline({...input,source:{source_id:'source-b'},chapterConcepts:{empty:[{id:3}]}},3);
  assert.deepEqual(other.nodes.find(c=>c.chapter_id==='one').concepts,[]);
  assert.deepEqual([...other.currentIds],['empty']);
});

test('Orphans and cycles stay visible once, duplicate chapters are deduplicated, and inputs can be empty',()=>{
  const rows=[chapter('a',1,'b'),chapter('b',2,'a'),chapter('orphan',3,'missing'),chapter('child',4,'a'),chapter('child',4,'a')];
  const outline=catalogOutline(selected(rows,{child:[{id:4},{id:4},{id:null}]}),4);
  assert.equal(outline.total,4);assert.equal(new Set(outline.nodes.map(n=>n.chapter_id)).size,4);
  assert.equal(outline.nodes.find(n=>n.chapter_id==='a').concepts.length,1);
  assert.equal(catalogOutline(null,4).total,0);assert.equal(catalogOutline({},4).total,0);
});
