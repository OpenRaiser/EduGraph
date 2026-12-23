import {hydrateCatalog} from '../web/textbook-views.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import path from 'node:path';
import {ensureVerifiedRelease} from '../scripts/edugraph.mjs';
import {unifiedVolumes} from '../web/textbook-views.mjs';
import {createModel} from '../web/model.mjs';
import {resolveVolumes} from '../scripts/volume-index.mjs';
import {catalog, chapterCourse, restoreCourses, serializeCourses} from '../web/student-curriculum.mjs';

const read=async p=>JSON.parse(await readFile(new URL('../dist/data/'+p+'.json',import.meta.url),'utf8'));
const manifest=await read('manifest');
const shards=await Promise.all(manifest.scopes.map(s=>read('resources/'+s.subject+'/'+s.stage).then(hydrateCatalog)));
const books=shards.flatMap(s=>s.textbooks);
// A combined arts title can appear in the reverse music and art indexes.
// Count its owning directory once, and still check every source against the release.
const sources=shards.flatMap((shard,i)=>shard.sourceViews.filter(v=>
  v.textbook.subject===manifest.scopes[i].subject && v.textbook.stage===manifest.scopes[i].stage));
const rows=shards.flatMap(unifiedVolumes);
const byId=new Map(rows.map(v=>[v.book.textbook_id,v]));
const pathOf=s=>decodeURIComponent(s.source_url);
const {sourceViewsDir}=await ensureVerifiedRelease();
const lines=async name=>(await readFile(path.join(sourceViewsDir,name+'.jsonl'),'utf8'))
  .trim().split(/\r?\n/).map(JSON.parse);

test('high school module numbers are local to compulsory and selective series',()=>{
  const source={textbook_id:'src',subject:'biology',stage:'senior',publisher:'人民教育出版社',volume:'sm1'};
  const match=(volume,volume_label)=>resolveVolumes({
    textbooks:[{...source,textbook_id:'book',volume,volume_label}],
    sourceBooks:[source],
    sourceLinks:[{source_id:'file',source_textbook_id:'src',existing_textbook_ids:['book']}],
  }).sourceLinks[0].existing_textbook_ids;
  assert.deepEqual(match('vol3','选择性必修1 稳态与调节'),['book']);
  assert.deepEqual(match('vol1','必修1 分子与细胞'),[]);
  assert.deepEqual(match('vol4','选择性必修2 生物与环境'),[]);
  assert.deepEqual(match('m1','必修 第一册'),[]);
});

test('all canonical IDs and original files survive once, with a single default per edition group', async()=>{
  const original=await lines('source-links');
  const external=JSON.parse(await readFile(new URL('../catalog-supplements/smartedu-textbooks.json',import.meta.url),'utf8')).books;
  const regional=JSON.parse(await readFile(new URL('../catalog-supplements/regional-textbooks.json',import.meta.url),'utf8')).books;
  const expectedIds=[...original.map(s=>s.source_id),...external.map(b=>b.source_id),...regional.map(b=>b.source_id)].sort();
  assert.equal(books.length,manifest.counts.textbooks);
  assert.deepEqual(sources.map(s=>s.source_id).sort(),expectedIds);
  assert.ok(books.every(b=>byId.has(b.textbook_id)));
  assert.equal(byId.size,rows.length);
  assert.equal(rows.length,manifest.volumeIndex.volumes);
  assert.deepEqual(rows.flatMap(r=>r.sources.map(s=>s.source_id)).sort(),expectedIds);
  assert.equal(new Set(rows.map(r=>r.groupId)).size,manifest.volumeIndex.groups);
  for(const r of rows){
    const latest=byId.get(r.groupId);
    assert.ok(latest?.preferred);
    assert.equal(r.preferred,r===latest);
    if(/^\d{4}$/.test(r.book.edition))assert.ok(+latest.book.edition>=+r.book.edition);
    for(const s of r.sources){
      assert.equal(s.volumeId,r.book.textbook_id);
      assert.equal(s.groupId,r.groupId);
      assert.equal(s.textbook.subject,r.book.subject);
      assert.equal(s.textbook.stage,r.book.stage);
      if(s.textbook.grade && r.book.grade)assert.equal(s.textbook.grade,r.book.grade);
      if(s.textbook.edition && r.book.edition)assert.equal(s.textbook.edition,r.book.edition);
      assert.deepEqual(s.existing_textbook_ids,r.canonical?[s.volumeId]:[]);
    }
  }
  const urls=new Map(sources.map(s=>[pathOf(s),s.volumeId]));
  const merged=sources.filter(s=>pathOf(s).endsWith('_merge_folder') &&
    urls.has(pathOf(s).replace('/tree/','/blob/').replace(/_merge_folder$/,'')));
  assert.equal(merged.length,26);
  for(const s of merged)assert.equal(s.volumeId,urls.get(pathOf(s).replace('/tree/','/blob/').replace(/_merge_folder$/,'')));
});

test('printed grades, different English series and human geography take precedence over legacy suggestions',async()=>{
  const old=new Map((await lines('textbooks')).map(b=>[b.textbook_id,b]));
  const changes={};
  for(const s of sources){
    const b=s.textbook,path=pathOf(s);
    const prev=old.get(b.textbook_id);
    if(prev && b.grade!==prev.grade){
      changes[b.subject]=(changes[b.subject]??0)+1;
      const grade='一二三四五六七八九'[Number(b.grade.slice(5))-1];
      assert.ok(path.split('/').at(-1).includes(grade+'年级'));
    }
    if(/小学\/英语\/(北京版|清华大学版)/.test(path))assert.ok(byId.get(s.volumeId).canonical);
    if(/小学\/英语\/.+EEC/.test(path))assert.match(s.volumeId,/jiaoke-eec/);
    if(/小学\/英语\/.+龚亚夫/.test(path))assert.match(byId.get(s.volumeId).book.variant,/龚亚夫/);
    if(/小学\/英语\/粤教粤人版/.test(path))assert.match(s.volumeId,/^yuejiao-yueren-/);
    if(path.includes('/人文地理/'))assert.equal(s.volumeId,b.textbook_id);
  }
  assert.deepEqual(changes,{english:80,chinese:32});
});

test('one known identical outline is collapsed, other editions and supplemental material stay separate',()=>{
  const b=byId.get('beijing-ctfd7fabc5.mathematics.primary.g2-vol2');
  assert.equal(b.chapters.length,11);
  assert.equal(b.sources.length,1);
  assert.equal(b.alternatives.length,0);
  const latest='renjiao-2024.mathematics.junior.g7-vol1';
  for(const id of ['renjiao-2022.mathematics.junior.g7-vol1','renjiao-2013.mathematics.junior.g7-vol1','renjiao-ct20c5dfd0.mathematics.junior.g7-vol1']){
    assert.equal(byId.get(id).groupId,latest);
    assert.equal(byId.get(id).preferred,false);
    assert.ok(byId.get(id).chapters.every(ch=>ch.textbook_id===id));
  }
  const calculus=rows.filter(r=>r.sources.some(s=>pathOf(s).includes('/同济大学高等数学第')));
  assert.equal(calculus.length,8);
  assert.equal(calculus.filter(v=>v.preferred).length,4);
  for(const r of calculus){
    const latest=byId.get(r.groupId).book;
    assert.equal(latest.edition,'第七版');
    assert.equal(latest.volume,r.book.volume);
    assert.equal(/习题/.test(latest.volume_label),/习题/.test(r.book.volume_label));
  }
});

test('chapter-only choices and previous source IDs round-trip without inventing concept progress',async()=>{
  const model=createModel(await read('graph'));
  for(const subject of ['physical-education','mathematics']){
    const books=catalog(await read('resources/'+subject+'/primary'),model);
    const restore=c=>restoreCourses([subject],{[subject]:books},'grade2',
      {courses:serializeCourses({[subject]:c})},model)[subject];
    const b=subject==='mathematics'?books.find(v=>v.aliases.length && v.points.some(p=>p.unit===1 && p.primary))
      :books.find(v=>v.chapters.length);
    assert.ok(b?.chapters.length);
    const selected=chapterCourse(b,b.chapters[0].id);
    assert.equal(selected.key,null);
    assert.deepEqual(restore(selected),selected);
    if(b.aliases.length){
      const legacy=restore({mode:'manual',textbookId:b.aliases[0],key:null});
      assert.equal(legacy.textbookId,b.textbook_id);
      assert.equal(legacy.key,null);
      assert.deepEqual(restore(legacy),legacy);
    }
  }
});
