import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { createModel } from '../web/model.mjs';
import { hydrateCatalog, unifiedVolumes } from '../web/textbook-views.mjs';
import { shelfEntries, sortShelfEntries, isSupplementaryTextbook, isNewStandardBook } from '../web/overview.mjs';
import { catalog, bookCourse, filterPlacements } from '../web/student-curriculum.mjs';
import { buildAdjacency } from '../web/student-engine.mjs';
import { coursePlacements } from '../web/student-demo.mjs';
import { checkCourseScope } from '../web/student-analysis.mjs';
import { enrollmentFor } from '../web/student-enrollment.mjs';
import { alignChapters } from '../scripts/chapter-alignment.mjs';
import { compileExternalSupplements } from '../scripts/catalog-supplements.mjs';
import { resolveVolumes } from '../scripts/volume-index.mjs';
import { openRelease } from '../scripts/edugraph.mjs';
import { createMcpHandler } from '../scripts/mcp.mjs';

const readDist = async p => JSON.parse(await readFile(new URL('../dist/' + p, import.meta.url), 'utf8'));
const readRepo = async p => JSON.parse(await readFile(new URL('../' + p, import.meta.url), 'utf8'));

test('Phase A.1: all SmartEdu editions resolve to distinct default groups with zero editor/history collisions and zero inverted printing years', async () => {
  const smartedu = await readRepo('catalog-supplements/smartedu-textbooks.json');
  assert.ok(smartedu.books.length >= 310, `Expected >=310 SmartEdu books (230 Phase A + 80 Phase B), got ${smartedu.books.length}`);
  for (const b of smartedu.books) {
    if (Number.isInteger(b.edition_year) && Number.isInteger(b.printing_year)) {
      assert.ok(b.printing_year >= b.edition_year, `${b.textbook_id}: printing_year ${b.printing_year} < edition_year ${b.edition_year}`);
    }
  }

  // compileExternalSupplements rejects printing_year < edition_year
  assert.throws(() => compileExternalSupplements({
    schema: 1,
    provider: 'smartedu',
    books: [{
      source_id: 'smartedu-source-00000000000000000001',
      textbook_id: 'demo-2026.english.primary.g3-vol1',
      content_id: '00000000-0000-4000-8000-000000000001',
      source_url: 'https://basic.smartedu.cn/tchMaterial/detail?contentType=assets_document&contentId=00000000-0000-4000-8000-000000000001&catalogType=tchMaterial&subCatalog=dzjc',
      subject: 'english', stage: 'primary', publisher: '示例出版社', series: '义务教育教科书',
      edition: '2026', edition_year: 2026, printing_year: 2024, grade: 'grade3', volume: 'vol1', volume_label: '三年级上册',
      method: 'printed-toc', pdf_pages: [1], existing_textbook_ids: [],
      items: [{ title: 'Unit 1 Hello', level: 1, page_start: 1 }],
    }],
  }), /printing_year < edition_year/);

  // resolveVolumes isolates different editors and Chinese vs World history
  const editorRes = resolveVolumes({
    textbooks: [
      { textbook_id: 'pep-wu-2022.english.primary.g3-vol1', subject: 'english', stage: 'primary', publisher: '人民教育出版社', series: '义务教育教科书', variant: '（主编：吴欣）', edition: '2022', grade: 'grade3', volume: 'vol1' },
    ],
    sourceBooks: [
      { textbook_id: 'pep-2026.english.primary.g3-vol1-miao', subject: 'english', stage: 'primary', publisher: '人民教育出版社', series: '义务教育教科书', variant: '（精通）（主编：苗兴伟）', edition: '2026', grade: 'grade3', volume: 'vol1' },
    ],
    sourceLinks: [
      { source_id: 'src1', source_textbook_id: 'pep-2026.english.primary.g3-vol1-miao', existing_textbook_ids: ['pep-wu-2022.english.primary.g3-vol1'], source_url: 'https://basic.smartedu.cn/tchMaterial/detail?contentId=1' },
    ],
  });
  assert.equal(editorRes.stats.groups, 2, 'Different editors must not be merged into the same family');

  // Verify built dist has all 310 SmartEdu books as distinct preferred shelf cards
  const manifest = await readDist('data/manifest.json');
  const smartIds = new Set(smartedu.books.map(b => b.textbook_id));
  const preferredSmart = new Set();
  const groupToSmart = new Map();
  for (const { subject, stage } of manifest.scopes) {
    const shard = hydrateCatalog(await readDist(`data/resources/${subject}/${stage}.json`));
    for (const v of unifiedVolumes(shard)) {
      if (smartIds.has(v.book.textbook_id)) {
        if (v.preferred) preferredSmart.add(v.book.textbook_id);
        const list = groupToSmart.get(v.groupId) ?? [];
        list.push(v.book.textbook_id);
        groupToSmart.set(v.groupId, list);
      }
    }
  }
  const collisions = [...groupToSmart.entries()].filter(([, list]) => list.length > 1);
  assert.deepEqual(collisions, [], 'No two SmartEdu editions should share the same volume group');
  assert.equal(preferredSmart.size, smartedu.books.length, 'All SmartEdu textbooks should be default cards in their respective groups');
});

test('Phase A.2: bookshelf prioritizes main textbooks and verified 2022-standard new editions ahead of old covers and supplements', async () => {
  const covers = await readDist('assets/covers/catalog.json');
  const checkTopNew = async (subject, stage) => {
    const shard = await readDist(`data/resources/${subject}/${stage}.json`);
    const cards = sortShelfEntries(shelfEntries(unifiedVolumes(shard), subject, stage, covers));
    assert.ok(cards.length > 0, `${subject}/${stage} should have shelf cards`);
    assert.equal(isSupplementaryTextbook(cards[0].book), false, `${subject}/${stage} first card must be a main textbook`);
    assert.equal(isNewStandardBook(cards[0].book), true, `${subject}/${stage} first card must be a 2022-standard / new edition`);
    assert.equal(cards[0].book.source, 'smartedu_supplement', `${subject}/${stage} first card must surface SmartEdu edition`);
    // Every supplementary book must come strictly after every main textbook
    let sawSupplement = false;
    for (const c of cards) {
      const sup = isSupplementaryTextbook(c.book);
      if (sup) sawSupplement = true;
      else assert.equal(sawSupplement, false, `${subject}/${stage}: main textbook ${c.book.textbook_id} appeared after supplementary material`);
    }
    return cards;
  };

  await checkTopNew('english', 'primary');
  await checkTopNew('chinese', 'primary');
  await checkTopNew('mathematics', 'primary');
  await checkTopNew('science', 'primary');
  await checkTopNew('english', 'junior');
  await checkTopNew('biology', 'junior');
  await checkTopNew('mathematics', 'junior');
  await checkTopNew('physics', 'junior');
  await checkTopNew('chemistry', 'junior');
  await checkTopNew('geography', 'junior');
  await checkTopNew('science', 'junior');
});

test('Phase A.3: 5-4 junior grade6 textbooks match junior 7-9 concepts while still blocking grade 8-9 concepts', async () => {
  const book = { textbook_id: 'hujiao54-2024.mathematics.junior.g6-vol1-ff', subject: 'mathematics', stage: 'junior', grade: 'grade6', school_system: '5-4' };
  const chapters = [
    { textbook_id: book.textbook_id, chapter_id: `${book.textbook_id}.1`, order: 1, level: 1, parent_id: null },
    { textbook_id: book.textbook_id, chapter_id: `${book.textbook_id}.2`, order: 2, level: 1, parent_id: null },
  ];
  const nodes = [
    { key: 'm.rational', name: '有理数', subject: 'mathematics', stage: 'junior', node_kind: 'knowledge_point', grade_band: '7-9' },
    { key: 'm.quad', name: '一元二次方程', subject: 'mathematics', stage: 'junior', node_kind: 'knowledge_point', grade_band: '8-9' },
  ];
  const labels = {
    [`${book.textbook_id}.1`]: { title: '第一章 有理数' },
    [`${book.textbook_id}.2`]: { title: '第二章 一元二次方程' },
  };
  const { added } = alignChapters({ nodes, books: [book], chapters, teaches: [], labels });
  assert.equal(added.find(e => e.from === `${book.textbook_id}.1`).review_status, 'auto_matched');
  assert.equal(added.find(e => e.from === `${book.textbook_id}.2`).review_status, 'candidate');

  // Verify real built 5-4 grade6 SmartEdu textbooks now have substantial automatic alignments (was 0)
  const manifest = await readDist('data/manifest.json');
  let autoCount = 0;
  for (const { subject, stage } of manifest.scopes) {
    if (stage !== 'junior') continue;
    const shard = hydrateCatalog(await readDist(`data/resources/${subject}/${stage}.json`));
    for (const v of shard.sourceViews) {
      if (v.textbook.source === 'smartedu_supplement' && v.textbook.grade === 'grade6' && v.textbook.school_system === '5-4') {
        for (const links of Object.values(v.chapterConcepts ?? {})) {
          if (links.some(l => l.review_status === 'auto_matched')) autoCount++;
        }
      }
    }
  }
  assert.ok(autoCount >= 80, `Expected >=80 auto_matched chapters across 5-4 grade6 junior textbooks, got ${autoCount}`);
});

test('Phase A.4: candidate progress is isolated in Web checkCourseScope and aligns with CLI/MCP chapter_id & progress_evidence', async () => {
  const graph = await readDist('data/graph.json');
  const search = await readDist('data/search.json');
  const model = createModel(graph, search);
  const adj = buildAdjacency(model);

  const pythag = model.nodes.find(n => n.subject === 'mathematics' && n.stage === 'junior' && n.name === '勾股定理' && n.node_kind === 'knowledge_point').key;
  const triangle = model.nodes.find(n => n.subject === 'mathematics' && n.stage === 'junior' && n.name === '三角形及其性质' && n.node_kind === 'knowledge_point').key;
  const congruent = model.nodes.find(n => n.subject === 'mathematics' && n.stage === 'junior' && n.name === '全等三角形' && n.node_kind === 'knowledge_point').key;

  // 1. Web candidate progress isolation
  const candState = {
    curKey: congruent,
    enrollment: enrollmentFor('grade8', { schoolSystem: '6-3' }),
    courses: {
      mathematics: { mode: 'auto', key: congruent, textbookId: 'renjiao-2024.mathematics.junior.g8-vol1', chapterId: 'renjiao-2024.mathematics.junior.g8-vol1.supplement.1', candidate: true },
    },
  };
  const webCandSame = checkCourseScope({ model, adj, state: candState, targetKey: congruent });
  assert.equal(webCandSame.status, 'learned');
  const webCandOther = checkCourseScope({ model, adj, state: candState, targetKey: triangle });
  assert.equal(webCandOther.status, 'ambiguous');
  assert.equal(webCandOther.relation, 'candidate_progress');

  // 2. CLI + MCP exact chapter_id disambiguation for repeated concept in lujiao54-2025.mathematics.junior.g7-vol1-ff
  const eg = await openRelease();
  const handler = createMcpHandler();
  const callTool = async (name, args) => {
    const resp = await handler.handleMessage({
      id: 1, jsonrpc: '2.0', method: 'tools/call',
      params: { name, arguments: args },
    });
    assert.equal(resp.result.isError, undefined);
    return JSON.parse(resp.result.content[0].text);
  };

  const chapter19 = 'lujiao54-2025.mathematics.junior.g7-vol1-ff.supplement.3.3';
  const egCh19 = await eg.checkScope({
    currentKey: pythag,
    targetKey: triangle,
    textbookId: 'lujiao54-2025.mathematics.junior.g7-vol1-ff',
    chapterId: chapter19,
    schoolSystem: '5-4',
  });
  const mcpCh19 = await callTool('edugraph_check_scope', {
    current_concept_key: pythag,
    target_concept_key: triangle,
    textbook_id: 'lujiao54-2025.mathematics.junior.g7-vol1-ff',
    chapter_id: chapter19,
    school_system: '5-4',
  });
  assert.equal(egCh19.gate, 'learned');
  assert.equal(mcpCh19.gate, 'learned');
  assert.equal(mcpCh19.chapter_id, chapter19);

  // 3. CLI + MCP candidate progress isolation matches Web
  const mcpCand = await callTool('edugraph_check_scope', {
    current_concept_key: congruent,
    target_concept_key: triangle,
    textbook_id: 'renjiao-2024.mathematics.junior.g8-vol1',
    chapter_id: 'renjiao-2024.mathematics.junior.g8-vol1.supplement.1',
    progress_evidence: 'candidate',
  });
  assert.equal(mcpCand.gate, 'ambiguous');
  assert.equal(mcpCand.steps[0].relation, 'candidate_progress');

  // 4. Even without progress_evidence, specifying a non-primary chapter_id must not jump to another chapter in the same book
  const mcpWrongChap = await callTool('edugraph_check_scope', {
    current_concept_key: congruent,
    target_concept_key: triangle,
    textbook_id: 'renjiao-2024.mathematics.junior.g8-vol1',
    chapter_id: 'renjiao-2024.mathematics.junior.g8-vol1.supplement.1',
  });
  assert.equal(mcpWrongChap.gate, 'ambiguous');

  // 5. edugraph_simulate_student forwards school_system, textbook_id, chapter_id, progress_evidence
  const sim = await callTool('edugraph_simulate_student', {
    current_concept_key: congruent,
    question: '请用三角形及其性质证明这个结论',
    school_system: '6-3',
    textbook_id: 'renjiao-2024.mathematics.junior.g8-vol1',
    chapter_id: 'renjiao-2024.mathematics.junior.g8-vol1.supplement.1',
    progress_evidence: 'candidate',
  });
  assert.equal(sim.scope.gate, 'ambiguous');

  // 6. edugraph_evaluate_tutor forwards textbook_id, chapter_id, progress_evidence
  const evalRes = await callTool('edugraph_evaluate_tutor', {
    current_concept_key: congruent,
    question: '请用三角形及其性质证明这个结论',
    tutor_reply: '我们先回忆一下你刚学过的全等三角形判定条件，你觉得哪两条边对应相等？',
    school_system: '6-3',
    textbook_id: 'renjiao-2024.mathematics.junior.g8-vol1',
    chapter_id: 'renjiao-2024.mathematics.junior.g8-vol1.supplement.1',
    progress_evidence: 'candidate',
  });
  assert.equal(evalRes.scope_gate, 'ambiguous');
});

test('Phase B audit regressions: polarity/generic/interdisciplinary guards, CLI flags, and cross-semester Web/MCP parity', async () => {
  // 1. Built shards no longer auto-match inverted/misleading titles or numbered chemistry interdisciplinary activities
  const bioShard = hydrateCatalog(await readDist('data/resources/biology/junior.json'));
  const bioBook = bioShard.sourceViews.find(v => v.textbook.textbook_id === 'sujiao-2024.biology.junior.g7-vol1');
  const vertLinks = bioBook.chapterConcepts['sujiao-2024.biology.junior.g7-vol1.supplement.2.2.2'] ?? [];
  assert.equal(vertLinks.some(l => l.review_status === 'auto_matched'), false, '脊椎动物 must never auto-match 无脊椎动物');

  const physShard = hydrateCatalog(await readDist('data/resources/physics/junior.json'));
  const physG8V1 = physShard.sourceViews.find(v => v.textbook.textbook_id === 'renjiao-2024.physics.junior.g8-vol1');
  const mechMotion = physG8V1.chapterConcepts['renjiao-2024.physics.junior.g8-vol1.supplement.2'] ?? [];
  assert.equal(mechMotion.some(l => l.review_status === 'auto_matched'), false, '机械运动 must not auto-match generic 机械');

  const chemShard = hydrateCatalog(await readDist('data/resources/chemistry/junior.json'));
  const chemG9V1 = chemShard.sourceViews.find(v => v.textbook.textbook_id === 'renjiao-2024.chemistry.junior.g9-vol1');
  for (const [cid, links] of Object.entries(chemG9V1.chapterConcepts ?? {})) {
    const title = chemShard.catalogLabels?.[cid]?.title ?? '';
    if (/跨学科实践活动\d+/.test(title)) {
      assert.equal(links.some(l => l.review_status === 'auto_matched'), false, `${cid} (${title}) must be guarded as candidate`);
    }
  }

  const sciShard = hydrateCatalog(await readDist('data/resources/science/primary.json'));
  const sujiaoSci = sciShard.sourceViews.find(v => v.textbook.textbook_id === 'sujiao-2025.science.primary.g3-vol2');
  const stonePlant = sujiaoSci.chapterConcepts['sujiao-2025.science.primary.g3-vol2.supplement.3.4'] ?? [];
  assert.equal(stonePlant.some(l => l.review_status === 'auto_matched'), false, '石头上的植物 must not auto-match 岩石');

  const jiaokeSci = sciShard.sourceViews.find(v => v.textbook.textbook_id === 'jiaoke-2024.science.primary.g5-vol1');
  const moonCar = jiaokeSci.chapterConcepts['jiaoke-2024.science.primary.g5-vol1.supplement.3.6'] ?? [];
  assert.equal(moonCar.some(l => l.review_status === 'auto_matched'), false, '制作“月球小车” must not auto-match 月球');

  // 2. Web vs MCP cross-semester parity on SmartEdu 2024 PEP junior physics (G8 Vol1 光的折射 -> G8 Vol2 功率)
  const graph = await readDist('data/graph.json');
  const model = createModel(graph, null);
  const adj = buildAdjacency(model);
  const refraction = model.nodes.find(n => n.subject === 'physics' && n.stage === 'junior' && n.name === '光的折射' && n.node_kind === 'knowledge_point');
  const power = model.nodes.find(n => n.subject === 'physics' && n.stage === 'junior' && n.name === '功率' && n.node_kind === 'knowledge_point');
  const physBooks = catalog(physShard, model, { subject: 'physics', stage: 'junior' });
  const pepG8V1 = physBooks.find(b => b.textbook_id === 'renjiao-2024.physics.junior.g8-vol1');
  const refPoint = pepG8V1.points.find(p => p.node.key === refraction.key && p.primary);
  assert.ok(refPoint, 'PEP 2024 G8 Vol1 should have a primary 光的折射 placement');
  const course = bookCourse(pepG8V1, refPoint);
  const placements = coursePlacements(physBooks);
  const webCheck = checkCourseScope({
    model, adj,
    state: { curKey: refraction.key, enrollment: enrollmentFor('grade8', { schoolSystem: '6-3' }), courses: { physics: course } },
    targetKey: power.key,
    getPlacements: node => filterPlacements(placements.get(node.id), course, node),
  });
  assert.equal(webCheck.status, 'out_of_scope', 'Web must recognize G8 Vol2 功率 as out_of_scope from G8 Vol1 光的折射');

  // 3. CLI executable supports --chapter and --progress-evidence
  const changeOfState = model.nodes.find(n => n.subject === 'physics' && n.stage === 'junior' && n.name === '物态变化' && n.node_kind === 'knowledge_point');
  const temperature = model.nodes.find(n => n.subject === 'physics' && n.stage === 'junior' && n.name === '温度' && n.node_kind === 'knowledge_point');
  const cliOut = JSON.parse(execFileSync(process.execPath, [
    'scripts/query.mjs', 'scope', changeOfState.key,
    '--target', temperature.key,
    '--textbook', 'renjiao-2024.physics.junior.g8-vol1',
    '--chapter', 'renjiao-2024.physics.junior.g8-vol1.supplement.4.3',
  ], { cwd: new URL('../', import.meta.url), encoding: 'utf8' }));
  assert.equal(cliOut.gate, 'learned', 'CLI --chapter must disambiguate .supplement.4.3 after 温度');

  const cliCand = JSON.parse(execFileSync(process.execPath, [
    'scripts/query.mjs', 'scope', changeOfState.key,
    '--target', temperature.key,
    '--textbook', 'renjiao-2024.physics.junior.g8-vol1',
    '--chapter', 'renjiao-2024.physics.junior.g8-vol1.supplement.4.3',
    '--progress-evidence', 'candidate',
  ], { cwd: new URL('../', import.meta.url), encoding: 'utf8' }));
  assert.equal(cliCand.gate, 'ambiguous', 'CLI --progress-evidence candidate must isolate unverified progress');
});
