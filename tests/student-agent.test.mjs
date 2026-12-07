import test from 'node:test';
import assert from 'node:assert/strict';
import {boundaryMetrics,styleMetrics,verifyPackage} from '../student-agent/scripts/verify.mjs';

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
});
