import { SUBJECTS, STAGES } from "../web/model.mjs";
import { isFiveFourBook } from "../web/student-engine.mjs";

const SUBJECT_ALIASES = new Map([
  ...Object.keys(SUBJECTS).map((slug) => [slug, slug]),
  ...Object.entries(SUBJECTS).map(([slug, zh]) => [zh, slug]),
  ["数学", "mathematics"], ["数", "mathematics"],
  ["语文", "chinese"], ["英语", "english"], ["物理", "physics"],
  ["化学", "chemistry"], ["生物", "biology"], ["生物学", "biology"],
  ["历史", "history"], ["地理", "geography"], ["政治", "politics"],
  ["道法", "politics"], ["道德与法治", "politics"], ["思想政治", "politics"],
  ["科学", "science"], ["信息科技", "information-technology"],
  ["信息技术", "information-technology"], ["计算机", "information-technology"],
  ["艺术", "arts"], ["美术", "fine-arts"], ["音乐", "music"],
  ["体育", "physical-education"], ["体育与健康", "physical-education"],
  ["日语", "japanese"], ["俄语", "russian"],
]);

const STAGE_ALIASES = new Map([
  ...Object.keys(STAGES).map((slug) => [slug, slug]),
  ...Object.entries(STAGES).map(([slug, zh]) => [zh, slug]),
  ["小学", "primary"], ["初中", "junior"], ["高中", "senior"], ["大学", "university"], ["高校", "university"],
]);

const PUBLISHER_SHORT = [
  ["人民教育出版社", "人教"],
  ["北京师范大学出版社", "北师大"],
  ["江苏凤凰科学技术出版社", "苏科"],
  ["江苏凤凰教育出版社", "苏教"],
  ["华东师范大学出版社", "华师大"],
  ["浙江教育出版社", "浙教"],
  ["上海教育出版社", "沪教"],
  ["上海科学技术出版社", "沪科"],
  ["山东教育出版社", "鲁教"],
  ["河北教育出版社", "冀教"],
  ["湖南教育出版社", "湘教"],
  ["北京出版社", "京版"],
  ["青岛出版社", "青岛"],
  ["外语教学与研究出版社", "外研"],
  ["译林出版社", "译林"],
  ["广东教育出版社", "粤教"],
  ["教育科学出版社", "教科"],
];

const PREFERRED_PUB_RANK = new Map(PUBLISHER_SHORT.map(([full], idx) => [full, idx]));

const GRADE_NAME_MAP = new Map([
  ["一年级", 1], ["小一", 1], ["一", 1],
  ["二年级", 2], ["小二", 2], ["二", 2],
  ["三年级", 3], ["小三", 3], ["三", 3],
  ["四年级", 4], ["小四", 4], ["四", 4],
  ["五年级", 5], ["小五", 5], ["五", 5],
  ["六年级", 6], ["小六", 6], ["六", 6], ["预初", 6],
  ["七年级", 7], ["初一", 7], ["七", 7],
  ["八年级", 8], ["初二", 8], ["八", 8],
  ["九年级", 9], ["初三", 9], ["九", 9],
  ["高一", 10], ["十年级", 10],
  ["高二", 11], ["十一年级", 11],
  ["高三", 12], ["十二年级", 12],
  ["大学", 13],
]);

export function normalizeSubjectFilter(raw) {
  if (typeof raw !== "string") return undefined;
  const clean = raw.trim();
  if (!clean) return undefined;
  return SUBJECT_ALIASES.get(clean.toLowerCase()) ?? SUBJECT_ALIASES.get(clean) ?? clean.toLowerCase();
}

export function normalizeStageFilter(raw) {
  if (typeof raw !== "string") return undefined;
  const clean = raw.trim();
  if (!clean) return undefined;
  return STAGE_ALIASES.get(clean.toLowerCase()) ?? STAGE_ALIASES.get(clean) ?? clean.toLowerCase();
}

export function normalizeSchoolSystem(raw) {
  if (typeof raw !== "string" || !raw.trim()) return "6-3";
  const s = raw.trim().replace(/[·\s]/g, "");
  if (s === "5-4" || s === "54" || s === "五四" || s === "五四制" || s === "五四学制") return "5-4";
  return "6-3";
}

function parseSingleGrade(token) {
  const t = token.trim();
  if (!t) return null;
  if (/^\d{1,2}$/.test(t)) {
    const n = Number(t);
    return n >= 1 && n <= 13 ? n : null;
  }
  const m = t.match(/^(?:初|高|小)?([1-9]|1[0-3])(?:年级)?$/);
  if (m) {
    const n = Number(m[1]);
    if (t.startsWith("初") && n >= 1 && n <= 3) return n + 6;
    if (t.startsWith("高") && n >= 1 && n <= 3) return n + 9;
    return n >= 1 && n <= 13 ? n : null;
  }
  return GRADE_NAME_MAP.get(t) ?? null;
}

/**
 * Parse natural-language or operator grade expressions:
 * "初一", "七上", "7", "<=7", ">7", "1-6", "高一", etc.
 */
export function parseGradeFilter(raw) {
  if (typeof raw !== "string" && typeof raw !== "number") return null;
  const s = String(raw).trim();
  if (!s) return null;

  const rangeMatch = s.match(/^([^-~～]+)\s*[-~～]\s*([^-~～]+)$/);
  if (rangeMatch) {
    const a = parseSingleGrade(rangeMatch[1]);
    const b = parseSingleGrade(rangeMatch[2]);
    if (a != null && b != null) return { op: "range", min: Math.min(a, b), max: Math.max(a, b), semester: null };
  }

  const cmpMatch = s.match(/^(<=|>=|<|>)\s*(.+)$/);
  if (cmpMatch) {
    const g = parseSingleGrade(cmpMatch[2]);
    if (g != null) {
      const opMap = { "<=": "lte", "<": "lt", ">=": "gte", ">": "gt" };
      return { op: opMap[cmpMatch[1]], grade: g, semester: null };
    }
  }

  let semester = null;
  let core = s;
  if (/(?:上册|上学期|上)$/.test(core)) {
    semester = 1;
    core = core.replace(/(?:上册|上学期|上)$/, "");
  } else if (/(?:下册|下学期|下)$/.test(core)) {
    semester = 2;
    core = core.replace(/(?:下册|下学期|下)$/, "");
  }
  const g = parseSingleGrade(core);
  if (g != null) return { op: "eq", grade: g, semester };
  return null;
}

/**
 * Identify 5-4 school-system textbooks (explicit -ff/五·四 IDs/labels plus any untagged
 * junior series starting at Grade 6).
 * @param {Array<object>} textbooks
 * @returns {Set<string>}
 */
export function detectFiveFourTextbooks(textbooks) {
  const fiveFourIds = new Set();
  const untaggedGrade6Series = new Set();
  const bookSeries = new Map();
  for (const b of textbooks ?? []) {
    const sKey = `${b.publisher || ""}::${b.edition || ""}::${b.stage || ""}`;
    bookSeries.set(b.textbook_id, sKey);
    if (isFiveFourBook(b)) {
      fiveFourIds.add(b.textbook_id);
    } else if (
      b.stage === "junior"
      && (String(b.grade ?? "").match(/\b6\b/) || String(b.volume_label ?? "").includes("六年级"))
    ) {
      untaggedGrade6Series.add(sKey);
    }
  }
  for (const b of textbooks ?? []) {
    if (untaggedGrade6Series.has(bookSeries.get(b.textbook_id))) {
      fiveFourIds.add(b.textbook_id);
    }
  }
  return fiveFourIds;
}

export function placementGradeInfo(placement) {
  const st = Math.floor((placement?.bookScore ?? 0) / 10000);
  let grade = null;
  if (st === 1 || st === 2) {
    grade = Math.floor((placement.bookScore % 10000) / 10);
  } else if (st === 3) {
    const gm = String(placement?.grade ?? "").match(/(\d+)/);
    const parsedGrade = gm ? Number(gm[1]) : null;
    const vol = String(placement?.volume ?? "").toLowerCase();
    const lbl = String(placement?.volumeLabel ?? "");
    const track = Math.floor((placement.bookScore % 10000) / 100);
    const volNum = placement.bookScore % 100;
    const isSelective = track === 2 || vol.startsWith("sm") || lbl.includes("选择性必修") || lbl.includes("选修");
    if (parsedGrade === 11 || parsedGrade === 12) {
      grade = parsedGrade;
    } else if (isSelective) {
      grade = volNum >= 3 ? 12 : 11;
    } else {
      grade = 10;
    }
  } else if (st === 4) {
    grade = 13;
  }

  const lbl = String(placement?.volumeLabel ?? "");
  let semester = null;
  if (lbl.includes("上册")) semester = 1;
  else if (lbl.includes("下册")) semester = 2;
  return { grade, semester };
}

export function shortPublisherName(publisher) {
  const p = String(publisher ?? "");
  for (const [full, abbr] of PUBLISHER_SHORT) {
    if (p.includes(full) || p === abbr) return abbr;
  }
  return p.replace(/出版社$/, "") || "未知";
}

export function publisherMatches(fullPublisher, rawQuery) {
  if (!rawQuery) return true;
  const q = String(rawQuery).trim().replace(/版$/, "");
  if (!q) return true;
  const full = String(fullPublisher ?? "");
  if (full.includes(q)) return true;
  return shortPublisherName(full).includes(q);
}

/**
 * Build a compact multi-publisher grade summary for one concept in a chosen school system.
 */
export function summarizeConceptPlacements(placements, fiveFourIds, schoolSystem = "6-3") {
  if (!placements?.length) return null;
  const want54 = schoolSystem === "5-4";
  const sysPool = placements.filter((p) => (want54 ? fiveFourIds.has(p.textbookId) : !fiveFourIds.has(p.textbookId)));
  if (!sysPool.length) return null;
  const pri = sysPool.filter((p) => p.isPrimary);
  const pool = pri.length ? pri : sysPool;

  const byPub = new Map();
  for (const p of pool) {
    const prev = byPub.get(p.publisher);
    if (!prev || p.normScore < prev.normScore) byPub.set(p.publisher, p);
  }
  const entries = [...byPub.values()].map((p) => ({ ...p, ...placementGradeInfo(p) }));
  const grades = entries.map((e) => e.grade).filter((g) => g != null);
  if (!grades.length) return null;

  entries.sort((a, b) =>
    ((PREFERRED_PUB_RANK.get(a.publisher) ?? 999) - (PREFERRED_PUB_RANK.get(b.publisher) ?? 999))
    || (a.grade - b.grade)
    || (a.normScore - b.normScore)
    || a.publisher.localeCompare(b.publisher, "zh"),
  );

  // Always show major publishers first while preserving exact earliest/latest grade bounds
  const topSix = entries.slice(0, 6);
  return {
    system: schoolSystem,
    min_grade: Math.min(...grades),
    max_grade: Math.max(...grades),
    publisher_count: entries.length,
    volumes: topSix.map((e) => `${shortPublisherName(e.publisher)}:${e.volumeLabel}`),
  };
}

function gradeValueMatches(grade, semester, filter) {
  if (grade == null) return false;
  if (filter.op === "eq") {
    if (grade !== filter.grade) return false;
    return filter.semester == null || semester === filter.semester;
  }
  if (filter.op === "lte") return grade <= filter.grade;
  if (filter.op === "lt") return grade < filter.grade;
  if (filter.op === "gte") return grade >= filter.grade;
  if (filter.op === "gt") return grade > filter.grade;
  if (filter.op === "range") return grade >= filter.min && grade <= filter.max;
  return true;
}

function stageGradeRange(stage) {
  if (stage === "primary") return [1, 6];
  if (stage === "junior") return [7, 9];
  if (stage === "senior") return [10, 12];
  if (stage === "university") return [13, 13];
  return null;
}

/**
 * Evaluate whether a concept matches optional grade, publisher, and school-system filters.
 */
export function matchesCurriculumFilters({ node, placements, fiveFourIds, gradeFilter, publisher, schoolSystem = "6-3" }) {
  const want54 = schoolSystem === "5-4";
  const sysPool = (placements ?? []).filter((p) => (want54 ? fiveFourIds.has(p.textbookId) : !fiveFourIds.has(p.textbookId)));
  const pri = sysPool.filter((p) => p.isPrimary);
  const pool = (pri.length ? pri : sysPool).filter((p) => publisherMatches(p.publisher, publisher));

  if (publisher && !pool.length) return false;
  if (!gradeFilter) return true;

  if (pool.length) {
    // Earliest placement per matched publisher
    const earliest = new Map();
    for (const p of pool) {
      const prev = earliest.get(p.publisher);
      if (!prev || p.normScore < prev.normScore) earliest.set(p.publisher, p);
    }
    const infos = [...earliest.values()].map(placementGradeInfo);
    if (gradeFilter.op === "gt" || gradeFilter.op === "gte") {
      // Strictly above grade across all matched editions (no edition already teaches it earlier)
      return infos.every((i) => gradeValueMatches(i.grade, i.semester, gradeFilter));
    }
    if (gradeFilter.op === "lt" || gradeFilter.op === "lte") {
      return infos.every((i) => gradeValueMatches(i.grade, i.semester, gradeFilter));
    }
    return infos.some((i) => gradeValueMatches(i.grade, i.semester, gradeFilter));
  }

  // Stage-level fallback when concept has no textbook mappings (e.g. primary/senior/university)
  const sr = stageGradeRange(node?.stage);
  if (!sr) return false;
  const [lo, hi] = sr;
  if (gradeFilter.op === "gt") return lo > gradeFilter.grade;
  if (gradeFilter.op === "gte") return lo >= gradeFilter.grade;
  if (gradeFilter.op === "lt") return hi < gradeFilter.grade;
  if (gradeFilter.op === "lte") return hi <= gradeFilter.grade;
  if (gradeFilter.op === "range") return lo >= gradeFilter.min && hi <= gradeFilter.max;
  if (gradeFilter.op === "eq") {
    if (node.stage === "senior" && gradeFilter.grade >= 10 && gradeFilter.grade <= 12 && gradeFilter.semester == null) return true;
    if (node.stage === "university" && gradeFilter.grade === 13 && gradeFilter.semester == null) return true;
    return false;
  }
  return false;
}
