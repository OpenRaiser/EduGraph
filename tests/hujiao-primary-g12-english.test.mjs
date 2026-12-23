import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { compileRegionalSupplements } from '../scripts/catalog-supplements.mjs';
import { hydrateCatalog, unifiedVolumes, supplementLabel } from '../web/textbook-views.mjs';
import { openRelease } from '../scripts/edugraph.mjs';

const readDist = async p => JSON.parse(await readFile(new URL('../dist/' + p, import.meta.url), 'utf8'));

test('compileRegionalSupplements enforces schema, allowlisted hosts, identity consistency, and non-decreasing pages', () => {
  const valid = {
    schema: 1,
    provider: 'regional_verified',
    books: [{
      source_id: 'regional-source-demo-g1v1',
      textbook_id: 'demo-ref.english.primary.g1-vol1',
      source_url: 'https://www.renjiaoshe.com/jiaocai/2092.html',
      subject: 'english',
      stage: 'primary',
      publisher: '上海教育出版社',
      series: '义务教育教科书',
      edition: null,
      school_system: '6-3',
      grade: 'grade1',
      volume: 'vol1',
      volume_label: '一年级上册',
      method: 'reference-toc',
      pdf_pages: [],
      items: [{ title: 'Unit 1 Hello', level: 1, page_start: 2 }, { title: 'Unit 2 Hi', level: 1, page_start: 8 }],
    }],
  };
  const compiled = compileRegionalSupplements(valid);
  assert.equal(compiled.sourceBooks.length, 1);
  assert.equal(compiled.sourceBooks[0].source, 'regional_supplement');
  assert.equal(compiled.sourceBooks[0].toc_verification, 'reference');
  assert.equal(supplementLabel(compiled.provenance.get('regional-source-demo-g1v1')), '公开目录核验补录');

  for (const mutate of [
    b => { b.source_url = 'https://evil.example/toc.html'; },
    b => { b.source_url = 'https://www.renjiaoshe.com/yingyu/niujinshanghaiban/'; },
    b => { b.source_url = 'https://www.renjiaoshe.com:8443/jiaocai/2092.html'; },
    b => { b.source_url = 'https://www.renjiaoshe.com/jiaocai/2092.html?foo=1'; },
    b => { b.method = 'publisher-toc'; },
    b => { b.source_url = 'https://www.seph.com.cn/'; b.method = 'publisher-toc'; },
    b => { b.source_url = 'https://www.seph.com.cn/'; b.method = 'printed-toc'; b.pdf_pages = [1]; },
    b => { b.source_id = 'bad-id'; },
    b => { b.edition = '2026'; b.edition_year = 2013; },
    b => { b.edition = '2024'; b.edition_year = 2024; b.printing_year = 2020; },
    b => { b.grade = 'grade9'; },
    b => { b.school_system = '5-4'; },
    b => { b.items = []; },
    b => { b.items = [{ title: 'Unit 1 &#8195; Hello', level: 1, page_start: null }]; },
    b => { b.items = [{ title: 'Unit 1 &#x2003; Hello', level: 1, page_start: null }]; },
    b => { b.items = [{ title: '课件下载', level: 1, page_start: null }]; },
    b => { b.items = [{ title: 'Unit 1 Hello', level: 1, page_start: null }, { title: 'Unit 1 Hello', level: 1, page_start: null }]; },
    b => { b.items = [{ title: 'Unit 1 Hello', level: 1, page_start: 10 }, { title: 'Unit 2 Hi', level: 1, page_start: 4 }]; },
    b => { b.source_url = 'https://www.seph.com.cn/book/1'; b.method = 'printed-toc'; b.pdf_pages = []; },
  ]) {
    const copy = structuredClone(valid);
    mutate(copy.books[0]);
    assert.throws(() => compileRegionalSupplements(copy));
  }
});

test('Shanghai Education Press (沪教版) Grade 1-2 English includes both 5-4 Oxford and 6-3 Year-1-Start series', async () => {
  const shard = hydrateCatalog(await readDist('data/resources/english/primary.json'));
  const vols = unifiedVolumes(shard);
  const byId = new Map(vols.map(v => [v.book.textbook_id, v]));

  // 1. 5-4 system: Oxford Shanghai Edition 1A / 1B / 2A / 2B (with full Project titles)
  const fiveFourIds = [
    ['hujiao54-oxford-ref.english.primary.g1-vol1-ff', 'grade1', 'vol1-ff', 'Project 1: Me'],
    ['hujiao54-oxford-ref.english.primary.g1-vol2-ff', 'grade1', 'vol2-ff', 'Project 1: In the park'],
    ['hujiao54-oxford-ref.english.primary.g2-vol1-ff', 'grade2', 'vol1-ff', 'Project 1: Getting to know you'],
    ['hujiao54-oxford-ref.english.primary.g2-vol2-ff', 'grade2', 'vol2-ff', 'Project 1: What can you hear?'],
  ];
  for (const [id, grade, volume, expectedProject] of fiveFourIds) {
    const v = byId.get(id);
    assert.ok(v, `Missing 5-4 volume ${id}`);
    assert.equal(v.preferred, true);
    assert.equal(v.groupId, id);
    assert.equal(v.book.publisher, '上海教育出版社');
    assert.equal(v.book.school_system, '5-4');
    assert.equal(v.book.grade, grade);
    assert.equal(v.book.volume, volume);
    assert.equal(v.chapters.length, 20);
    const titles = v.chapters.map(c => shard.catalogLabels[c.chapter_id]?.title);
    assert.ok(titles.includes(expectedProject), `${id} missing ${expectedProject}`);
    assert.ok(Object.keys(v.chapterConcepts).length >= 16, `${id} should align chapters to concepts`);
  }

  // 2. 6-3 system: Year-1-Start (2024-2026 2022-standard preferred + classic 12-unit alternative in same group)
  const sixThreePairs = [
    ['hujiao-y1-2024.english.primary.g1-vol1', 'hujiao-y1-ref.english.primary.g1-vol1', 'grade1', 'vol1'],
    ['hujiao-y1-2025.english.primary.g1-vol2', 'hujiao-y1-ref.english.primary.g1-vol2', 'grade1', 'vol2'],
    ['hujiao-y1-2025.english.primary.g2-vol1', 'hujiao-y1-ref.english.primary.g2-vol1', 'grade2', 'vol1'],
    ['hujiao-y1-2026.english.primary.g2-vol2', 'hujiao-y1-ref.english.primary.g2-vol2', 'grade2', 'vol2'],
  ];
  for (const [newId, oldId, grade, volume] of sixThreePairs) {
    const newer = byId.get(newId);
    const older = byId.get(oldId);
    assert.ok(newer, `Missing 6-3 new-standard volume ${newId}`);
    assert.ok(older, `Missing 6-3 classic volume ${oldId}`);
    assert.equal(newer.preferred, true);
    assert.equal(newer.groupId, newId);
    assert.equal(newer.book.curriculum_standard_year, 2022);
    assert.equal(newer.book.school_system, '6-3');
    assert.equal(newer.book.grade, grade);
    assert.equal(newer.book.volume, volume);
    assert.equal(newer.chapters.length, 6);

    assert.equal(older.preferred, false);
    assert.equal(older.groupId, newId, `${oldId} should group with ${newId}`);
    assert.equal(older.book.school_system, '6-3');
    assert.equal(older.chapters.length, 16);
    assert.ok(Object.keys(older.chapterConcepts).length >= 14, `${oldId} should align chapters to concepts`);
  }

  // Verify the 5 P0 cross-edition title fixes in 6-3 classic G2 Vol 1 & Vol 2
  const g2v1Titles = byId.get('hujiao-y1-ref.english.primary.g2-vol1').chapters.map(c => shard.catalogLabels[c.chapter_id]?.title);
  assert.ok(g2v1Titles.includes('Module 2 My family, my friends and me'));
  assert.ok(g2v1Titles.includes('Module 4 The world around us'));
  const g2v2Titles = byId.get('hujiao-y1-ref.english.primary.g2-vol2').chapters.map(c => shard.catalogLabels[c.chapter_id]?.title);
  assert.ok(g2v2Titles.includes('Unit 3 Can you hear a train?'));
  assert.ok(g2v2Titles.includes('Unit 5 Food I like'));
  assert.ok(g2v2Titles.includes('Module 4 Things we enjoy'));

  // 3. CLI / release API surfaces the new volumes too
  const rel = await openRelease();
  const hits = rel.search('问候与告别', { subject: 'english', stage: 'primary' });
  const greetingKey = hits.results?.[0]?.key;
  assert.ok(greetingKey);
  const res = await rel.resources(greetingKey);
  const unifiedIds = new Set((res.unified_volumes ?? []).map(v => v.textbook_id));
  const sourceIds = new Set((res.source_catalogs ?? []).map(t => t.textbook_id));
  assert.ok(
    unifiedIds.has('hujiao54-oxford-ref.english.primary.g1-vol1-ff') &&
    sourceIds.has('hujiao54-oxford-ref.english.primary.g1-vol1-ff'),
    'CLI resources() should surface 5-4 Oxford Shanghai Grade 1 English in unified_volumes and source_catalogs',
  );
  assert.ok(
    unifiedIds.has('hujiao-y1-2024.english.primary.g1-vol1') &&
    sourceIds.has('hujiao-y1-2024.english.primary.g1-vol1'),
    'CLI resources() should surface 6-3 Year-1-Start Grade 1 English in unified_volumes and source_catalogs',
  );
});

test('P0/P1 regional supplements cover Hujiao 5-4 math, STEM TOC repairs, Shanghai 5-4 English, Hushao 5-4 fine arts, and alignment accuracy', async () => {
  const graph = await readDist('data/graph.json');
  const loadScope = async scope => {
    const shard = hydrateCatalog(await readDist(`data/resources/${scope}.json`));
    return { shard, byId: new Map(unifiedVolumes(shard).map(v => [v.book.textbook_id, v])) };
  };

  // P0: Hujiao 5-4 primary math G3-G5 Vol 2 + alignment accuracy checks
  const mathPrimary = await loadScope('mathematics/primary');
  for (const id of [
    'hujiao54-ref.mathematics.primary.g3-vol2-ff',
    'hujiao54-ref.mathematics.primary.g4-vol2-ff',
    'hujiao54-ref.mathematics.primary.g5-vol2-ff',
  ]) {
    const v = mathPrimary.byId.get(id);
    assert.ok(v?.preferred, `Missing P0 5-4 primary math ${id}`);
    assert.equal(v.book.school_system, '5-4');
    assert.ok(v.chapters.length >= 30);
  }
  const g3Math = mathPrimary.byId.get('hujiao54-ref.mathematics.primary.g3-vol2-ff');
  const sqDm = g3Math.chapters.find(c => mathPrimary.shard.catalogLabels[c.chapter_id]?.title === '平方分米');
  assert.deepEqual((g3Math.chapterConcepts[sqDm.chapter_id] ?? []).map(m => graph.nodes[m.id]?.name), ['面积单位']);

  const g4Math = mathPrimary.byId.get('hujiao54-ref.mathematics.primary.g4-vol2-ff');
  const decMean = g4Math.chapters.find(c => mathPrimary.shard.catalogLabels[c.chapter_id]?.title === '小数的意义');
  assert.deepEqual((g4Math.chapterConcepts[decMean.chapter_id] ?? []).map(m => graph.nodes[m.id]?.name), ['小数']);

  // P1: STEM damaged TOC repairs (10 books)
  const mathJunior = await loadScope('mathematics/junior');
  assert.equal(mathJunior.byId.get('huadongshida-2022.mathematics.junior.g7-vol2')?.chapters.length, 65);
  assert.equal(mathJunior.byId.get('suke-2022.mathematics.junior.g8-vol2')?.chapters.length, 45);
  assert.equal(mathJunior.byId.get('zhejiao-2013.mathematics.junior.g9-vol2')?.chapters.length, 15);
  assert.equal(mathJunior.byId.get('jijiao-2013.mathematics.junior.g9-vol2')?.chapters.length, 40);

  const physJunior = await loadScope('physics/junior');
  for (const [id, minCh] of [
    ['beishida-guo-ctd31a4a5d.physics.junior.g8-volall', 60],
    ['beishida-yan-cte6c29f35.physics.junior.g8-vol1', 25],
    ['beishida-yan-ct992acfab.physics.junior.g8-vol2', 25],
    ['beishida-yan-ctc05d7029.physics.junior.g9-volall', 40],
    ['hukejiyuejiao-2022.physics.junior.g9-vol1', 26],
  ]) {
    const v = physJunior.byId.get(id);
    assert.ok(v?.preferred, `${id} should surface clean reference TOC on preferred volume`);
    assert.ok(v.chapters.length >= minCh, `${id} expected >=${minCh} chapters`);
  }
  const huke = physJunior.byId.get('hukejiyuejiao-2022.physics.junior.g9-vol1');
  const elecPow = huke.chapters.find(c => physJunior.shard.catalogLabels[c.chapter_id]?.title === '15.2 认识电功率');
  assert.deepEqual((huke.chapterConcepts[elecPow.chapter_id] ?? []).map(m => graph.nodes[m.id]?.name), ['电功率']);

  const bioJunior = await loadScope('biology/junior');
  assert.equal(bioJunior.byId.get('sukejiaoyu-2022.biology.junior.g8-vol1')?.chapters.length, 25);

  // P1: Oxford Shanghai 3A-5B & 9A-9B + New Century 5-4 English + Hushao 5-4 Fine Arts
  const engPrimary = await loadScope('english/primary');
  assert.ok(engPrimary.byId.get('hujiao54-oxford-ref.english.primary.g3-vol2-ff')?.preferred);
  assert.ok(engPrimary.byId.get('shangwai54-newcentury-ref.english.primary.g3-vol2-ff')?.preferred);
  assert.ok(engPrimary.byId.get('shangwai54-newcentury-ref.english.primary.g5-vol1-ff')?.preferred);

  const engJunior = await loadScope('english/junior');
  assert.ok(engJunior.byId.get('hujiao54-oxford-ref.english.junior.g9-vol1-ff')?.preferred);
  const nc9v2 = engJunior.byId.get('shangwai54-newcentury-ref.english.junior.g9-vol2-ff');
  assert.ok(nc9v2?.preferred);
  const nc9v2Titles = nc9v2.chapters.map(c => engJunior.shard.catalogLabels[c.chapter_id]?.title);
  assert.ok(nc9v2Titles.includes('General Revision') && nc9v2Titles.includes('Progress Check 1'));

  const artJunior = await loadScope('fine-arts/junior');
  for (const id of [
    'hushao54-ref.fine-arts.junior.g6-vol1-ff',
    'hushao54-ref.fine-arts.junior.g6-vol2-ff',
    'hushao54-ref.fine-arts.junior.g7-vol1-ff',
    'hushao54-ref.fine-arts.junior.g7-vol2-ff',
  ]) {
    const v = artJunior.byId.get(id);
    assert.ok(v?.preferred, `Missing Hushao 5-4 fine arts ${id}`);
    assert.equal(v.book.school_system, '5-4');
  }
});
