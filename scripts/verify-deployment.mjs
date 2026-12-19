import {hydrateCatalog} from '../web/textbook-views.mjs';
import assert from 'node:assert/strict';
import {readFile,appendFile} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {setTimeout as delay} from 'node:timers/promises';
import {createModel,findNodes,SUBJECTS} from '../web/model.mjs';

const base='https://openraiser.github.io/EduGraph/';
const checks=[];
async function get(resource){
  let last;
  for(let attempt=0;attempt<3;attempt++){
    try{
      const response=await fetch(new URL(resource,base),{signal:AbortSignal.timeout(30000)});
      assert.equal(response.status,200,`${resource||'index.html'}: HTTP ${response.status}`);
      const data=Buffer.from(await response.arrayBuffer());
      assert.ok(data.length>0,`${resource} must not be empty`);
      checks.push({path:resource||'index.html',status:response.status,bytes:data.length});
      return data;
    }catch(error){last=error;if(attempt<2)await delay(5000);}
  }
  throw new Error(`Public resource unavailable: ${resource}: ${last.message}`);
}
const json=async resource=>hydrateCatalog(JSON.parse((await get(resource)).toString('utf8')));
const html=(await get('')).toString('utf8');assert.match(html,/EduGraph/);assert.match(html,/learning\.css/);assert.match(html,/id="hero-network"/);
const manifest=await json('data/manifest.json');
const configured=JSON.parse(await readFile(new URL('../data/release.json',import.meta.url),'utf8'));
assert.equal(manifest.version,configured.version,'The site is serving an older data release');
assert.match(configured.version,/^\d+\.\d+\.\d+$/);
const sourceArchive=fileURLToPath(new URL(`../data/edugraph-v${configured.version}.tar.gz`,import.meta.url));
const readSource=resource=>execFileSync('tar',['-xOf',sourceArchive,`v${configured.version}/${resource}`],{encoding:'utf8',maxBuffer:16*1024*1024});
const sourceManifest=JSON.parse(readSource('manifest.json'));
assert.deepEqual(manifest.counts,sourceManifest.counts);
const sourceBooks=execFileSync('tar',['-xOf',sourceArchive,`${configured.sourceViews}/textbooks.jsonl`],{encoding:'utf8',maxBuffer:16*1024*1024}).split(/\r?\n/).filter(Boolean).map(JSON.parse);
assert.deepEqual(new Set(manifest.scopes.map(s=>`${s.subject}/${s.stage}`)),new Set([...Object.keys(sourceManifest.counts.keypoint_partitions),...sourceBooks.map(b=>`${b.subject}/${b.stage}`)]));
assert.ok(manifest.scopes.every(s=>SUBJECTS[s.subject]));
assert.equal(manifest.publication_status,configured.publicationStatus??sourceManifest.publication_status);
assert.equal(manifest.expansion_status,configured.expansionStatus??sourceManifest.expansion_status);
const [graph,index,primary,standards]=await Promise.all(['data/graph.json','data/search.json','data/resources/mathematics/primary.json','data/standards.json'].map(json));
const model=createModel(graph,index);
assert.equal(model.nodes.length,manifest.counts.nodes_total);

const sourceStandards=readSource('standards/nodes.jsonl').split(/\r?\n/).filter(Boolean).map(JSON.parse);
assert.equal(standards.length,manifest.counts.standard_items);
assert.deepEqual(standards.map(s=>({id:s.id,text:s.text})),sourceStandards.map(s=>({id:s.id,text:s.text})));
const sourceCovers=readSource('standards-alignment/covers.jsonl').split(/\r?\n/).filter(Boolean).map(JSON.parse);
const deployedCovers=[];
const fraction=findNodes(model,'分数',{subject:'mathematics',stage:'primary'})[0];
assert.equal(fraction.name,'分数');
assert.ok(primary.concepts[fraction.id].exercises.length>0);
assert.ok(primary.concepts[fraction.id].teaches.length>0);
for(const scope of manifest.scopes){
  const shard=scope.subject==='mathematics'&&scope.stage==='primary'?primary:await json(`data/resources/${scope.subject}/${scope.stage}.json`);
  assert.ok(shard.concepts&&Array.isArray(shard.textbooks)&&Array.isArray(shard.chapters));
  const scopedConcepts=model.nodes.filter(n=>n.subject===scope.subject&&n.stage===scope.stage&&n.node_kind==='knowledge_point');
  assert.equal(scopedConcepts.length,scope.concepts);assert.equal(shard.textbooks.length,scope.textbooks);
  const records=Object.values(shard.concepts);
  for(const [id,record] of Object.entries(shard.concepts))for(const link of record.standards)deployedCovers.push({...link,to:model.nodes[Number(id)].key});
  assert.equal(new Set(records.flatMap(r=>r.keypoints.map(k=>k.key))).size,scope.keypoints);
  assert.equal(new Set(records.flatMap(r=>r.exercises.map(e=>e.key))).size,scope.exercises);
  assert.equal(records.reduce((n,r)=>n+r.teaches.length,0),scope.teaches);
  if(!scope.textbooks){assert.deepEqual(shard.chapters,[]);assert.ok(records.every(r=>!r.teaches.length));}
  const sample=scopedConcepts[0];
  if(sample)assert.ok(findNodes(model,sample.name,{subject:scope.subject,stage:scope.stage}).some(n=>n.key===sample.key));
  else assert.ok(shard.sourceViews.some(v=>v.textbook.subject===scope.subject&&v.textbook.stage===scope.stage),'A source-only partition must preserve its catalogs');
  if(scope.subject==='information-technology'&&scope.stage==='senior'){
    const found=findNodes(model,'数据编码',{subject:scope.subject,stage:scope.stage})[0],entry=shard.concepts[found.id];
    assert.equal(found.name,'数据编码');assert.ok(entry.keypoints.length>0);assert.ok(entry.exercises.length>0);assert.ok(entry.teaches.length>0);
    assert.ok(shard.textbooks.every(b=>b.grade===null&&b.volume_label));
  }
}
const coverSignatures=rows=>rows.map(({from,to,score,method,review_status})=>JSON.stringify({from,to,score,method,review_status})).sort();
assert.equal(deployedCovers.length,manifest.counts.covers_edges);
assert.deepEqual(coverSignatures(deployedCovers),coverSignatures(sourceCovers),'Curriculum links differ from the source release');
// The build restores chapter titles and remaps covers to the unified volumes.
// Compare both catalogs to a clean build of this commit, not the raw inputs.
const generatedCatalogs=new Set(['assets/catalog-labels.json','assets/covers/catalog.json']);
for(const file of ['app.mjs','model.mjs','network.mjs','edge-routes.mjs','covers.mjs','hero.mjs','math.mjs','overview.mjs','textbook-views.mjs','student-demo.html','student-demo.mjs','student-analysis.mjs','student-curriculum.mjs','student-enrollment.mjs','student-engine.mjs','student-graph.mjs','student-notebook.mjs','student-notebook-editor.mjs','student-world.html','student-world.mjs','student-world-engine.mjs','student-world-notebook.mjs','styles.css','learning.css','core/graph.mjs','core/bm25.mjs','core/tokenize.mjs','assets/favicon.svg',...generatedCatalogs,'assets/student-world-closed-loop.json.gz','assets/covers/NOTICE.txt']){
  const directory=generatedCatalogs.has(file)?'../dist/':'../web/';
  const source=await readFile(new URL(directory+file,import.meta.url));
  const expected=createHash('sha256').update(source).digest('hex');
  let actual='';
  for(let attempt=0;attempt<3;attempt++){
    const deployed=await get(file);
    actual=createHash('sha256').update(deployed).digest('hex');
    if(actual===expected)break;
    if(attempt<2)await delay(4000);
  }
  assert.equal(actual,expected,`${file}: deployed content differs from the expected release`);
}
const covers=JSON.parse(await readFile(new URL('../dist/assets/covers/catalog.json',import.meta.url),'utf8'));
const coverList=Object.values(covers.covers);
let nextCover=0;
await Promise.all(Array.from({length:Math.min(32,coverList.length)},async()=>{
  while(nextCover<coverList.length){
    const cover=coverList[nextCover++];
    let actual='';
    for(let attempt=0;attempt<3;attempt++){
      const image=await get(cover.asset);
      actual=createHash('sha256').update(image).digest('hex');
      if(actual===cover.imageSha256)break;
      if(attempt<2)await delay(3000);
    }
    assert.equal(actual,cover.imageSha256,`${cover.asset}: deployed cover differs from catalog digest`);
  }
}));
const release=await json('data/download.json');
assert.match(release.file,/^downloads\/edugraph-v\d+\.\d+\.\d+\.tar\.gz$/);
const pinnedSha=(await readFile(new URL(`../data/edugraph-v${configured.version}.tar.gz.sha256`,import.meta.url),'utf8')).trim().split(/\s+/)[0];
assert.equal(release.sha256,pinnedSha,'Deployed download digest differs from Git-pinned release archive');
const archive=await get(release.file);
assert.equal(archive.length,release.bytes);
assert.equal(createHash('sha256').update(archive).digest('hex'),pinnedSha);
const deployedShaLine=(await get(`${release.file}.sha256`)).toString('utf8').trim().split(/\s+/)[0];
assert.equal(deployedShaLine,pinnedSha);
console.log(JSON.stringify({passed:true,url:base,authenticationRequired:false,resources:checks.length,subjectStageShards:manifest.scopes.length,subjects:new Set(manifest.scopes.map(s=>s.subject)).size,coverImages:coverList.length,chineseSearch:true,exerciseAndTextbookLinks:true,allSubjectResources:true,sourceAssetsMatch:true,downloadSha256Verified:true,checks},null,2));
if(process.env.GITHUB_STEP_SUMMARY)await appendFile(process.env.GITHUB_STEP_SUMMARY,`## Public deployment verified\n\n[Open EduGraph](${base})\n\n- ${checks.length} public resources returned HTTP 200 without credentials.\n- All ${manifest.scopes.length} subject/stage resource partitions loaded.\n- Chinese search and exercise/textbook links passed.\n- Per-subject resource counts and unlinked textbook states passed.\n- Application files match the source and generated catalogs match the release build.\n- Full dataset download passed SHA-256 verification.\n`);
