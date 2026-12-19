import {hydrateCatalog} from '../web/textbook-views.mjs';
import {readdir,readFile,lstat} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {STAGES} from '../web/model.mjs';

export function verifyReleaseArchive(archive,version='0.34.0'){
  const listing=execFileSync('tar',['-tzf',archive],{encoding:'utf8'}).split(/\r?\n/).filter(Boolean);
  const types=execFileSync('tar',['-tvzf',archive],{encoding:'utf8'}).split(/\r?\n/).filter(Boolean);
  if(types.some(line=>!['-','d'].includes(line[0])))throw new Error('Release archive must contain only ordinary files and directories.');
  const root=`v${version}`;
  const families=new Set(['changes','exercises','index','keypoints','keys','knowledge-points','standards','standards-alignment','textbook-alignment']);
  const views=`source-views-v${version}`,viewFiles=new Set(['index.json','textbooks.jsonl','chapters.jsonl','teaches.jsonl','source-links.jsonl']);
  for(const raw of listing){
    const name=raw.replace(/\/$/,'');
    if(name==='LICENSE-DATA'||name==='DATA_CARD.md')continue;
    if(name===views||[...viewFiles].some(f=>name===`${views}/${f}`))continue;
    if(name===root||name===`${root}/manifest.json`)continue;
    const parts=name.split('/');
    if(parts.some(p=>p==='..'||p===''||p==='.')||parts[0]!==root||!families.has(parts[1]))throw new Error(`Unexpected file in public data archive: ${raw}`);
    if(!raw.endsWith('/')&&!/\.jsonl?$/.test(name))throw new Error(`Unexpected file type in public archive: ${raw}`);
  }
  if(!listing.includes('LICENSE-DATA')||!listing.includes('DATA_CARD.md'))throw new Error('Public data archive is missing its license or data card.');
  for(const required of [`${root}/manifest.json`,`${root}/standards/nodes.jsonl`,`${root}/standards-alignment/covers.jsonl`]){
    if(!listing.includes(required))throw new Error('Public data archive is missing required file: '+required);
  }
  if(!listing.some(entry=>entry.startsWith(`${root}/knowledge-points/`)&&entry.endsWith('/nodes.jsonl')))throw new Error('Public data archive is missing knowledge-points partitions.');
  if(!listing.some(entry=>entry.startsWith(`${root}/keypoints/`)&&entry.endsWith('/keypoints.jsonl')))throw new Error('Public data archive is missing keypoints partitions.');
  if(!listing.some(entry=>entry.startsWith(`${root}/exercises/`)&&entry.endsWith('/exercises.jsonl')))throw new Error('Public data archive is missing exercises partitions.');
  for(const file of viewFiles)if(!listing.includes(`${views}/${file}`))throw new Error('Source-view release file missing: '+file);
  return listing.length;
}
async function listFiles(root,folder=root){
  const found=[];
  for(const e of await readdir(folder,{withFileTypes:true})){
    const p=path.join(folder,e.name),info=await lstat(p);
    if(info.isSymbolicLink())throw new Error('Symbolic links are not allowed in the public artifact.');
    if(info.isDirectory())found.push(...await listFiles(root,p));
    else if(info.isFile())found.push(path.relative(root,p).split(path.sep).join('/'));
  }
  return found;
}
export function verifyArtifactPaths(files,allowed){
  const unexpected=files.filter(f=>!allowed.has(f));
  if(unexpected.length)throw new Error(`Files outside the public-site allowlist: ${unexpected.join(', ')}`);
  const missing=[...allowed].filter(f=>!files.includes(f));
  if(missing.length)throw new Error(`Missing public-site files: ${missing.join(', ')}`);
}
export function verifyCatalogLabels(labels,chapterIds){
  if(labels?.schema!==1||!labels.chapters||Array.isArray(labels.chapters)||Object.keys(labels).some(k=>!['schema','chapters'].includes(k)))throw new Error('Invalid catalog label asset');
  for(const [id,label]of Object.entries(labels.chapters)){
    if(!chapterIds.has(id)||!label||typeof label.title!=='string'||!label.title.trim()||label.title.length>240||Object.keys(label).some(k=>!['title','number'].includes(k)))throw new Error('Invalid catalog label: '+id);
    if(label.number!==undefined&&(typeof label.number!=='string'||label.number.length>40))throw new Error('Invalid catalog number: '+id);
  }
  return Object.keys(labels.chapters).length;
}
export async function verifyPublicSite(root=fileURLToPath(new URL('../dist/',import.meta.url))){
  const manifest=JSON.parse(await readFile(path.join(root,'data/manifest.json'),'utf8'));
  if(!/^\d+\.\d+\.\d+$/.test(manifest.version))throw new Error('Invalid release version');
  const allowed=new Set(['index.html','404.html','styles.css','app.mjs','model.mjs','network.mjs','covers.mjs','.nojekyll','LICENSE','LICENSE-DATA','assets/favicon.svg','assets/covers/catalog.json','assets/covers/NOTICE.txt','core/graph.mjs','core/bm25.mjs','core/tokenize.mjs','data/graph.json','data/search.json','data/standards.json','data/manifest.json','data/download.json',`downloads/edugraph-v${manifest.version}.tar.gz`,`downloads/edugraph-v${manifest.version}.tar.gz.sha256`]);
  const catalog=JSON.parse(await readFile(path.join(root,'assets/covers/catalog.json'),'utf8'));
  for(const file of ['learning.css','hero.mjs','edge-routes.mjs','math.mjs','overview.mjs'])allowed.add(file);
  allowed.add('textbook-views.mjs');
  allowed.add('student-enrollment.mjs');
  for (const file of ['student-notebook.mjs','student-notebook-editor.mjs','student-world-notebook.mjs']) allowed.add(file);
  for(const file of ['student-demo.html','student-demo.mjs','student-engine.mjs','student-analysis.mjs','student-curriculum.mjs','student-graph.mjs','student-world.html','student-world.mjs','student-world-engine.mjs','assets/student-world-closed-loop.json.gz'])allowed.add(file);
  allowed.add('assets/catalog-labels.json');
  if(catalog.schema!==1||!(/^[0-9a-f]{40}$/).test(catalog.sourceRevision))throw new Error('Invalid cover catalog');
  for(const [id,cover]of Object.entries(catalog.covers)){
    const validChinaTextbook=cover.source.startsWith(`https://github.com/TapXWorld/ChinaTextbook/blob/${catalog.sourceRevision}/`);
    const validSmartEdu=/^https:\/\/basic\.smartedu\.cn\/tchMaterial\/detail\?contentType=assets_document&contentId=[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}&catalogType=tchMaterial&subCatalog=dzjc$/.test(cover.source);
    if(!/^[0-9a-f]{16}$/.test(id)||cover.asset!==`assets/covers/${id}.webp`||(!validChinaTextbook&&!validSmartEdu))throw new Error('Invalid cover asset or source');
    const bytes=await readFile(path.join(root,cover.asset));
    const isWebp=bytes.length>=12&&bytes[0]===0x52&&bytes[1]===0x49&&bytes[2]===0x46&&bytes[3]===0x46&&bytes[8]===0x57&&bytes[9]===0x45&&bytes[10]===0x42&&bytes[11]===0x50;
    if(!isWebp||bytes.length>500000||createHash('sha256').update(bytes).digest('hex')!==cover.imageSha256)throw new Error('Invalid cover preview: '+id);
    allowed.add(cover.asset);
  }
  const chapterIds=new Set();
  for(const scope of manifest.scopes){
    if(!/^[a-z]+(?:-[a-z]+)*$/.test(scope.subject)||!Object.hasOwn(STAGES,scope.stage))throw new Error('Invalid public resource partition');
    allowed.add(`data/resources/${scope.subject}/${scope.stage}.json`);
    const shard=hydrateCatalog(JSON.parse(await readFile(path.join(root,`data/resources/${scope.subject}/${scope.stage}.json`),'utf8')));
    for(const c of shard.chapters??[])chapterIds.add(c.chapter_id);
    for(const view of shard.sourceViews??[])for(const c of view.chapters??[])chapterIds.add(c.chapter_id);
  }
  verifyCatalogLabels(JSON.parse(await readFile(path.join(root,'assets/catalog-labels.json'),'utf8')),chapterIds);
  const files=await listFiles(root);verifyArtifactPaths(files,allowed);
  const expectedRel=`downloads/edugraph-v${manifest.version}.tar.gz`;
  const archivePath=path.join(root,expectedRel);
  const archiveEntries=verifyReleaseArchive(archivePath,manifest.version);
  const downloadMeta=JSON.parse(await readFile(path.join(root,'data/download.json'),'utf8'));
  const shaLine=(await readFile(`${archivePath}.sha256`,'utf8')).trim().split(/\s+/)[0];
  const archiveBuf=await readFile(archivePath);
  const actualSha=createHash('sha256').update(archiveBuf).digest('hex');
  if(downloadMeta.file!==expectedRel||downloadMeta.bytes!==archiveBuf.length||actualSha!==shaLine||actualSha!==downloadMeta.sha256){
    throw new Error('Published release archive descriptor or checksum mismatch');
  }
  const repoPinnedPath=fileURLToPath(new URL(`../data/edugraph-v${manifest.version}.tar.gz.sha256`,import.meta.url));
  const pinnedSha=(await readFile(repoPinnedPath,'utf8')).trim().split(/\s+/)[0];
  if(!/^[0-9a-f]{64}$/.test(pinnedSha)||actualSha!==pinnedSha){
    throw new Error('Published release archive differs from Git-pinned SHA-256');
  }
  return{ok:true,files:files.length,coverImages:Object.keys(catalog.covers).length,archiveEntries,version:manifest.version,scope:'Public explorer, attributed cover previews, and public education data only'};
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url))console.log(JSON.stringify(await verifyPublicSite(),null,2));
