import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createModel } from '../web/model.mjs';
import { hydrateCatalog } from '../web/textbook-views.mjs';
import { coursePlacements } from '../web/student-demo.mjs';
import {
  catalog, defaultCourse, supportsGrade, bookCourse, chapterCourse, nodeCourse, restoreCourses, serializeCourses, filterPlacements,
} from '../web/student-curriculum.mjs';

const read = async name => JSON.parse(await readFile(new URL('../dist/data/' + name + '.json', import.meta.url), 'utf8'));
const model = createModel(await read('graph'), await read('search'));
const books = async scope => catalog(await read('resources/' + scope), model);
const emptyShard = hydrateCatalog(await read('resources/japanese/junior'));
for (const view of emptyShard.sourceViews) {
  view.chapterConcepts = {};
  view.teaches = [];
}
const japanese = catalog(emptyShard, model);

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
  const sh = hydrateCatalog(await read('resources/english/junior'));
  const foreign = hydrateCatalog(await read('resources/japanese/junior'));
  const scoped = catalog({ ...sh, sourceViews: [...sh.sourceViews, ...foreign.sourceViews] }, model,
    { subject: 'english', stage: 'junior' });
  assert.deepEqual(
    scoped.filter(book => book.preferred).map(b => b.textbook_id).sort(),
    sh.volumes.filter(v => v.preferred).map(v => v.bookId).sort(),
  );
  assert.equal(scoped.length, sh.volumes.length);
  assert.ok(scoped.filter(b => b.sourceOnly).every(b => b.points.every(p => p.primary && p.auto)));
  assert.equal(new Set(scoped.map(b => b.textbook_id)).size, scoped.length);
  assert.ok(scoped.every(b => b.subject === 'english' && b.stage === 'junior'));
});

test('candidates are explicit only, sources use their own order and foreign links are discarded', () => {
  const shard = structuredClone(emptyShard);
  const src = shard.sourceViews.find(s => s.textbook.grade === 'grade7');
  const [a,b] = src.chapters;
  const [n,m,z] = model.nodes.filter(n => n.stage === 'junior' && n.subject === 'japanese' && n.node_kind === 'knowledge_point');
  const foreign = model.nodes.find(n => n.subject === 'english' && n.node_kind === 'knowledge_point');
  const auto = {role:'primary', method:'chapter-name', review_status:'auto_matched', uncertain:false};
  src.chapterConcepts[a.chapter_id] = [
    {...auto,id:n.id,review_status:'candidate',reason:'标题待核'},
    {...auto,id:m.id,uncertain:true}, {...auto,id:foreign.id}
  ];
  src.chapterConcepts[b.chapter_id] = [{...auto,id:z.id,reason:'标题命中'}];
  const books = catalog(shard,model);
  const book = books.find(b => b.textbook_id === src.textbook.textbook_id);
  const row = book.chapters.find(c => c.id === a.chapter_id);
  assert.deepEqual(row.points.map(p => p.node.key),[n.key,m.key]);
  assert.equal(row.points[0].evidence,'标题待核');
  assert.equal(chapterCourse(book,a.chapter_id).key,null);
  const picked = bookCourse(book,row.points[0]);
  const saved = {courses:serializeCourses({japanese:picked})};
  assert.deepEqual(restoreCourses(['japanese'],{japanese:books},'grade7',saved,model).japanese,picked);
  const progress = chapterCourse(book,b.chapter_id);
  assert.equal(progress.key,z.key);
  const placements = coursePlacements([book]);
  assert.ok(!placements.has(n.id) && !placements.has(m.id));
  const [valid] = placements.get(z.id);
  assert.deepEqual(filterPlacements([valid,{...valid,directoryId:'other'}],progress,z),[valid]);
  assert.equal(filterPlacements([valid],picked,z),null);
});

test('PE combined grades use student volumes only, never teacher guides', async () => {
  const pe = await books('physical-education/primary');
  assert.ok(pe.length >= 9, `Expected >=9 primary PE student volumes (3 legacy combined + 6 new 2022-standard PEP), got ${pe.length}`);
  assert.ok(pe.every(b => !b.title.includes('教师')));
  const combined = pe.filter(b => b.grades?.length > 1);
  assert.equal(combined.length, 3);
  for (const n of [1, 3, 5]) {
    const start = defaultCourse(combined, 'grade' + n);
    const end = defaultCourse(combined, 'grade' + (n + 1));
    assert.ok(start.textbookId);
    assert.equal(start.textbookId, end.textbookId);
    assert.ok(combined.some(b => b.textbook_id === start.textbookId && supportsGrade(b, 'grade' + n)));
  }
  for (let n = 1; n <= 6; n++) {
    const cur = defaultCourse(pe, 'grade' + n);
    assert.ok(cur.textbookId);
    assert.ok(pe.some(b => b.textbook_id === cur.textbookId && supportsGrade(b, 'grade' + n)));
    const book = pe.find(b => b.textbook_id === cur.textbookId);
    assert.equal(cur.key, book.points.find(p => p.primary && p.unit === 1 && !p.alternative)?.node.key ?? null);
  }
});

test('different source editions are distinguishable and series starting grades do not replace volume grades', async () => {
  for (const scope of ['fine-arts/junior', 'music/primary', 'geography/junior']) {
    const entries = await books(scope);
    assert.equal(new Set(entries.map(b => b.title)).size, entries.length);
  }
  const primaryEnglish = await books('english/primary');
  const y5 = primaryEnglish.find(b => b.publisher==='北京出版社' && b.variant?.includes('一年级起点') && b.title.includes('五年级上册'));
  assert.ok(y5?.aliases.length, 'an old source ID should still open the reconciled volume');
  assert.ok(y5);
  assert.ok(supportsGrade(y5, 'grade5'));
  assert.equal(supportsGrade(y5, 'grade1'), false);
});

test('the interface distinguishes reference outlines, missing grade and publisher from missing books', async () => {
  const english = await books('english/junior');
  const c = defaultCourse(english, 'grade8');
  assert.equal(c.textbookId, 'renjiao-2026.english.junior.g8-vol1');
  assert.equal(model.byKey.get(c.key).subject, 'english');
  assert.doesNotMatch(c.label, /参考目录/);
  const grade8 = english.find(b => b.textbook_id === c.textbookId);
  assert.ok(grade8.chapters.some(ch => ch.id === c.chapterId && !ch.name.includes('参考目录')));
  assert.ok(grade8.points.some(p => p.auto && p.chapterId === c.chapterId && p.node.key === c.key));
  const legacyG8 = english.find(b => b.textbook_id === 'renjiao-2022.english.junior.g8-vol1');
  assert.ok(legacyG8, '2022 edition should remain selectable alongside 2026 revised edition');
  assert.ok(legacyG8.chapters.some(ch => !ch.name.includes('参考目录') && /Where did you go/i.test(ch.name)));
  assert.ok(legacyG8.chapters.some(ch => ch.id.startsWith(legacyG8.textbook_id + '.') && ch.name.includes('参考目录')));
  assert.equal(legacyG8.chapters.filter(ch => ch.id.startsWith(legacyG8.textbook_id + '.')).length, 8);
  const math = defaultCourse(await books('mathematics/senior'), 'grade11');
  assert.equal(math.textbookId, null);
  assert.match(math.status, /本学段有教材/);
  const it = defaultCourse(await books('information-technology/senior'), 'grade11');
  assert.match(it.status, /未标年级/);
  assert.equal(it.key, null);
  assert.match(defaultCourse([], 'grade4').status, /未收录可选学生用书/);
});

test('science and arts open a same-grade student edition when PEP is unavailable', async () => {
  const science = await books('science/primary');
  const arts = await books('arts/junior');
  for (let n = 1; n <= 6; n++) {
    const course = defaultCourse(science, 'grade' + n);
    const book = science.find(b => b.textbook_id === course.textbookId);
    assert.equal(course.publisher, '教育科学出版社');
    assert.equal(book.grade, 'grade' + n);
    assert.equal(book.volume, 'vol1');
    const chosen = book.chapters.find(ch => ch.id === course.chapterId);
    assert.ok(chosen, 'opening chapter must belong to selected science book');
    const unit1 = chosen.points.find(p => p.node.key === course.key)?.unit;
    assert.ok(course.chapterId === book.chapters[0].id || unit1 === 1, 'opening must stay within unit 1');
    assert.doesNotMatch(course.label, /练习|活动手册|五四制/);
  }
  for (const n of [8, 9]) {
    const course = defaultCourse(arts, 'grade' + n);
    const book = arts.find(b => b.textbook_id === course.textbookId);
    assert.equal(book.grade, 'grade' + n);
    assert.equal(book.volume, 'vol1');
    assert.ok(book.publisher && !book.supplementary);
  }
});

test('publisher priority respects grade, school system, student edition and opening volume', () => {
  const make = (id,extra={}) => ({
    textbook_id:id, title:id, stage:'primary', grade:'grade3', volume:'vol1',
    volume_label:'三年级上册', publisher:'人民教育出版社', points:[], chapterCount:1,
    chapters:[{id:id+'.c1',name:'第一章 植物',points:[]}], ...extra,
  });
  const other = make('other',{publisher:'其他出版社'});
  const excluded = [
    make('lower',{volume:'vol2',volume_label:'三年级下册'}),
    make('guide',{teacherGuide:true}), make('notes',{variant:'教参'}),
    make('practice',{series:'同步练习册'}), make('unknown',{grade:null}),
    make('wrong-grade',{grade:'grade4'}), make('wrong-stage',{stage:'junior'}),
    make('short-cycle',{variant:'五四制'}), make('superseded',{preferred:false}),
  ];
  const choose = list => defaultCourse(list,'grade3').textbookId;
  assert.equal(choose(excluded),null);
  assert.equal(choose([...excluded, other]),other.textbook_id);
  const pep = make('pep');
  const numbered = make('numbered',{chapters:[{id:'x',name:'第1章',points:[]}]});
  assert.equal(choose([other,numbered,pep]),pep.textbook_id);
  assert.equal(choose([pep,numbered,other]),pep.textbook_id);
});

test('continuous PEP volume IDs do not lose to an elective series with independent numbers', async () => {
  const physics = await books('physics/senior');
  const first = defaultCourse(physics,'grade11');
  assert.equal(first.publisher,'人民教育出版社');
  assert.match(first.volumeLabel,/选择性必修\s*第一册/);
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

test('the first chapter remains selectable without accepting a weak subject prediction',async()=>{
  for(const [scope,title] of [['mathematics/primary',/数学游戏/],['fine-arts/primary',/美术工具/]]){
    const list=await books(scope);
    const course=defaultCourse(list,'grade1');
    const book=list.find(b=>b.textbook_id===course.textbookId);
    assert.equal(course.chapterId,book.chapters[0].id);
    assert.match(course.label,title);
    assert.equal(course.key,null);
    const names=book.chapters[0].points.map(p=>p.node.name);
    assert.ok(!names.includes('美术评述')&&!names.includes('位置与方向'));
    if(scope==='fine-arts/primary')assert.ok(names.includes('材料质感'));
  }
  const mathList=await books('mathematics/primary');
  const math2022=mathList.find(b=>b.textbook_id==='renjiao-2022.mathematics.primary.g1-vol1');
  assert.ok(math2022);
  assert.ok(math2022.chapters[0].points.map(p=>p.node.name).includes('数的大小比较'));
});
