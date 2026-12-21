import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createModel } from '../web/model.mjs';
import { hydrateCatalog, unifiedVolumes } from '../web/textbook-views.mjs';
import { shelfEntries, sortShelfEntries, isSupplementaryTextbook, isNewStandardBook } from '../web/overview.mjs';
import { buildAdjacency } from '../web/student-engine.mjs';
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

  // Verify built dist has all 230 SmartEdu books as distinct preferred shelf cards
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
});
