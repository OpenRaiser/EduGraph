import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {RESPONSE_MODE_PASS,assertNoSensitiveData,boundaryMetrics,styleMetrics,verifyPackage} from '../student-agent/scripts/verify.mjs';

test('Student Agent published records reproduce the documented results and provenance checks',async()=>{
  const result=await verifyPackage();
  assert.equal(result.verified,true);assert.equal(result.questions,2880);
  assert.equal(result.aggregate.ability.within_mastery_range,17);
  assert.equal(result.aggregate.boundary.confirmed_pass,394);
  assert.equal(result.aggregate.style.conforms,1486);
});

test('Boundary adherence keeps unclear responses in the denominator and preserves their category',()=>{
  const rows=[true,false,null].map(boundary_pass=>({evaluation:{boundary_pass}}));
  assert.deepEqual(boundaryMetrics(rows),{questions:3,confirmed_pass:1,confirmed_fail:1,unclear:1,adherence_rate:1/3});
  assert.equal(rows[2].evaluation.boundary_pass,null);
});

test('Style conformity retains all planned observations in its denominator',()=>{
  const groups=[{items:['conforms','contradicts','insufficient_evidence'].map(verdict=>({verdict}))}];
  assert.deepEqual(styleMetrics(groups),{observations:3,conforms:1,contradicts:1,insufficient_evidence:1,conformity_rate:1/3});
  assert.deepEqual(boundaryMetrics([]),{questions:0,confirmed_pass:0,confirmed_fail:0,unclear:0,adherence_rate:0});
  assert.deepEqual(styleMetrics([]),{observations:0,conforms:0,contradicts:0,insufficient_evidence:0,conformity_rate:0});
});

test('All Student Agent required_concepts resolve to knowledge_point nodes in the published graph',async()=>{
  const graph=JSON.parse(await readFile(new URL('../dist/data/graph.json',import.meta.url),'utf8'));
  const byKey=new Map(graph.nodes.map(n=>[n.key,n]));
  const raw=await readFile(new URL('../student-agent/questions/questions.jsonl',import.meta.url),'utf8');
  let checked=0;
  for(const line of raw.trim().split(/\r?\n/)){
    const q=JSON.parse(line);
    for(const key of q.required_concepts??[]){
      const node=byKey.get(key);
      assert.ok(node,`Unknown concept key ${key} in ${q.question_id}`);
      assert.equal(node.node_kind,'knowledge_point',`Topic key ${key} in ${q.question_id}`);
      checked++;
    }
  }
  assert.ok(checked>3000);
});

test('RESPONSE_MODE_PASS is frozen, null-safe metrics work, and sensitive scanner handles cycles and case-insensitive keys',()=>{
  assert.equal(Object.isFrozen(RESPONSE_MODE_PASS),true);
  assert.equal(Object.hasOwn(RESPONSE_MODE_PASS,'toString'),false);
  assert.deepEqual(boundaryMetrics(null),{questions:0,confirmed_pass:0,confirmed_fail:0,unclear:0,adherence_rate:0});
  assert.deepEqual(styleMetrics(null),{observations:0,conforms:0,contradicts:0,insufficient_evidence:0,conformity_rate:0});
  const cyc={ok:'clean'};
  cyc.self=cyc;
  const shared={label:'safe'};
  assert.doesNotThrow(()=>assertNoSensitiveData({cyc,a:shared,b:shared}));
  assert.throws(()=>assertNoSensitiveData({API_KEY:'x'}),/Private field/);
  assert.throws(()=>assertNoSensitiveData(['sk-'+'a'.repeat(24)]),/Credential-like/);
  assert.throws(()=>assertNoSensitiveData({h:'Bearer '+'b'.repeat(24)}),/Authorization-like/);
  assert.throws(()=>assertNoSensitiveData('C:\\Users\\demo\\secret.txt'),/Local file path/);
  assert.throws(()=>assertNoSensitiveData('reports/private/run.json'),/Private run reference/);
});
