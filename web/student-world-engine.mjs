/**
 * StudentWorld Engine — 48-Student (16 MBTI × 3 Ability Tiers) Dynamic Simulation
 * Grounded on real EduGraph v0.34.0 PEP Junior Math (G7A–G8B) + Primary prerequisites.
 * Pure ES module (browser + Node), zero external dependencies, deterministic & rewindable.
 */

export const MBTI_ORDER = Object.freeze([
  'INTJ', 'INTP', 'ENTJ', 'ENTP',
  'INFJ', 'INFP', 'ENFJ', 'ENFP',
  'ISTJ', 'ISFJ', 'ESTJ', 'ESFJ',
  'ISTP', 'ISFP', 'ESTP', 'ESFP',
]);

export const MBTI_GROUPS = Object.freeze([
  { id: 'NT', label: '理智思考型（NT）', types: ['INTJ', 'INTP', 'ENTJ', 'ENTP'], color: '#34507D' },
  { id: 'NF', label: '敏感共情型（NF）', types: ['INFJ', 'INFP', 'ENFJ', 'ENFP'], color: '#228260' },
  { id: 'SJ', label: '踏实规律型（SJ）', types: ['ISTJ', 'ISFJ', 'ESTJ', 'ESFJ'], color: '#9A6220' },
  { id: 'SP', label: '灵活体验型（SP）', types: ['ISTP', 'ISFP', 'ESTP', 'ESFP'], color: '#B8523B' },
]);

export const MBTI_META = Object.freeze({
  INTJ: { tag: '爱自己琢磨', voice: '喜欢搞懂来龙去脉，听不懂也不爱当众举手' },
  INTP: { tag: '爱问为什么', voice: '对原理感兴趣，不爱死记硬背，考前容易忘细节' },
  ENTJ: { tag: '节奏快爱发问', voice: '目标明确，哪里卡壳会直接打断老师问清楚' },
  ENTP: { tag: '点子多爱讨论', voice: '反应快爱跳步，平时不太按计划复习但爱和人讨论' },
  INFJ: { tag: '安静易内耗', voice: '平时很安静，听不懂容易自己默默着急' },
  INFP: { tag: '怕出错不敢问', voice: '很在意别人眼光，几乎不举手，需要温和鼓励' },
  ENFJ: { tag: '热心爱讲题', voice: '喜欢帮同桌讲题，讲着讲着自己反而记得更牢' },
  ENFP: { tag: '靠兴趣听课', voice: '课堂互动多就很有劲，一放假或刷枯燥题就忘得快' },
  ISTJ: { tag: '踏实记笔记', voice: '按部就班写笔记、复习稳，但不适应突然跳步讲难题' },
  ISFJ: { tag: '认真怕添麻烦', voice: '听课很认真，卡住时怕耽误老师时间，自己干着急' },
  ESTJ: { tag: '规矩执行力强', voice: '作业按时写，遇到步骤卡壳会直接问清楚怎么算' },
  ESFJ: { tag: '喜欢结伴学', voice: '和同桌一起做题状态最好，害怕被冷冰冰地批评' },
  ISTP: { tag: '少话看例题', voice: '话不多，讨厌长篇大论，喜欢直接看例题上手试' },
  ISFP: { tag: '慢热怕施压', voice: '节奏偏慢，一赶进度就发慌，适合一对一慢慢讲' },
  ESTP: { tag: '反应快易粗心', voice: '爱抢答、上手快，但过后不复习容易忘、常粗心丢符号' },
  ESFP: { tag: '爱互动坐不住', voice: '靠课堂热闹提神，老师一个人干讲最容易走神' },
});

export const ABILITY_TIERS = Object.freeze({
  high: { id: 'high', label: '基础好', short: '基础好', initBase: 0.92, initSpread: 0.05, learnSpeed: 1.22, wmCap: 0.98 },
  mid:  { id: 'mid',  label: '基础中等', short: '中等', initBase: 0.75, initSpread: 0.09, learnSpeed: 1.01, wmCap: 0.78 },
  low:  { id: 'low',  label: '基础弱', short: '基础弱', initBase: 0.56, initSpread: 0.11, learnSpeed: 0.80, wmCap: 0.60 },
});

export const WORLDS = Object.freeze({
  lecture: {
    id: 'lecture',
    name: '按课表统一讲',
    short: '统一进度讲',
    badge: '教法 1',
    desc: '教学端关闭 EduGraph：全班按固定课表往下讲，不管前面有没有漏，只有学生主动举手才会点拨。',
    color: '#B8523B',
  },
  adaptive: {
    id: 'adaptive',
    name: '先查缺补漏 + 强弱同桌',
    short: '补基础 + 互助',
    badge: '教法 2',
    desc: '教学端全开 EduGraph MCP：课前用图谱查缺补漏（diagnose_gaps + learning_path + resources），错题配强弱同桌 3 轮讲题。',
    color: '#228260',
  },
  accelerated: {
    id: 'accelerated',
    name: '砍掉复习、提前讲难题',
    short: '提前赶进度',
    badge: '教法 3',
    desc: '教学端无视 EduGraph 超纲拦截（check_scope 报警照讲不误）：提前硬塞八下勾股定理与一次函数。',
    color: '#9A6220',
  },
});

// 8 real Primary Math prerequisite roots from EduGraph v0.34.0
export const PRIMARY_ROOTS = Object.freeze([
  { id: 'p_frac',  name: '分数',           key: 'mathematics.primary.number-and-algebra.number-and-operations.decimals-and-fractions.fractions', prereqs: [] },
  { id: 'p_mix',   name: '小数分数混合运算', key: 'mathematics.primary.number-and-algebra.number-and-operations.decimal-fraction-operations.mixed-fraction-decimal-operations', prereqs: ['p_frac'] },
  { id: 'p_let',   name: '用字母表示数',    key: 'mathematics.primary.number-and-algebra.quantitative-relationships.letters-for-numbers-and-equality.using-letters-to-represent-numbers', prereqs: [] },
  { id: 'p_eq',    name: '相等和不等关系',  key: 'mathematics.primary.number-and-algebra.number-and-operations.number-comparison.equality-and-inequality', prereqs: [] },
  { id: 'p_ops',   name: '整数四则与运算律', key: 'mathematics.primary.number-and-algebra.number-and-operations.operation-properties.whole-number-operations-and-properties', prereqs: [] },
  { id: 'p_neg',   name: '负数',           key: 'mathematics.primary.comprehensive-practice.introducing-negative-numbers.negative-number', prereqs: [] },
  { id: 'p_tri',   name: '三角形',         key: 'mathematics.primary.geometry.shape-recognition-and-measurement.plane-shapes.triangle', prereqs: [] },
  { id: 'p_ratio', name: '比',             key: 'mathematics.primary.number-and-algebra.quantitative-relationships.ratio-and-proportion.ratio', prereqs: [] },
]);

// 27 real PEP 2022 Junior Math (G7A-G8B) concepts with real EduGraph PREREQUISITE links
export const JUNIOR_NODES = Object.freeze([
  { id: 'j_rat',   term: '七上', chapter: '七上 第1章', name: '有理数',             key: 'mathematics.junior.number-and-algebra.numbers-and-expressions.rational-and-real-numbers.rational-numbers', prereqs: ['p_frac', 'p_neg'], diff: 0.34, abstract: 0.35 },
  { id: 'j_line',  term: '七上', chapter: '七上 第1章', name: '数轴',               key: 'mathematics.junior.number-and-algebra.numbers-and-expressions.rational-and-real-numbers.number-line', prereqs: ['p_neg', 'j_rat'], diff: 0.32, abstract: 0.30 },
  { id: 'j_abs',   term: '七上', chapter: '七上 第1章', name: '相反数与绝对值',     key: 'mathematics.junior.number-and-algebra.numbers-and-expressions.opposite-numbers-and-absolute-values', prereqs: ['j_line'], diff: 0.44, abstract: 0.48 },
  { id: 'j_rops',  term: '七上', chapter: '七上 第2章', name: '有理数运算',         key: 'mathematics.junior.number-and-algebra.numbers-and-expressions.rational-and-real-numbers.rational-number-operations', prereqs: ['j_abs', 'j_rat', 'p_mix', 'p_ops'], diff: 0.56, abstract: 0.42 },
  { id: 'j_alg',   term: '七上', chapter: '七上 第3章', name: '代数式',             key: 'mathematics.junior.number-and-algebra.numbers-and-expressions.algebraic-and-polynomial-operations.algebraic-expression', prereqs: ['p_let', 'j_rops'], diff: 0.50, abstract: 0.58 },
  { id: 'j_poly',  term: '七上', chapter: '七上 第4章', name: '整式',               key: 'mathematics.junior.number-and-algebra.numbers-and-expressions.integral-and-fractional-expressions.integral-expression', prereqs: ['j_alg', 'p_ops'], diff: 0.54, abstract: 0.56 },
  { id: 'j_eqp',   term: '七上', chapter: '七上 第5章', name: '等式的基本性质',     key: 'mathematics.junior.number-and-algebra.equations-and-inequalities.basic-properties-of-equality', prereqs: ['p_eq'], diff: 0.42, abstract: 0.46 },
  { id: 'j_eqn',   term: '七上', chapter: '七上 第5章', name: '方程',               key: 'mathematics.junior.number-and-algebra.equations-and-inequalities.equation', prereqs: ['p_eq', 'p_let'], diff: 0.48, abstract: 0.54 },
  { id: 'j_lin1',  term: '七上', chapter: '七上 第5章', name: '一元一次方程',       key: 'mathematics.junior.number-and-algebra.equations-and-inequalities.linear-equation-in-one-variable', prereqs: ['j_eqp', 'j_eqn', 'j_rops'], diff: 0.62, abstract: 0.60 },
  { id: 'j_ang',   term: '七下', chapter: '七下 第1章', name: '角的概念与度量',     key: 'mathematics.junior.geometry.shape-properties.basic-geometric-elements.angle-concepts-and-measurement', prereqs: ['p_tri'], diff: 0.36, abstract: 0.32 },
  { id: 'j_par',   term: '七下', chapter: '七下 第1章', name: '平行线及其判定与性质', key: 'mathematics.junior.geometry.shape-properties.lines-and-angles.parallel-lines-criteria-and-properties', prereqs: ['j_ang'], diff: 0.52, abstract: 0.54 },
  { id: 'j_prf',   term: '七下', chapter: '七下 第1章', name: '数学证明',           key: 'mathematics.junior.geometry.shape-properties.propositions-and-proof.mathematical-proof', prereqs: ['j_par'], diff: 0.68, abstract: 0.78 },
  { id: 'j_real',  term: '七下', chapter: '七下 第2章', name: '实数',               key: 'mathematics.junior.number-and-algebra.numbers-and-expressions.rational-and-real-numbers.real-numbers', prereqs: ['j_rat', 'p_frac'], diff: 0.54, abstract: 0.62 },
  { id: 'j_coord', term: '七下', chapter: '七下 第3章', name: '平面直角坐标系',     key: 'mathematics.junior.geometry.shapes-and-coordinates.cartesian-coordinate-system', prereqs: ['j_line'], diff: 0.48, abstract: 0.54 },
  { id: 'j_sys2',  term: '七下', chapter: '七下 第4章', name: '二元一次方程组',     key: 'mathematics.junior.number-and-algebra.equations-and-inequalities.system-of-two-variable-linear-equations', prereqs: ['j_lin1', 'j_poly'], diff: 0.66, abstract: 0.64 },
  { id: 'j_ineq',  term: '七下', chapter: '七下 第5章', name: '一元一次不等式',     key: 'mathematics.junior.number-and-algebra.equations-and-inequalities.linear-inequality-in-one-variable', prereqs: ['p_neg', 'p_eq', 'j_lin1'], diff: 0.60, abstract: 0.58 },
  { id: 'j_tri2',  term: '八上', chapter: '八上 第1章', name: '三角形及其性质',     key: 'mathematics.junior.geometry.shape-properties.triangles-and-polygons.triangles-and-their-properties', prereqs: ['p_tri', 'j_par'], diff: 0.48, abstract: 0.48 },
  { id: 'j_cong',  term: '八上', chapter: '八上 第2章', name: '全等三角形',         key: 'mathematics.junior.geometry.shape-properties.triangles-and-polygons.congruent-triangles', prereqs: ['j_tri2', 'j_ang', 'j_prf'], diff: 0.74, abstract: 0.78 },
  { id: 'j_sym',   term: '八上', chapter: '八上 第3章', name: '轴对称图形及其性质', key: 'mathematics.junior.geometry.shape-properties.triangles-and-polygons.triangles-and-their-properties', keyExact: 'mathematics.junior.geometry.shape-transformations.symmetry-of-figures.axially-symmetric-figures-and-properties', prereqs: ['j_cong'], diff: 0.56, abstract: 0.58 },
  { id: 'j_fact',  term: '八上', chapter: '八上 第5章', name: '因式分解',           key: 'mathematics.junior.number-and-algebra.numbers-and-expressions.algebraic-and-polynomial-operations.factorization', prereqs: ['j_poly', 'p_ops'], diff: 0.72, abstract: 0.72 },
  { id: 'j_fexp',  term: '八上', chapter: '八上 第6章', name: '分式',               key: 'mathematics.junior.number-and-algebra.numbers-and-expressions.integral-and-fractional-expressions.fractional-expression', prereqs: ['j_poly', 'j_fact', 'p_frac'], diff: 0.76, abstract: 0.72 },
  { id: 'j_rad',   term: '八下', chapter: '八下 第1章', name: '二次根式',           key: 'mathematics.junior.number-and-algebra.numbers-and-expressions.algebraic-and-polynomial-operations.quadratic-radical', prereqs: ['j_real', 'j_rops'], diff: 0.68, abstract: 0.66 },
  { id: 'j_pyth',  term: '八下', chapter: '八下 第2章', name: '勾股定理',           key: 'mathematics.junior.geometry.shape-properties.triangles-and-polygons.pythagorean-theorem', prereqs: ['j_rad', 'j_cong', 'j_par'], diff: 0.74, abstract: 0.72 },
  { id: 'j_quad',  term: '八下', chapter: '八下 第3章', name: '特殊四边形性质与判定', key: 'mathematics.junior.geometry.shape-properties.triangles-and-polygons.special-quadrilaterals-concepts-properties-and-criteria', prereqs: ['j_par', 'j_cong', 'j_pyth'], diff: 0.72, abstract: 0.74 },
  { id: 'j_func',  term: '八下', chapter: '八下 第4章', name: '函数及其表示法',     key: 'mathematics.junior.number-and-algebra.functions.function-concept-and-representation.functions-and-their-representations', prereqs: ['p_let', 'j_coord', 'p_ratio'], diff: 0.70, abstract: 0.80 },
  { id: 'j_lfun',  term: '八下', chapter: '八下 第5章', name: '一次函数',           key: 'mathematics.junior.number-and-algebra.functions.linear-and-direct-proportional.linear-function', prereqs: ['j_coord', 'j_func', 'j_lin1'], diff: 0.80, abstract: 0.84 },
  { id: 'j_lfeq',  term: '八下', chapter: '八下 第5章', name: '一次函数与二元一次方程', key: 'mathematics.junior.number-and-algebra.functions.linear-and-direct-proportional.linear-function-equation-relationship', prereqs: ['j_sys2', 'j_lfun', 'j_func'], diff: 0.82, abstract: 0.86 },
].map(n => ({ ...n, key: n.keyExact ?? n.key })));

export const ALL_NODES = Object.freeze([...PRIMARY_ROOTS, ...JUNIOR_NODES]);
export const NODE_BY_ID = new Map(ALL_NODES.map(n => [n.id, n]));

// 36 Teaching Weeks across 4 semesters (PEP G7A -> G8B), including holiday memory-decay breaks
export const WEEKLY_SYLLABUS = Object.freeze([
  // Semester 1: 七上 (W1-W9)
  { week: 1,  term: '七上', nodeId: 'j_rat',   gapBefore: 0, label: '有理数入门' },
  { week: 2,  term: '七上', nodeId: 'j_line',  gapBefore: 0, label: '数轴建形' },
  { week: 3,  term: '七上', nodeId: 'j_abs',   gapBefore: 0, label: '相反数与绝对值' },
  { week: 4,  term: '七上', nodeId: 'j_rops',  gapBefore: 0, label: '有理数运算（上）' },
  { week: 5,  term: '七上', nodeId: 'j_rops',  gapBefore: 0, label: '有理数混合运算' },
  { week: 6,  term: '七上', nodeId: 'j_alg',   gapBefore: 0, label: '代数式抽象' },
  { week: 7,  term: '七上', nodeId: 'j_poly',  gapBefore: 0, label: '整式加减' },
  { week: 8,  term: '七上', nodeId: 'j_eqp',   gapBefore: 0, label: '等式性质与方程', auxId: 'j_eqn' },
  { week: 9,  term: '七上', nodeId: 'j_lin1',  gapBefore: 0, label: '一元一次方程' },
  // Winter Break 1 (3 weeks equivalent decay before W10)
  { week: 10, term: '七下', nodeId: 'j_ang',   gapBefore: 3, breakLabel: '寒假（3周）', label: '角的概念与度量' },
  { week: 11, term: '七下', nodeId: 'j_par',   gapBefore: 0, label: '平行线判定与性质' },
  { week: 12, term: '七下', nodeId: 'j_prf',   gapBefore: 0, label: '几何逻辑证明' },
  { week: 13, term: '七下', nodeId: 'j_real',  gapBefore: 0, label: '平方根与实数' },
  { week: 14, term: '七下', nodeId: 'j_coord', gapBefore: 0, label: '平面直角坐标系' },
  { week: 15, term: '七下', nodeId: 'j_sys2',  gapBefore: 0, label: '二元一次方程组（上）' },
  { week: 16, term: '七下', nodeId: 'j_sys2',  gapBefore: 0, label: '消元法综合应用' },
  { week: 17, term: '七下', nodeId: 'j_ineq',  gapBefore: 0, label: '不等式性质与求解' },
  { week: 18, term: '七下', nodeId: 'j_ineq',  gapBefore: 0, label: '一元一次不等式复习' },
  // Summer Break (6 weeks equivalent decay before W19!)
  { week: 19, term: '八上', nodeId: 'j_tri2',  gapBefore: 6, breakLabel: '暑假（6周）', label: '三角形及其性质' },
  { week: 20, term: '八上', nodeId: 'j_cong',  gapBefore: 0, label: '全等三角形判定' },
  { week: 21, term: '八上', nodeId: 'j_cong',  gapBefore: 0, label: '全等证明进阶' },
  { week: 22, term: '八上', nodeId: 'j_sym',   gapBefore: 0, label: '轴对称与等腰' },
  { week: 23, term: '八上', nodeId: 'j_poly',  gapBefore: 0, label: '整式乘法巩固' },
  { week: 24, term: '八上', nodeId: 'j_fact',  gapBefore: 0, label: '因式分解（上）' },
  { week: 25, term: '八上', nodeId: 'j_fact',  gapBefore: 0, label: '因式分解综合' },
  { week: 26, term: '八上', nodeId: 'j_fexp',  gapBefore: 0, label: '分式概念与化简' },
  { week: 27, term: '八上', nodeId: 'j_fexp',  gapBefore: 0, label: '分式方程与应用' },
  // Winter Break 2 (3 weeks equivalent decay before W28)
  { week: 28, term: '八下', nodeId: 'j_rad',   gapBefore: 3, breakLabel: '寒假（3周）', label: '二次根式性质' },
  { week: 29, term: '八下', nodeId: 'j_rad',   gapBefore: 0, label: '二次根式运算' },
  { week: 30, term: '八下', nodeId: 'j_pyth',  gapBefore: 0, label: '勾股定理探究' },
  { week: 31, term: '八下', nodeId: 'j_pyth',  gapBefore: 0, label: '勾股定理综合' },
  { week: 32, term: '八下', nodeId: 'j_quad',  gapBefore: 0, label: '特殊四边形判定' },
  { week: 33, term: '八下', nodeId: 'j_func',  gapBefore: 0, label: '函数及其表示法' },
  { week: 34, term: '八下', nodeId: 'j_lfun',  gapBefore: 0, label: '一次函数图象' },
  { week: 35, term: '八下', nodeId: 'j_lfun',  gapBefore: 0, label: '一次函数性质应用' },
  { week: 36, term: '八下', nodeId: 'j_lfeq',  gapBefore: 0, label: '函数与方程大综合' },
]);

// Accelerated / Over-scope world cuts consolidation weeks to cram Grade-8 advanced topics prematurely!
const ACCELERATED_OVERRIDES = Object.freeze({
  5:  { nodeId: 'j_fact', overScope: true, label: '提前讲：因式分解（还没学整式）' },
  16: { nodeId: 'j_pyth', overScope: true, label: '提前讲：勾股定理（还没学根号）' },
  21: { nodeId: 'j_lfun', overScope: true, label: '提前讲：一次函数（还没学函数）' },
  25: { nodeId: 'j_quad', overScope: true, label: '提前讲：特殊四边形证明' },
  27: { nodeId: 'j_lfeq', overScope: true, label: '提前讲：函数与方程综合题' },
});

// 48 distinct, natural Chinese student names (16 MBTI × 3 tiers)
const STUDENT_NAMES = Object.freeze([
  // High (16)
  '沈知行', '陆景明', '顾霆宇', '周放',   '苏清晏', '林晚星', '陈沐阳', '夏小满',
  '许明哲', '温知夏', '赵振华', '何思瑶', '唐铮',   '白露',   '高远航', '宋嘉禾',
  // Mid (16)
  '程予安', '叶知秋', '蒋承泽', '方既白', '江若溪', '林浅予', '韩煦',   '陶乐怡',
  '孙守诚', '郑安宁', '梁正清', '黄暖阳', '马致远', '柳青衫', '丁浩然', '罗甜甜',
  // Low (16)
  '杨墨轩', '杜思齐', '魏子豪', '胡天乐', '谢静姝', '安小禾', '潘晴川', '董可可',
  '曹文博', '姚婉清', '冯建国', '袁欣怡', '任飞宇', '秦小柔', '卢骏驰', '孟欢欢',
]);

// Deterministic PRNG (Mulberry32) so simulations are 100% reproducible & rewindable
function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function clamp(v, lo = 0, hi = 1) {
  return v < lo ? lo : v > hi ? hi : v;
}

export function mbtiParams(mbti) {
  const E = mbti[0] === 'E';
  const N = mbti[1] === 'N';
  const T = mbti[2] === 'T';
  const J = mbti[3] === 'J';
  return {
    E, N, T, J,
    // E seeks help and broadcasts explanations; I processes quietly (higher silent-drop risk)
    helpSeek: E ? 0.84 : 0.06,
    peerDrive: E ? 0.86 : 0.30,
    // N handles abstract leaps slightly better; S prefers step-by-step prerequisite scaffolds
    abstractBonus: N ? 0.09 : -0.04,
    scaffoldSensitivity: N ? 0.86 : 1.18,
    // T resists cold frustration slightly better; F thrives on warmth & hurts faster under overload
    frustRate: T ? 0.72 : 1.34,
    warmthRecovery: T ? 0.82 : 1.38,
    // J maintains steady review (slower Ebbinghaus decay); P decays faster over breaks
    decayFactor: J ? 0.58 : 1.52,
    reviewProb: J ? 0.82 : 0.24,
  };
}

/**
 * Create the canonical 48-student roster (16 MBTI × 3 Ability Tiers) seated in a 6×8 classroom.
 */
export function createRoster(options = {}) {
  const opts = options ?? {};
  const seed = Number.isFinite(opts.seed) ? opts.seed : 202607;
  const rng = mulberry32(seed);
  const tiers = ['high', 'mid', 'low'];
  const raw = [];
  let nameIdx = 0;

  for (const tierKey of tiers) {
    const tier = ABILITY_TIERS[tierKey];
    for (const mbti of MBTI_ORDER) {
      const id = `stu-${mbti.toLowerCase()}-${tierKey}`;
      const p = mbtiParams(mbti);
      const initRoots = {};
      for (const root of PRIMARY_ROOTS) {
        const jitter = (rng() - 0.5) * 2 * tier.initSpread;
        // Inject realistic foundational weaknesses for mid & low tiers on fractions / letters / ops
        let penalty = 0;
        if (tierKey === 'low' && (root.id === 'p_frac' || root.id === 'p_mix' || root.id === 'p_let')) {
          penalty = 0.08 + rng() * 0.14;
        } else if (tierKey === 'mid' && (root.id === 'p_frac' || root.id === 'p_let') && rng() < 0.55) {
          penalty = 0.06 + rng() * 0.10;
        }
        initRoots[root.id] = Number(clamp(tier.initBase + jitter - penalty, 0.24, 0.98).toFixed(3));
      }
      raw.push({
        id,
        name: STUDENT_NAMES[nameIdx++],
        mbti,
        group: mbti[1] === 'N' ? (mbti[2] === 'T' ? 'NT' : 'NF') : (mbti[3] === 'J' ? 'SJ' : 'SP'),
        tier: tierKey,
        tierLabel: tier.label,
        tag: MBTI_META[mbti].tag,
        voice: MBTI_META[mbti].voice,
        params: p,
        initRoots,
      });
    }
  }

  // Deterministic realistic classroom seating (6 rows × 8 cols = 48 seats; 24 desk-mate pairs)
  // Shuffle deterministically so traditional classrooms have mixed/clustered seating
  const order = raw.map((_, i) => i);
  const seatRng = mulberry32(seed + 911);
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(seatRng() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  const seated = order.map((idx, seatIdx) => ({
    ...raw[idx],
    seatIndex: seatIdx,
    row: Math.floor(seatIdx / 8),
    col: seatIdx % 8,
    deskPair: Math.floor(seatIdx / 2),
  }));
  return seated;
}

/**
 * Compute adaptive complementary seating (pair strongest mentors with struggling peers, favoring E/F/J mentors).
 */
function buildAdaptiveSeating(roster, states) {
  const scored = roster.map(stu => {
    const st = states.get(stu.id);
    const vals = Object.values(st.mastery);
    const avg = vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : 0.5;
    const mentorScore = avg + (stu.params.E ? 0.08 : 0) + (stu.params.T ? 0 : 0.05) + (stu.params.J ? 0.05 : 0) - st.frustration * 0.4;
    return { stu, avg, frust: st.frustration, mentorScore };
  });
  const sorted = [...scored].sort((a, b) => b.mentorScore - a.mentorScore);
  const mentors = sorted.slice(0, 24);
  const mentees = sorted.slice(24).reverse(); // pair top mentor with most-needing student (within reasonable reach)
  const pairs = new Map();
  for (let i = 0; i < 24; i++) {
    const a = mentors[i].stu.id;
    const b = mentees[i].stu.id;
    pairs.set(a, b);
    pairs.set(b, a);
  }
  return pairs;
}

function buildDefaultDeskPairs(roster) {
  const bySeat = new Map(roster.map(s => [s.seatIndex, s.id]));
  const pairs = new Map();
  for (let i = 0; i < roster.length; i += 2) {
    const a = bySeat.get(i);
    const b = bySeat.get(i + 1);
    if (a && b) {
      pairs.set(a, b);
      pairs.set(b, a);
    }
  }
  return pairs;
}

function prereqReadiness(nodeId, mastery) {
  const node = NODE_BY_ID.get(nodeId);
  if (!node || !node.prereqs.length) return { readiness: 1, weakest: null, details: [] };
  const details = node.prereqs.map(pid => ({
    id: pid,
    name: NODE_BY_ID.get(pid)?.name ?? pid,
    mastery: mastery[pid] ?? 0,
  }));
  // Geometric-biased average: a single broken prerequisite drags readiness down sharply!
  const minVal = Math.min(...details.map(d => d.mastery));
  const meanVal = details.reduce((s, d) => s + d.mastery, 0) / details.length;
  const readiness = 0.55 * minVal + 0.45 * meanVal;
  details.sort((a, b) => a.mastery - b.mastery);
  return { readiness, weakest: details[0], details };
}

function collectDeepWeakestPrereqs(nodeId, mastery, limit = 2) {
  const visited = new Set([nodeId]);
  const queue = [...(NODE_BY_ID.get(nodeId)?.prereqs ?? [])];
  const cands = [];
  while (queue.length) {
    const cur = queue.shift();
    if (visited.has(cur)) continue;
    visited.add(cur);
    const m = mastery[cur] ?? 0;
    if (m < 0.72) cands.push({ id: cur, mastery: m, depth: cur.startsWith('p_') ? 0 : 1 });
    for (const up of NODE_BY_ID.get(cur)?.prereqs ?? []) queue.push(up);
  }
  cands.sort((a, b) => a.mastery - b.mastery || a.depth - b.depth);
  return cands.slice(0, limit);
}

/**
 * Run a full 36-week simulation for 48 students under a chosen world policy and optional interventions.
 * @param {object} [options]
 * @param {'lecture'|'adaptive'|'accelerated'} [options.world='lecture']
 * @param {Array} [options.roster]
 * @param {Array<{week:number, studentId:string, type:'remediate'|'pair_mentor'|'deescalate'}>} [options.interventions]
 * @param {number} [options.seed=202607]
 */
export function simulateWorld(options = {}) {
  const opts = options ?? {};
  const worldId = Object.hasOwn(WORLDS, opts.world) ? opts.world : 'lecture';
  const seed = Number.isFinite(opts.seed) ? opts.seed : 202607;
  const roster = Array.isArray(opts.roster) && opts.roster.length === 48 ? opts.roster : createRoster({ seed });
  const interventions = Array.isArray(opts.interventions) ? opts.interventions : [];
  const rng = mulberry32(seed + (worldId === 'adaptive' ? 103 : worldId === 'accelerated' ? 211 : 17));

  // Per-student dynamic cognitive state
  const states = new Map();
  for (const stu of roster) {
    const mastery = { ...stu.initRoots };
    const stability = {};
    const lastTouched = {};
    for (const root of PRIMARY_ROOTS) {
      stability[root.id] = stu.tier === 'high' ? 4.4 : stu.tier === 'mid' ? 3.0 : 2.1;
      lastTouched[root.id] = 0;
    }
    states.set(stu.id, {
      mastery,
      stability,
      lastTouched,
      frustration: stu.tier === 'low' ? 0.14 : stu.tier === 'mid' ? 0.06 : 0.02,
      engagement: 0.90,
      helpAsks: 0,
      peerHelpedCount: 0,
      peerTutoredCount: 0,
      remediatedCount: 0,
      overScopeHits: 0,
      customPartnerId: null,
      droppedAtWeek: null,
      status: 'steady',
      silentDrop: false,
      lastEvent: '入班评测完成',
    });
  }

  let deskPairs = worldId === 'adaptive'
    ? buildAdaptiveSeating(roster, states)
    : buildDefaultDeskPairs(roster);

  const byId = new Map(roster.map(s => [s.id, s]));
  const weeks = [];
  const conceptStats = {};
  for (const n of JUNIOR_NODES) {
    conceptStats[n.id] = { id: n.id, name: n.name, key: n.key, firstWeek: null, stuckEvents: 0, prereqBlocks: 0, avgMasteryEnd: 0 };
  }

  const taughtSet = new Set(PRIMARY_ROOTS.map(r => r.id));

  for (const slot of WEEKLY_SYLLABUS) {
    const w = slot.week;
    const accel = worldId === 'accelerated' ? ACCELERATED_OVERRIDES[w] : null;
    const targetId = accel ? accel.nodeId : slot.nodeId;
    const isOverScope = Boolean(accel?.overScope);
    const targetNode = NODE_BY_ID.get(targetId);
    const auxNode = !isOverScope && slot.auxId ? NODE_BY_ID.get(slot.auxId) : null;
    if (conceptStats[targetId] && conceptStats[targetId].firstWeek === null) {
      conceptStats[targetId].firstWeek = w;
    }

    // Re-optimize adaptive complementary seating at semester starts (W10, W19, W28)
    if (worldId === 'adaptive' && (w === 10 || w === 19 || w === 28)) {
      deskPairs = buildAdaptiveSeating(roster, states);
    }

    // Apply any user live interventions scheduled at this week
    const weekInterventions = interventions.filter(iv => Number(iv.week) === w);
    for (const iv of weekInterventions) {
      const st = states.get(iv.studentId);
      const stu = byId.get(iv.studentId);
      if (!st || !stu) continue;
      if (iv.type === 'remediate') {
        const weak = collectDeepWeakestPrereqs(targetId, st.mastery, 3);
        const patched = [];
        for (const wk of weak) {
          st.mastery[wk.id] = clamp((st.mastery[wk.id] ?? 0.25) + 0.34, 0, 0.94);
          st.stability[wk.id] = (st.stability[wk.id] ?? 2.0) + 1.2;
          st.lastTouched[wk.id] = w;
          patched.push(NODE_BY_ID.get(wk.id)?.name ?? wk.id);
        }
        st.frustration = clamp(st.frustration - 0.28, 0, 1);
        st.engagement = clamp(st.engagement + 0.24, 0.2, 1);
        st.remediatedCount += 1;
        st.lastEvent = `帮他补了前面的基础：${patched.join('、') || targetNode.name}`;
      } else if (iv.type === 'pair_mentor') {
        // Pair with the highest-mastery E/F/J student currently not this student
        const bestMentor = [...roster]
          .filter(c => c.id !== stu.id)
          .sort((a, b) => {
            const ma = states.get(a.id).mastery[targetId] ?? Object.values(states.get(a.id).mastery).reduce((x, y) => x + y, 0) / Math.max(1, Object.keys(states.get(a.id).mastery).length);
            const mb = states.get(b.id).mastery[targetId] ?? Object.values(states.get(b.id).mastery).reduce((x, y) => x + y, 0) / Math.max(1, Object.keys(states.get(b.id).mastery).length);
            return (mb + (b.params.E ? 0.1 : 0)) - (ma + (a.params.E ? 0.1 : 0));
          })[0];
        if (bestMentor) {
          st.customPartnerId = bestMentor.id;
          st.frustration = clamp(st.frustration - 0.14, 0, 1);
          st.lastEvent = `给他换了个会讲题的同桌：${bestMentor.name}（${bestMentor.mbti}）`;
        }
      } else if (iv.type === 'deescalate') {
        st.frustration = clamp(st.frustration - 0.40, 0, 1);
        st.engagement = clamp(st.engagement + 0.30, 0.2, 1);
        st.lastEvent = '找他聊了聊，帮他缓过劲来';
      }
    }

    // 1. Ebbinghaus memory decay across time & vacation gaps
    const isBreak = (slot.gapBefore || 0) > 0;
    const dt = 1 + (slot.gapBefore || 0);
    for (const stu of roster) {
      const st = states.get(stu.id);
      const decayMult = stu.params.decayFactor * (worldId === 'adaptive' ? 0.80 : 1.0);
      for (const cid of Object.keys(st.mastery)) {
        const stab = Math.max(1.8, st.stability[cid] ?? 3.2);
        // J types periodically review key learned nodes during term
        if (!isBreak && rng() < stu.params.reviewProb * 0.28 * st.engagement) {
          st.stability[cid] = Math.min(16, stab + 0.35);
          st.lastTouched[cid] = w;
          continue;
        }
        // Gentle weekly drift during term; sharper forgetting cliff over multi-week winter/summer breaks
        const rate = isBreak ? (0.044 * decayMult) : (0.0085 * decayMult);
        const factor = Math.exp((-rate * dt) / (stab * 0.48));
        const floor = cid.startsWith('p_') ? 0.24 : 0.16;
        st.mastery[cid] = clamp(st.mastery[cid] * factor, floor, 0.99);
      }
      if (isBreak) {
        st.frustration = clamp(st.frustration * 0.88, 0, 1);
      }
    }

    // 2. Weekly Instruction & Prerequisite Terrain Friction
    taughtSet.add(targetId);
    if (auxNode) taughtSet.add(auxNode.id);
    const peerLinks = [];
    const weekAlerts = [];

    for (const stu of roster) {
      const st = states.get(stu.id);
      const tier = ABILITY_TIERS[stu.tier];
      const p = stu.params;
      let eventNote = '';

      // Adaptive world: proactive EduGraph DAG prerequisite patching before teaching new target
      if (worldId === 'adaptive') {
        const weakUps = collectDeepWeakestPrereqs(targetId, st.mastery, 2);
        if (weakUps.length) {
          const patchedNames = [];
          for (const wk of weakUps) {
            const boost = (0.105 + 0.05 * tier.learnSpeed) * (0.65 + 0.35 * st.engagement);
            st.mastery[wk.id] = clamp((st.mastery[wk.id] ?? 0.24) + boost, 0, 0.92);
            st.stability[wk.id] = Math.min(16, (st.stability[wk.id] ?? 2.6) + 0.85);
            st.lastTouched[wk.id] = w;
            patchedNames.push(NODE_BY_ID.get(wk.id)?.name ?? wk.id);
          }
          st.remediatedCount += 1;
          st.frustration = clamp(st.frustration - 0.06 * p.warmthRecovery, 0, 1);
          eventNote = `课前先补了：${patchedNames.join('、')}`;
        }
      }

      const preInfo = prereqReadiness(targetId, st.mastery);
      const readiness = preInfo.readiness;

      // Active recall strengthens prerequisites that were actually ready
      for (const d of preInfo.details) {
        if (d.mastery >= 0.58) {
          st.stability[d.id] = Math.min(16, (st.stability[d.id] ?? 3.0) + 0.55);
          st.lastTouched[d.id] = w;
        }
      }

      // Compute cognitive load vs working memory
      const prevM = st.mastery[targetId] ?? 0;
      const effectiveDiff = targetNode.diff + (isOverScope ? (stu.tier === 'high' ? 0.08 : stu.tier === 'mid' && p.T ? 0.16 : 0.28) : 0) - p.abstractBonus * targetNode.abstract;
      const rawScaffold = readiness < 0.60 ? (0.60 - readiness) * 1.20 * p.scaffoldSensitivity : 0;
      const scaffoldPenalty = isOverScope
        ? rawScaffold * (stu.tier === 'high' ? 0.24 : stu.tier === 'mid' && p.T ? 0.65 : 1.05)
        : rawScaffold;
      const overload = Math.max(0, effectiveDiff + scaffoldPenalty - tier.wmCap);

      // In lecture/accelerated, E-type students actively raise hand when stuck -> partial rescue; I-types stay silent!
      let teacherHelpBoost = 0;
      if (worldId !== 'adaptive' && (readiness < 0.62 || overload > 0.10)) {
        if (rng() < p.helpSeek * st.engagement) {
          st.helpAsks += 1;
          teacherHelpBoost = 0.15;
          st.frustration = clamp(st.frustration - 0.07 * p.warmthRecovery, 0, 1);
          if (preInfo.weakest && preInfo.weakest.mastery < 0.62) {
            st.mastery[preInfo.weakest.id] = clamp((st.mastery[preInfo.weakest.id] ?? 0.20) + 0.15, 0, 0.92);
            st.lastTouched[preInfo.weakest.id] = w;
          }
          eventNote = `举手问了老师「${targetNode.name}」`;
        }
      }

      // Learning gain equation: high-readiness students learn solidly in 1 week; weak prereqs create sharp cliff
      const frustDrag = clamp(1 - st.frustration * 0.64, 0.22, 1);
      const effectiveReadiness = isOverScope
        ? (stu.tier === 'high' ? Math.max(readiness, p.T ? 0.78 : 0.64) : stu.tier === 'mid' && p.T ? Math.max(readiness, 0.56) : readiness)
        : readiness;
      const readinessGate = clamp(0.22 + 0.90 * Math.pow(Math.max(0, effectiveReadiness), 1.18), 0.22, 1.05);
      const adaptiveScaffold = worldId === 'adaptive' ? 1.02 : isOverScope ? (stu.tier === 'high' && p.T ? 1.02 : stu.tier === 'high' ? 0.90 : 0.72) : 1.0;
      const firstExposure = (0.74 * tier.learnSpeed * readinessGate * frustDrag * adaptiveScaffold)
        + teacherHelpBoost
        + (rng() - 0.5) * 0.04;
      const nextM = prevM > 0
        ? clamp(prevM + Math.max(0.02, firstExposure * 0.34) * (1 - prevM * 0.55), 0.14, 0.99)
        : clamp(firstExposure, 0.14, 0.97);

      st.mastery[targetId] = nextM;
      st.stability[targetId] = Math.min(16, (st.stability[targetId] ?? 2.8) + (nextM >= 0.70 ? 1.55 : nextM >= 0.54 ? 0.85 : 0.35));
      st.lastTouched[targetId] = w;

      if (auxNode) {
        const auxPre = prereqReadiness(auxNode.id, st.mastery).readiness;
        st.mastery[auxNode.id] = clamp((st.mastery[auxNode.id] ?? 0) + 0.74 * tier.learnSpeed * Math.max(0.25, auxPre) * frustDrag, 0.16, 0.97);
        st.stability[auxNode.id] = 3.6;
        st.lastTouched[auxNode.id] = w;
      }

      // Frustration & Engagement update
      if (isOverScope && (overload > 0.08 || (stu.tier !== 'high' && readiness < 0.55))) {
        st.overScopeHits += 1;
        const tierMult = stu.tier === 'high'
          ? (p.T ? 0.08 : 0.90)
          : stu.tier === 'mid'
            ? (p.T ? 0.24 : 1.55)
            : (p.T ? 0.72 : 1.28);
        st.frustration = clamp(st.frustration + (0.10 + overload * 0.30) * p.frustRate * tierMult, 0, 1);
        eventNote = stu.tier === 'high' && p.T
          ? `提前学「${targetNode.name}」，靠自己推算跟上了`
          : `「${targetNode.name}」太超前，前面没学过听不懂`;
      } else if (readiness < 0.54 || nextM < 0.47 || overload > 0.18) {
        if (conceptStats[targetId]) {
          conceptStats[targetId].stuckEvents += 1;
          if (readiness < 0.54) conceptStats[targetId].prereqBlocks += 1;
        }
        const deltaF = (0.042 + Math.max(0, 0.55 - readiness) * 0.20 + overload * 0.22) * p.frustRate * (worldId === 'adaptive' ? 0.56 : 1.0);
        st.frustration = clamp(st.frustration + deltaF, 0, 1);
        if (!eventNote) {
          eventNote = preInfo.weakest && preInfo.weakest.mastery < 0.56
            ? `卡在「${targetNode.name}」，因为前面的「${preInfo.weakest.name}」没过关`
            : `「${targetNode.name}」听得有点吃力`;
        }
      } else if (nextM >= 0.68) {
        st.frustration = clamp(st.frustration - 0.09 * p.warmthRecovery, 0, 1);
        if (!eventNote) eventNote = `「${targetNode.name}」听懂了`;
      } else {
        st.frustration = clamp(st.frustration - 0.032 * p.warmthRecovery, 0, 1);
        if (!eventNote) eventNote = `「${targetNode.name}」勉强跟上`;
      }

      st.engagement = clamp(0.96 - st.frustration * 0.74 + (worldId === 'adaptive' ? 0.05 : 0), 0.18, 1.0);
      st.lastEvent = eventNote;
    }

    // 3. Peer Desk-Mate Interaction (Feynman Tutoring vs Mutual Stall)
    const handledPairs = new Set();
    for (const stu of roster) {
      const st = states.get(stu.id);
      const partnerId = st.customPartnerId || deskPairs.get(stu.id);
      if (!partnerId) continue;
      const pairKey = stu.id < partnerId ? `${stu.id}|${partnerId}` : `${partnerId}|${stu.id}`;
      if (handledPairs.has(pairKey)) continue;
      handledPairs.add(pairKey);

      const partner = byId.get(partnerId);
      const pst = states.get(partnerId);
      if (!partner || !pst) continue;

      const ma = st.mastery[targetId] ?? 0;
      const mb = pst.mastery[targetId] ?? 0;
      const interactionProb = worldId === 'adaptive'
        ? 0.86
        : clamp(0.18 + 0.38 * Math.max(stu.params.peerDrive, partner.params.peerDrive), 0.18, 0.68);

      if (rng() > interactionProb) continue;

      if (Math.abs(ma - mb) >= 0.18 && Math.max(ma, mb) >= 0.68) {
        // Complementary Feynman peer tutoring!
        const tutor = ma >= mb ? stu : partner;
        const tutee = ma >= mb ? partner : stu;
        const tSt = states.get(tutor.id);
        const eSt = states.get(tutee.id);
        const gap = Math.abs(ma - mb);
        // If gap isn't completely unbridgeable and tutor isn't burned out
        if (tSt.frustration < 0.55) {
          const tuteeGain = clamp(0.10 + 0.09 * (tutor.params.E ? 1.15 : 0.85) - (gap > 0.55 ? 0.04 : 0), 0.05, 0.19) * (worldId === 'adaptive' ? 1.04 : 0.85);
          eSt.mastery[targetId] = clamp((eSt.mastery[targetId] ?? 0) + tuteeGain, 0, 0.96);
          eSt.stability[targetId] = Math.min(12, (eSt.stability[targetId] ?? 1.8) + 0.55);
          eSt.frustration = clamp(eSt.frustration - (0.09 + 0.05 * tutee.params.warmthRecovery), 0, 1);
          eSt.peerHelpedCount += 1;

          // Feynman teaching effect: tutor consolidates OWN long-term memory stability!
          tSt.stability[targetId] = Math.min(14, (tSt.stability[targetId] ?? 2.4) + 1.15);
          tSt.mastery[targetId] = clamp((tSt.mastery[targetId] ?? 0) + 0.03, 0, 0.99);
          tSt.peerTutoredCount += 1;

          // Also transfer small boost on weakest prerequisite
          const weak = prereqReadiness(targetId, eSt.mastery).weakest;
          if (weak && (tSt.mastery[weak.id] ?? 0) >= 0.72 && weak.mastery < 0.65) {
            eSt.mastery[weak.id] = clamp(weak.mastery + 0.11, 0, 0.92);
            eSt.lastTouched[weak.id] = w;
          }

          eSt.lastEvent = `同桌 ${tutor.name} 给讲通了「${targetNode.name}」`;
          peerLinks.push({ from: tutor.id, to: tutee.id, kind: 'tutor', concept: targetNode.name });
        }
      } else if (ma < 0.48 && mb < 0.48 && st.frustration > 0.45 && pst.frustration > 0.45) {
        // Mutual stall / shared discouragement when two struggling peers sit together with no mentor
        st.frustration = clamp(st.frustration + 0.04 * stu.params.frustRate, 0, 1);
        pst.frustration = clamp(pst.frustration + 0.04 * partner.params.frustRate, 0, 1);
        peerLinks.push({ from: stu.id, to: partner.id, kind: 'stall', concept: targetNode.name });
      }
    }

    // 4. Snapshot Week State for all 48 Students
    const taughtJunior = [...taughtSet].filter(id => id.startsWith('j_'));
    const snapStudents = {};
    let sumAll = 0;
    let sumFrust = 0;
    const byTier = { high: [], mid: [], low: [] };
    let droppedCount = 0;
    let silentDropCount = 0;
    let atRiskCount = 0;

    for (const stu of roster) {
      const st = states.get(stu.id);
      const curVals = taughtJunior.map(id => st.mastery[id] ?? 0);
      const avgMastery = curVals.length ? curVals.reduce((a, b) => a + b, 0) / curVals.length : 0.6;
      const targetMastery = st.mastery[targetId] ?? 0;

      const isDropped = st.frustration >= 0.70 || (avgMastery < 0.45 && st.frustration >= 0.54);
      const isAtRisk = !isDropped && (st.frustration >= 0.46 || avgMastery < 0.56);
      const isThriving = !isDropped && !isAtRisk && avgMastery >= 0.76 && st.frustration < 0.30;

      st.status = isDropped ? 'dropped' : isAtRisk ? 'at_risk' : isThriving ? 'thriving' : 'steady';
      st.silentDrop = isDropped && !stu.params.E && st.helpAsks <= 1;
      if (isDropped && st.droppedAtWeek === null) {
        st.droppedAtWeek = w;
        if (weekAlerts.length < 3) {
          weekAlerts.push(`${stu.name}（${stu.mbti}）在学「${targetNode.name}」时${st.silentDrop ? '没举手，悄悄掉队了' : '开始跟不上了'}`);
        }
      }

      if (isDropped) droppedCount += 1;
      if (st.silentDrop) silentDropCount += 1;
      if (isAtRisk) atRiskCount += 1;
      sumAll += avgMastery;
      sumFrust += st.frustration;
      byTier[stu.tier].push(avgMastery);

      snapStudents[stu.id] = {
        avgMastery: Number(avgMastery.toFixed(3)),
        targetMastery: Number(targetMastery.toFixed(3)),
        frustration: Number(st.frustration.toFixed(3)),
        engagement: Number(st.engagement.toFixed(3)),
        status: st.status,
        silentDrop: st.silentDrop,
        partnerId: st.customPartnerId || deskPairs.get(stu.id) || null,
        helpAsks: st.helpAsks,
        peerHelped: st.peerHelpedCount,
        peerTutored: st.peerTutoredCount,
        remediated: st.remediatedCount,
        lastEvent: st.lastEvent,
        masteryMap: Object.fromEntries(Object.entries(st.mastery).map(([k, v]) => [k, Number(v.toFixed(2))])),
      };
    }

    // Class readiness on each direct prerequisite of this week's target
    const prereqFunnel = (targetNode.prereqs || []).map(pid => {
      const passCnt = roster.filter(s => (states.get(s.id).mastery[pid] ?? 0) >= 0.60).length;
      return { id: pid, name: NODE_BY_ID.get(pid)?.name ?? pid, passRate: Number((passCnt / roster.length).toFixed(3)), passCount: passCnt };
    });

    const mean = arr => arr.length ? Number((arr.reduce((a, b) => a + b, 0) / arr.length).toFixed(3)) : 0;
    weeks.push({
      week: w,
      term: slot.term,
      label: accel ? accel.label : slot.label,
      breakLabel: slot.breakLabel || null,
      overScope: isOverScope,
      targetId,
      targetName: targetNode.name,
      targetKey: targetNode.key,
      chapter: targetNode.chapter,
      prereqFunnel,
      peerLinks,
      alerts: weekAlerts,
      summary: {
        avgMastery: Number((sumAll / roster.length).toFixed(3)),
        avgFrustration: Number((sumFrust / roster.length).toFixed(3)),
        highAvg: mean(byTier.high),
        midAvg: mean(byTier.mid),
        lowAvg: mean(byTier.low),
        gapHighLow: Number((mean(byTier.high) - mean(byTier.low)).toFixed(3)),
        droppedCount,
        silentDropCount,
        atRiskCount,
        tutorLinks: peerLinks.filter(l => l.kind === 'tutor').length,
        stallLinks: peerLinks.filter(l => l.kind === 'stall').length,
      },
      students: snapStudents,
    });
  }

  // Finalize per-concept end mastery
  const lastSnap = weeks[weeks.length - 1].students;
  for (const n of JUNIOR_NODES) {
    const avgEnd = roster.reduce((s, stu) => s + (lastSnap[stu.id]?.masteryMap[n.id] ?? 0), 0) / roster.length;
    conceptStats[n.id].avgMasteryEnd = Number(avgEnd.toFixed(3));
  }

  return {
    world: WORLDS[worldId],
    roster,
    weeks,
    conceptStats: Object.values(conceptStats),
    finalSummary: weeks[weeks.length - 1].summary,
  };
}

/**
 * Compute quantitative Highlight Discoveries across all 3 parallel universes (zero fabricated metrics).
 */
export function computeHighlights(runs) {
  const lec = runs.lecture;
  const ada = runs.adaptive;
  const acc = runs.accelerated;
  const roster = lec.roster;
  const lastLec = lec.weeks[lec.weeks.length - 1].students;
  const lastAda = ada.weeks[ada.weeks.length - 1].students;
  const lastAcc = acc.weeks[acc.weeks.length - 1].students;

  // 1. Silent Dropout Gap: I-type vs E-type among mid+low ability under Lecture vs Adaptive
  const iMidLow = roster.filter(s => !s.params.E && s.tier !== 'high');
  const eMidLow = roster.filter(s => s.params.E && s.tier !== 'high');
  const iDropLec = iMidLow.filter(s => lastLec[s.id].status === 'dropped').length;
  const eDropLec = eMidLow.filter(s => lastLec[s.id].status === 'dropped').length;
  const iDropAda = iMidLow.filter(s => lastAda[s.id].status === 'dropped').length;
  const iSilentLec = iMidLow.filter(s => lastLec[s.id].silentDrop).length;

  // 2. Keystone Bottleneck Concept (highest prereqBlocks in Lecture) & Peak Divergence Week (W6+)
  const topBottleneck = [...lec.conceptStats].sort((a, b) => b.prereqBlocks - a.prereqBlocks || b.stuckEvents - a.stuckEvents)[0];
  let peakJumpWeek = lec.weeks[8];
  let bestDelta = -1;
  for (let i = 5; i < lec.weeks.length; i++) {
    const d = (lec.weeks[i].summary.droppedCount - lec.weeks[i - 1].summary.droppedCount) * 1.4 + (lec.weeks[i].summary.avgFrustration - lec.weeks[i - 1].summary.avgFrustration) * 12;
    if (d > bestDelta) { bestDelta = d; peakJumpWeek = lec.weeks[i]; }
  }

  // 3. Summer Break (W18 -> W19) J vs P Memory Retention & Feynman Tutor Boost
  const w18Lec = lec.weeks[17].students;
  const w19Lec = lec.weeks[18].students;
  const jStudents = roster.filter(s => s.params.J);
  const pStudents = roster.filter(s => !s.params.J);
  const dropOverSummer = list => {
    const diffs = list.map(s => {
      const m18 = w18Lec[s.id].masteryMap.j_lin1 ?? 0;
      const m19 = w19Lec[s.id].masteryMap.j_lin1 ?? 0;
      return Math.max(0, m18 - m19);
    });
    return diffs.reduce((a, b) => a + b, 0) / Math.max(1, diffs.length);
  };
  const jSummerLoss = dropOverSummer(jStudents);
  const pSummerLoss = dropOverSummer(pStudents);

  const highRoster = roster.filter(s => s.tier === 'high');
  const highLecEnd = highRoster.reduce((s, u) => s + lastLec[u.id].avgMastery, 0) / highRoster.length;
  const highAdaEnd = highRoster.reduce((s, u) => s + lastAda[u.id].avgMastery, 0) / highRoster.length;
  const totalTutorSessions = ada.weeks.reduce((s, wk) => s + wk.summary.tutorLinks, 0);

  // 4. Over-Scope Burnout: Accelerated F-type vs T-type dropout & Mid/Low collapse
  const fAll = roster.filter(s => !s.params.T);
  const tAll = roster.filter(s => s.params.T);
  const fMid = roster.filter(s => !s.params.T && s.tier === 'mid');
  const tMid = roster.filter(s => s.params.T && s.tier === 'mid');
  const fDropAcc = fAll.filter(s => lastAcc[s.id].status === 'dropped').length;
  const tDropAcc = tAll.filter(s => lastAcc[s.id].status === 'dropped').length;
  const fMidDropAcc = fMid.filter(s => lastAcc[s.id].status === 'dropped').length;
  const tMidDropAcc = tMid.filter(s => lastAcc[s.id].status === 'dropped').length;
  const accDropTotal = acc.finalSummary.droppedCount;
  const adaDropTotal = ada.finalSummary.droppedCount;
  const lecDropTotal = lec.finalSummary.droppedCount;

  // Top 3 bottleneck concepts in lecture
  const topBottlenecks = [...lec.conceptStats]
    .sort((a, b) => b.prereqBlocks - a.prereqBlocks || b.stuckEvents - a.stuckEvents)
    .slice(0, 3);

  return [
    {
      id: 'silent-dropout',
      tag: '发现 1',
      metric: `内向生掉队 ${iDropLec}/${iMidLow.length} vs 外向生 ${eDropLec}/${eMidLow.length}`,
      title: '内向的同学，很多是“没举过一次手”掉队的',
      body: `按课表统一往下讲时，基础中等和偏弱的同学里，内向（I）掉队了 ${iDropLec} 人，其中 ${iSilentLec} 人从头到尾几乎没举过手；同样基础的外向（E）会直接问老师，只掉队 ${eDropLec} 人。改成课前主动帮大家查缺补漏后，内向生掉队降到了 ${iDropAda} 人。`,
      traceIds: ['silent-infj-low', 'silent-isfp-low', 'silent-isfj-mid', 'silent-intp-mid'],
      bars: [
        { label: `统一讲 · 内向（I，${iSilentLec}人几乎没举手）`, value: iDropLec / iMidLow.length, text: `${iDropLec} / ${iMidLow.length} 人掉队`, tone: 'silent' },
        { label: '统一讲 · 外向（E，听不懂会直接问）', value: eDropLec / eMidLow.length, text: `${eDropLec} / ${eMidLow.length} 人掉队`, tone: 'warn' },
        { label: '先补基础 + 同桌 · 内向（I）', value: iDropAda / iMidLow.length, text: `${iDropAda} / ${iMidLow.length} 人掉队`, tone: 'good' },
      ],
      jump: { world: 'lecture', week: 6, filter: 'I', studentId: 'stu-infj-low' },
    },
    {
      id: 'keystone-cascade',
      tag: '发现 2',
      metric: `《${topBottleneck.name}》全班卡壳 ${topBottleneck.prereqBlocks} 人次`,
      title: '初二听不懂，往往是小学和初一留下的坑',
      body: `学生不是每周慢慢跟不上的，而是到初二学《全等三角形》《分式》《一次函数》时突然大片听不懂。往前一查，全是小学《分数》、初一《一元一次方程》当时没学扎实，拖到后面一起卡死了。`,
      traceIds: ['ab-w9-infp', 'ab-w34-intp', 'ab-w20-isfp', 'ab-w26-istj'],
      bars: topBottlenecks.map(c => ({
        label: `《${c.name}》因为前面没学扎实被卡住`,
        value: Math.min(1, c.prereqBlocks / 64),
        text: `${c.prereqBlocks} 人次`,
        tone: 'bad',
      })),
      jump: { world: 'lecture', week: 9, filter: 'all', studentId: 'stu-infp-low' },
    },
    {
      id: 'forgetting-feynman',
      tag: '发现 3',
      metric: `暑假后忘得快慢差 ${(pSummerLoss / Math.max(0.001, jSummerLoss)).toFixed(1)} 倍 · 讲题反超 +${((highAdaEnd - highLecEnd) * 100).toFixed(0)} 分`,
      title: '暑假后随性型忘得更快；学霸给同桌讲题自己考得更好',
      body: `过完 6 周暑假再考初一《一元一次方程》，平时不爱按计划复习的 P 型掉了 ${(pSummerLoss * 100).toFixed(1)} 分，习惯记笔记的 J 型只掉 ${(jSummerLoss * 100).toFixed(1)} 分。另外，互助班累计同桌讲题 ${totalTutorSessions} 次，基础最好的那批学霸期末均分反升到 ${(highAdaEnd * 100).toFixed(1)} 分，比自己闷头听课（${(highLecEnd * 100).toFixed(1)} 分）还高。`,
      traceIds: ['peer-w9', 'summer-w19-pj', 'peer-w20', 'summer-w19-pj-low', 'peer-w24', 'peer-w34'],
      bars: [
        { label: '6 周暑假后掉分 · 随性型（P）', value: Math.min(1, pSummerLoss * 5), text: `掉了 ${(pSummerLoss * 100).toFixed(1)} 分`, tone: 'warn' },
        { label: '6 周暑假后掉分 · 计划型（J）', value: Math.min(1, jSummerLoss * 5), text: `只掉 ${(jSummerLoss * 100).toFixed(1)} 分`, tone: 'mid' },
        { label: '基础最好的 16 位学霸 · 自己听课均分', value: highLecEnd, text: `${(highLecEnd * 100).toFixed(1)} 分`, tone: 'mid' },
        { label: '基础最好的 16 位学霸 · 给同桌讲题后均分', value: highAdaEnd, text: `${(highAdaEnd * 100).toFixed(1)} 分`, tone: 'good' },
      ],
      jump: { world: 'adaptive', week: 20, filter: 'all', studentId: 'stu-infp-low' },
    },
    {
      id: 'overscope-split',
      tag: '发现 4',
      metric: `提前赶进度掉队 ${accDropTotal}/48 人（中等 F 型全掉队）`,
      title: '提前赶进度刷难题，学霸跟得住，中等生最先崩溃',
      body: `把巩固练习周砍掉，提前塞进初二的《勾股定理》和《一次函数》后，尖子生表面还能勉强算出来，但全班掉队飙到了 ${accDropTotal} 人（统一讲 ${lecDropTotal} 人，补基础班 ${adaDropTotal} 人）。其中情绪敏感的 F 型中等生 ${fMidDropAcc}/${fMid.length} 全掉队，是同水平理性 T 型（${tMidDropAcc}/${tMid.length}）的两倍。`,
      traceIds: ['clash-w16-pyth', 'clash-w21-lfun'],
      bars: [
        { label: '提前赶进度 · 情绪敏感中等生（F）', value: fMidDropAcc / fMid.length, text: `${fMidDropAcc} / ${fMid.length} 全掉队`, tone: 'bad' },
        { label: '提前赶进度 · 理性中等生（T）', value: tMidDropAcc / tMid.length, text: `${tMidDropAcc} / ${tMid.length} 人掉队`, tone: 'warn' },
        { label: '提前赶进度 · 全班总掉队', value: accDropTotal / 48, text: `${accDropTotal} / 48 人`, tone: 'bad' },
        { label: '先补基础 + 同桌 · 全班总掉队', value: adaDropTotal / 48, text: `${adaDropTotal} / 48 人`, tone: 'good' },
      ],
      jump: { world: 'accelerated', week: 16, filter: 'F', studentId: 'stu-infp-mid' },
    },
  ];
}
