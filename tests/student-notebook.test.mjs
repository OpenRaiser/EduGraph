import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import {
  CARD_STATUS, normalizeNotebook, matchNotebook, retestCards, updateCards, operationOptions,
} from '../web/student-notebook.mjs';

const { nodes } = JSON.parse(await readFile(new URL('../dist/data/graph.json', import.meta.url), 'utf8'));
const model = { byKey: new Map(nodes.map(n => [n.key, n])) };
const point = (name, stage = 'junior') =>
  nodes.find(n => n.node_kind === 'knowledge_point' && n.name === name && n.stage === stage);
const eq = point('一元一次方程');
const travel = point('路程、速度与时间关系', 'primary');
const past = point('一般过去时');
const step = (node, ...operations) => ({ key: node.key, operations });
const transpose = step(eq, '移项');
const make = (p, operation, note, extra) => ({ conceptKey: p.key, operation, note, ...extra });
const notebook = (...rows) => normalizeNotebook({ notebook: rows }, model);
const ids = cards => cards.map(c => c.cardId);

test('legacy text stays editable but is never silently bound to the current course', () => {
  const profile = { curKey: eq.key, defaultBug: '  经常把一般过去时的动词用错  ' };
  const cards = normalizeNotebook(profile, model);
  assert.equal(cards.length, 1);
  assert.equal(cards[0].source, 'legacy');
  assert.equal(cards[0].note, profile.defaultBug.trim());
  assert.equal(cards[0].conceptKey, '');
  assert.deepEqual(matchNotebook(cards, [transpose, step(past)], 'learned'), []);
  assert.deepEqual(normalizeNotebook({ ...profile, notebook: [] }, model), []);
  assert.deepEqual(normalizeNotebook({}, model), []);
  assert.deepEqual(notebook(...cards), cards);
});

test('only knowledge points can be bound and corrupt state cannot activate a global bug', () => {
  const cards = notebook(null, { note: ' ' },
    make(nodes.find(n => n.node_kind === 'topic'), '', '这个是主题'),
    make({ key: 'unknown' }, '', '已删除的知识点'),
    make(eq, ['移项'], '无效操作', { cardId: 'same' }),
    make(eq, '', '无效状态', { cardId: 'same', status: 'toString' }),
    make(eq, '移项', '已关闭', { enabled: false }));
  assert.equal(cards.length, 5);
  assert.equal(new Set(ids(cards)).size, cards.length);
  assert.equal(cards[0].conceptKey, '');
  assert.equal(cards[1].conceptKey, '');
  assert.deepEqual(matchNotebook(cards, [transpose], 'learned'), []);
  assert.deepEqual(notebook(...cards), cards);
});

test('a knowledge point may have several independent cards, including for different operations in one turn', () => {
  const cards = notebook(
    make(eq, '移项', '忘记变号', { cardId: 'move' }),
    make(eq, '系数化为 1', '把系数当作加数', { cardId: 'coefficient' }),
    make(eq, '去分母', '漏乘常数', { cardId: 'denominator' }),
    make(eq, '', '方程的解含义不清楚', { cardId: 'all' }));
  const active = (...steps) => ids(matchNotebook(cards, steps, 'learned'));
  assert.deepEqual(active(transpose), ['move', 'all']);
  assert.deepEqual(active(step(eq, '系数化为一')), ['coefficient', 'all']);
  assert.deepEqual(active(step(eq)), ['all']);
  assert.deepEqual(active(transpose, step(eq, '去分母', '移项')), ['move', 'denominator', 'all']);
  assert.deepEqual(active(step(eq, '不需要移项')), ['all']);
  assert.deepEqual(active(step(past, '移项')), []);
  for (const gate of ['partial', 'out_of_scope', 'social', 'ambiguous', 'followup', undefined]) {
    assert.deepEqual(matchNotebook(cards, [transpose], gate), []);
  }
});

test('same point name in another stage, or same operation on another point, never triggers', () => {
  const cards = notebook(make(past, '一般过去时疑问句', 'did 后动词保留过去式'),
    make(travel, '求路程', '把速度除以时间'),
    make(point('加法', 'primary'), '进位加法', '忘记进位'),
    make(point('说明方法', 'primary'), '我的自定义步骤', '混淆术语'));
  const hit = (n, op) => matchNotebook(cards, [step(n, op)], 'learned');
  assert.deepEqual(hit(point('一般过去时', 'primary'), '一般过去时疑问句'), []);
  assert.deepEqual(hit(past, '用 did 构成疑问句'), [cards[0]]);
  assert.deepEqual(hit(travel, '计算路程'), [cards[1]]);
  assert.deepEqual(hit(travel, '求速度'), []);
  assert.deepEqual(hit(point('加法', 'primary'), '不进位加法'), []);
  assert.deepEqual(hit(point('说明方法', 'primary'), '我的自定义步骤'), [cards[3]]);
  assert.ok(operationOptions(eq).includes('去分母'));
  assert.ok(operationOptions(travel).includes('求速度'));
  assert.deepEqual(operationOptions(undefined), []);
});

test('repair and retest operate on selected cards only and do not mutate the initial profile', () => {
  const cards = notebook(make(eq, '移项', '移项忘记变号'), make(eq, '去分母', '漏乘整数'));
  const q = '解方程 x − 3 = 5。';
  const repaired = updateCards(cards, [cards[0].cardId], 'repaired', q);
  assert.equal(cards[0].status, 'buggy');
  assert.equal(repaired[1].status, 'buggy');
  assert.deepEqual(matchNotebook(repaired, [transpose], 'learned'), []);
  assert.deepEqual(matchNotebook(repaired, [step(eq, '去分母')], 'learned'), [cards[1]]);
  const retest = (question, gate = 'learned', target = transpose) => retestCards(repaired, [target], gate, question);
  assert.deepEqual(retest('解方程ｘ-３＝５？'), []);
  assert.deepEqual(retest(''), []);
  assert.deepEqual(retest('解方程 x − 4 = 6', 'ambiguous'), []);
  assert.deepEqual(retest('解方程 2x = 8', 'learned', step(eq, '系数化为1')), []);
  const passed = retest('解方程 x − 4 = 6');
  assert.deepEqual(passed, [repaired[0]]);
  const solid = updateCards(repaired, ids(passed), 'solid');
  assert.deepEqual(matchNotebook(solid, [transpose], 'learned'), []);
  assert.deepEqual(retestCards(solid, [transpose], 'learned', 'x + 8 = 10'), []);
  const failed = updateCards(repaired, ids(passed), 'buggy');
  assert.deepEqual(ids(matchNotebook(failed, [transpose], 'learned')), [cards[0].cardId]);
  const manual = updateCards(cards, [cards[0].cardId], 'repaired');
  assert.deepEqual(retestCards(manual, [transpose], 'learned', q), [manual[0]]);
  assert.deepEqual(updateCards(cards, ids(cards), 'invalid'), cards);
  assert.deepEqual(notebook(...repaired), repaired);
});

test('only active statuses participate in the two systems and repaired is distinct from solid', () => {
  const cards = notebook(...Object.keys(CARD_STATUS).map(status => make(eq, '移项', '测试笔记', { status })));
  const active = matchNotebook(cards, [transpose], 'learned');
  assert.deepEqual(active.map(c => c.status).sort(), ['buggy', 'hazy', 'missing']);
  const waiting = retestCards(cards, [transpose], 'learned', 'x+1=2');
  assert.deepEqual(waiting.map(c => c.status), ['repaired']);
  assert.deepEqual(retestCards(waiting.map(c => ({ ...c, enabled: false })), [transpose], 'learned', 'x+1=2'), []);
});
