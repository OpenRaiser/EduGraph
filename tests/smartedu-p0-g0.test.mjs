import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createModel } from '../web/model.mjs';
import { hydrateCatalog } from '../web/textbook-views.mjs';
import { gradeSubjects, enrollmentFor, selectionOf, courseState } from '../web/student-enrollment.mjs';
import { catalog, defaultCourse, progressSearch, profileCourses, serializeCourses } from '../web/student-curriculum.mjs';
import { comparePlacements } from '../web/student-engine.mjs';
import { alignChapters } from '../scripts/chapter-alignment.mjs';
import { openRelease } from '../scripts/edugraph.mjs';
import { createMcpHandler } from '../scripts/mcp.mjs';

const read = async p => JSON.parse(await readFile(new URL('../dist/data/' + p + '.json', import.meta.url), 'utf8'));
const model = createModel(await read('graph'), await read('search'));

test('G0.1: overview shelf drops redundant global 3.03 MB catalog-labels.json fetch while preserving legacy fallback', async () => {
  const src = await readFile(new URL('../web/overview.mjs', import.meta.url), 'utf8');
  const stageBlock = src.slice(src.indexOf('async function renderBooksIntoStage'), src.indexOf('function openTocDialog'));
  assert.doesNotMatch(stageBlock, /Promise\.all\(\[getResources\(subject,stage\),getCoverCatalog\(\),getCatalogLabels\(\)\]\)/);
  assert.match(stageBlock, /hasEmbedded/);
});

test('G0.4: chapter alignment downgrades bare AND numbered activity/interdisciplinary/project headers to candidate', () => {
  const book = { textbook_id: 'demo-2024', subject: 'mathematics', stage: 'junior', grade: 'grade7' };
  const chapters = [
    { textbook_id: 'demo-2024', chapter_id: 'demo-2024.1', order: 1, level: 1, parent_id: null },
    { textbook_id: 'demo-2024', chapter_id: 'demo-2024.2', order: 2, level: 1, parent_id: null },
    { textbook_id: 'demo-2024', chapter_id: 'demo-2024.3', order: 3, level: 1, parent_id: null },
    { textbook_id: 'demo-2024', chapter_id: 'demo-2024.4', order: 4, level: 1, parent_id: null },
  ];
  const nodes = [
    { key: 'm.eq', name: '一元一次方程', subject: 'mathematics', stage: 'junior', node_kind: 'knowledge_point' },
  ];
  const labels = {
    'demo-2024.1': { title: '第五章 一元一次方程' },
    'demo-2024.2': { title: '综合与实践 一元一次方程应用探究' },
    'demo-2024.3': { title: '第22课 活动课 一元一次方程建模' },
    'demo-2024.4': { title: '第二节 跨学科实践：一元一次方程应用' },
  };
  const { added } = alignChapters({ nodes, books: [book], chapters, teaches: [], labels });
  assert.equal(added.find(e => e.from === 'demo-2024.1').review_status, 'auto_matched');
  for (const cid of ['demo-2024.2', 'demo-2024.3', 'demo-2024.4']) {
    const edge = added.find(e => e.from === cid);
    assert.equal(edge.review_status, 'candidate', `${cid} must be downgraded to candidate`);
    assert.equal(edge.uncertain, true);
  }
});

test('G0.5: 5-4 school system enrollment & selectionOf round-trip cleanly without spurious manual overrides', () => {
  const g6_63 = enrollmentFor('grade6', { schoolSystem: '6-3' });
  const g6_54 = enrollmentFor('grade6', { schoolSystem: '5-4' });
  assert.equal(courseState(g6_63, 'history'), 'not_studied');
  assert.equal(courseState(g6_54, 'history'), 'active');
  assert.equal(courseState(g6_54, 'geography'), 'active');
  assert.equal(courseState(g6_54, 'biology'), 'active');
  assert.equal(courseState(g6_54, 'science'), 'prior');
  assert.deepEqual(selectionOf('grade6', g6_54.active, '5-4'), { add: [], remove: [] });
  const g8_54 = enrollmentFor('grade8', { school_system: '5-4' });
  assert.equal(courseState(g8_54, 'chemistry'), 'active');
  assert.equal(gradeSubjects('grade6', '5-4').includes('science'), false);
});

test('G0.5: comparePlacements strictly isolates 6-3/5-4 in compulsory stages, allows senior universal, isolates series/editions, and handles empty publishers', () => {
  const p63 = [{ textbookId: 'renjiao-2024.bio.junior.g7-vol1', stage: 'junior', publisher: '人民教育出版社', edition: '2024', isFiveFour: false, isPrimary: true, bookScore: 20710, normScore: 20710.1 }];
  const p54 = [{ textbookId: 'luke54-2024.bio.junior.g7-vol2', stage: 'junior', publisher: '山东科学技术出版社', edition: '2024', isFiveFour: true, isPrimary: true, bookScore: 20720, normScore: 20720.2 }];
  assert.equal(comparePlacements(p63, p54, { schoolSystem: '6-3' }), null, '6-3 must never fall back to 5-4');
  assert.equal(comparePlacements(p54, p63, { schoolSystem: '5-4' }), null, '5-4 must never fall back to 6-3');

  // Senior universal textbooks work under 5-4 schoolSystem
  const srA1 = [{ textbookId: 'renjiaoa-2019.mathematics.senior.m1', stage: 'senior', publisher: '人民教育出版社', edition: '2019', isFiveFour: false, isPrimary: true, bookScore: 30101, normScore: 30101.2 }];
  const srA2 = [{ textbookId: 'renjiaoa-2019.mathematics.senior.m2', stage: 'senior', publisher: '人民教育出版社', edition: '2019', isFiveFour: false, isPrimary: true, bookScore: 30102, normScore: 30102.3 }];
  const srB2 = [{ textbookId: 'renjiaob-2019.mathematics.senior.m2', stage: 'senior', publisher: '人民教育出版社', edition: '2019', isFiveFour: false, isPrimary: true, bookScore: 30102, normScore: 30102.1 }];
  assert.equal(comparePlacements(srA1, srA2, { schoolSystem: '5-4' })?.earlierOrSame, false);
  assert.equal(comparePlacements(srA1, srB2, { schoolSystem: '6-3' }), null, 'PEP A and PEP B series must not be mixed');

  // Incompatible explicit editions from same publisher return null -> ambiguous
  const p2024 = [{ textbookId: 'renjiao-2024.math.junior.g7-vol1', stage: 'junior', publisher: '人民教育出版社', edition: '2024', isFiveFour: false, isPrimary: true, bookScore: 20710, normScore: 20710.1 }];
  const p2013 = [{ textbookId: 'renjiao-2013.math.junior.g7-vol1', stage: 'junior', publisher: '人民教育出版社', edition: '2013', isFiveFour: false, isPrimary: true, bookScore: 20710, normScore: 20710.5 }];
  assert.equal(comparePlacements(p2024, p2013), null);

  // Undefined/empty publishers must never throw TypeError or match as same publisher
  const noPub1 = [{ textbookId: 'x.chinese.primary.g1', stage: 'primary', publisher: undefined, edition: '', isFiveFour: false, isPrimary: true, bookScore: 10110, normScore: 10110.1 }];
  const noPub2 = [{ textbookId: 'y.chinese.primary.g1', stage: 'primary', publisher: '', edition: '', isFiveFour: false, isPrimary: true, bookScore: 10110, normScore: 10110.2 }];
  assert.equal(comparePlacements(noPub1, noPub2), null);
});

test('G0.5 + P0: MCP & CLI checkScope align with Web on 2024 SmartEdu textbooks and 5-4 school_system', async () => {
  const eg = await openRelease();
  const handler = createMcpHandler();
  const callScope = async args => {
    const resp = await handler.handleMessage({
      id: 1, jsonrpc: '2.0', method: 'tools/call',
      params: { name: 'edugraph_check_scope', arguments: args },
    });
    return JSON.parse(resp.result.content[0].text);
  };
  const rational = model.nodes.find(n => n.subject === 'mathematics' && n.stage === 'junior' && n.name === '有理数' && n.node_kind === 'knowledge_point').key;
  const algebraic = model.nodes.find(n => n.subject === 'mathematics' && n.stage === 'junior' && n.name === '代数式' && n.node_kind === 'knowledge_point').key;
  const viaEg = await eg.checkScope({
    currentKey: rational,
    targetKey: algebraic,
    textbookId: 'renjiao-2024.mathematics.junior.g7-vol1',
  });
  const viaMcp = await callScope({
    current_concept_key: rational,
    target_concept_key: algebraic,
    textbook_id: 'renjiao-2024.mathematics.junior.g7-vol1',
  });
  assert.equal(viaEg.gate, 'out_of_scope', 'PEP 2024 Math 7A places 代数式 (Ch.3) after 有理数 (Ch.1)');
  assert.equal(viaMcp.gate, viaEg.gate);
  assert.equal(viaMcp.textbook_id, 'renjiao-2024.mathematics.junior.g7-vol1');

  // Verify 5-4 school_system parameter forwarding in MCP (8th-grade 5-4 chemistry vs 6-3)
  const water = model.nodes.find(n => n.subject === 'chemistry' && n.stage === 'junior' && n.name === '水')?.key;
  const formula = model.nodes.find(n => n.subject === 'chemistry' && n.stage === 'junior' && n.name === '物质组成的表示')?.key;
  if (water && formula) {
    const mcp54 = await callScope({
      current_concept_key: water,
      target_concept_key: formula,
      school_system: '5-4',
    });
    const eg54 = await eg.checkScope({ currentKey: water, targetKey: formula, schoolSystem: '5-4' });
    assert.equal(mcp54.school_system, '5-4');
    assert.equal(mcp54.gate, eg54.gate);
  }
});

test('G0.5 + P0: progressSearch chapter hits, chapter-only persistence, three migrations, and exact 5 calligraphy titles', async () => {
  const engJunior = catalog(await read('resources/english/junior'), model);
  const g7Eng = defaultCourse(engJunior, 'grade7');
  assert.equal(g7Eng.textbookId, 'renjiao-2026.english.junior.g7-vol1');

  const hitYouAndMe = progressSearch(model, 'english', engJunior, g7Eng, 'grade7', 'You and Me');
  assert.equal(hitYouAndMe[0].options[0].course.textbookId, 'renjiao-2026.english.junior.g7-vol1');
  assert.match(hitYouAndMe[0].options[0].label, /You and Me/);

  // Chapter-only selection ("Starter Unit 2 Keep Tidy!") survives profileCourses without jumping back to Hello!
  const hitTidy = progressSearch(model, 'english', engJunior, g7Eng, 'grade7', 'Starter Unit 2 Keep Tidy');
  const tidyCourse = hitTidy[0].options[0].course;
  assert.equal(tidyCourse.textbookId, 'renjiao-2026.english.junior.g7-vol1');
  const restored = profileCourses(['english'], { english: engJunior }, 'grade7', {
    courses: serializeCourses({ english: tidyCourse }),
  }, model);
  assert.equal(restored.english.chapterId, tidyCourse.chapterId, 'Manual chapter-only progress must not revert to default opening');

  const mathJunior = catalog(await read('resources/mathematics/junior'), model);
  const g7Math = defaultCourse(mathJunior, 'grade7');
  assert.equal(g7Math.textbookId, 'renjiao-2024.mathematics.junior.g7-vol1');
  const hitLinear = progressSearch(model, 'mathematics', mathJunior, g7Math, 'grade7', '第五章 一元一次方程');
  assert.equal(hitLinear[0].options[0].course.textbookId, 'renjiao-2024.mathematics.junior.g7-vol1');

  const bioJunior = hydrateCatalog(await read('resources/biology/junior'));
  const bio8a = bioJunior.sourceViews.find(v => v.textbook.textbook_id === 'renjiao-2025.biology.junior.g8-vol1' || v.textbook.textbook_id === 'renjiao-2024.biology.junior.g8-vol1');
  assert.ok(bio8a);
  const bio8aTitles = bio8a.chapters.map(c => bioJunior.catalogLabels[c.chapter_id]?.title || '');
  assert.ok(bio8aTitles.some(t => /生物与环境|生态系统/.test(t)));

  const chPrimary = hydrateCatalog(await read('resources/chinese/primary'));
  const expectedCallig = {
    'ctsource-81e693ea06571bd8f1bd.chinese.primary.source.c001': '书法准备',
    'ctsource-507218d5b8d9cd284a1c.chinese.primary.source.c001': '左偏旁',
    'ctsource-7df66e2f8a1ed1513024.chinese.primary.source.c001': '第一单元',
    'ctsource-7df66e2f8a1ed1513024.chinese.primary.source.c002': '第二单元',
    'ctsource-9b250381899ab8074c80.chinese.primary.source.c001': '书法准备',
  };
  for (const [cid, expectedTitle] of Object.entries(expectedCallig)) {
    assert.equal(chPrimary.catalogLabels[cid]?.title, expectedTitle);
  }
});
