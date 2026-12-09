import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { DependencyGraph } from '../web/core/graph.mjs';
import {
  InvertedIndex,
  search,
  clampInt,
  MAX_SEARCH_LIMIT,
  MAX_SEARCH_OFFSET,
  extractFormulaTokens,
  expandNumeralVariant,
  extractSlugTerms,
  boundedEditDistance,
} from '../web/core/bm25.mjs';
import {
  normalizeSubjectFilter,
  normalizeStageFilter,
  normalizeSchoolSystem,
  parseGradeFilter,
  detectFiveFourTextbooks,
} from '../scripts/curriculum-filters.mjs';
import { normalize, chunk, tokenize, termFreq, AliasDict, isLongQuery } from '../web/core/tokenize.mjs';
import { createModel, findNodes } from '../web/model.mjs';

test('DependencyGraph rejects self-loops, multi-parent REFINES, and isolates PREREQUISITE traversal', () => {
  const g = new DependencyGraph();
  for (const key of ['a', 'b', 'c', 'topic']) {
    g.addNode({ key, name: key, node_kind: key === 'topic' ? 'topic' : 'knowledge_point' });
  }
  assert.throws(() => g.addPrerequisite({ from: 'a', to: 'a' }), /自环/);
  assert.throws(() => g.addRefines('a', 'a'), /自环/);
  assert.throws(() => g.addRelated('a', 'a'), /自环/);

  g.addRefines('a', 'topic');
  assert.throws(() => g.addRefines('a', 'b'), /已有父节点/);

  g.addRelated('a', 'c');
  g.addPrerequisite({ from: 'a', to: 'b', confidence: 0.8 });
  const res = g.neighbors('a', { k: 2 });
  assert.equal(res.k_semantics, 'hops');
  assert.equal(res.prerequisites.length, 0);
  assert.deepEqual(res.successors[0].nodes.map(n => n.key), ['b']);
});

test('DependencyGraph tracks duplicate prerequisites and preserves deduplication after transitiveReduction', () => {
  const g = new DependencyGraph();
  for (const key of ['a', 'b', 'c']) g.addNode({ key, name: key });
  g.addPrerequisite({ from: 'a', to: 'b', confidence: 1 });
  g.addPrerequisite({ from: 'b', to: 'c', confidence: 1 });
  g.addPrerequisite({ from: 'a', to: 'c', confidence: 1 });
  g.addPrerequisite({ from: 'a', to: 'b', confidence: 0.9, rationale: 'dup' });

  assert.equal(g.prerequisiteEdgeCount, 3);
  assert.equal(g.duplicatePrerequisites.get('a\u0000b'), 2);

  const reduced = g.transitiveReduction();
  assert.deepEqual(reduced.removed, [{ from: 'a', to: 'c' }]);
  assert.equal(reduced.remaining, 2);

  g.addPrerequisite({ from: 'a', to: 'b', confidence: 1 });
  assert.equal(g.prerequisiteEdgeCount, 2);
  assert.equal(g.duplicatePrerequisites.get('a\u0000b'), 3);

  g.addPrerequisite({ from: 'a', to: 'c', confidence: 1 });
  assert.equal(g.prerequisiteEdgeCount, 3);
});

test('traverseFrom handles multi-seed 0-hop, confidence decay, layer truncation, and visited pruning', () => {
  const g = new DependencyGraph();
  for (const key of ['s1', 's2', 'ext1', 'ext2', 'ext3', 'deep']) g.addNode({ key, name: key });
  g.addPrerequisite({ from: 's1', to: 's2', confidence: 1 });
  g.addPrerequisite({ from: 's1', to: 'ext1', confidence: 0.9 });
  g.addPrerequisite({ from: 's2', to: 'ext2', confidence: 0.8 });
  g.addPrerequisite({ from: 's2', to: 'ext3', confidence: 0.5 });
  g.addPrerequisite({ from: 'ext3', to: 'deep', confidence: 1 });
  g.addPrerequisite({ from: 'ext1', to: 'deep', confidence: 0.5 });

  const layers = g.traverseFrom(['s1', 's2'], 'successors', { k: 2, limit: 2 });
  assert.equal(layers.length, 2);
  assert.equal(layers[0].total, 3);
  assert.equal(layers[0].returned, 2);
  assert.equal(layers[0].truncated, true);
  assert.deepEqual(layers[0].nodes.map(n => n.key), ['ext1', 'ext2']);
  assert.deepEqual(layers[0].nodes[0].via, ['s1']);
  assert.equal(layers[1].nodes[0].key, 'deep');
  assert.equal(layers[1].nodes[0].confidence, 0.45);

  const nb = g.neighbors('s1', { k: 1, limit: 1 });
  assert.equal(nb.truncated, true);
});

test('collectSubtree follows REFINES edges (not key prefixes), truncates via BFS, and sorts internal edges', () => {
  const g = new DependencyGraph();
  g.addNode({ key: 'math.root', node_kind: 'topic' });
  g.addNode({ key: 'math.sub', node_kind: 'topic' });
  g.addNode({ key: 'legacy.alias.leafB', node_kind: 'knowledge_point' });
  g.addNode({ key: 'legacy.alias.leafA', node_kind: 'knowledge_point' });
  g.addNode({ key: 'math.sub.deepLeaf', node_kind: 'knowledge_point' });
  g.addNode({ key: 'external.prereq', node_kind: 'knowledge_point' });

  g.addRefines('math.sub', 'math.root');
  g.addRefines('legacy.alias.leafB', 'math.root');
  g.addRefines('legacy.alias.leafA', 'math.root');
  g.addRefines('math.sub.deepLeaf', 'math.sub');

  const full = g.collectSubtree('math.root');
  assert.equal(full.truncated, false);
  assert.deepEqual(full.leaves, ['legacy.alias.leafA', 'legacy.alias.leafB', 'math.sub.deepLeaf']);

  const capped = g.collectSubtree('math.root', { maxNodes: 4 });
  assert.equal(capped.truncated, true);
  assert.ok(!capped.inside.has('math.sub.deepLeaf'));

  g.addPrerequisite({ from: 'external.prereq', to: 'legacy.alias.leafA', confidence: 0.9 });
  g.addPrerequisite({ from: 'legacy.alias.leafB', to: 'legacy.alias.leafA', confidence: 0.7 });
  g.addPrerequisite({ from: 'legacy.alias.leafA', to: 'math.sub.deepLeaf', confidence: 0.95 });

  const agg = g.aggregateSubtreeNeighbors('math.root', { maxInternal: 1 });
  assert.equal(agg.internal_edge_total, 2);
  assert.equal(agg.internal_edges.length, 1);
  assert.equal(agg.internal_edges[0].from, 'legacy.alias.leafA');
  assert.deepEqual(agg.prerequisites[0].nodes.map(n => n.key), ['external.prereq']);
});

test('findCycles handles 6000-node deep chains iteratively and cyclePathIn reports concrete cycle', () => {
  const deep = new DependencyGraph();
  for (let i = 0; i < 6000; i++) deep.addNode({ key: `n${i}` });
  for (let i = 0; i < 5999; i++) deep.addPrerequisite({ from: `n${i}`, to: `n${i + 1}` });
  assert.equal(deep.findCycles().length, 0);

  const cyclic = new DependencyGraph();
  for (const k of ['x', 'y', 'z']) cyclic.addNode({ key: k });
  cyclic.addPrerequisite({ from: 'x', to: 'y' });
  cyclic.addPrerequisite({ from: 'y', to: 'z' });
  cyclic.addPrerequisite({ from: 'z', to: 'x' });
  const cycles = cyclic.findCycles();
  assert.equal(cycles.length, 1);
  const path = cyclic.cyclePathIn(cycles[0]);
  assert.equal(path[0], path[path.length - 1]);
  assert.throws(() => cyclic.transitiveReduction(), /检测到 1 个环/);
  assert.throws(() => cyclic.topoOrder(), /处于环中/);
});

test('learningPath, diagnoseGaps, findOrphans, and findDanglingEdges preserve exact counts and pruning', () => {
  const g = new DependencyGraph();
  for (const k of ['p0', 'p1', 'p2', 't1', 't2', 'orphan']) g.addNode({ key: k, name: k });
  g.addPrerequisite({ from: 'p0', to: 'p1', confidence: 1 });
  g.addPrerequisite({ from: 'p1', to: 't1', confidence: 1 });
  g.addPrerequisite({ from: 'p1', to: 't2', confidence: 1 });
  g.addPrerequisite({ from: 'p2', to: 't2', confidence: 0.5 });

  const plan = g.learningPath(['t1', 'missing'], ['p1'], { maxLength: 1 });
  assert.deepEqual(plan.sequence.map(s => s.key), ['t1']);
  assert.equal(plan.total_length, 1);
  assert.deepEqual(plan.missing_targets, ['missing']);
  assert.deepEqual(plan.skipped_known, ['p1']);

  const gaps = g.diagnoseGaps(['t1', 't2', 'unknown'], { limit: 1 });
  assert.equal(gaps.total, 3);
  assert.equal(gaps.candidates.length, 1);
  assert.equal(gaps.candidates[0].key, 'p1');
  assert.equal(gaps.candidates[0].support, 2);
  assert.deepEqual(gaps.unknown_keys, ['unknown']);

  const prunedGaps = g.diagnoseGaps(['t1', 't2'], { k: 5, known: ['p1'] });
  assert.deepEqual(prunedGaps.candidates.map(c => c.key), ['p2']);
  assert.equal(prunedGaps.total, 1);

  const diamond = new DependencyGraph();
  for (let i = 0; i <= 30; i++) {
    diamond.addNode({ key: `d${i}`, name: `d${i}` });
    if (i < 30) {
      diamond.addNode({ key: `a${i}`, name: `a${i}` });
      diamond.addNode({ key: `b${i}`, name: `b${i}` });
      diamond.addPrerequisite({ from: `d${i}`, to: `a${i}` });
      diamond.addPrerequisite({ from: `d${i}`, to: `b${i}` });
      diamond.addPrerequisite({ from: `a${i}`, to: `d${i + 1}` });
      diamond.addPrerequisite({ from: `b${i}`, to: `d${i + 1}` });
    }
  }
  const t0 = performance.now();
  const dPlan = diamond.learningPath(['d30'], [], null);
  assert.ok(performance.now() - t0 < 200);
  assert.equal(dPlan.total_length, 91);
  assert.equal(dPlan.sequence[0].key, 'd0');
  assert.equal(dPlan.sequence[0].depth, 60);

  assert.deepEqual(g.findOrphans(), ['orphan']);
  g.addRefines('dangling-child', 'orphan');
  assert.equal(g.findDanglingEdges().length, 1);
});

test('normalize, tokenize, AliasDict, BM25 search, pagination window, and clampInt', () => {
  assert.equal(normalize('ＡＢＣ \\infty \\int × x²'), 'abc infty int times x sup2');
  assert.deepEqual(chunk(normalize('相反数，Newton 2!')), [
    { text: '相反数', kind: 'cjk' },
    { text: 'newton', kind: 'alnum' },
    { text: '2', kind: 'alnum' },
  ]);
  assert.deepEqual(tokenize('点，相反数 newton'), ['点', '相反', '反数', 'newton']);
  assert.equal(termFreq('点 点').get('点'), 2);

  const dict = new AliasDict();
  dict.add('相反', 'k-short');
  dict.add('相反数', 'k-long');
  const extracted = dict.extract('求一个数的相反数是多少');
  assert.equal(extracted.length, 1);
  assert.equal(extracted[0].alias, '相反数');
  assert.deepEqual(extracted[0].keys, ['k-long']);

  const idx = new InvertedIndex();
  idx.addDoc({ key: 'math.opp', name: '相反数', aliases: ['加法逆元'], levelPath: ['数与代数', '有理数'] });
  idx.addDoc({ key: 'math.abs', name: '绝对值', aliases: [], levelPath: ['数与代数', '有理数'] });
  for (let i = 0; i < 210; i++) {
    idx.addDoc({ key: `sci.m.${String(i).padStart(3, '0')}`, name: `物质性质${i}`, levelPath: ['物质科学'] });
  }
  const restored = InvertedIndex.deserialize({
    ...idx.serialize(),
    docs: [
      { key: 'math.opp', name: '相反数', aliases: ['加法逆元'], levelPath: ['数与代数', '有理数'] },
      { key: 'math.abs', name: '绝对值', aliases: [], levelPath: ['数与代数', '有理数'] },
    ],
  });

  const shortHit = search(restored, '加法逆元');
  assert.equal(shortHit.strategy, 'short');
  assert.equal(shortHit.items[0].key, 'math.opp');
  assert.ok(shortHit.items[0].match_kinds.includes('alias_exact'));

  const longQuery = '小明在做一道数学题时遇到了求一个有理数的相反数与绝对值之和的问题请问该怎么计算';
  assert.equal(isLongQuery(longQuery), true);
  const longHit = search(restored, longQuery);
  assert.equal(longHit.strategy, 'long');
  assert.ok(['math.opp', 'math.abs'].includes(longHit.items[0].key));

  assert.ok(MAX_SEARCH_LIMIT >= MAX_SEARCH_OFFSET + 200);
  const page2 = search(idx, '物质', { offset: 200, limit: 20 });
  assert.equal(page2.total, 210);
  assert.equal(page2.items.length, 10);

  assert.equal(clampInt('1e999', 1, 100, 20), 20);
  assert.equal(clampInt('3abc', 1, 100, 20), 20);
  assert.equal(clampInt('0x10', 1, 100, 20), 20);
  assert.equal(clampInt('Infinity', 1, 100, 20), 20);
  assert.equal(clampInt('42.9', 1, 100, 20), 42);
});

test('Curriculum node breakdown and agent context assembly contract hold on built v0.34.0 data', async () => {
  const release = JSON.parse(await readFile(new URL('../data/release.json', import.meta.url), 'utf8'));
  const standardsRaw = await readFile(new URL(`../data/open/v${release.version}/standards/nodes.jsonl`, import.meta.url), 'utf8');
  const counts = { StandardItem: 0, ContentTheme: 0, ContentSubTheme: 0 };
  for (const line of standardsRaw.trim().split(/\r?\n/)) {
    const row = JSON.parse(line);
    counts[row.type] = (counts[row.type] ?? 0) + 1;
  }
  const manifest = JSON.parse(await readFile(new URL('../dist/data/manifest.json', import.meta.url), 'utf8'));
  assert.equal(counts.StandardItem + counts.ContentTheme + counts.ContentSubTheme, manifest.counts.standard_items);

  const graph = JSON.parse(await readFile(new URL('../dist/data/graph.json', import.meta.url), 'utf8'));
  const index = JSON.parse(await readFile(new URL('../dist/data/search.json', import.meta.url), 'utf8'));
  const model = createModel(graph, index);
  const [concept] = findNodes(model, '小数与分数的互化', { subject: 'mathematics', stage: 'primary' });
  assert.ok(concept);
  const shard = JSON.parse(await readFile(new URL(`../dist/data/resources/${concept.subject}/${concept.stage}.json`, import.meta.url), 'utf8'));
  const context = {
    concept,
    neighbors: model.graph.neighbors(concept.key, { k: 1 }),
    learningPath: model.graph.learningPath([concept.key], []),
    resources: shard.concepts[concept.id],
  };
  assert.ok(context.neighbors.prerequisites.length > 0);
  assert.ok(context.learningPath.sequence.some(s => s.key === concept.key));
  assert.ok(context.resources.keypoints.length > 0);
});

test('Fuzzy search helpers handle formulas, English slugs, numerals, typos, and curriculum filters', () => {
  assert.ok(extractFormulaTokens('a²＋b²＝c²').includes('a^2+b^2=c^2'));
  assert.ok(extractFormulaTokens('a^2 + b^2 = c^2').includes('a^2+b^2=c^2'));
  assert.ok(extractFormulaTokens('物体所受合外力满足 ΣF⃗=m a⃗').includes('f=ma'));
  assert.ok(extractFormulaTokens('判别式Δ=b²−4ac').includes('b^2-4ac'));
  assert.equal(expandNumeralVariant('2元1次方程'), '二元一次方程');
  assert.equal(expandNumeralVariant('牛顿第2定律'), '牛顿第二定律');
  assert.equal(expandNumeralVariant('10以内的加减法'), '');
  assert.ok(extractSlugTerms('mathematics.junior.geometry.pythagorean-theorem').includes('pythagorean'));
  assert.equal(boundedEditDistance('pythagoren', 'pythagorean', 2), 1);

  const idx = new InvertedIndex();
  idx.addDoc({
    key: 'mathematics.junior.geometry.pythagorean-theorem',
    name: '勾股定理',
    aliases: ['毕达哥拉斯定理'],
    levelPath: ['图形与几何', '三角形'],
  });
  idx.addBody(
    'mathematics.junior.geometry.pythagorean-theorem',
    '三边数量关系 设两条直角边为a、b，斜边为c，则a²＋b²＝c²。',
    { title: '三边数量关系', body: '设两条直角边为a、b，斜边为c，则a²＋b²＝c²。' },
  );
  assert.equal(search(idx, 'a^2+b^2=c^2').items[0]?.key, 'mathematics.junior.geometry.pythagorean-theorem');
  assert.equal(search(idx, 'pythagoren').items[0]?.key, 'mathematics.junior.geometry.pythagorean-theorem');
  assert.equal(search(idx, '购股定理').items[0]?.key, 'mathematics.junior.geometry.pythagorean-theorem');
  assert.equal(search(idx, 'zxqjv_blarg_999').items.length, 0);

  assert.equal(normalizeSubjectFilter('数学'), 'mathematics');
  assert.equal(normalizeStageFilter('初中'), 'junior');
  assert.equal(normalizeSchoolSystem('五四制'), '5-4');
  assert.deepEqual(parseGradeFilter('七上'), { op: 'eq', grade: 7, semester: 1 });
  assert.deepEqual(parseGradeFilter('>7'), { op: 'gt', grade: 7, semester: null });
  assert.deepEqual(parseGradeFilter('1-6'), { op: 'range', min: 1, max: 6, semester: null });

  const fiveFour = detectFiveFourTextbooks([
    { textbook_id: 'renjiao.g7', publisher: '人民教育出版社', edition: '2022', stage: 'junior', grade: '7', volume: 'g7-vol1', volume_label: '七年级上册' },
    { textbook_id: 'renjiao.ff', publisher: '人民教育出版社', edition: '2022', stage: 'junior', grade: '6', volume: 'g6-vol1-ff', volume_label: '六年级上册（五·四学制）' },
    { textbook_id: 'lujiao.g6', publisher: '山东教育出版社', edition: '2022', stage: 'junior', grade: '6', volume: 'g6-vol1', volume_label: '六年级上册' },
    { textbook_id: 'lujiao.g7', publisher: '山东教育出版社', edition: '2022', stage: 'junior', grade: '7', volume: 'g7-vol1', volume_label: '七年级上册' },
  ]);
  assert.equal(fiveFour.has('renjiao.g7'), false);
  assert.equal(fiveFour.has('renjiao.ff'), true);
  assert.equal(fiveFour.has('lujiao.g6'), true);
  assert.equal(fiveFour.has('lujiao.g7'), true);
});
