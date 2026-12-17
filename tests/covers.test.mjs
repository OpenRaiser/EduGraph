import {hydrateCatalog} from '../web/textbook-views.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {resolveCover,chapterCoverMeta,renderChapterCover} from '../web/covers.mjs';
const read=async p=>hydrateCatalog(JSON.parse(await readFile(new URL('../dist/'+p,import.meta.url),'utf8')));
const catalog=await read('assets/covers/catalog.json'),manifest=await read('data/manifest.json');
const books=(await Promise.all(manifest.scopes.map(s=>read(`data/resources/${s.subject}/${s.stage}.json`)))).flatMap(s=>[...s.textbooks,...(s.sourceViews??[]).map(v=>v.textbook).filter(Boolean)]);
const byId=new Map(books.map(b=>[b.textbook_id,b]));
test('Cover associations resolve to real textbook volumes without crossing subject, publisher or volume',()=>{
 assert.ok(Object.keys(catalog.covers).length>0);
 for(const [bookId,coverId]of Object.entries(catalog.byTextbook)){
  assert.ok(byId.has(bookId));const resolved=resolveCover(byId.get(bookId),catalog);
  assert.equal(resolved,catalog.covers[coverId]);assert.equal(resolved.editionVerified,false);
 }
 const upper=books.find(b=>b.textbook_id==='renjiao-2022.mathematics.primary.g3-vol1');
 const lower=books.find(b=>b.textbook_id==='renjiao-2022.mathematics.primary.g3-vol2');
 assert.ok(resolveCover(upper,catalog));assert.ok(resolveCover(lower,catalog));
 assert.notEqual(resolveCover(upper,catalog).asset,resolveCover(lower,catalog).asset);
 assert.equal(resolveCover({...upper,volume:'vol2'},catalog),null);
 assert.equal(resolveCover({...upper,publisher:'Unknown publisher'},catalog),null);
 assert.equal(resolveCover({...upper,textbook_id:'unmatched-volume'},catalog),null);
});
test('README concept examples point to real graph nodes',async()=>{
 const graph=await read('data/graph.json'),keys=new Set(graph.nodes.map(n=>n.key));
 const readme=await readFile(new URL('../README.md',import.meta.url),'utf8');
 for(const [,key]of readme.matchAll(/#\/concept\/([^\s)"<>]+)/g))assert.ok(keys.has(decodeURIComponent(key)),'Unknown README concept: '+key);
});
test('Chapter cover generator produces honest, deterministic editorial covers without null leakage',()=>{
 const book={textbook_id:'renjiao-2022.mathematics.primary.g3-vol1',subject:'mathematics',stage:'primary'};
 const ch7={chapter_id:'renjiao-2022.mathematics.primary.g3-vol1.c7',level:1,order:7,orderPath:[7]};
 const ch8={chapter_id:'renjiao-2022.mathematics.primary.g3-vol1.c8',level:1,order:8,orderPath:[8],page_start:89,uncertain:true};
 const ch9={chapter_id:'renjiao-2022.mathematics.primary.g3-vol1.c9',level:1,order:9,orderPath:[9]};
 const m7=chapterCoverMeta(ch7,book,[{key:'k.len',name:'长度、面积与周长',role:'primary'}]);
 const m8=chapterCoverMeta(ch8,book,[{key:'k.frac',name:'分数',role:'primary'},{key:'k.unit',name:'分数单位',role:'mentioned'}],{currentKey:'k.frac'});
 const m9=chapterCoverMeta(ch9,book,[{key:'k.cls',name:'分类',role:'primary'}]);
 assert.equal(m8.code,'08');assert.equal(m8.isCurrent,true);assert.equal(m8.headline,'分数');assert.equal(m8.pageLabel,'p.89');assert.equal(m8.uncertain,true);
 assert.equal(new Set([m7.plate,m8.plate,m9.plate]).size,3);
 const full=renderChapterCover(m8);
 const mini=renderChapterCover(m8,{compact:true});
 assert.match(full,/chapter-cover current/);assert.match(full,/p\.89/);assert.match(full,/2 个概念/);assert.match(mini,/chapter-cover compact current/);
 assert.doesNotMatch(full+mini,/null|undefined/);
 const nested=chapterCoverMeta({chapter_id:'sub',level:2,order:3,orderPath:[2,3]},book,[]);
 assert.equal(nested.code,'2.3');assert.equal(nested.miniCode,'03');assert.equal(nested.hasConcepts,false);
 const emptyMeta=chapterCoverMeta(null,null,null,null);
 assert.equal(emptyMeta.code,'—');assert.equal(emptyMeta.hasConcepts,false);
 assert.doesNotMatch(renderChapterCover(emptyMeta,null),/null|undefined/);
});
