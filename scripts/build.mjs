import { readdir, readFile, writeFile, mkdir, cp, stat, rm } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { InvertedIndex } from '../web/core/bm25.mjs';
import {verifyPublicSite} from './verify-public-site.mjs';
import {packCatalog} from '../web/textbook-views.mjs';
import {alignChapters} from './chapter-alignment.mjs';
import {indexSourceViews} from './source-view-shards.mjs';
import {compileCatalogSupplements,compileExternalSupplements,compileRegionalSupplements,restoreCatalogLabels} from './catalog-supplements.mjs';
import {resolveVolumes} from './volume-index.mjs';
import {ensureVerifiedRelease} from './edugraph.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const { release, archive: pinnedArchive, archiveBytes: pinnedBytes, archiveSha256: pinnedDigest, sourceDir: source, sourceViewsDir: sourceFolder } = await ensureVerifiedRelease(root);
const out = path.join(root, 'dist');
const readJson = async p => JSON.parse(await readFile(p, 'utf8'));
const readLines = async p => (await readFile(p, 'utf8')).split(/\r?\n/).filter(Boolean).map(JSON.parse);
async function files(dir, name) {
  const result = [];
  for (const e of (await readdir(dir, { withFileTypes: true })).sort((a,b) => a.name.localeCompare(b.name))) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) result.push(...await files(p, name));
    else if (!name || e.name === name) result.push(p);
  }
  return result;
}
async function json(rel, data) {
  const p = path.join(out, rel);
  await mkdir(path.dirname(p), { recursive: true });
  await writeFile(p, JSON.stringify(data));
}
function pick(row, names) { return Object.fromEntries(names.filter(k => row[k] !== undefined).map(k => [k, row[k]])); }
const manifest = await readJson(path.join(source, 'manifest.json'));
const sourceIndex=await readJson(path.join(sourceFolder,'index.json'));
const [sourceBooks,sourceChapters,sourceTeaches,sourceLinks]=await Promise.all(['textbooks','chapters','teaches','source-links'].map(n=>readLines(path.join(sourceFolder,n+'.jsonl'))));
const nodes = (await Promise.all((await files(path.join(source, 'knowledge-points'), 'nodes.jsonl')).map(readLines))).flat();
const edges = (await Promise.all((await files(path.join(source, 'knowledge-points'), 'edges.jsonl')).map(readLines))).flat();
const byKey = new Map(nodes.map((n,i) => [n.key,i]));
if (byKey.size !== nodes.length) throw new Error('Duplicate concept keys');
for (const e of edges) if (!byKey.has(e.from) || !byKey.has(e.to)) throw new Error(`Dangling edge ${e.from} -> ${e.to}`);
if (nodes.length !== manifest.counts.nodes_total || edges.filter(e=>e.type==='PREREQUISITE').length !== manifest.counts.prerequisite_edges) throw new Error('Graph does not match release manifest');
const standards = await readLines(path.join(source, 'standards/nodes.jsonl'));
const standardIds = new Set(standards.map(s=>s.id));
const covers = await readLines(path.join(source, 'standards-alignment/covers.jsonl'));
const standardMap = new Map();
for (const c of covers) {
  if (!byKey.has(c.to) || !standardIds.has(c.from)) throw new Error('Dangling COVERS edge');
  if (!standardMap.has(c.to)) standardMap.set(c.to, []);
  standardMap.get(c.to).push(pick(c,['from','score','method','review_status']));
}
await rm(out, { recursive: true, force: true });
await mkdir(path.join(out,'downloads'),{recursive:true});

const coverCatalog=await readJson(path.join(root,'web/assets/covers/catalog.json'));
const supplement=await readJson(path.join(root,'catalog-supplements/china-textbook.json'));
const smarteduSupplement=await readJson(path.join(root,'catalog-supplements/smartedu-textbooks.json'));
const regionalSupplement=await readJson(path.join(root,'catalog-supplements/regional-textbooks.json'));
const labelAsset=await readJson(path.join(root,'web/assets/catalog-labels.json'));
const labels=labelAsset.chapters;
const extra=compileCatalogSupplements({supplement,sourceLinks,sourceChapters,covers:coverCatalog,existingLabels:labels});
const external=compileExternalSupplements(smarteduSupplement);
const regional=compileRegionalSupplements(regionalSupplement);
for(const [k,v] of external.provenance)extra.provenance.set(k,v);
for(const [k,v] of regional.provenance)extra.provenance.set(k,v);
const combinedSourceBooks=[...sourceBooks,...external.sourceBooks,...regional.sourceBooks];
const combinedSourceLinks=[...sourceLinks,...external.sourceLinks,...regional.sourceLinks];
// Keep the pinned release's checksums and counts separate from derived counts.
sourceIndex.releaseCounts=sourceIndex.counts;
sourceIndex.counts={...sourceIndex.releaseCounts,
  source_views:sourceIndex.releaseCounts.source_views+external.sourceLinks.length+regional.sourceLinks.length,
  chapters:sourceIndex.releaseCounts.chapters+extra.chapters.length+external.chapters.length+regional.chapters.length,
  with_catalog:sourceIndex.releaseCounts.with_catalog+extra.provenance.size-extra.additionalOutlines};
sourceIndex.supplement={revision:supplement.revision,books:extra.provenance.size-external.provenance.size-regional.provenance.size,chapters:extra.chapters.length,additionalOutlines:extra.additionalOutlines};
const smarteduByStandardYear=Object.create(null);
let smarteduWithIsbn=0;
for(const b of smarteduSupplement.books??[]){
  const yr=String(b.curriculum_standard_year??'unknown');
  smarteduByStandardYear[yr]=(smarteduByStandardYear[yr]??0)+1;
  if(b.isbn)smarteduWithIsbn++;
}
sourceIndex.externalSupplement={provider:smarteduSupplement.provider,books:external.provenance.size,chapters:external.chapters.length,withIsbn:smarteduWithIsbn,byStandardYear:smarteduByStandardYear};
const regionalByStandardYear=Object.create(null);
for(const b of regionalSupplement.books??[]){
  const yr=String(b.curriculum_standard_year??'unknown');
  regionalByStandardYear[yr]=(regionalByStandardYear[yr]??0)+1;
}
sourceIndex.regionalSupplement={provider:regionalSupplement.provider,books:regional.provenance.size,chapters:regional.chapters.length,byStandardYear:regionalByStandardYear};
console.log('Supplemental directories',sourceIndex.supplement,sourceIndex.externalSupplement,sourceIndex.regionalSupplement);
const publishedCovers=new Set(Object.values(coverCatalog.covers).map(c=>c.asset));
await cp(path.join(root,'web'), out, {recursive:true,filter:sourcePath=>{
  const relative=path.relative(path.join(root,'web'),sourcePath).split(path.sep).join('/');
  return !/^assets\/covers\/[^/]+\.(?:jpg|webp)$/.test(relative)||publishedCovers.has(relative);
}});
await cp(path.join(root,'LICENSE'),path.join(out,'LICENSE'));
await cp(path.join(root,'LICENSE-DATA'),path.join(out,'LICENSE-DATA'));
await writeFile(path.join(out,'.nojekyll'), '');
const allTextbooks=(await Promise.all((await files(path.join(source,'textbook-alignment'),'textbooks.jsonl')).map(readLines))).flat();
const resolved=resolveVolumes({textbooks:allTextbooks,sourceBooks:combinedSourceBooks,sourceLinks:combinedSourceLinks});
const restored=restoreCatalogLabels({records:supplement.restored_titles,revision:supplement.revision,
  sourceLinks:combinedSourceLinks,volumes:resolved.volumes,covers:coverCatalog,labels});
sourceIndex.restoredTitles={books:restored.books,chapters:restored.count};

const bookById=new Map([...allTextbooks,...resolved.sourceBooks].map(b=>[b.textbook_id,b]));
const sourceOwners=new Map(resolved.volumes.flatMap(v=>v.sourceIds.map(id=>[id,v])));
// Rebuild the cover lookup from the owning file. The original byTextbook
// entries predate the grade corrections and sometimes span several editions.
const filesByUrl=new Map(resolved.sourceLinks.map(l=>[l.source_url,l]));
const filesByBook=new Map(resolved.sourceLinks.map(l=>[l.source_textbook_id,l]));
coverCatalog.byTextbook={};
for(const [id,cover] of Object.entries(coverCatalog.covers)) {
  const sources=cover.books.map(b=>filesByBook.get(b.textbook_id)).filter(Boolean);
  // Some split PDFs point to a directory. Retain the source ID for part 1.
  const source=filesByUrl.get(cover.source) ?? (sources.length===1 ? sources[0] : null);
  const keys=new Set();
  if(source) {
    keys.add(source.source_textbook_id);
    keys.add(sourceOwners.get(source.source_id).bookId);
  }
  cover.books=[...keys].map(key=>{
    coverCatalog.byTextbook[key]??=id;
    return pick(bookById.get(key),['textbook_id','publisher','subject','stage','grade','volume','volume_label','edition']);
  });
}
await json('assets/covers/catalog.json',coverCatalog);

for(const [id,label] of Object.entries({...extra.labels,...external.labels,...regional.labels})){
  if(Object.hasOwn(labels,id))throw Error('Duplicate supplemental catalog label '+id);
  labels[id]=label;
}
for(const [id,title] of Object.entries(supplement.recovered_titles??{})){
  if(Object.hasOwn(labels,id)||!title?.trim())throw Error('Invalid recovered title '+id);
  labels[id]={title};
}
await json('assets/catalog-labels.json',labelAsset);

// Align once for all books, before projecting the forward and reverse indexes.
const loadRows=async (subdir,name)=>(await Promise.all((await files(path.join(source,subdir),name)).map(readLines))).flat();
const [canonicalChapters,canonicalTeaches,definitions]=await Promise.all([
  loadRows('textbook-alignment','chapters.jsonl'),loadRows('textbook-alignment','teaches.jsonl'),
  loadRows('keypoints','keypoints.jsonl')
]);
const sourceRows=sourceChapters.concat(extra.chapters,external.chapters,regional.chapters);
const allChapters=[...canonicalChapters,...sourceRows];
const chapterIdsInCatalog=new Set(allChapters.map(c=>c.chapter_id));
for(const id of Object.keys(supplement.recovered_titles??{})){
  if(!chapterIdsInCatalog.has(id))throw Error('Unknown chapter for restored title '+id);
}
const sourceIds=new Set(sourceRows.map(c=>c.chapter_id));
const owners=new Map(resolved.sourceLinks.map(l=>[l.source_textbook_id,sourceOwners.get(l.source_id).bookId]));
const bodies=new Map();
for(const k of definitions)bodies.set(k.kp_key,((bodies.get(k.kp_key)??'')+' '+(k.body??'')).slice(0,320));
const alignment=alignChapters({nodes,books:[...allTextbooks,...resolved.sourceBooks],
  chapters:allChapters,teaches:[...canonicalTeaches,...sourceTeaches],labels,owners,bodies,
  evidence:supplement.evidence});
const newByChapter=new Map();
const sourceEdges=[...sourceTeaches];
for(const edge of alignment.added){
  if(sourceIds.has(edge.from)){sourceEdges.push(edge);continue}
  if(!newByChapter.has(edge.from))newByChapter.set(edge.from,[]);
  newByChapter.get(edge.from).push(edge);
}
const sourceShards=indexSourceViews({nodes,textbooks:allTextbooks,sourceBooks:resolved.sourceBooks,
  sourceChapters:sourceRows,sourceTeaches:sourceEdges,sourceLinks:resolved.sourceLinks});
sourceIndex.counts.teaches=sourceEdges.length;
alignment.stats.canonicalEdges=alignment.added.length-(sourceEdges.length-sourceTeaches.length);
alignment.stats.sourceEdges=sourceEdges.length-sourceTeaches.length;
console.log('Chapter alignment',alignment.stats);
console.log('Textbook catalog',resolved.stats);
const nodeScopes=new Set(nodes.map(n=>`${n.subject}/${n.stage}`));
const scopes = [...new Set([...nodeScopes,...sourceShards.keys()])].sort();
const summary = [];
let exercisesTotal=0, keypointsTotal=0, chaptersTotal=0, textbooksTotal=0, teachesTotal=0;
for (const scope of scopes) {
  const textbookLines = async name => {
    try { return await readLines(path.join(source,'textbook-alignment',scope,`${name}.jsonl`)); }
    catch (error) {
      if (error.code === 'ENOENT' && (manifest.counts.textbook_partitions[scope] ?? 0) === 0) return [];
      throw error;
    }
  };
  const [keypoints,exercises,textbooks,chapters,teaches] = await Promise.all([
    nodeScopes.has(scope)?readLines(path.join(source,'keypoints',scope,'keypoints.jsonl')):[],
    nodeScopes.has(scope)?readLines(path.join(source,'exercises',scope,'exercises.jsonl')):[],
    textbookLines('textbooks'),
    textbookLines('chapters'),
    textbookLines('teaches'),
  ]);
  exercisesTotal+=exercises.length; keypointsTotal+=keypoints.length;
  chaptersTotal+=chapters.length; textbooksTotal+=textbooks.length; teachesTotal+=teaches.length;
  for(const c of chapters)for(const edge of newByChapter.get(c.chapter_id)??[])teaches.push(edge);
  const conceptData = Object.create(null);
  const entry = k => {
    if(!byKey.has(k)) throw new Error(`Unknown resource key ${k}`);
    return conceptData[byKey.get(k)] ??= { keypoints:[], exercises:[], standards:standardMap.get(k)??[], teaches:[], sourceTeaches:[] };
  };
  for (const n of nodes.filter(n=>`${n.subject}/${n.stage}`===scope)) entry(n.key);
  for (const k of keypoints) entry(k.kp_key).keypoints.push({...pick(k,['key','kind','title','body','derived_from','authored_by','review_status']),...(k.review_meta?.method?{review_method:k.review_meta.method}:{})});
  for (const e of exercises) for (const k of e.kp_keys??[]) entry(k).exercises.push({...pick(e,['key','kp_keys','question_kind','stem','choices','answer','explanation','difficulty','cognitive_level','license','authored_by','review_status']),...(e.review_meta?.method?{review_method:e.review_meta.method}:{})});
  const chapterIds = new Set(chapters.map(c=>c.chapter_id));
  for (const t of teaches) {
    if(!chapterIds.has(t.from)) throw new Error(`Unknown chapter ${t.from}`);
    entry(t.to).teaches.push({...pick(t,['from','role','confidence','method','review_status','standard_anchor','uncertain','reason']),...(t.review_meta?.method?{review_method:t.review_meta.method}:{})});
  }

  const chapterConcepts = Object.create(null);
  for (const t of teaches) (chapterConcepts[t.from]??=[]).push({id:byKey.get(t.to),role:t.role,...pick(t,['confidence','method','review_status','uncertain','reason'])});
  const sourceShard=sourceShards.get(scope),sourceViews=sourceShard?.views??[];
  const volumes=resolved.volumes.filter(v=>{
    const book=bookById.get(v.bookId);
    return book.subject+'/'+book.stage===scope;
  });
  for (const view of sourceViews) {
    const v=sourceOwners.get(view.source_id);
    view.volumeId=v.bookId;
    view.groupId=v.groupId;
    const recovery=restored.evidenceFor(view.textbook,view.chapters);
    if(recovery)view.textbook={...view.textbook,catalog_restore:recovery};
    if(extra.provenance.has(view.source_id)){
      view.catalog_supplement=extra.provenance.get(view.source_id);
      view.catalog_status='supplemented';
      view.textbook={...view.textbook,toc_completeness:'supplemented_outline'};
    }
  }
  const volumeGroups=volumes.filter(v=>v.preferred).length;
  for(const [key,mappings]of sourceShard?.conceptMappings??[])entry(key).sourceTeaches.push(...mappings);
  for(const book of textbooks){
    const recovery=restored.evidenceFor(book,chapters);
    if(recovery)book.catalog_restore=recovery;
  }
  const bookFields=['catalog_restore','textbook_id','publisher','series','variant','edition','grade','volume','volume_label','subject','stage','source','review_status','toc_completeness'];
  const catalogLabels=Object.fromEntries([...chapters,...sourceViews.flatMap(v=>v.chapters)]
    .filter(c=>labels[c.chapter_id]).map(c=>[c.chapter_id,labels[c.chapter_id]]));
  await json(`data/resources/${scope}.json`,packCatalog({concepts:conceptData,textbooks:textbooks.map(t=>pick(t,bookFields)),linkedTextbooks:(sourceShard?.linkedTextbooks??[]).map(t=>pick(t,bookFields)),chapters:chapters.map(c=>pick(c,['chapter_id','textbook_id','parent_id','level','order','page_start','uncertain'])),chapterConcepts,sourceViews,volumes,catalogLabels}));
  summary.push({subject:scope.split('/')[0],stage:scope.split('/')[1],concepts:nodes.filter(n=>`${n.subject}/${n.stage}`===scope&&n.node_kind!=='topic').length,keypoints:keypoints.length,exercises:exercises.length,textbooks:textbooks.length,volumeGroups,teaches:teaches.length,prerequisites:edges.filter(e=>e.type==='PREREQUISITE'&&(e.from.startsWith(scope.replace('/','.')+'.')||e.to.startsWith(scope.replace('/','.')+'.'))).length});
}
for (const [actual,k] of [[exercisesTotal,'exercises'],[keypointsTotal,'keypoints'],[chaptersTotal,'textbook_chapters'],[textbooksTotal,'textbooks'],[teachesTotal,'teaches_edges']]) if(actual!==manifest.counts[k]) throw new Error(`${k} count mismatch`);
if(restored.pending.size)throw Error('Missing restored textbooks '+[...restored.pending].join(', '));
const lightNodes=nodes.map(n=>pick(n,['key','name','subject','stage','node_kind','level_path','aliases','grade_band','summary','review_status']));
await json('data/graph.json',{nodes:lightNodes,edges:edges.map(e=>[byKey.get(e.from),byKey.get(e.to),e.type,e.confidence??1,e.review_status??null,e.rationale??null,e.source_signal??null])});
await json('data/standards.json',standards.map(s=>pick(s,['id','text','subject','standard_family','education_phase','school_stage','grade_band','applicable_stage','cognitive_level','alignable'])));
const index = new InvertedIndex();
for(const n of nodes) index.addDoc({key:n.key,name:n.name,aliases:n.aliases,levelPath:n.level_path});
await json('data/search.json', index.serialize());
const coverEntries=Object.values(coverCatalog.covers??{});
const coverStats={total:coverEntries.length,smartedu:coverEntries.filter(c=>/basic\.smartedu\.cn/.test(c.source??'')).length};
await json('data/manifest.json',{version:manifest.graph_version,publication_status:release.publicationStatus??manifest.publication_status,expansion_status:release.expansionStatus??manifest.expansion_status,counts:manifest.counts,review_status:manifest.review_status,sourceViews:sourceIndex,chapterAlignment:alignment.stats,volumeIndex:resolved.stats,coverStats,scopes:summary,defaultKey:nodes.find(n=>n.name==='分数'&&n.stage==='primary')?.key,generatedAt:new Date().toISOString()});
const archive = path.join(out,'downloads',`edugraph-v${manifest.graph_version}.tar.gz`);
await cp(pinnedArchive, archive);
await writeFile(`${archive}.sha256`,`${pinnedDigest}  ${path.basename(archive)}\n`);
await json('data/download.json',{file:`downloads/${path.basename(archive)}`,sha256:pinnedDigest,bytes:pinnedBytes.length});
await writeFile(path.join(out,'404.html'),await readFile(path.join(out,'index.html'),'utf8'));
console.log(JSON.stringify(await verifyPublicSite(out)));
console.log(JSON.stringify({version:manifest.graph_version,nodes:nodes.length,prerequisites:manifest.counts.prerequisite_edges,resourceShards:scopes.length,exercises:exercisesTotal,downloadBytes:(await stat(archive)).size,output:out},null,2));
