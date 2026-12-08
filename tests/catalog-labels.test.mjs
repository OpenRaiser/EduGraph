import test from 'node:test';
import assert from 'node:assert/strict';
import { collectCatalogLabels, printedNumber } from '../scripts/import-catalog-labels.mjs';

const chapter = { chapter_id: 'book.c001', textbook_id: 'book', parent_id: null, level: 1, order: 1 };
const links = [{ source_textbook_id: 'book', source_id: 'source-a' }];
const document = (overrides = {}, source = 'source-a', textbook = 'book') => ({ records: [{ textbook_id: textbook, source_id: source, hierarchy: { chapters: [{ ...chapter, title: '二次根式', source_number: '十六', evidence: { text: '第 十 六 章 二次根式', source: 'data/internal/private.json' }, ...overrides }] } }] });

test('exports only exact source, textbook, chapter and hierarchy labels', () => {
  const { asset } = collectCatalogLabels([document()], [chapter], links);
  assert.deepEqual(asset, { schema: 1, chapters: { 'book.c001': { title: '二次根式', number: '第十六章' } } });
  for (const input of [document({}, 'another-source'), document({}, 'other-book'), document({ chapter_id: 'book.c002' }), document({ parent_id: 'book.other' }), document({ level: 2 }), document({ order: 2 })]) {
    assert.deepEqual(collectCatalogLabels([input], [chapter], links).asset.chapters, {});
  }
});

test('internal order and chapter IDs never become printed numbering', () => {
  assert.equal(printedNumber({ chapter_id: 'book.c016', order: 16, title: '四边形' }), undefined);
  assert.equal(printedNumber({ title: '二次根式的乘除', evidence: { text: '16. 2 二次根式的乘除 6' } }), '16.2');
  assert.equal(printedNumber({ title: '100以内的加减法' }), undefined);
  assert.equal(printedNumber({ title: '第一单元 分数' }), '第一单元');
  assert.equal(printedNumber({ title: '分数 ( )', source_number: '一百' }), undefined);
  assert.equal(printedNumber({ title: '分数', source_number: '8' }), undefined);
});

test('conflicting exact-ID titles are omitted, private records are never copied', () => {
  const result = collectCatalogLabels([document(), document({ title: '勾股定理' })], [chapter], links);
  assert.equal(result.stats.conflicts, 1);
  assert.deepEqual(result.asset.chapters, {});
  assert.deepEqual(collectCatalogLabels([document({ title: 'data/internal/sensitive' })], [chapter], links).asset.chapters, {});
});

test('removes catalog dot leaders and page columns from display titles', () => {
  const { asset } = collectCatalogLabels([document({ title: 'Good morning Miss Zhou . . . . . . S2' })], [chapter], links);
  assert.equal(asset.chapters['book.c001'].title, 'Good morning Miss Zhou');
  assert.equal(collectCatalogLabels([document({ title: '空气 � � � � � 3' })], [chapter], links).asset.chapters['book.c001'].title, '空气');
  assert.deepEqual(collectCatalogLabels([document({ title: 'd ay at sch o o l + ac k s wee ke n d' })], [chapter], links).asset.chapters, {});
  assert.equal(collectCatalogLabels([document({ title: '分数 ( )' })], [chapter], links).asset.chapters['book.c001'].title, '分数');
});
