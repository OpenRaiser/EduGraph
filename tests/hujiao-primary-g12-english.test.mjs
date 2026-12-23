import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { compileRegionalSupplements } from '../scripts/catalog-supplements.mjs';
import { hydrateCatalog, unifiedVolumes, supplementLabel } from '../web/textbook-views.mjs';
import { openRelease } from '../scripts/edugraph.mjs';

const readDist = async p => JSON.parse(await readFile(new URL('../dist/' + p, import.meta.url), 'utf8'));

test('compileRegionalSupplements enforces schema, allowlisted hosts, and non-decreasing pages', () => {
  const valid = {
    schema: 1,
    provider: 'regional_verified',
    books: [{
      source_id: 'regional-source-demo-g1v1',
      textbook_id: 'demo-2024.english.primary.g1-vol1',
      source_url: 'https://www.renjiaoshe.com/jiaocai/2092.html',
      subject: 'english',
      stage: 'primary',
      publisher: '上海教育出版社',
      series: '义务教育教科书',
      edition: '2024',
      edition_year: 2024,
      curriculum_standard_year: 2022,
      school_system: '6-3',
      grade: 'grade1',
      volume: 'vol1',
      volume_label: '一年级上册',
      method: 'reference-toc',
      pdf_pages: [],
      items: [{ title: 'Unit 1 Hello', level: 1, page_start: null }],
    }],
  };
  const compiled = compileRegionalSupplements(valid);
  assert.equal(compiled.sourceBooks.length, 1);
  assert.equal(compiled.sourceBooks[0].source, 'regional_supplement');
  assert.equal(supplementLabel(compiled.provenance.get('regional-source-demo-g1v1')), '公开目录核验补录');

  for (const mutate of [
    b => { b.source_url = 'https://evil.example/toc.html'; },
    b => { b.source_url = 'https://www.renjiaoshe.com/yingyu/niujinshanghaiban/'; },
    b => { b.method = 'publisher-toc'; },
    b => { b.source_id = 'bad-id'; },
    b => { b.printing_year = 2020; },
    b => { b.items = []; },
    b => { b.items = [{ title: 'Unit 1 &#8195; Hello', level: 1, page_start: null }]; },
    b => { b.items = [{ title: '课件下载', level: 1, page_start: null }]; },
    b => { b.items = [{ title: 'Unit 1 Hello', level: 1, page_start: null }, { title: 'Unit 1 Hello', level: 1, page_start: null }]; },
    b => { b.method = 'printed-toc'; b.pdf_pages = []; },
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

  // 1. 5-4 system: Oxford Shanghai Edition 1A / 1B / 2A / 2B
  const fiveFourIds = [
    ['hujiao54-oxford-2013.english.primary.g1-vol1-ff', 'grade1', 'vol1-ff'],
    ['hujiao54-oxford-2013.english.primary.g1-vol2-ff', 'grade1', 'vol2-ff'],
    ['hujiao54-oxford-2013.english.primary.g2-vol1-ff', 'grade2', 'vol1-ff'],
    ['hujiao54-oxford-2013.english.primary.g2-vol2-ff', 'grade2', 'vol2-ff'],
  ];
  for (const [id, grade, volume] of fiveFourIds) {
    const v = byId.get(id);
    assert.ok(v, `Missing 5-4 volume ${id}`);
    assert.equal(v.preferred, true);
    assert.equal(v.groupId, id);
    assert.equal(v.book.publisher, '上海教育出版社');
    assert.equal(v.book.school_system, '5-4');
    assert.equal(v.book.grade, grade);
    assert.equal(v.book.volume, volume);
    assert.equal(v.chapters.length, 20);
    assert.ok(Object.keys(v.chapterConcepts).length >= 16, `${id} should align chapters to concepts`);
  }

  // 2. 6-3 system: Year-1-Start (2024-2026 2022-standard preferred + 2013 classic alternative in same group)
  const sixThreePairs = [
    ['hujiao-y1-2024.english.primary.g1-vol1', 'hujiao-y1-2013.english.primary.g1-vol1', 'grade1', 'vol1'],
    ['hujiao-y1-2025.english.primary.g1-vol2', 'hujiao-y1-2013.english.primary.g1-vol2', 'grade1', 'vol2'],
    ['hujiao-y1-2025.english.primary.g2-vol1', 'hujiao-y1-2013.english.primary.g2-vol1', 'grade2', 'vol1'],
    ['hujiao-y1-2026.english.primary.g2-vol2', 'hujiao-y1-2013.english.primary.g2-vol2', 'grade2', 'vol2'],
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

  // 3. CLI / release API surfaces the new volumes too
  const rel = await openRelease();
  const hits = rel.search('问候与告别', { subject: 'english', stage: 'primary' });
  const greetingKey = hits.results?.[0]?.key;
  assert.ok(greetingKey);
  const res = await rel.resources(greetingKey);
  const unifiedIds = new Set((res.unified_volumes ?? []).map(v => v.textbook_id));
  const sourceIds = new Set((res.source_catalogs ?? []).map(t => t.textbook_id));
  assert.ok(
    unifiedIds.has('hujiao54-oxford-2013.english.primary.g1-vol1-ff') &&
    sourceIds.has('hujiao54-oxford-2013.english.primary.g1-vol1-ff'),
    'CLI resources() should surface 5-4 Oxford Shanghai Grade 1 English in unified_volumes and source_catalogs',
  );
  assert.ok(
    unifiedIds.has('hujiao-y1-2024.english.primary.g1-vol1') &&
    sourceIds.has('hujiao-y1-2024.english.primary.g1-vol1'),
    'CLI resources() should surface 6-3 Year-1-Start Grade 1 English in unified_volumes and source_catalogs',
  );
});

test('P0/P1 regional supplements cover Hujiao 5-4 math, STEM TOC repairs, Shanghai 5-4 English, and Hushao 5-4 fine arts', async () => {
  const byScope = async scope => {
    const shard = hydrateCatalog(await readDist(`data/resources/${scope}.json`));
    return new Map(unifiedVolumes(shard).map(v => [v.book.textbook_id, v]));
  };

  // P0: Hujiao 5-4 primary math G3-G5 Vol 2
  const mathPrimary = await byScope('mathematics/primary');
  for (const id of [
    'hujiao54-2013.mathematics.primary.g3-vol2-ff',
    'hujiao54-2013.mathematics.primary.g4-vol2-ff',
    'hujiao54-2013.mathematics.primary.g5-vol2-ff',
  ]) {
    const v = mathPrimary.get(id);
    assert.ok(v?.preferred, `Missing P0 5-4 primary math ${id}`);
    assert.equal(v.book.school_system, '5-4');
    assert.ok(v.chapters.length >= 30);
  }

  // P1: STEM damaged TOC repairs (10 books)
  const mathJunior = await byScope('mathematics/junior');
  assert.equal(mathJunior.get('huadongshida-2013.mathematics.junior.g7-vol2')?.groupId, 'huadongshida-2022.mathematics.junior.g7-vol2');
  assert.equal(mathJunior.get('suke-2013.mathematics.junior.g8-vol2')?.groupId, 'suke-2022.mathematics.junior.g8-vol2');
  assert.equal(mathJunior.get('zhejiao-2013.mathematics.junior.g9-vol2')?.chapters.length, 15);
  assert.equal(mathJunior.get('jijiao-2013.mathematics.junior.g9-vol2')?.chapters.length, 40);

  const physJunior = await byScope('physics/junior');
  for (const [id, minCh] of [
    ['beishida-guo-2013.physics.junior.g8-volall', 60],
    ['beishida-yan-2013.physics.junior.g8-vol1', 25],
    ['beishida-yan-2013.physics.junior.g8-vol2', 25],
    ['beishida-yan-2013.physics.junior.g9-volall', 40],
  ]) {
    const v = physJunior.get(id);
    assert.ok(v?.preferred, `${id} should be preferred clean TOC over undated broken stub`);
    assert.ok(v.chapters.length >= minCh, `${id} expected >=${minCh} chapters`);
  }
  assert.equal(physJunior.get('hukejiyuejiao-2013.physics.junior.g9-vol1')?.groupId, 'hukejiyuejiao-2022.physics.junior.g9-vol1');

  const bioJunior = await byScope('biology/junior');
  assert.equal(bioJunior.get('sukejiaoyu-2013.biology.junior.g8-vol1')?.groupId, 'sukejiaoyu-2022.biology.junior.g8-vol1');

  // P1: Oxford Shanghai 3A-5B & 9A-9B + New Century 5-4 English + Hushao 5-4 Fine Arts
  const engPrimary = await byScope('english/primary');
  assert.equal(engPrimary.get('hujiao54-oxford-2013.english.primary.g3-vol1-ff')?.groupId, 'hujiao54-2024.english.primary.g3-vol1-ff');
  assert.ok(engPrimary.get('hujiao54-oxford-2013.english.primary.g3-vol2-ff')?.preferred);
  assert.ok(engPrimary.get('shangwai54-newcentury-2013.english.primary.g3-vol2-ff')?.preferred);
  assert.ok(engPrimary.get('shangwai54-newcentury-2013.english.primary.g5-vol1-ff')?.preferred);

  const engJunior = await byScope('english/junior');
  assert.ok(engJunior.get('hujiao54-oxford-2013.english.junior.g9-vol1-ff')?.preferred);
  assert.ok(engJunior.get('shangwai54-newcentury-2013.english.junior.g9-vol2-ff')?.preferred);

  const artJunior = await byScope('fine-arts/junior');
  for (const id of [
    'hushao54-2013.fine-arts.junior.g6-vol1-ff',
    'hushao54-2013.fine-arts.junior.g6-vol2-ff',
    'hushao54-2013.fine-arts.junior.g7-vol1-ff',
    'hushao54-2013.fine-arts.junior.g7-vol2-ff',
  ]) {
    const v = artJunior.get(id);
    assert.ok(v?.preferred, `Missing Hushao 5-4 fine arts ${id}`);
    assert.equal(v.book.school_system, '5-4');
  }
});
