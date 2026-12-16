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

const point = (subject, stage) => model.nodes.find(n =>
  n.node_kind === 'knowledge_point' && n.subject === subject && n.stage === stage).key;

test('overview lists only active courses, including unplaced ones, without reviving older subjects', () => {
  const math = point('mathematics', 'junior');
  const biology = point('biology', 'junior');
  const japanese = point('japanese', 'junior');
  const opts = {
    curKey: math,
    enrollment: { active: ['mathematics', 'english'], prior: ['biology'] },
    subjectBookmarks: { biology },
    extraLearned: new Set([japanese]),
    subjectOrder: ['biology', 'japanese', 'mathematics'],
  };
  const rows = summarizeStudentSubjects(model, adj, opts);
  assert.deepEqual(rows.map(row => row.subject), ['mathematics', 'english']);
  assert.equal(rows[0].kind, 'bookmark');
  assert.equal(rows[1].unmarkedCount, rows[1].totalCount);
  assert.equal(rows[1].stages.find(s => s.stage === 'primary').status, 'unmarked');
  assert.deepEqual(summarizeStudentSubjects(model, adj, { ...opts, enrollment: { active: [], prior: [] } }), []);
  const single = buildStudentSubjectGraph(model, adj, { ...opts, subject: 'japanese', hitKeys: [japanese] });
  assert.equal(single.hasExplicitBookmark, false);
  assert.equal(single.nodes.find(n => n.key === japanese).studentState, 'taught');
  assert.ok(single.nodes.every(n => n.studentState !== 'learned'));
  assert.deepEqual(opts.enrollment.active, ['mathematics', 'english']);
});

test('an enrolled subject with no progress never inherits another subject’s stage', () => {
  const english = point('english', 'primary');
  const opts = {
    curKey: point('mathematics', 'junior'),
    enrollment: { active: ['mathematics', 'english'], prior: [] },
    subject: 'english', hitKeys: [english],
  };
  const g = buildStudentSubjectGraph(model, adj, opts);
  assert.equal(g.hasExplicitBookmark, false);
  assert.equal(g.nodes.find(n => n.key === english).studentState, 'unmarked');
  assert.ok(g.nodes.every(n => n.role === 'topic' || n.studentState === 'unmarked'));
  const noCursor = { ...opts, curKey: null, courses: { mathematics: { key: opts.curKey }, english: { key: null } } };
  const rows = summarizeStudentSubjects(model, adj, noCursor);
  assert.equal(rows.length, 2);
  assert.equal(rows[0].explicitKey, opts.curKey);
  assert.equal(rows[1].learnedCount, 0);
  assert.equal(buildStudentSubjectGraph(model, adj, noCursor).hasExplicitBookmark, false);
});
