import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {verifyPublicSite,verifyArtifactPaths,verifyCatalogLabels} from '../scripts/verify-public-site.mjs';
test('The complete Pages artifact contains only the approved public site and data',async()=>{
  const manifest=JSON.parse(await readFile(new URL('../dist/data/manifest.json',import.meta.url),'utf8'));
  const result=await verifyPublicSite();assert.equal(result.ok,true);assert.equal(result.files,34+manifest.scopes.length+result.coverImages);
});
test('Catalog labels only attach to published chapter identities and contain display metadata',()=>{
  const ids=new Set(['source-book.c001']);
  assert.equal(verifyCatalogLabels({schema:1,chapters:{'source-book.c001':{title:'第十六章 二次根式'}}},ids),1);
  assert.throws(()=>verifyCatalogLabels({schema:1,chapters:{'other-edition.c001':{title:'第十六章 二次根式'}}},ids),/Invalid catalog label/);
  assert.throws(()=>verifyCatalogLabels({schema:1,chapters:{'source-book.c001':{title:'二次根式',local_path:'private.json'}}},ids),/Invalid catalog label/);
  assert.throws(()=>verifyCatalogLabels({schema:1,chapters:{'source-book.c001':{title:' '}}},ids),/Invalid catalog label/);
});
test('Publication rejects manuscript files, local credentials, and other unexpected additions',()=>{
  const allowed=new Set(['index.html','data/graph.json']);
  for(const unwanted of ['main.tex','main.pdf','sec/4_experiments.tex','.preview/github-access.json','.env','.git/config'])assert.throws(()=>verifyArtifactPaths(['index.html','data/graph.json',unwanted],allowed),/outside the public-site allowlist/);
});
