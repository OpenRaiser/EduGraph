import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { hydrateCatalog } from '../web/textbook-views.mjs';

const readDist = async p => JSON.parse(await readFile(new URL('../dist/' + p, import.meta.url), 'utf8'));
const readRepo = async p => JSON.parse(await readFile(new URL('../' + p, import.meta.url), 'utf8'));

const EXPECTED_18_ISBNS = {
  'renjiao-2024.mathematics.primary.g1-vol1': '978-7-107-38244-4',
  'renjiao-2024.mathematics.primary.g2-vol1': '978-7-107-38912-2',
  'renjiao-2024.mathematics.primary.g3-vol1': '978-7-107-38914-6',
  'renjiao-2024.mathematics.primary.g4-vol1': '978-7-107-38916-0',
  'renjiao-2024.mathematics.primary.g5-vol1': '978-7-107-38918-4',
  'renjiao-2024.mathematics.primary.g6-vol1': '978-7-107-38920-7',
  'renjiao-2024.mathematics.junior.g7-vol1': '978-7-107-38246-8',
  'renjiao-2024.mathematics.junior.g8-vol1': '978-7-107-38922-1',
  'renjiao-2024.mathematics.junior.g9-vol1': '978-7-107-38924-5',
  'tongbian-2024.chinese.primary.g1-vol1': '978-7-107-38300-7',
  'tongbian-2024.chinese.primary.g2-vol1': '978-7-107-39753-0',
  'tongbian-2024.chinese.primary.g3-vol1': '978-7-107-39754-7',
  'tongbian-2024.chinese.primary.g4-vol1': '978-7-107-41645-3',
  'tongbian-2024.chinese.primary.g5-vol1': '978-7-107-41486-2',
  'tongbian-2024.chinese.primary.g6-vol1': '978-7-107-41488-6',
  'tongbian-2024.chinese.junior.g7-vol1': '978-7-107-38240-6',
  'tongbian-2024.chinese.junior.g8-vol1': '978-7-107-39752-3',
  'tongbian-2024.chinese.junior.g9-vol1': '978-7-107-41483-1',
};

test('2026 audit: all 18 PEP math & Tongbian Chinese vol1 SmartEdu textbooks carry verified ISBN-13 and G9 TOC fix', async () => {
  const smartedu = await readRepo('catalog-supplements/smartedu-textbooks.json');
  const byId = new Map(smartedu.books.map(b => [b.textbook_id, b]));
  for (const [tid, isbn] of Object.entries(EXPECTED_18_ISBNS)) {
    const book = byId.get(tid);
    assert.ok(book, `Missing SmartEdu book ${tid}`);
    assert.equal(book.isbn, isbn, `ISBN mismatch on ${tid}`);
  }
  const g9yw = byId.get('tongbian-2024.chinese.junior.g9-vol1');
  assert.ok(
    g9yw.items.some(it => it.title === '写作 学写小小说' && it.page_start === 105),
    'G9 Chinese vol1 page 105 should reflect printed TOC title 写作 学写小小说',
  );
  assert.equal(
    g9yw.items.some(it => it.title === '写作 学写小说'),
    false,
    'Typo 写作 学写小说 should be replaced',
  );
  const manifest = await readDist('data/manifest.json');
  assert.ok(
    manifest.sourceViews.externalSupplement.withIsbn >= 156,
    `Expected >=156 SmartEdu books with ISBN in manifest, got ${manifest.sourceViews.externalSupplement.withIsbn}`,
  );
  assert.ok(
    manifest.chapterAlignment.automatic >= 7588,
    `Expected >=7588 auto-matched chapters in manifest, got ${manifest.chapterAlignment.automatic}`,
  );
});

test('2026 audit: primary & junior math chapter alignment eliminates neighbour noise while keeping practice themes candidate', async () => {
  const graph = await readDist('data/graph.json');
  const nameOf = id => graph.nodes[id]?.name;

  const mp = hydrateCatalog(await readDist('data/resources/mathematics/primary.json'));
  const mpViews = mp.sourceViews.filter(v => v.textbook.textbook_id.startsWith('renjiao-2024.mathematics.primary.') && v.textbook.volume === 'vol1');
  assert.equal(mpViews.length, 6);
  for (const v of mpViews) {
    assert.equal(v.textbook.isbn, EXPECTED_18_ISBNS[v.textbook.textbook_id]);
    for (const ch of v.chapters) {
      const top = v.chapterConcepts[ch.chapter_id]?.[0];
      assert.ok(top, `Unaligned chapter ${ch.chapter_id}`);
      assert.notEqual(top.method, 'chapter-neighbour', `Unexpected neighbour fallback on ${ch.chapter_id}`);
    }
  }
  const findEdge = (views, tid, title) => {
    const v = views.find(x => x.textbook.textbook_id === tid);
    const ch = v.chapters.find(c => mp.catalogLabels[c.chapter_id]?.title === title);
    assert.ok(ch, `Chapter ${title} not found in ${tid}`);
    return v.chapterConcepts[ch.chapter_id]?.[0];
  };
  assert.equal(findEdge(mpViews, 'renjiao-2024.mathematics.primary.g1-vol1', '四 11～20的认识').review_status, 'auto_matched');
  assert.equal(findEdge(mpViews, 'renjiao-2024.mathematics.primary.g3-vol1', '二 混合运算').review_status, 'auto_matched');
  assert.equal(findEdge(mpViews, 'renjiao-2024.mathematics.primary.g4-vol1', '四 加法模型和乘法模型').review_status, 'auto_matched');
  assert.equal(findEdge(mpViews, 'renjiao-2024.mathematics.primary.g6-vol1', '生活中的负数').review_status, 'auto_matched');
  // Comprehensive practice themes remain candidate (non-authoritative)
  for (const [tid, title] of [
    ['renjiao-2024.mathematics.primary.g1-vol1', '数学游戏'],
    ['renjiao-2024.mathematics.primary.g2-vol1', '校园小导游'],
    ['renjiao-2024.mathematics.primary.g3-vol1', '曹冲称象的故事'],
    ['renjiao-2024.mathematics.primary.g5-vol1', '有趣的密铺'],
  ]) {
    assert.equal(findEdge(mpViews, tid, title).review_status, 'candidate', `${title} should stay candidate`);
  }

  const mj = hydrateCatalog(await readDist('data/resources/mathematics/junior.json'));
  const mjViews = mj.sourceViews.filter(v => v.textbook.textbook_id.startsWith('renjiao-2024.mathematics.junior.') && v.textbook.volume === 'vol1');
  assert.equal(mjViews.length, 3);
  const findMj = (tid, title) => {
    const v = mjViews.find(x => x.textbook.textbook_id === tid);
    const ch = v.chapters.find(c => mj.catalogLabels[c.chapter_id]?.title === title);
    assert.ok(ch, `Chapter ${title} not found in ${tid}`);
    return v.chapterConcepts[ch.chapter_id]?.[0];
  };
  const g7s1 = findMj('renjiao-2024.mathematics.junior.g7-vol1', '1.1 正数和负数');
  assert.equal(g7s1.review_status, 'auto_matched');
  assert.equal(nameOf(g7s1.id), '负数与有理数');
  assert.equal(findMj('renjiao-2024.mathematics.junior.g8-vol1', '13.1 三角形的概念').review_status, 'auto_matched');
  assert.equal(findMj('renjiao-2024.mathematics.junior.g8-vol1', '13.2 与三角形有关的线段').review_status, 'auto_matched');
  assert.equal(findMj('renjiao-2024.mathematics.junior.g8-vol1', '18.5 分式方程').review_status, 'auto_matched');
  assert.equal(findMj('renjiao-2024.mathematics.junior.g9-vol1', '30.1 直线与圆').review_status, 'auto_matched');
  assert.equal(findMj('renjiao-2024.mathematics.junior.g7-vol1', '数学活动').review_status, 'candidate');
});

test('2026 audit: primary & junior Chinese alignment eliminates parent fallbacks across all 9 volumes', async () => {
  const graph = await readDist('data/graph.json');
  const nameOf = id => graph.nodes[id]?.name;

  for (const [scope, prefix, count] of [
    ['chinese/primary', 'tongbian-2024.chinese.primary.', 6],
    ['chinese/junior', 'tongbian-2024.chinese.junior.', 3],
  ]) {
    const shard = hydrateCatalog(await readDist(`data/resources/${scope}.json`));
    const views = shard.sourceViews.filter(v => v.textbook.textbook_id.startsWith(prefix) && v.textbook.volume === 'vol1');
    assert.equal(views.length, count);
    for (const v of views) {
      assert.equal(v.textbook.isbn, EXPECTED_18_ISBNS[v.textbook.textbook_id]);
      for (const ch of v.chapters) {
        const top = v.chapterConcepts[ch.chapter_id]?.[0];
        assert.ok(top, `Unaligned chapter ${ch.chapter_id}`);
        assert.notEqual(top.method, 'chapter-parent', `Unexpected parent fallback on ${v.textbook.textbook_id} ${shard.catalogLabels[ch.chapter_id]?.title}`);
      }
    }
    if (scope === 'chinese/junior') {
      const checkJr = (tid, title, expectedName, expectedStatus) => {
        const v = views.find(x => x.textbook.textbook_id === tid);
        const ch = v.chapters.find(c => shard.catalogLabels[c.chapter_id]?.title === title);
        assert.ok(ch, `Missing ${title} in ${tid}`);
        const top = v.chapterConcepts[ch.chapter_id]?.[0];
        assert.equal(nameOf(top.id), expectedName, `${title} mapped to ${nameOf(top.id)} instead of ${expectedName}`);
        assert.equal(top.review_status, expectedStatus, `${title} status mismatch`);
      };
      checkJr('tongbian-2024.chinese.junior.g7-vol1', '写作 学会记事', '记叙文', 'auto_matched');
      checkJr('tongbian-2024.chinese.junior.g7-vol1', '写作 如何突出中心', '谋篇布局', 'auto_matched');
      checkJr('tongbian-2024.chinese.junior.g7-vol1', '阅读综合实践', '文章主要内容', 'candidate');
      checkJr('tongbian-2024.chinese.junior.g8-vol1', '4 “飞天”凌空——跳水姑娘吕伟夺魁记', '新闻报道', 'auto_matched');
      checkJr('tongbian-2024.chinese.junior.g8-vol1', '写作 语言要连贯', '语言表达技巧', 'auto_matched');
      checkJr('tongbian-2024.chinese.junior.g9-vol1', '5 你是人间的四月天——一句爱的赞颂', '诗歌', 'auto_matched');
      checkJr('tongbian-2024.chinese.junior.g9-vol1', '写作 观点要明确', '观点与意图', 'auto_matched');
    }
  }
});

test('2026 audit: published docs/audits reports remain strictly copyright-safe and vendor-free', async () => {
  const files = [
    'docs/audits/README.md',
    'docs/audits/2026-zhongkao-mathematics-coverage.md',
    'docs/audits/2026-zhongkao-chinese-coverage.md',
    'docs/audits/v0.35.0-mathematics-roadmap.md',
    'docs/audits/v0.35.0-chinese-roadmap.md',
  ];
  for (const rel of files) {
    const content = await readFile(new URL('../' + rel, import.meta.url), 'utf8');
    assert.ok(content.length > 500, `${rel} unexpectedly short`);
    for (const forbidden of ['aopeng', 'aliyuncs', 'OSSAccessKeyId', '21.203.230.145', 'ai-edu-delivery', 'edugraph-richman-work']) {
      assert.equal(content.includes(forbidden), false, `Forbidden internal marker ${forbidden} leaked into ${rel}`);
    }
  }
});
