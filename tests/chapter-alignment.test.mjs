import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import { alignChapters } from '../scripts/chapter-alignment.mjs';
import { hydrateCatalog, packCatalog, unifiedVolumes } from '../web/textbook-views.mjs';

const read=async file=>JSON.parse(await readFile(new URL('../dist/data/'+file+'.json',import.meta.url),'utf8'));
const book={textbook_id:'demo',subject:'mathematics',stage:'junior',grade:'grade7'};
const chapter=(n,parent=null)=>({textbook_id:'demo',chapter_id:'demo.'+n,order:n,level:parent?2:1,parent_id:parent});
const node=(key,name,o={})=>({key,name,subject:'mathematics',stage:'junior',node_kind:'knowledge_point',...o});
const nodes=[node('a','一元一次方程'),node('b','一次函数'),node('c','一元一次方程',{stage:'primary'}),
  node('d','一元一次方程',{node_kind:'topic'})];

test('chapter alignment preserves old edges and separates exact matches, inferred sections and front matter',()=>{
  const chapters=[chapter(1),chapter(2),chapter(3,'demo.2'),chapter(4)];
  const labels={'demo.1':{title:'一元一次方程'},'demo.2':{title:'一元一次方程'},'demo.3':{title:'练习'},'demo.4':{title:'前言'}};
  const teaches=[{from:'demo.1',to:'b',role:'primary'}];
  const {added,stats}=alignChapters({nodes,books:[book],chapters,teaches,labels});
  assert.deepEqual(added.map(e=>[e.from,e.to,e.review_status]),[
    ['demo.2','a','auto_matched'],['demo.3','a','candidate']
  ]);
  assert.equal(stats.existing,1);
  assert.equal(stats.unresolved,1);
  assert.equal(added[1].uncertain,true);
  assert.throws(()=>alignChapters({nodes,books:[book],chapters,teaches,labels,evidence:{'demo.2':[{key:'c',score:.97}]}}),/Invalid chapter evidence/);
});

test('a semantic suggestion cannot establish progress even with a high similarity score',()=>{
  const {added}=alignChapters({nodes,books:[book],chapters:[chapter(1)],teaches:[],labels:{'demo.1':{title:'初探'}},
    evidence:{'demo.1':[{key:'b',score:.98,method:'semantic'}]}});
  assert.equal(added[0].review_status,'candidate');
  assert.equal(added[0].uncertain,true);
});

test('all built directories use one chapter representation and all new links resolve to permitted knowledge points',async()=>{
  const {scopes,chapterAlignment:s}=await read('manifest');
  const {nodes:graph}=await read('graph');
  let chapters=0,edges=0;
  const ids=new Set();
  for(const {subject,stage} of scopes){
    const raw=await read('resources/'+subject+'/'+stage);
    for(const field of ['textbooks','chapters','sourceViews','chapterConcepts','catalogLabels'])assert.ok(!Object.hasOwn(raw,field),field);
    assert.ok(Array.isArray(raw.directories));
    const unpacked=hydrateCatalog(raw);
    const packed=packCatalog(unpacked);
    assert.equal(packed.directories.length,raw.directories.length);
    const dirs=new Map(packed.directories.map(d=>[d.book.textbook_id,d]));
    for(const dir of raw.directories){
      if(dir.book.subject!==subject||dir.book.stage!==stage)continue;
      const restored=dirs.get(dir.book.textbook_id);
      assert.equal(restored.chapters.length,dir.chapters.length);
      for(const [i,ch] of dir.chapters.entries()){
        const id=ch.chapter_id;
        assert.ok(!ids.has(id),id);ids.add(id);
        chapters++;
        assert.ok(Array.isArray(ch.teaches));
        assert.deepEqual(restored.chapters[i].teaches.map(h=>h.id),ch.teaches.map(h=>h.id),id);
        for(const link of ch.teaches.filter(h=>h.method?.startsWith('chapter-'))){
          edges++;
          const n=graph[link.id];
          assert.equal(n.node_kind,'knowledge_point',id);
          assert.equal(n.stage,stage,id);
          assert.ok(n.subject===subject || (subject==='arts' && ['primary','junior'].includes(stage) && ['music','fine-arts'].includes(n.subject)),id);
          assert.ok(link.reason && link.confidence>0 && link.confidence<=1,id);
          if(link.review_status==='auto_matched'){
            assert.equal(link.uncertain,false,id);
            assert.equal(link.role,'primary',id);
            assert.ok(link.confidence>=.85,id);
          }else{
            assert.equal(link.review_status,'candidate',id);
            assert.ok(link.uncertain,id);
          }
        }
      }
    }
    assert.equal(unifiedVolumes(raw).length,raw.volumes.length);
  }
  assert.equal(chapters,s.chapters);
  assert.equal(s.existing+s.automatic+s.candidate+s.lookup+s.unresolved,chapters);
  assert.equal(edges,s.edges);
});
