import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createModel, orderChapters } from '../web/model.mjs';
import { buildAdjacency, extractPlacements } from '../web/student-engine.mjs';
import { buildStudentSubjectGraph, summarizeStudentSubjects } from '../web/student-graph.mjs';
import { catalog, defaultCourse, bookCourse, restoreCourses, viewOf, serializeCourses, filterPlacements } from '../web/student-curriculum.mjs';

const read = async path => JSON.parse(await readFile(new URL('../dist/data/' + path + '.json', import.meta.url), 'utf8'));
const model = createModel(await read('graph'), await read('search'));
const subjects = [...new Set(model.nodes.filter(n => n.node_kind === 'knowledge_point').map(n => n.subject))];
const juniorMath = await read('resources/mathematics/junior');
const catalogs = Object.fromEntries(await Promise.all(['mathematics', 'english', 'chinese', 'science', 'japanese']
  .map(async s => [s, catalog(await read('resources/' + s + '/junior'), model)])));
const defaults = restoreCourses(subjects, catalogs, 'grade7', {}, model);

test('each subject has an independent course, with PEP first chapters or an explicit gap', () => {
  assert.equal(Object.keys(defaults).length, subjects.length);
  assert.ok(subjects.length >= 18);
  for (const s of ['mathematics', 'english', 'chinese']) {
    const c = defaults[s];
    assert.equal(c.mode, 'auto');
    assert.equal(c.publisher, '人民教育出版社');
    assert.match(c.volumeLabel, /七年级上册/);
    assert.equal(model.byKey.get(c.key).subject, s);
    assert.ok(c.label.includes(model.byKey.get(c.key).name));
  }
  assert.equal(model.byKey.get(defaults.mathematics.key).name, '有理数');
  assert.equal(defaults.science.key, null);
  assert.match(defaults.science.label, /无人教版/);
  assert.equal(defaults.japanese.key, null);
  assert.equal(defaults.japanese.mode, 'unknown');
  assert.equal(defaultCourse([], 'grade7').key, null);
});

test('an unmapped opening chapter never silently advances a student to a later unit or volume', () => {
  const math = catalogs.mathematics.find(b => b.textbook_id === defaults.mathematics.textbookId);
  const secondUnit = { ...math, points: math.points.filter(p => p.unit > 1) };
  assert.ok(secondUnit.points.length);
  const later = { ...math, volume: 'vol2', textbook_id: 'renjiao-2013.mathematics.junior.g7-vol2' };
  const course = defaultCourse([secondUnit, later], 'grade7');
  assert.equal(course.key, null);
  assert.equal(course.textbookId, math.textbook_id);
  assert.match(course.label, /首章暂无/);
  const nested = { ...math, points: [{ ...math.points[0], chapterLabel: '目录 1.1', chapterIndex: 1 }] };
  assert.equal(defaultCourse([nested], 'grade7').chapterIndex, 1);
});

test('manual versions and selected chapter survive saving, viewing another subject and grade refresh', () => {
  const book = catalogs.mathematics.find(b => b.publisher.includes('北京师范大学') && b.grade === 'grade7' && b.points.length);
  assert.ok(book);
  const c = bookCourse(book, book.points.at(-1));
  const courses = { ...defaults, mathematics: c };
  const view = viewOf(courses, defaults.english.key);
  assert.equal(view.subjectBookmarks.mathematics, c.key);
  assert.equal(view.subjectBookmarks.english, undefined);
  const saved = { curKey: view.curKey, bookmarks: view.subjectBookmarks, courses: JSON.parse(JSON.stringify(serializeCourses(courses))) };
  const reopened = restoreCourses(subjects, catalogs, 'grade7', saved, model);
  assert.deepEqual(reopened.mathematics, c);
  assert.deepEqual(reopened.english, defaults.english);
  const changed = restoreCourses(subjects, catalogs, 'grade8', saved, model);
  assert.equal(changed.mathematics.key, c.key);
  assert.match(changed.chinese.volumeLabel, /八年级/);
  const node = model.byKey.get(c.key);
  const actual = filterPlacements(extractPlacements(juniorMath, orderChapters).get(node.id), c, node);
  assert.ok(actual.length);
  assert.ok(actual.every(p => p.textbookId === c.textbookId && p.chapterIndex === c.chapterIndex));
});

test('legacy cursor and cross-stage bookmarks remain explicit, missing subjects stay unknown on the graph', () => {
  const curKey = model.nodes.find(n => n.subject === 'mathematics' && n.stage === 'junior' && n.name === '一元一次方程' && n.node_kind === 'knowledge_point').key;
  const english = 'english.junior.language-knowledge.grammar.clauses.attributive-clauses';
  const courses = restoreCourses(subjects, catalogs, 'grade7', { curKey, bookmarks: { english } }, model);
  assert.equal(courses.mathematics.key, curKey);
  assert.equal(courses.english.key, english);
  assert.equal(courses.english.mode, 'manual');
  assert.equal(courses.chinese.mode, 'auto');
  const adj = buildAdjacency(model);
  const options = { ...viewOf(courses, curKey), courses, subject: 'japanese' };
  const rows = summarizeStudentSubjects(model, adj, options);
  const ja = rows.find(r => r.subject === 'japanese');
  assert.equal(ja.learnedCount + ja.oosCount, 0);
  assert.match(ja.summaryText, /待确认/);
  const graph = buildStudentSubjectGraph(model, adj, options);
  assert.ok(graph.nodes.length);
  assert.ok(graph.nodes.every(n => n.role === 'topic' || n.studentState === 'unmarked'));
});
