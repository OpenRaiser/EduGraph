// The catalog is derived from the same public TEACHES mappings as the simulator.
// A per-subject cursor is separate from the subject currently shown on the graph.
import { orderChapters, STAGES } from './model.mjs';

const isPep = b => Boolean(b.publisher?.includes('人民教育') || (!b.publisher && b.sourceEdition?.startsWith('人教版')));
const editionKey = id => id?.split('.')[0];
const isFiveFour = b => /-ff|五[·・•]?四|54-/.test([b.textbook_id, b.volume_label, b.volume, b.series].join(' '));
const byVolume = (a, b) => String(a.volume ?? '').localeCompare(b.volume ?? '', 'en', { numeric: true });
export const supportsGrade = (book, grade) => book.grades?.includes(grade) ?? book.grade === grade;
const bookTitle = book => {
  const series = editionKey(book.textbook_id);
  const publisher = isPep(book)
    ? (series.startsWith('tongbian') ? '统编（人教）' : '人教版') +
      (series.startsWith('renjiaoa-') ? ' A' : series.startsWith('renjiaob-') ? ' B' : '')
    : book.publisher || book.sourceEdition?.split('（')[0] || '出版社未标注';
  const suffix = isFiveFour(book) && !/五[·・•]?四/.test(book.volume_label) ? '（五四制）' : '';
  const variant = /^（[AB]版）$/.test(book.variant) && / [AB]$/.test(publisher) ? '' : book.variant;
  return [publisher, book.edition, variant, book.volume_label || book.volume].filter(Boolean).join(' ') + suffix;
};

// Source views have a different chapter identity from normalized textbooks.
// A filename can identify a multi-year volume even when grade stores only its
// upper bound. Keep the source id and never infer learning from a candidate edge.
function sourceBook(view) {
  let path = view.source_url || '';
  try { path = decodeURIComponent(path); } catch { /* keep the original title */ }
  const book = { ...view.textbook };
  const parts = path.split('/');
  const filename = parts.pop();
  const description = [book.series, book.variant, book.volume_label, filename].join(' ');
  if (/教师|教学用书|教学参考|教参/.test(description)) return null;
  // A source folder may supply the editor/edition missing from volume metadata.
  book.sourceEdition = parts.reverse().find(p => /版(?:（|-|$)/.test(p))?.split('-')[0];
  if (book.stage === 'university' && filename) {
    book.volume_label = filename.replace(/\.pdf(?:\.\d+|_merge_folder)?$/i, '');
    book.edition = '';
    book.variant = '';
  }
  const range = description.match(/([1-9])\s*(?:至|[-–—~])\s*([1-9])\s*年级全一册/);
  if (range && Number(range[1]) <= Number(range[2])) {
    book.grades = Array.from({ length: range[2] - range[1] + 1 }, (_, i) => 'grade' + (Number(range[1]) + i));
    book.volume_label = range[0];
  } else if (book.stage === 'primary') {
    // A series' starting year (e.g. 一年级起点) is not this volume's grade.
    const printed = filename.match(/([一二三四五六])年级(?:上册|下册|全一册)/);
    if (printed) {
      book.grade = 'grade' + ('一二三四五六'.indexOf(printed[1]) + 1);
      book.volume_label = printed[0];
    }
  }
  const supplementary = /图册|书法练习指导|学生活动手册|学习辅导|习题全解|学生读本/.test(description);
  const chapterCount = view.chapters?.length ?? 0;
  const candidateCount = view.teaches?.length ?? Object.values(view.chapterConcepts ?? {}).flat().length;
  const status = !chapterCount ? '已收录卷册，目录尚未解析'
    : candidateCount ? '已有目录，候选知识点尚未核实' : '已有目录，尚未关联知识点';
  const title = bookTitle(book) + (filename.endsWith('_merge_folder') ? '（合并目录）' : '');
  return { ...book, sourceOnly: true, supplementary, chapterCount, status, title, points: [] };
}

// Exposed directories omit chapter titles. Use their actual tree order, not a
// lexicographic sort on ids (the first chapter in a volume can be e.g. c11).
export function catalog(shard, model, scope = {}) {
  const subject = scope.subject ?? shard?.textbooks?.[0]?.subject;
  const stage = scope.stage ?? shard?.textbooks?.[0]?.stage;
  const inScope = b => b && (!subject || b.subject === subject) && (!stage || b.stage === stage);
  const books = (shard?.textbooks ?? []).filter(inScope).map(book => {
    const chapters = orderChapters(shard.chapters ?? [], book.textbook_id);
    const points = [];
    let unit = 0;
    chapters.forEach((ch, chapterIndex) => {
      if (ch.orderPath.length === 1) unit++;
      const id = ch.chapter_id.split('.').at(-1);
      const chapterLabel = /^c\d+$/.test(id) ? `第${id.slice(1)}章`
        : /^u\d+$/.test(id) ? `第${id.slice(1)}单元`
        : `目录 ${ch.orderPath.join('.')}`;
      for (const link of shard.chapterConcepts?.[ch.chapter_id] ?? []) {
        const node = model.nodes[link.id];
        if (node?.node_kind !== 'knowledge_point' || node.subject !== book.subject || node.stage !== book.stage) continue;
        points.push({ node, unit, chapterId: ch.chapter_id, chapterIndex, chapterLabel, primary: link.role === 'primary' });
      }
    });
    points.sort((a, b) => a.unit - b.unit || Number(b.primary) - Number(a.primary) || a.chapterIndex - b.chapterIndex);
    const placeholder = book.toc_completeness === 'unit_only_gap' && chapters.every(c => c.uncertain);
    return { ...book, title: bookTitle(book), points, chapterCount: chapters.length, placeholder };
  });
  const seen = new Set(books.map(b => b.textbook_id));
  for (const view of shard?.sourceViews ?? []) {
    if (!inScope(view.textbook) || seen.has(view.textbook.textbook_id) ||
        view.existing_textbook_ids?.length || view.preferred_textbook_id) continue;
    const book = sourceBook(view);
    if (!book) continue;
    seen.add(book.textbook_id);
    books.push(book);
  }
  const titles = new Map();
  for (const b of books) titles.set(b.title, (titles.get(b.title) ?? 0) + 1);
  for (const b of books) {
    if (titles.get(b.title) > 1 && b.sourceEdition) b.title += ' · ' + b.sourceEdition;
  }
  return books.sort((a, b) => Number(isPep(b)) - Number(isPep(a))
    || Number(isFiveFour(a)) - Number(isFiveFour(b))
    || Number(Boolean(a.sourceOnly)) - Number(Boolean(b.sourceOnly))
    || String(b.edition ?? '').localeCompare(String(a.edition ?? ''))
    || byVolume(a, b) || a.textbook_id.localeCompare(b.textbook_id));
}

export function bookCourse(book, point = book.points.find(p => p.unit === 1 && p.primary), mode = 'manual') {
  const status = point ? '' : book.status || missingMapping(book);
  return {
    mode: point ? mode : (mode === 'manual' ? mode : 'unknown'),
    key: point?.node.key ?? null,
    textbookId: book.textbook_id, publisher: book.publisher, edition: book.edition ?? '',
    volumeLabel: book.volume_label || book.volume, chapterId: point?.chapterId ?? null,
    chapterIndex: point?.chapterIndex ?? null, status,
    label: point ? `${book.title} · ${point.chapterLabel} · ${point.node.name}` : `${book.title} · ${status}`,
  };
}

function missingMapping(book) {
  if (!book.chapterCount && !book.points.length) return '已收录卷册，目录尚未解析';
  if (!book.points.length) return book.placeholder ? '仅有占位目录，尚未关联知识点' : '已有目录，尚未关联知识点';
  return book.points.some(p => p.unit === 1) ? '首章仅复习或提及，请手选进度' : '首章暂无主讲映射';
}

export function defaultCourse(books, grade) {
  const matching = books.filter(b => supportsGrade(b, grade) && !b.supplementary);
  const choices = matching.filter(b => !isFiveFour(b));
  const pep = choices.filter(isPep);
  // Never silently change publisher, school system, grade or semester.
  const first = pep.filter(b => !pep.some(other => byVolume(other, b) < 0));
  const book = first.find(b => b.points.some(p => p.unit === 1 && p.primary)) ?? first[0];
  if (book) return bookCourse(book, undefined, 'auto');
  const status = choices.length ? '本年级目录无人教版，请选择其他版本'
    : matching.length ? '本年级仅收录五四制教材，请核对学制'
    : books.some(b => !b.grade && !b.supplementary) ? '本学段有教材未标年级，请手选册次'
    : books.some(b => !b.supplementary) ? '本学段有教材，未标为本年级，请核对册次'
    : books.length ? '本学段仅收录配套资料，可手选图谱进度'
    : '本学段未收录可选学生用书，可手选图谱进度';
  return { mode: 'unknown', key: null, textbookId: null, status, label: status };
}

export function nodeCourse(node, books, preferredId = null, grade = '') {
  const id = preferredId || defaultCourse(books, grade).textbookId;
  const book = books.find(b => b.textbook_id === id && b.subject === node.subject && b.stage === node.stage);
  if (book) {
    const point = book.points.find(p => p.node.key === node.key && p.primary);
    if (point) return bookCourse(book, point);
    if (preferredId) return manualProgress(book, node);
  }
  return { mode: 'manual', key: node.key, textbookId: null, label: `${STAGES[node.stage]} · ${node.name}（未绑定教材）` };
}

function manualProgress(book, node) {
  const status = '手选进度，未绑定章节';
  return { ...bookCourse(book, null), key: node.key, status, label: `${book.title} · ${node.name}（${status}）` };
}

// Compatibility with the original profile format and preset examples. The
// original cursor is just one more explicit override, never a subject priority.
export function restoreCourses(subjects, catalogs, grade, profile, model) {
  const legacy = { ...profile.bookmarks };
  const viewed = model.byKey.get(profile.curKey);
  if (viewed) legacy[viewed.subject] = viewed.key;
  return Object.fromEntries(subjects.map(subject => {
    const books = catalogs[subject] ?? [];
    const saved = profile.courses?.[subject];
    const key = saved ? saved.key : legacy[subject];
    const node = model.byKey.get(key);
    if (!saved || saved.mode === 'manual') {
      const book = books.find(b => b.textbook_id === saved?.textbookId);
      if (book && !key) return [subject, bookCourse(book)];
      if (saved?.textbookId && !book && !key) {
        const status = '原选教材不在当前目录，请重新选册';
        return [subject, { ...saved, key: null, status, label: status }];
      }
      if (node?.subject === subject && node.node_kind === 'knowledge_point') {
        // A graph-only selection must not acquire a different textbook on reload.
        if (saved && !saved.textbookId) return [subject, nodeCourse(node, [])];
        const point = book?.points.find(p => p.node.key === key && p.chapterId === saved.chapterId);
        if (point) return [subject, bookCourse(book, point)];
        if (book && node.stage === book.stage) return [subject, manualProgress(book, node)];
        return [subject, nodeCourse(node, books, saved?.textbookId, grade)];
      }
    }
    return [subject, defaultCourse(books, grade)];
  }));
}

export function viewOf(courses, viewKey) {
  const keys = Object.entries(courses).filter(([, c]) => c.key);
  const chosen = keys.find(([, c]) => c.key === viewKey) ?? keys.find(([, c]) => c.mode === 'manual') ?? keys[0];
  return {
    curKey: chosen?.[1].key ?? null,
    subjectBookmarks: Object.fromEntries(keys.filter(entry => entry !== chosen).map(([subject, c]) => [subject, c.key])),
  };
}

// Do not persist user-facing text or derived labels. Restore them from the graph.
export function serializeCourses(courses) {
  if (!courses) return undefined;
  return Object.fromEntries(Object.entries(courses).map(([s, { mode, key, textbookId, chapterId }]) =>
    [s, { mode, key, textbookId, chapterId }]));
}

export function filterPlacements(list, course, node) {
  if (!course) return list;
  if (!list || !course.textbookId || !course.chapterId) return null;
  const family = editionKey(course.textbookId);
  const filtered = list.filter(p => p.publisher === course.publisher && p.edition === course.edition
    && editionKey(p.textbookId) === family &&
    (node.key === course.key
      ? p.textbookId === course.textbookId && p.chapterIndex === course.chapterIndex
      : p.isFiveFour === /-ff|五[·・]?四/.test(course.textbookId + course.volumeLabel)));
  return filtered.length ? filtered : null;
}
