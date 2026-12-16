import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createModel } from '../web/model.mjs';
import {
  catalog, defaultCourse, supportsGrade, bookCourse, nodeCourse, restoreCourses, serializeCourses, filterPlacements,
} from '../web/student-curriculum.mjs';

const read = async name => JSON.parse(await readFile(new URL('../dist/data/' + name + '.json', import.meta.url), 'utf8'));
const model = createModel(await read('graph'), await read('search'));
const books = async scope => catalog(await read('resources/' + scope), model);
const japanese = await books('japanese/junior');

test('a source-only volume retains its title and catalog without inventing a progress point', () => {
  const c = defaultCourse(japanese, 'grade7');
  const selected = japanese.find(b => b.textbook_id === c.textbookId);
  assert.equal(selected.chapterCount, 20);
  assert.match(c.label, /人教版.*七年级全一册.*已有目录.*尚未关联知识点/);
  assert.equal(c.key, null);
  const manual = bookCourse(selected);
  const reopen = course => restoreCourses(['japanese'], { japanese }, 'grade7',
    { courses: JSON.parse(JSON.stringify(serializeCourses({ japanese: course }))) }, model).japanese;
  assert.deepEqual(reopen(manual), manual);
  const node = model.nodes.find(n => n.stage === 'junior' && n.subject === 'japanese' && n.node_kind === 'knowledge_point');
  const picked = nodeCourse(node, japanese, selected.textbook_id, 'grade7');
  assert.equal(picked.textbookId, selected.textbook_id);
  assert.equal(picked.key, node.key);
  assert.equal(picked.chapterId, null);
  assert.match(picked.label, /手选进度/);
  assert.deepEqual(reopen(picked), picked);
  assert.equal(filterPlacements([{ textbookId: picked.textbookId }], picked, node), null);
});

test('normalized and source catalogs do not duplicate volumes or promote unverified source links', async () => {
  const sh = await read('resources/english/junior');
  const foreign = await read('resources/japanese/junior');
  const scoped = catalog({ ...sh, sourceViews: [...sh.sourceViews, ...foreign.sourceViews] }, model,
    { subject: 'english', stage: 'junior' });
  assert.equal(scoped.length, sh.textbooks.length);
  assert.equal(new Set(scoped.map(b => b.textbook_id)).size, scoped.length);
  assert.ok(scoped.every(b => b.subject === 'english' && b.stage === 'junior'));
  const russian = await books('russian/junior');
  const c = defaultCourse(russian, 'grade7');
  assert.equal(c.key, null);
  assert.match(c.label, /候选知识点尚未核实/);
  assert.deepEqual(russian.find(b => b.textbook_id === c.textbookId).points, []);
});

test('PE combined grades use student volumes only, never teacher guides', async () => {
  const pe = await books('physical-education/primary');
  assert.equal(pe.length, 3);
  assert.ok(pe.every(b => !b.title.includes('教师')));
  for (const n of [1, 3, 5]) {
    const start = defaultCourse(pe, 'grade' + n);
    const end = defaultCourse(pe, 'grade' + (n + 1));
    assert.ok(start.textbookId);
    assert.equal(start.textbookId, end.textbookId);
    assert.ok(pe.some(b => b.textbook_id === start.textbookId && supportsGrade(b, 'grade' + n)));
    assert.equal(start.key, null);
  }
});

test('different source editions are distinguishable and series starting grades do not replace volume grades', async () => {
  for (const scope of ['fine-arts/junior', 'music/primary', 'geography/junior']) {
    const entries = await books(scope);
    assert.equal(new Set(entries.map(b => b.title)).size, entries.length);
  }
  const primaryEnglish = await books('english/primary');
  const y5 = primaryEnglish.find(b => b.sourceOnly && b.variant?.includes('一年级起点') && b.title.includes('五年级上册'));
  assert.ok(y5);
  assert.ok(supportsGrade(y5, 'grade5'));
  assert.equal(supportsGrade(y5, 'grade1'), false);
});

test('the interface distinguishes placeholder units, missing grade and publisher from missing books', async () => {
  const english = await books('english/junior');
  const c = defaultCourse(english, 'grade8');
  assert.equal(c.textbookId, 'renjiao-2022.english.junior.g8-vol1');
  assert.equal(c.key, null);
  assert.match(c.status, /占位目录/);
  assert.equal(english.find(b => b.textbook_id === c.textbookId).chapterCount, 8);
  const math = defaultCourse(await books('mathematics/senior'), 'grade11');
  assert.equal(math.textbookId, null);
  assert.match(math.status, /本学段有教材/);
  const it = defaultCourse(await books('information-technology/senior'), 'grade11');
  assert.match(it.status, /未标年级/);
  assert.equal(it.key, null);
  const science = defaultCourse(await books('science/primary'), 'grade4');
  assert.equal(science.textbookId, null);
  assert.match(science.status, /无人教版/);
  assert.match(defaultCourse([], 'grade4').status, /未收录可选学生用书/);
});

test('manual graph progress never borrows a different volume or moves when a book disappears', async () => {
  const english = await books('english/junior');
  const selected = defaultCourse(english, 'grade8');
  const node = model.byKey.get(defaultCourse(english, 'grade7').key);
  const manual = nodeCourse(node, english, selected.textbookId, 'grade8');
  assert.equal(manual.textbookId, selected.textbookId);
  assert.equal(manual.chapterId, null);
  const unavailable = restoreCourses(['english'], { english }, 'grade8',
    { courses: { english: { mode: 'manual', key: null, textbookId: 'unavailable' } } }, model);
  assert.equal(unavailable.english.key, null);
  assert.match(unavailable.english.label, /重新选册/);
});
