import test from 'node:test';
import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { openRelease } from '../scripts/edugraph.mjs';

const root = path.resolve(fileURLToPath(new URL('../', import.meta.url)));

function matchesSchema(value, schema, defs) {
  if (!schema || typeof schema !== 'object') return true;
  if (schema.$ref) {
    const name = schema.$ref.replace(/^#\/\$defs\//, '');
    return matchesSchema(value, defs[name], defs);
  }
  if (schema.oneOf) {
    return schema.oneOf.filter(sub => matchesSchema(value, sub, defs)).length === 1;
  }
  if ('const' in schema && value !== schema.const) return false;
  if (schema.enum && !schema.enum.includes(value)) return false;
  if (schema.type) {
    const types = Array.isArray(schema.type) ? schema.type : [schema.type];
    const okType = types.some(t => {
      if (t === 'null') return value === null;
      if (t === 'array') return Array.isArray(value);
      if (t === 'integer') return Number.isInteger(value);
      if (t === 'number') return typeof value === 'number' && Number.isFinite(value);
      if (t === 'object') return value !== null && typeof value === 'object' && !Array.isArray(value);
      return typeof value === t;
    });
    if (!okType) return false;
  }
  if (typeof value === 'string') {
    if (schema.minLength != null && value.length < schema.minLength) return false;
    if (schema.pattern && !new RegExp(schema.pattern).test(value)) return false;
  }
  if (typeof value === 'number') {
    if (schema.minimum != null && value < schema.minimum) return false;
    if (schema.maximum != null && value > schema.maximum) return false;
  }
  if (Array.isArray(value)) {
    if (schema.minItems != null && value.length < schema.minItems) return false;
    if (schema.items && !value.every(el => matchesSchema(el, schema.items, defs))) return false;
  }
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    for (const req of schema.required ?? []) {
      if (!(req in value) || value[req] === undefined) return false;
    }
    for (const [k, propSchema] of Object.entries(schema.properties ?? {})) {
      if (k in value && value[k] !== undefined && !matchesSchema(value[k], propSchema, defs)) return false;
    }
  }
  return true;
}

test('openRelease resolves active concepts, filtered search, cross-stage paths, aliases, tombstones, and unknown keys', async () => {
  const eg = await openRelease({ root });
  const release = JSON.parse(await readFile(path.join(root, 'data/release.json'), 'utf8'));
  const pinnedSha = (await readFile(path.join(root, `data/edugraph-v${release.version}.tar.gz.sha256`), 'utf8')).trim().split(/\s+/)[0];
  assert.equal(eg.version, release.version);
  assert.equal(eg.archiveSha256, pinnedSha);

  // Filtered search must filter BEFORE truncation
  const musicHits = eg.search('知识、技能、方法', { subject: 'music', stage: 'junior', kind: 'knowledge_point', limit: 10 });
  assert.equal(musicHits.results.length, 2);

  // Active search + cross-stage path (junior 分式 pulls primary prerequisites)
  const fracExprKey = 'mathematics.junior.number-and-algebra.numbers-and-expressions.integral-and-fractional-expressions.fractional-expression';
  const pathRes = eg.learningPath(fracExprKey);
  assert.equal(pathRes.status, 'active');
  assert.ok(pathRes.steps.length >= 2);
  assert.ok(pathRes.steps.some(s => s.stage === 'primary'), 'Expected cross-stage primary prerequisite for junior 分式');

  // Historical alias (including multi-hop chains) redirects cleanly with provenance
  const aliasRow = JSON.parse((await readFile(path.join(root, `data/open/v${release.version}/keys/aliases.jsonl`), 'utf8')).split(/\r?\n/)[0]);
  const aliasLookup = eg.lookup(aliasRow.alias_key);
  assert.equal(aliasLookup.status, 'alias');
  assert.ok(aliasLookup.alias_chain.length >= 1);
  assert.equal(aliasLookup.alias_chain[0].to, aliasRow.target_key);
  assert.ok(aliasLookup.concept.key.endsWith('.carbon-oxygen-balance'));

  // Split tombstone returns ALL successors and is NEVER silently mastered when passed in --known
  const tombRow = JSON.parse((await readFile(path.join(root, `data/open/v${release.version}/keys/tombstones.jsonl`), 'utf8')).split(/\r?\n/)[0]);
  const tombLookup = eg.lookup(tombRow.key);
  assert.equal(tombLookup.status, 'tombstone');
  assert.equal(tombLookup.action, 'split');
  assert.equal(tombLookup.successors.length, tombRow.successors.length);
  const splitKnownPath = eg.learningPath(fracExprKey, { known: [tombRow.key] });
  assert.equal(splitKnownPath.known_applied.length, 0);
  assert.equal(splitKnownPath.known_ambiguous_split.length, 1);

  // Unknown key returns explicit unknown status
  const missing = eg.lookup('nonexistent.primary.topic.concept');
  assert.equal(missing.status, 'unknown');
});

test('openRelease resources and gaps preserve provenance metadata and non-empty hypotheses', async () => {
  const eg = await openRelease({ root });
  const fracKey = 'mathematics.primary.number-and-algebra.number-and-operations.decimals-and-fractions.fractions';
  const res = await eg.resources(fracKey);
  assert.equal(res.status, 'active');
  assert.ok(res.keypoints.length > 0 && res.keypoints.every(k => k.evidence_type === 'keypoint' && k.review_status && 'review_meta' in k));
  assert.ok(res.exercises.length > 0 && res.exercises.every(e => e.evidence_type === 'exercise' && e.review_status && 'review_meta' in e));
  assert.ok(res.standards.length > 0 && res.standards.every(s => s.evidence_type === 'curriculum_standard' && s.text && s.review_status));
  assert.ok(res.textbooks.length > 0 && res.textbooks.every(t => t.evidence_type === 'canonical_textbook' && typeof t.uncertain === 'boolean'));

  const fracExprKey = 'mathematics.junior.number-and-algebra.numbers-and-expressions.integral-and-fractional-expressions.fractional-expression';
  const gaps = eg.diagnoseGaps([fracExprKey]);
  assert.equal(gaps.evidence_type, 'prerequisite_hypothesis_ranking');
  assert.match(gaps.note, /hypothesis/i);
  assert.ok(gaps.hypotheses.length >= 1, 'Expected non-empty prerequisite hypotheses for junior 分式');
});

test('Formal JSON Schema validates 100% of ALL shipped JSON/JSONL records (zero skipped files) and rejects invalid primitives', async () => {
  const release = JSON.parse(await readFile(path.join(root, 'data/release.json'), 'utf8'));
  const schema = JSON.parse(await readFile(path.join(root, 'docs/schemas/k12-graph-v0.1.schema.json'), 'utf8'));
  const defs = schema.$defs;
  assert.equal(matchesSchema(17, schema, defs), false, 'Root schema must reject non-record primitive 17');
  assert.equal(matchesSchema({}, schema, defs), false, 'Root schema must reject empty object');

  const base = path.join(root, `data/open/v${release.version}`);
  const sv = path.join(root, 'data/open', release.sourceViews);

  async function walkAll(dir) {
    const out = [];
    for (const e of await readdir(dir, { withFileTypes: true })) {
      const full = path.join(dir, e.name);
      if (e.isDirectory()) out.push(...await walkAll(full));
      else if (e.isFile()) out.push(full);
    }
    return out;
  }

  const allFiles = [...await walkAll(base), ...await walkAll(sv)].filter(f => /\.(json|jsonl)$/.test(f));
  let totalRecords = 0;
  let validatedFiles = 0;
  for (const file of allFiles) {
    const rel = path.relative(root, file);
    if (file.endsWith('.json')) {
      const doc = JSON.parse(await readFile(file, 'utf8'));
      assert.equal(matchesSchema(doc, schema, defs), true, `Root schema rejected JSON document ${rel}`);
      totalRecords += 1;
    } else {
      const lines = (await readFile(file, 'utf8')).split(/\r?\n/).filter(Boolean);
      for (let i = 0; i < lines.length; i++) {
        const row = JSON.parse(lines[i]);
        assert.equal(matchesSchema(row, schema, defs), true, `Root schema rejected ${rel}:${i + 1}`);
        totalRecords += 1;
      }
    }
    validatedFiles += 1;
  }
  assert.equal(validatedFiles, allFiles.length);
  assert.ok(totalRecords > 300000, `Expected >300,000 validated records across all release files, got ${totalRecords}`);
});

test('Zero-dependency CLI, Node example, Python stdlib recipe, and CITATION.cff all work', async () => {
  const release = JSON.parse(await readFile(path.join(root, 'data/release.json'), 'utf8'));
  const pinnedSha = (await readFile(path.join(root, `data/edugraph-v${release.version}.tar.gz.sha256`), 'utf8')).trim().split(/\s+/)[0];

  const cliOut = JSON.parse(execFileSync('node', [path.join(root, 'scripts/query.mjs'), 'stats'], { cwd: root, encoding: 'utf8' }));
  assert.equal(cliOut.version, release.version);
  assert.equal(cliOut.archive_sha256, pinnedSha);
  assert.ok(Array.isArray(cliOut.errata));
  assert.equal(cliOut.errata.length, 0);

  const exOut = JSON.parse(execFileSync('node', [path.join(root, 'examples/query.mjs')], { cwd: root, encoding: 'utf8' }));
  assert.equal(exOut.version, release.version);
  assert.ok(exOut.learning_path_steps.length >= 1);
  assert.ok(exOut.counts.standards >= 1);

  const pyOut = JSON.parse(execFileSync(process.env.PYTHON || 'python3', [path.join(root, 'examples/query.py'), path.join(root, `data/edugraph-v${release.version}.tar.gz`)], { cwd: root, encoding: 'utf8' }));
  assert.equal(pyOut.version, release.version);
  assert.equal(pyOut.archive_sha256, pinnedSha);
  assert.ok(pyOut.standards.length >= 1);
  assert.ok(pyOut.successors_count >= 1);

  const cff = await readFile(path.join(root, 'CITATION.cff'), 'utf8');
  assert.ok(cff.includes(`version: "${release.version}"`));
  assert.match(cff, /^date-released: "\d{4}-\d{2}-\d{2}"$/m);
  assert.ok(cff.includes(pinnedSha));
});

test('fuzzySearch supports formulas, English slugs, typos, keypoint body, and 6-3 vs 5-4 grade filters', async () => {
  const root = path.resolve(fileURLToPath(new URL('../', import.meta.url)));
  const eg = await openRelease({ root });

  const pythFormula = await eg.fuzzySearch('a^2+b^2=c^2', { kind: 'knowledge_point', limit: 3 });
  assert.equal(pythFormula.results[0]?.name, '勾股定理');
  assert.equal(pythFormula.results[0]?.grade_summary?.system, '6-3');
  assert.equal(pythFormula.results[0]?.grade_summary?.min_grade, 8);
  assert.ok(pythFormula.results[0]?.matched_snippet?.includes('a²'));

  const pyth54 = await eg.fuzzySearch('a^2+b^2=c^2', { kind: 'knowledge_point', schoolSystem: '5-4', limit: 1 });
  assert.equal(pyth54.results[0]?.grade_summary?.system, '5-4');
  assert.equal(pyth54.results[0]?.grade_summary?.min_grade, 7);

  assert.equal((await eg.fuzzySearch('F=ma', { kind: 'knowledge_point', limit: 3 })).results[0]?.name, '牛顿运动定律');
  assert.equal((await eg.fuzzySearch('pythagorean theorem', { kind: 'knowledge_point', limit: 3 })).results[0]?.name, '勾股定理');
  assert.equal((await eg.fuzzySearch('2元1次方程', { kind: 'knowledge_point', limit: 3 })).results[0]?.name, '二元一次方程组');
  assert.equal((await eg.fuzzySearch('购股定理', { kind: 'knowledge_point', limit: 3 })).results[0]?.name, '勾股定理');
  assert.equal((await eg.fuzzySearch('求根公式', { kind: 'knowledge_point', limit: 3 })).results[0]?.name, '一元二次方程');
  assert.equal((await eg.fuzzySearch('zxqjv_blarg_999', { kind: 'knowledge_point', limit: 3 })).results.length, 0);

  // Empty query with grade/publisher filter lists matching curriculum nodes cleanly
  const pepG7Vol1 = await eg.fuzzySearch('', { subject: '数学', grade: '七上', publisher: '人教', limit: 50 });
  assert.ok(pepG7Vol1.total >= 20);
  assert.ok(pepG7Vol1.results.some(r => r.name === '一元一次方程'));
  assert.ok(!pepG7Vol1.results.some(r => r.name === '勾股定理'));

  const badGrade = await eg.fuzzySearch('', { subject: '数学', grade: '不存在的年级' });
  assert.equal(badGrade.total, 0);
  assert.ok(badGrade.warnings?.some(w => w.code === 'invalid_grade_filter'));

  // Regression: senior 高一/高二/高三 + university grade filters return results
  for (const g of ['高一', '高二', '高三']) {
    const res = await eg.fuzzySearch('', { subject: '数学', grade: g, publisher: '人教', limit: 5 });
    assert.ok(res.total > 0, `expected >0 results for senior grade ${g}`);
  }
  const univ = await eg.fuzzySearch('', { grade: '大学', limit: 5 });
  assert.ok(univ.total > 0);
  assert.ok(univ.results.every(r => r.stage === 'university'));

  // Regression: checkScope resolves formula-only out-of-scope questions via richIndex
  const eqKey = 'mathematics.junior.number-and-algebra.equations-and-inequalities.linear-equation-in-one-variable';
  const formulaScope = await eg.checkScope({ currentKey: eqKey, question: '求直角边 6 和 8 的斜边，直接套 a^2+b^2=c^2' });
  assert.equal(formulaScope.gate, 'out_of_scope');
  assert.ok(formulaScope.stop_before.some(item => item.name === '勾股定理'));

  // Regression: searchStandards accepts Chinese subject/stage aliases without unknown_filter_value warning
  const stdRes = await eg.searchStandards('方程', { subject: '数学', stage: '初中', limit: 10 });
  assert.ok(stdRes.total > 0);
  assert.ok(!(stdRes.warnings ?? []).some(w => w.code === 'unknown_filter_value'));

  // Regression: CLI accepts --school-system alias alongside --system
  const cli54 = JSON.parse(execFileSync(process.execPath, [
    path.join(root, 'scripts/query.mjs'),
    'search', 'a^2+b^2=c^2', '--kind', 'knowledge_point', '--school-system', '5-4', '--limit', '1',
  ], { cwd: root, encoding: 'utf8' }));
  assert.equal(cli54.results[0]?.grade_summary?.system, '5-4');
  assert.equal(cli54.results[0]?.grade_summary?.min_grade, 7);

  // Regression: examples/query.py errors cleanly when --expected-sha256 has no value
  let pyFailed = false;
  try {
    execFileSync('python3', [path.join(root, 'examples/query.py'), '--expected-sha256'], { cwd: root, stdio: 'pipe' });
  } catch (err) {
    pyFailed = err.status !== 0;
  }
  assert.equal(pyFailed, true);
});
