// Student-owned records. The graph supplies the identity of the concept, not
// evidence that this particular student has a misconception about it.
export const CUSTOM_STORAGE_KEY = 'edugraph.customStudents.v1';
export const CARD_STATUS = Object.freeze({
  buggy: '存在误解', hazy: '理解模糊', missing: '知识缺失',
  repaired: '已纠正，待复测', solid: '已掌握', unlearned: '未学',
});

const ACTIVE = new Set(['buggy', 'missing', 'hazy']);
const SOURCES = new Set(['manual', 'pitfall', 'dialogue', 'legacy', 'preset']);
const text = (value, limit) => typeof value === 'string' ? value.trim().slice(0, limit) : '';

// Suggestions only. Custom operations work even when there is no suggestion.
const OPERATIONS = new Map([
  ['一元一次方程', ['移项', '系数化为1', '去分母', '去括号', '合并同类项', '代入检验']],
  ['等式的基本性质', ['移项', '等式两边同加减', '等式两边同乘除']],
  ['二元一次方程组', ['代入消元', '加减消元', '回代', '移项', '去括号', '代入检验']],
  ['代数式', ['代入求值', '乘方']],
  ['勾股定理', ['求斜边', '求直角边', '开平方']],
  ['分式', ['因式分解', '约分', '确定取值范围']],
  ['一次函数', ['识别系数', '判断增减性']],
  ['路程、速度与时间关系', ['求路程', '求速度', '求时间']],
  ['加法', ['进位加法', '不进位加法']],
  ['减法', ['退位减法', '不退位减法']],
  ['用字母表示数', ['用字母表示乘法', '代入求值']],
  ['分数四则运算', ['通分', '约分', '异分母分数加法', '异分母分数减法']],
  ['函数定义域', ['求定义域', '分母非零', '根号内非负']],
  ['因式分解', ['提公因式', '公式法', '十字相乘法']],
  ['一般过去时', ['一般过去时疑问句', '一般过去时否定句', '动词过去式']],
  ['现在完成时', ['现在完成时与时间段', '过去分词']],
  ['说明方法', ['作比较', '打比方', '列数字', '举例子']],
  ['动量守恒定律', ['动量守恒条件', '列动量守恒方程']],
]);

export function operationOptions(node) {
  return [...(OPERATIONS.get(node?.name) ?? [])];
}

// Full-label aliases only: “不进位加法” must never activate “进位加法”.
const ALIASES = new Map([
  ['系数化为1', '系数化为1'], ['系数化为一', '系数化为1'], ['系数化1', '系数化为1'], ['未知数系数化为1', '系数化为1'],
  ['移项变号', '移项'], ['计算路程', '求路程'], ['计算速度', '求速度'], ['计算时间', '求时间'],
  ['已知速度和时间求路程', '求路程'], ['已知路程和时间求速度', '求速度'],
  ['已知路程和速度求时间', '求时间'], ['用did构成疑问句', '一般过去时疑问句'],
  ['判断动量守恒条件', '动量守恒条件'], ['求函数定义域', '求定义域'],
]);

export function normalizeOperation(value) {
  const label = text(value, 80).replace(/\s+/g, ' ');
  return ALIASES.get(label.normalize('NFKC').replace(/\s/g, '').toLowerCase()) ?? label;
}

// A legacy note has no trustworthy binding. Keep its text for the editor;
// never attach it to the current bookmark (which changes when the grade does).
// An explicit empty notebook is authoritative after deleting the last card.
export function normalizeNotebook(profile, model) {
  const input = Array.isArray(profile?.notebook) ? profile.notebook :
    [{ note: profile?.defaultBug, source: 'legacy' }];
  const cards = [];
  const used = new Set();
  const reserved = new Set(input.map(row => text(row?.cardId, 160)));
  let serial = 0;
  for (const row of input) {
    const note = text(row?.note, 500);
    if (!note) continue;
    let cardId = text(row.cardId, 160);
    if (!cardId || used.has(cardId)) {
      do { cardId = 'card-' + ++serial; } while (reserved.has(cardId));
    }
    used.add(cardId);
    const key = typeof row.conceptKey === 'string' ? row.conceptKey.trim() : '';
    const valid = model?.byKey?.get(key)?.node_kind === 'knowledge_point';
    const known = typeof row.status === 'string' && Object.hasOwn(CARD_STATUS, row.status);
    const safeOperation = row.operation === undefined || typeof row.operation === 'string';
    const lastQuestion = text(row.lastQuestion, 1200);
    cards.push({
      cardId, conceptKey: valid ? key : '', operation: normalizeOperation(row.operation),
      status: known ? row.status : 'buggy', note, example: text(row.example, 500),
      source: SOURCES.has(row.source) ? row.source : 'manual',
      enabled: (row.enabled === undefined || row.enabled === true) && safeOperation && (known || row.status === undefined),
      ...(lastQuestion ? { lastQuestion } : {}),
    });
  }
  return cards;
}

// Only selected steps from the current turn count. Repeated concepts may
// contribute different operations; do not collapse them down to one step.
function relevant(cards, steps, gate) {
  if (gate !== 'learned' || !Array.isArray(cards) || !Array.isArray(steps)) return [];
  const operations = new Map();
  for (const step of steps) {
    if (typeof step?.key !== 'string' || !step.key) continue;
    if (!operations.has(step.key)) operations.set(step.key, new Set());
    if (Array.isArray(step.operations)) {
      for (const op of step.operations) {
        const name = normalizeOperation(op);
        if (name) operations.get(step.key).add(name);
      }
    }
  }
  return cards.filter(card => {
    if (!card?.enabled || !card.conceptKey || !card.note) return false;
    const ops = operations.get(card.conceptKey);
    return ops && (card.operation === '' || ops.has(normalizeOperation(card.operation)));
  });
}

export function matchNotebook(cards, steps, gate) {
  return relevant(cards, steps, gate).filter(card => ACTIVE.has(card.status));
}

function questionKey(question) {
  return text(question, 1200).normalize('NFKC').replace(/[\s\u200B-\u200D\uFEFF]/g, '')
    .replace(/−/g, '-').replace(/[.。?!]+$/, '');
}

export function retestCards(cards, steps, gate, question) {
  const key = questionKey(question);
  if (!key) return [];
  return relevant(cards, steps, gate).filter(card =>
    card.status === 'repaired' && questionKey(card.lastQuestion) !== key);
}

export function updateCards(cards, ids, status, question = '') {
  const changed = new Set(Array.isArray(ids) && typeof status === 'string' && Object.hasOwn(CARD_STATUS, status) ? ids : []);
  const lastQuestion = text(question, 1200);
  return cards.map(card => {
    if (!changed.has(card.cardId)) return card;
    const next = { ...card, status };
    if (status === 'repaired') {
      if (lastQuestion) next.lastQuestion = lastQuestion;
      else delete next.lastQuestion;
    }
    return next;
  });
}
