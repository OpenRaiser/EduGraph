import {hydrateCatalog} from '../web/textbook-views.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {compileCatalogSupplements,restoreCatalogLabels} from '../scripts/catalog-supplements.mjs';
import {indexSourceViews} from '../scripts/source-view-shards.mjs';
import {unifiedVolumes} from '../web/textbook-views.mjs';
import {shelfEntries,shelfDialogHtml} from '../web/overview.mjs';
import {catalog,chapterCourse} from '../web/student-curriculum.mjs';

const revision='1'.repeat(40);
const base='https://github.com/TapXWorld/ChinaTextbook/blob/'+revision+'/';
const url=base+'music/one.pdf';
const link={source_id:'first',source_textbook_id:'one',source_url:url,source_revision:revision,
  existing_textbook_ids:[],chapters:0,teaches:0};
const record={source_id:'first',textbook_id:'one',source_url:url,method:'printed-toc',pdf_pages:[4,5],
  items:[{title:'第一单元'},{title:'小小音乐家',level:2,page_start:6},{title:'第二单元',page_start:13},
    {title:'大海',level:2},{title:'旋律',level:3},{title:'渔歌',level:2}]};
const compile=(book,options={})=>compileCatalogSupplements({
  supplement:{revision,books:[book]},sourceLinks:[link],sourceChapters:[],...options});

test('supplement preserves chapter order and printed pages independently of its PDF evidence',()=>{
  const extra=compile(record);
  const [a,b,c,d,e,f]=extra.chapters;
  assert.deepEqual(extra.chapters.map(ch=>[ch.parent_id,ch.order,ch.page_start]),[
    [null,1,null],[a.chapter_id,1,6],[null,2,13],[c.chapter_id,1,null],[d.chapter_id,1,null],[c.chapter_id,2,null]
  ]);
  assert.equal(extra.labels[b.chapter_id].title,'小小音乐家');
  assert.equal(new Set(extra.chapters.map(ch=>ch.chapter_id)).size,extra.chapters.length);
  assert.deepEqual(extra.chapters,compile(record).chapters);
  assert.equal(e.level,3);
  assert.equal(f.level,2);
  assert.ok(extra.chapters.every(ch=>ch.uncertain && !('title' in ch) && ch.textbook_id==='one'));
  assert.deepEqual(extra.provenance.get('first'),{source_url:url,method:'printed-toc',pdf_pages:[4,5]});
});

test('reject cross-edition and duplicate additions, hierarchy gaps, invalid evidence and malformed titles',()=>{
  for(const changes of [
    {source_id:'missing'},{textbook_id:'two'},{source_url:base+'music/two.pdf'},
    {source_url:url.replace(revision,'2'.repeat(40))},{source_url:url.replace('github.com','invalid.example')},
    {crosscheck_url:'https://invalid.example'},
    {method:'guess'},{pdf_pages:[-1]},{pdf_pages:[]},{items:[]},{items:[{title:' '}]},
    {items:[{level:2,title:'orphan'}]},{items:[{title:'test',page_start:0}]}
  ])assert.throws(()=>compile({...record,...changes}));
  assert.throws(()=>compile(record,{sourceChapters:[{textbook_id:'one'}]}));
  assert.throws(()=>compile(record,{supplement:{revision,books:[record,record]}}));
  assert.throws(()=>compile(record,{sourceLinks:[{...link,teaches:1}]}));
  assert.equal(compile({...record,method:'pdf-bookmarks',pdf_pages:[]}).chapters.length,record.items.length);
});

test('a folder link requires a volume-specific split file and does not accept other grades',()=>{
  const tree=(base+'music').replace('/blob/','/tree/');
  const cover=url+'.1';
  const options={sourceLinks:[{...link,source_url:tree}],covers:{byTextbook:{one:'c'},covers:{c:{source:cover}}}};
  const raw=cover.replace('github.com','raw.githubusercontent.com').replace('/blob/','/');
  assert.equal(compile({...record,source_url:raw},options).provenance.get('first').source_url,cover);
  assert.throws(()=>compile({...record,source_url:base+'music/two.pdf.1'},options));
  const merge={sourceLinks:[{...link,source_url:tree+'/one.pdf_merge_folder'}]};
  const part=base+'music/one.pdf_merge_folder/one.pdf.1';
  assert.equal(compile({...record,source_url:part},merge).provenance.get('first').source_url,part);
});

test('a separate printed outline preserves unlabelled rows without replacing them or their IDs',()=>{
  const stub={textbook_id:'one',chapter_id:'one.legacy',uncertain:true};
  const opts={sourceLinks:[{...link,chapters:1}],sourceChapters:[stub]};
  const book={...record,prior_chapter_ids:['one.legacy']};
  assert.throws(()=>compile(record,opts));
  assert.throws(()=>compile(book,{...opts,existingLabels:{'one.legacy':{title:'旧版'}}}));
  assert.throws(()=>compile(book,{...opts,sourceChapters:[{...stub,page_start:1}]}));
  const extra=compile(book,opts);
  const source={source_id:'first',textbook:{textbook_id:'one'},chapters:[stub,...extra.chapters],
    catalog_supplement:extra.provenance.get('first')};
  const [v]=unifiedVolumes({sourceViews:[source],catalogLabels:extra.labels,
    volumes:[{bookId:'one',sourceIds:['first']}]});
  assert.deepEqual(v.chapters,extra.chapters);
  assert.deepEqual(v.alternatives[0].chapters,[stub]);
  assert.equal(v.alternatives[0].source.catalog_supplement,undefined);
  assert.equal(extra.additionalOutlines,1);
});

test('restoring legacy titles requires the exact source owner and complete ID set',()=>{
  const labels={};
  const restored={textbook_id:'legacy',source_id:'first',source_url:url,
    items:[{chapter_id:'legacy.u1',title:'开源硬件',pdf_page:5}]};
  const opts={records:[restored],revision,sourceLinks:[link],volumes:[{bookId:'legacy',sourceIds:['first']}],labels};
  assert.throws(()=>restoreCatalogLabels({...opts,volumes:[]}));
  const result=restoreCatalogLabels(opts);
  assert.throws(()=>restoreCatalogLabels(opts));
  assert.throws(()=>result.evidenceFor(restored,[]));
  const evidence=result.evidenceFor(restored,[{textbook_id:'legacy',chapter_id:'legacy.u1'}]);
  assert.equal(result.pending.size,0);
  assert.deepEqual(evidence.pdf_pages,[5]);
  assert.deepEqual(labels,{'legacy.u1':{title:'开源硬件'}});
  const partial=restoreCatalogLabels({...opts,labels:{},records:[{...restored,chapter_count:2}]});
  assert.throws(()=>partial.evidenceFor(restored,[{textbook_id:'legacy',chapter_id:'legacy.u1'}]));
  const rows=['legacy.u1','legacy.u2'].map(chapter_id=>({chapter_id,textbook_id:'legacy'}));
  assert.equal(partial.evidenceFor(restored,rows).restored_count,1);
});

test('bookcase and student records share the recovered outline without introducing concept progress',()=>{
  const {chapters,labels,provenance}=compile(record);
  const book={subject:'music',stage:'primary',textbook_id:'one',grade:'grade1',volume:'vol1',publisher:'人民教育出版社'};
  const scope=indexSourceViews({nodes:[],textbooks:[],sourceBooks:[book],sourceChapters:chapters,
    sourceLinks:[link],sourceTeaches:[]}).get('music/primary');
  const view=scope.views[0];
  view.catalog_supplement=provenance.get(view.source_id);
  assert.equal(scope.conceptMappings.size,0);
  assert.deepEqual(view.teaches,[]);
  const shard={sourceViews:scope.views,volumes:[{bookId:'one',preferred:true,groupId:'one',sourceIds:['first']}],
    catalogLabels:labels,textbooks:[],chapters:[]};
  const [card]=shelfEntries(unifiedVolumes(shard),'music','primary',null);
  const html=shelfDialogHtml(card,{chapters:labels},[]);
  assert.match(html,/原书目录补录 · PDF 第 4–5 页/);
  assert.match(html,/小小音乐家/);
  assert.match(html,/P\.6/);
  assert.doesNotMatch(html,/P\.4|P\.5|data-ov-concept/);
  const [volume]=catalog(shard,{nodes:[]});
  assert.deepEqual(volume.points,[]);
  const course=chapterCourse(volume,chapters[1].chapter_id);
  assert.match(course.label,/小小音乐家.*PDF 第 4–5 页/);
  assert.equal(course.key,null);
  assert.equal(course.chapterId,chapters[1].chapter_id);
});

test('all published volumes have chapter rows and new outlines keep their own evidence with traceable alignment edges',async()=>{
  const read=async path=>JSON.parse(await readFile(new URL('../dist/data/'+path+'.json',import.meta.url),'utf8'));
  const {scopes,volumeIndex,sourceViews,chapterAlignment}=await read('manifest');
  const editions=new Set(),supplemented=new Set(),titles=new Set();
  for(const scope of scopes){
    const shard=hydrateCatalog(await read('resources/'+scope.subject+'/'+scope.stage));
    for(const record of unifiedVolumes(shard)){
      const id=record.book.textbook_id;
      assert.ok(!editions.has(id) && record.chapters.length>0,id);
      editions.add(id);
      for(const view of record.sources){
        if(!view.catalog_supplement)continue;
        assert.ok(!supplemented.has(view.source_id));
        supplemented.add(view.source_id);
        assert.equal(view.catalog_status,'supplemented');
        assert.ok(view.chapters.length>0);
        for(const t of view.teaches){
          assert.match(t.method,/^chapter-/);
          assert.ok(view.chapterConcepts[t.from].length>0);
        }
        let page=0;
        for(const ch of view.chapters){
          if(view.catalog_supplement.prior_chapter_ids?.includes(ch.chapter_id))continue;
          assert.equal(ch.textbook_id,view.textbook.textbook_id);
          assert.ok(!titles.has(ch.chapter_id) && ch.uncertain);
          titles.add(ch.chapter_id);
          const title=shard.catalogLabels[ch.chapter_id]?.title;
          assert.ok(title?.trim() && !/�|待补录|^目录\s*\d+$/.test(title),ch.chapter_id);
          if(ch.page_start!==null){
            assert.ok(ch.page_start>=page,ch.chapter_id);
            page=ch.page_start;
          }
        }
      }
    }
  }
  assert.equal(editions.size,volumeIndex.volumes);
  const extBooks=sourceViews.externalSupplement?.books??0;
  const extChapters=sourceViews.externalSupplement?.chapters??0;
  const regBooks=sourceViews.regionalSupplement?.books??0;
  const regChapters=sourceViews.regionalSupplement?.chapters??0;
  assert.equal(supplemented.size,sourceViews.supplement.books+extBooks+regBooks);
  assert.equal(titles.size,sourceViews.supplement.chapters+extChapters+regChapters);
  assert.equal(sourceViews.counts.source_views,sourceViews.releaseCounts.source_views+extBooks+regBooks);
  assert.equal(sourceViews.counts.teaches,sourceViews.releaseCounts.teaches+chapterAlignment.sourceEdges);
  assert.equal(sourceViews.counts.with_catalog,sourceViews.releaseCounts.with_catalog+supplemented.size-sourceViews.supplement.additionalOutlines);
  assert.equal(sourceViews.counts.chapters,sourceViews.releaseCounts.chapters+titles.size);

  // Verify all 26 Shanghai Music Press (沪音版) compulsory-ed & senior-high volumes
  const covers=await read('../assets/covers/catalog');
  for(const [stage,expectedCount] of [['primary',7],['junior',7],['senior',12]]){
    const shard=hydrateCatalog(await read('resources/music/'+stage));
    const huyin=unifiedVolumes(shard).filter(v=>v.book.publisher==='上海音乐出版社');
    assert.equal(huyin.length,expectedCount,'Expected '+expectedCount+' Shanghai Music Press volumes in music/'+stage);
    for(const v of huyin){
      assert.ok(v.chapters.length>0,v.book.textbook_id);
      assert.ok(covers.byTextbook[v.book.textbook_id],v.book.textbook_id+' missing cover');
      assert.ok(Object.keys(v.chapterConcepts).length>0,v.book.textbook_id+' missing concept alignments');
    }
  }
});
