import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createModel } from '../web/model.mjs';
import { buildAdjacency } from '../web/student-engine.mjs';
import { summarizeStudentSubjects, buildStudentSubjectGraph } from '../web/student-graph.mjs';

const graph = JSON.parse(await readFile(new URL('../dist/data/graph.json', import.meta.url), 'utf8'));
const searchIndex = JSON.parse(await readFile(new URL('../dist/data/search.json', import.meta.url), 'utf8'));
const model = createModel(graph, searchIndex);
const adj = buildAdjacency(model);

test('summarizeStudentSubjects produces ordered multi-subject mastery breakdown with cross-subject bookmarks', () => {
  const mathAdd = model.nodes.find(n => n.node_kind === 'knowledge_point' && n.subject === 'mathematics' && n.stage === 'primary' && n.name === '加法').key;
  const engClause = 'english.junior.language-knowledge.grammar.clauses.attributive-clauses';
  const rows = summarizeStudentSubjects(model, adj, {
    curKey: mathAdd,
    subjectBookmarks: { english: engClause },
  });
  assert.ok(rows.length >= 16);
  assert.equal(rows[0].subject, 'mathematics');
  assert.equal(rows[0].kind, 'primary');
  assert.equal(rows[1].subject, 'english');
  assert.equal(rows[1].kind, 'bookmark');
  assert.equal(rows[1].explicitKey, engClause);
  assert.equal(rows[1].stages.find(s => s.stage === 'junior').status, 'current');
  assert.equal(rows[1].stages.find(s => s.stage === 'primary').status, 'learned');
  assert.equal(rows[1].stages.find(s => s.stage === 'senior').status, 'oos');
  const physics = rows.find(r => r.subject === 'physics');
  assert.ok(physics && physics.kind === 'inferred');
  assert.equal(physics.learnedCount, 0);
  assert.ok(physics.oosCount > 0);
});

test('buildStudentSubjectGraph classifies learned, bookmark, oos, taught, and injects parallel question hits', () => {
  const eq = model.nodes.find(n => n.node_kind === 'knowledge_point' && n.subject === 'mathematics' && n.stage === 'junior' && n.name === '一元一次方程').key;
  const sys = model.nodes.find(n => n.node_kind === 'knowledge_point' && n.subject === 'mathematics' && n.stage === 'junior' && n.name === '二元一次方程组').key;
  const pyth = model.nodes.find(n => n.node_kind === 'knowledge_point' && n.subject === 'mathematics' && n.stage === 'junior' && n.name === '勾股定理').key;

  const g = buildStudentSubjectGraph(model, adj, {
    subject: 'mathematics',
    curKey: eq,
    hitKeys: [sys, pyth],
    depth: 2,
    limit: 20,
  });
  assert.equal(g.hasExplicitBookmark, true);
  const anchor = g.nodes.find(n => n.key === eq);
  assert.equal(anchor?.studentState, 'bookmark');
  const sysNode = g.nodes.find(n => n.key === sys);
  assert.equal(sysNode?.studentState, 'oos');
  assert.equal(sysNode?.isHit, true);
  // Parallel branch hit is cleanly included with a synthetic dashed link
  const pythNode = g.nodes.find(n => n.key === pyth);
  assert.ok(pythNode && pythNode.isHit);
  assert.ok(g.edges.some(e => e.synthetic && (e.from === pythNode.id || e.to === pythNode.id)));

  // Teaching an out-of-scope node flips its state to taught
  const gTaught = buildStudentSubjectGraph(model, adj, {
    subject: 'mathematics',
    curKey: eq,
    extraLearned: new Set([sys]),
    depth: 2,
    limit: 20,
  });
  assert.equal(gTaught.nodes.find(n => n.key === sys)?.studentState, 'taught');

  // Null-options guard
  assert.deepEqual(summarizeStudentSubjects(model, adj, null), []);
  assert.equal(buildStudentSubjectGraph(model, adj, null).nodes.length, 0);
});
