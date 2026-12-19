// The catalog is derived from the same public TEACHES mappings as the simulator.
// A per-subject cursor is separate from the subject currently shown on the graph.
import { orderChapters, STAGES } from './model.mjs';
import { hydrateCatalog, unifiedVolumes, chapterLabel as titleOf, supplementLabel } from './textbook-views.mjs';

const isPep = b => Boolean(b.publisher?.includes('人民教育') || (!b.publisher && b.sourceEdition?.startsWith('人教版')));
const editionKey = id => id?.split('.')[0];
const isFiveFour = b => /-ff|五[·・•]?四|54-/.test([b.textbook_id, b.volume_label, b.volume, b.series].join(' '));
const byVolume = (a, b) => String(a.volume ?? '').localeCompare(b.volume ?? '', 'en', { numeric: true });
export const supportsGrade = (book, grade) => book.grades?.includes(grade) ?? book.grade === grade;
const bookTitle = book => {
  const series = editionKey(book.textbook_id);
  const brand = book.sourceEdition?.split('（')[0]?.trim();
  const basePub = book.publisher || brand || '出版社未标注';
  const publisher = isPep(book)
    ? (series.startsWith('tongbian') ? '统编（人教）' : '人教版') +
      (series.startsWith('renjiaoa-') ? ' A' : series.startsWith('renjiaob-') ? ' B' : '')
    : book.publisher === '上海音乐出版社' && brand ? `${basePub}（${brand}）` : basePub;
  const suffix = isFiveFour(book) && !/五[·・•]?四/.test(book.volume_label) ? '（五四制）' : '';
  const variant = /^（[AB]版）$/.test(book.variant) && / [AB]$/.test(publisher) ? '' : book.variant;
  return [publisher, book.edition, variant, book.volume_label || book.volume].filter(Boolean).join(' ') + suffix;
};

// The same volume can have multiple independent outlines. A chapter index
// belongs to one outline only, even if a second one has the same row numbers.
export function catalog(shard, model, scope = {}) {
  if (!shard) return [];
  shard = hydrateCatalog(shard);
  const subject = scope.subject ?? shard.textbooks?.[0]?.subject;
  const stage = scope.stage ?? shard.textbooks?.[0]?.stage;
  const books = [];
  for (const v of unifiedVolumes(shard)) {
    const {canonical, sources, groupId, preferred} = v;
    const book={...v.book};
    if (!book.variant && sources.length===1 && book.subject==='english') book.variant=sources[0].textbook.variant;
    if ((subject && book.subject !== subject) || (stage && book.stage !== stage)) continue;
    const description = [book.series, book.variant, book.volume_label, book.sourceEdition].join(' ');
    if (book.teacherGuide || /教师|教学用书|教学参考|教参/.test(description)) continue;
    const supplementary = /图册|书法练习指导|学生活动手册|学习辅导|习题全解|学生读本|习题答案/.test(description);
    const points = [], chapters = [];
    const dirs = [v,...v.alternatives].filter(d => !d.source ||
      d.source.textbook.subject === book.subject && d.source.textbook.stage === book.stage);
    if (!dirs.length) continue;
    for (const dir of dirs) {
      const id = dir.source?.textbook.textbook_id ?? book.textbook_id;
      const evidence = dir.source?.catalog_supplement ?? (dir.source?.textbook ?? book).catalog_restore;
      const note = supplementLabel(evidence);
      const ordered = orderChapters(dir.chapters, id);
      // Supplement and legacy rows can belong to the same source ID.
      const directoryId = dir.source ? id + ':' + ordered[0]?.chapter_id : id;
      const alternative = dir !== dirs[0];
      let unit = 0;
      for (const [chapterIndex,ch] of ordered.entries()) {
        if (ch.orderPath.length === 1) unit++;
        const label = shard.catalogLabels?.[ch.chapter_id];
        const suffix = ch.chapter_id.split('.').at(-1);
        const name = label || ch.title ? titleOf({...ch,...label}) : /^c\d+$/.test(suffix) ? '第'+suffix.slice(1)+'章'
          : /^u\d+$/.test(suffix) ? '第'+suffix.slice(1)+'单元' : '目录 ' + ch.orderPath.join('.');
        const reference = alternative;
        const title = reference ? '参考目录 · ' + name : name;
        const shortName = title.replace(/^目录 (\d+)\./, '第$1章 · $1.');
        const row = {id:ch.chapter_id, shortName, name:note ? title + '（' + note + '）' : title, directoryId, chapterIndex, points:[]};
        chapters.push(row);
        for (const link of dir.chapterConcepts?.[ch.chapter_id] ?? []) {
          if (link.review_status === 'rejected') continue;
          const node = model.nodes[link.id];
          if (node?.node_kind !== 'knowledge_point' || (node.subject !== book.subject && !(book.subject === 'arts' && ['primary','junior'].includes(book.stage) && ['music','fine-arts'].includes(node.subject))) || node.stage !== book.stage) continue;
          const auto = link.method?.startsWith('chapter-') && link.review_status === 'auto_matched';
          const primary = link.role === 'primary' && !link.uncertain && !['candidate','rejected'].includes(link.review_status)
            && (auto || (!dir.source && !link.method?.startsWith('chapter-')) || ['verified','human_reviewed','accepted'].includes(link.review_status));
          const reason = link.reason || (primary ? '教材主讲关联' : link.role === 'review' ? '复习内容' :
            link.role === 'mentioned' ? '章节提及' : '原目录关联尚未核实');
          const point = {node, method:link.method, lookup:link.role==='related', unit, chapterId:ch.chapter_id, chapterLabel:title, chapterIndex, chapterTotal:ordered.length,
            directoryId, alternative, primary, evidence:reason, auto:Boolean(auto)};
          row.points.push(point);
          if (primary) points.push(point);
        }
        row.points.sort((a,b) => Number(b.primary) - Number(a.primary));
      }
    }
    const placeholder = !dirs[0].source && book.toc_completeness === 'unit_only_gap' && dirs[0].chapters.every(c => c.uncertain);
    const aliases = sources.filter(s=>s.textbook.subject===book.subject && s.textbook.stage===book.stage)
      .map(s=>s.textbook.textbook_id).filter(id=>id!==book.textbook_id);
    const status = points.length ? '' : chapters.some(ch=>ch.points.some(p=>!p.lookup)) ? '已有内容候选，请选择进度'
      : chapters.some(ch=>ch.points.length) ? '有检索线索，可手选知识点' : '';
    books.push({...book,groupId,preferred,sourceOnly:!canonical,aliases,supplementary,status,chapters,
      title:bookTitle(book),points,chapterCount:dirs[0].chapters.length,placeholder});
  }
  const titles = new Map();
  for (const b of books) titles.set(b.title, (titles.get(b.title) ?? 0) + 1);
  for (const b of books) {
    if (titles.get(b.title) > 1 && b.sourceEdition) b.title += ' · ' + b.sourceEdition;
  }
  return books.sort((a, b) => Number(isPep(b)) - Number(isPep(a))
    || Number(isFiveFour(a)) - Number(isFiveFour(b))
    || Number(b.preferred) - Number(a.preferred)
    || String(b.edition ?? '').localeCompare(String(a.edition ?? ''), 'zh', {numeric:true})
    || Number(Boolean(a.sourceOnly)) - Number(Boolean(b.sourceOnly))
    || byVolume(a, b) || a.textbook_id.localeCompare(b.textbook_id));
}

const openingPoint = book => book.points.find(p => !p.alternative && p.unit === 1 && p.primary);
export function bookCourse(book, point = openingPoint(book), mode = 'manual') {
  const status = point ? '' : book.status || (openingPoint(book) ? '未指定知识点' : missingMapping(book));
  // Position the selector on the first chapter even if there is no teaching
  // edge. Keep the graph cursor empty until an actual point is selected.
  const opening = !point && mode==='auto' ? book.chapters?.find(c =>
    !/课程目标与教学内容设计|教材编写说明|扉页|封面|版权页/.test(c.shortName ?? c.name)) : null;
  return {
    mode: point ? mode : (mode === 'manual' ? mode : 'unknown'),
    key: point?.node.key ?? null,
    textbookId: book.textbook_id, publisher: book.publisher, edition: book.edition ?? '',
    volumeLabel: book.volume_label || book.volume, chapterId: point?.chapterId ?? opening?.id ?? null,
    chapterIndex: point?.chapterIndex ?? null, directoryId:point?.directoryId ?? opening?.directoryId ?? null, candidate:Boolean(point && !point.primary), status,
    label: point ? `${book.title} · ${point.chapterLabel} · ${point.node.name}` : [book.title,opening?.name,status].filter(Boolean).join(' · '),
  };
}

function missingMapping(book) {
  if (!book.chapterCount && !book.points.length) return '已收录卷册，目录尚未解析';
  if (!book.points.length) return book.placeholder ? '仅有占位目录，尚未关联知识点' : '已有目录，尚未关联知识点';
  return book.chapters[0]?.points.some(p => !p.primary) ? '首章仅有候选知识点，请手选进度' : '首章暂无主讲映射';
}

// Handbooks and workbooks can still be browsed, but are not course defaults.
function defaultStudentBook(book) {
  if (book.teacherGuide || book.supplementary || book.preferred === false) return false;
  const description = [book.title, book.series, book.variant, book.volume_label, book.sourceEdition].join(' ');
  return !/教师|教学用书|教学参考|教参|练习册|习题册|作业本|作业册|活动手册|学习手册|学习指导|同步练习|配套练习|实验手册|实验报告册|教学指南|答案解析|workbook\b|teacher's book/i.test(description);
}

// Upper and all-year books both start at the beginning of the school year.
// Senior books can be numbered continuously across years (e.g. vol3 in grade 11).
function startVolumeOrder(book) {
  const code = book.volume ?? '';
  const label = book.volume_label ?? '';
  if (book.stage === 'senior' || book.stage === 'university') {
    const optional = /^sm/.test(code) || /选修|选择性必修/.test(label);
    const number = Number(code.match(/\d+/)?.[0]) || (/下册/.test(label) ? 2 : 1);
    return (optional ? 100 : 0) + number;
  }
  if (/下册|下学期|第二学期/.test(label) || /^vol(?:[2-9]|\d{2,})$/.test(code)) return Infinity;
  return /^vol(?:1|all)$/.test(code) || /上册|上学期|第一学期|全一册/.test(label) ? 0 : 1;
}

function titledOpening(book) {
  const name = book.chapters?.[0]?.name?.split('（原书目录')[0]?.trim();
  // Prefer an edition with its opening chapter over one missing the
  // beginning of the first required volume.
  if (book.stage === 'senior' && startVolumeOrder(book) === 1 && /^第[二三四五六七八九十2-9]+章/.test(name)) return false;
  return Boolean(name && !/^(?:目录\s*[\d.]+|第[一二三四五六七八九十百\d]+(?:章|课|节|单元|部分)|\[?(?:unit|module|lesson|chapter)\s*[一二三四五六七八九十\d]+\]?|[\d.\s]+)$|^\s*参考目录|\d+dpi\b/i.test(name));
}

export function defaultCourse(books, grade, schoolSystem = '6-3') {
  const year = Number(String(grade).replace(/^grade/, ''));
  const is54System = schoolSystem === '5-4';
  const stage = year <= (is54System ? 5 : 6) ? 'primary' : year <= 9 ? 'junior' : year <= 12 ? 'senior' : 'university';
  const eligible = books.filter(b => (!b.stage || b.stage === stage) && defaultStudentBook(b));
  const matching = eligible.filter(b => supportsGrade(b, grade));
  const is54Book = b => isFiveFour(b) || b.school_system === '5-4' || /五[·・•]?四|5[·・•-]4/.test([b.variant,b.sourceEdition,b.title].join(' '));
  const choices = is54System
    ? (matching.some(is54Book) ? matching.filter(is54Book) : matching)
    : matching.filter(b => !is54Book(b));
  const sciencePress = b => b.subject === 'science' && b.publisher === '教育科学出版社';
  // Volume codes are publisher-specific. A senior vol4 and sm1 may both
  // denote the first elective volume, so compare the PEP series first.
  const book = choices.filter(b => Number.isFinite(startVolumeOrder(b))).sort((a,b) =>
    Number(isPep(b)) - Number(isPep(a))
    || startVolumeOrder(a) - startVolumeOrder(b)
    || Number(titledOpening(b)) - Number(titledOpening(a))
    || Number(sciencePress(b)) - Number(sciencePress(a))
    || Number(Boolean(b.publisher)) - Number(Boolean(a.publisher))
    || Number(Boolean(b.chapters?.length)) - Number(Boolean(a.chapters?.length))
    || String(b.edition ?? '').localeCompare(String(a.edition ?? ''), 'zh', {numeric:true})
    || Number(Boolean(openingPoint(b))) - Number(Boolean(openingPoint(a)))
    || a.textbook_id.localeCompare(b.textbook_id))[0];
  if (book) return bookCourse(book, undefined, 'auto');
  const status = choices.length ? '本年级仅有后续册次，请手选进度'
    : matching.length ? '本年级仅收录五四制教材，请核对学制'
    : eligible.some(b => !b.grade && !b.grades?.length) ? '本学段有教材未标年级，请手选册次'
    : eligible.length ? '本学段有教材，未标为本年级，请核对册次'
    : books.length ? '本学段仅收录配套资料，可手选图谱进度'
    : '本学段未收录可选学生用书，可手选图谱进度';
  return { mode: 'unknown', key: null, textbookId: null, status, label: status };
}

// Editable simulator starting points for cohorts without a year-specific
// volume. These are graph concepts, not new textbook mappings or syllabi.
const starterNames = {
  'information-technology': {3:'信息',4:'数字化学习',5:'数据采集',6:'数据保护',7:'网络资源类型',8:'算法',10:'数据',11:'计算机网络',12:'人工智能'},
  'physical-education': {10:'健康促进',11:'体能发展原理',12:'体能锻炼计划制订'},
  'general-technology': {10:'设计图样',11:'结构与功能',12:'工程设计'},
  music: {10:'音乐欣赏方法',11:'合唱',12:'音乐作品分析'},
  arts: {10:'艺术起源',11:'艺术与时代',12:'艺术与科学的相互作用'},
  mathematics: {11:'空间向量',12:'分类加法计数原理',13:'函数',14:'行列式',15:'随机事件',16:'命题'},
};

function graphStart(subject, grade, model, book, schoolSystem = '6-3') {
  const year = Number(grade.replace('grade',''));
  const stage = year <= (schoolSystem === '5-4' ? 5 : 6) ? 'primary' : year<=9 ? 'junior' : year<=12 ? 'senior' : 'university';
  const nodes = model.nodes.filter(n => n.node_kind==='knowledge_point' && n.subject===subject);
  const same = nodes.filter(n => n.stage===stage);
  const pool = same.length ? same : nodes;
  const preferred = starterNames[subject]?.[year];
  const node = pool.find(n=>n.name===preferred) ?? pool.find(n=>n.grade_band===String(year)) ?? pool[0];
  if (!node) return null;
  // A concept reused across stages establishes this point only. In particular,
  // a primary IT profile must not inherit the secondary prerequisite chain.
  const pointOnly = node.stage!==stage;
  return { mode:'auto', key:node.key, textbookId:book?.textbook_id ?? null, chapterId:null,
    pointOnly, label:[book?.title || '图谱知识点',node.name].join(' · ') };
}

// Select concrete progress for the simulator, without changing the catalog's
// distinction between verified links, suggestions and search-only matches.
export function profileStart(subject, books, grade, model, selectedBook, schoolSystem = '6-3') {
  const base = selectedBook ? bookCourse(selectedBook,undefined,'auto') : defaultCourse(books, grade, schoolSystem);
  const book = selectedBook ?? books.find(b=>b.textbook_id===base.textbookId);
  if (book) {
    const own = p => !p.lookup && p.node.subject===subject;
    const direct = openingPoint(book);
    if (direct && own(direct)) return bookCourse(book,direct,'auto');
    // Stay with the printed opening. A secondary outline can help when
    // the only match is a weak semantic guess or an introductory page.
    const rows = book.chapters.filter(c=>!/教学目标与教学内容|课程目标与教学|教学内容及课时|教材编写说明/.test(c.name));
    const openings = rows.flatMap(c=>c.points.filter(p=>own(p) && p.unit===1));
    const main = openings.find(p=>!p.alternative);
    const weak = main?.method==='chapter-semantic' && !main.chapterLabel.includes(main.node.name.slice(0,2));
    const point = (weak ? null : main)
      ?? openings.find(p=>p.primary)
      ?? openings[0]
      ?? rows.flatMap(c=>c.points).find(own);
    if (point) return bookCourse(book,point,'auto');
  }
  return graphStart(subject,grade,model,book,schoolSystem) ?? base;
}

export function profileChapter(book, chapterId) {
  const row = book.chapters.find(c=>c.id===chapterId);
  const point = row?.points.find(p=>!p.lookup && p.node.subject===book.subject)
    ?? row?.points.find(p=>!p.lookup);
  return point ? bookCourse(book,point) : chapterCourse(book,chapterId);
}

export function profileCourses(subjects, catalogs, grade, profile, model) {
  const schoolSystem = profile?.schoolSystem === '5-4' || profile?.school_system === '5-4' ? '5-4' : '6-3';
  const courses = restoreCourses(subjects,catalogs,grade,profile,model);
  for (const subject of subjects) {
    const books = catalogs[subject] ?? [];
    const course = courses[subject];
    if (course.mode==='manual' && course.key) continue;
    if (course.mode==='manual' && course.textbookId) {
      const book = books.find(b=>b.textbook_id===course.textbookId);
      if (book) {
        if (course.chapterId) {
          const chosen = profileChapter(book,course.chapterId);
          courses[subject] = chosen?.key ? chosen : {...course,mode:'manual'};
          continue;
        }
        courses[subject] = {...profileStart(subject,books,grade,model,book,schoolSystem),mode:'manual'};
        continue;
      }
    }
    courses[subject] = profileStart(subject,books,grade,model,undefined,schoolSystem);
  }
  return courses;
}

export function chapterCourse(book, chapterId) {
  const ch = book.chapters.find(c => c.id === chapterId);
  if (!ch) return bookCourse(book, null);
  const direct = ch.points.find(p => p.primary);
  if (direct) return bookCourse(book, direct);
  const status = ch.points.length ? '候选知识点待手选' : '已选章节，未指定知识点';
  return {...bookCourse(book, null), chapterId, directoryId:ch.directoryId, status, label:book.title + ' · ' + ch.name};
}

export function nodeCourse(node, books, preferredId = null, grade = '', directoryId = null, chapterId = null) {
  const id = preferredId || defaultCourse(books, grade).textbookId;
  const book = books.find(b => b.textbook_id === id && b.subject === node.subject && b.stage === node.stage);
  if (book) {
    const places = book.points.filter(p => p.node.key === node.key && p.primary &&
      (directoryId ? p.directoryId === directoryId : !p.alternative));
    const point = places.find(p=>p.chapterId===chapterId) ?? (places.length===1 ? places[0] : null);
    if (point) return bookCourse(book, point);
    if (preferredId) return manualProgress(book, node);
  }
  return { mode: 'manual', key: node.key, textbookId: null, label: `${STAGES[node.stage]} · ${node.name}（未绑定教材）` };
}

function manualProgress(book, node) {
  const status = '手选进度，未绑定章节';
  return { ...bookCourse(book, null), key: node.key, status, label: `${book.title} · ${node.name}（${status}）` };
}

// Student-facing labels omit catalog provenance. The original name stays on
// the row so that the bookcase can display the source pages independently.
export function progressSummary(course, books, model) {
  const book = books?.find(b => b.textbook_id === course?.textbookId);
  const chapter = book?.chapters.find(ch => ch.id === course?.chapterId);
  const node = model.byKey.get(course?.key);
  const title = chapter?.shortName ?? chapter?.name;
  return {
    place: [book?.title ?? (course?.pointOnly ? '图谱知识点' : node && STAGES[node.stage]), node?.name===title ? '' : title].filter(Boolean).join(' · '),
    point: node?.name ?? '',
  };
}

// A node may occur twice in one volume. Keep the individual chapter IDs and
// require a deliberate click before changing a student's book or position.
export function progressSearch(model, subject, books, course, grade, query) {
  const normalize = s => String(s ?? '').normalize('NFKC').toLowerCase().replace(/\s+/g, '');
  const q = normalize(query);
  if (!q) return [];
  const active = books.find(b => b.textbook_id === course?.textbookId);
  const year = Number(grade?.replace('grade',''));
  const stage = active?.stage ?? (year<=6?'primary':year<=9?'junior':year<=12?'senior':'university');
  const positions = new Map();
  for (const book of books) {
    if (book.subject !== subject || book.teacherGuide) continue;
    for (const chapter of book.chapters) {
      const seen = new Set();
      for (const point of chapter.points) {
        const {node} = point;
        if (point.lookup || seen.has(node.key)) continue;
        seen.add(node.key);
        const entries = positions.get(node.key) ?? [];
        const score = (book===active ? 100 : 0) + (book===active && chapter.id===course.chapterId ? 50 : 0) +
          (point.primary ? 24 : 0) + (supportsGrade(book,grade) ? 16 : 0) +
          (!point.alternative ? 8 : 0) + (book.preferred ? 4 : 0) + (!book.supplementary ? 2 : 0);
        entries.push({book, chapter, point, score});
        positions.set(node.key, entries);
      }
    }
  }
  const matches = [];
  for (const n of model.nodes) {
    if (n.node_kind !== 'knowledge_point' || (n.subject !== subject && !positions.has(n.key))) continue;
    const name = normalize(n.name);
    const aliases = (n.aliases ?? []).map(normalize);
    const quality = name === q ? 4 : aliases.includes(q) ? 3 : name.startsWith(q) ? 2 :
      name.includes(q) || aliases.some(a => a.includes(q)) ? 1 : 0;
    if (!quality) continue;
    const places = positions.get(n.key) ?? [];
    const rank = quality*100 + (n.stage===stage ? 30 : 0) +
      (places.some(p=>p.book===active) ? 12 : places.length ? 6 : 0);
    matches.push({node:n, places, rank});
  }
  const results = matches.sort((a,b)=>b.rank-a.rank || a.node.name.length-b.node.name.length).slice(0,12).map(({node,places})=>{
    // Avoid mixing the same concept from dozens of publishers. The selected
    // volume takes precedence. If it has no match, offer the closest volumes
    // explicitly; changing the book above also allows unrestricted browsing.
    const local = places.filter(p=>p.book===active);
    const main = local.filter(p=>!p.point.alternative || p.chapter.id===course.chapterId);
    const nearby = places.filter(p=>p.book.preferred && !p.book.supplementary && !p.point.alternative &&
      (supportsGrade(p.book,grade) || (active && editionKey(p.book.textbook_id)===editionKey(active.textbook_id))));
    const available = main.length ? main : local.length ? local : nearby.length ? nearby : places;
    const options = available.sort((a,b)=>b.score-a.score).map(({book,chapter,point})=>({
      label:[book.title,chapter.shortName ?? chapter.name].join(' · ') + (point.primary ? '' : '（建议位置）'),
      course:bookCourse(book,point),
    }));
    // If the selected edition has no chapter for this node, keep the book
    // choice and allow a node-only cursor instead of inferring textbook order.
    if (!options.length || (active && !local.length)) {
      const bind = active && active.subject===node.subject && active.stage===node.stage;
      options.unshift({label:bind ? active.title+' · 只记录知识点' : STAGES[node.stage]+' · 只记录知识点',
        course: bind ? manualProgress(active,node) : nodeCourse(node,[])});
    }
    return {node,options};
  });
  // Also allow students to search by printed chapter/unit titles (e.g. "You and Me", "第五章 一元一次方程", "机械运动").
  const chapterHits = [];
  const seenChapters = new Set(results.flatMap(r => r.options.map(o => o.course?.chapterId).filter(Boolean)));
  for (const book of books) {
    if (book.subject !== subject || book.teacherGuide) continue;
    for (const chapter of book.chapters) {
      if (seenChapters.has(chapter.id)) continue;
      const rawTitle = (chapter.shortName ?? chapter.name ?? '').split('（原书目录')[0];
      const normTitle = normalize(rawTitle);
      if (!normTitle || !normTitle.includes(q)) continue;
      const exact = normTitle === q ? 40 : normTitle.startsWith(q) ? 20 : 0;
      const score = exact + (book === active ? 100 : 0) + (supportsGrade(book, grade) ? 24 : 0) +
        (book.preferred ? 10 : 0) + (!book.supplementary ? 4 : 0) + (chapter.points?.some(p => p.primary) ? 8 : 0);
      chapterHits.push({ book, chapter, rawTitle, score });
    }
  }
  if (chapterHits.length) {
    chapterHits.sort((a, b) => b.score - a.score || a.rawTitle.length - b.rawTitle.length);
    for (const hit of chapterHits.slice(0, Math.max(0, 12 - results.length))) {
      const primary = hit.chapter.points?.find(p => p.primary && !p.lookup) ?? hit.chapter.points?.find(p => !p.lookup) ?? null;
      results.push({
        node: primary?.node ?? { key: null, name: hit.rawTitle, subject: hit.book.subject, stage: hit.book.stage, node_kind: 'chapter' },
        options: [{
          label: [hit.book.title, hit.rawTitle].join(' · ') + (primary ? (primary.primary ? '' : '（建议位置）') : '（仅记录章节）'),
          course: primary ? bookCourse(hit.book, primary) : chapterCourse(hit.book, hit.chapter.id),
        }],
      });
    }
  }
  return results;
}

// Compatibility with the original profile format and preset examples. The
// original cursor is just one more explicit override, never a subject priority.
export function restoreCourses(subjects, catalogs, grade, profile, model) {
  const schoolSystem = profile?.schoolSystem === '5-4' || profile?.school_system === '5-4' ? '5-4' : '6-3';
  const legacy = { ...profile.bookmarks };
  const viewed = model.byKey.get(profile.curKey);
  if (viewed) legacy[viewed.subject] = viewed.key;
  return Object.fromEntries(subjects.map(subject => {
    const books = catalogs[subject] ?? [];
    const saved = profile.courses?.[subject];
    const key = saved ? saved.key : legacy[subject];
    const node = model.byKey.get(key);
    if (!saved || saved.mode === 'manual') {
      const book = books.find(b => b.textbook_id === saved?.textbookId || b.aliases?.includes(saved?.textbookId));
      if (book && !key && saved?.chapterId) return [subject, chapterCourse(book, saved.chapterId)];
      if (book && !key) return [subject, bookCourse(book, null)];
      if (saved?.textbookId && !book && !key) {
        const status = '原选教材不在当前目录，请重新选册';
        return [subject, { ...saved, key: null, status, label: status }];
      }
      if (node?.node_kind === 'knowledge_point' && (node.subject === subject ||
          (subject === 'arts' && book?.stage === node.stage && ['music','fine-arts'].includes(node.subject) &&
            book.chapters.some(ch => ch.id === saved?.chapterId && ch.points.some(p => p.node.key === key))))) {
        // A graph-only selection must not acquire a different textbook on reload.
        if (saved && !saved.textbookId) return [subject, nodeCourse(node, [])];
        const point = book?.chapters.find(c => c.id === saved.chapterId)?.points.find(p => p.node.key === key);
        if (point) return [subject, bookCourse(book, point)];
        if (book && node.stage === book.stage) return [subject, manualProgress(book, node)];
        return [subject, nodeCourse(node, books, saved?.textbookId, grade)];
      }
    }
    return [subject, defaultCourse(books, grade, schoolSystem)];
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
  if (!list || !course.textbookId || !course.chapterId || course.candidate) return null;
  const family = editionKey(course.textbookId);
  const filtered = list.filter(p => p.publisher === course.publisher && p.edition === course.edition
    && (p.textbookId === course.textbookId
      ? (p.directoryId ?? p.textbookId) === (course.directoryId ?? course.textbookId)
      : !p.alternative && (course.directoryId ?? course.textbookId) === course.textbookId &&
        (p.directoryId ?? p.textbookId) === p.textbookId)
    && editionKey(p.textbookId) === family &&
    (node.key === course.key
      ? p.textbookId === course.textbookId && p.chapterIndex === course.chapterIndex
      : p.isFiveFour === /-ff|五[·・]?四/.test(course.textbookId + course.volumeLabel)));
  return filtered.length ? filtered : null;
}
