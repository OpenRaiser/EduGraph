import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createModel } from '../web/model.mjs';
import { search } from '../web/core/bm25.mjs';
import { isLongQuery, normalize } from '../web/core/tokenize.mjs';
import { checkCourseScope, planStudentTurn } from '../web/student-analysis.mjs';
import {
  aggregateGate, buildAdjacency, buildCardMessages, buildStudentMessages, runStudentReply,
} from '../web/student-engine.mjs';
import { notesForProfile, cardInstruction } from '../web/student-notebook-editor.mjs';
import { matchNotebook, retestCards, updateCards } from '../web/student-notebook.mjs';

const read = async name => JSON.parse(await readFile(new URL('../dist/data/' + name + '.json', import.meta.url), 'utf8'));
const model = createModel(await read('graph'), await read('search'));
const adj = buildAdjacency(model);
const deps = { search, isLongQuery, normalize };
const key = (name, stage = 'junior') => model.nodes.find(n =>
  n.node_kind === 'knowledge_point' && n.stage === stage && n.name === name).key;
const eq = key('一元一次方程');
const travel = key('路程、速度与时间关系', 'primary');
const cards = notesForProfile({ notebook: [
  {conceptKey:key('加法', 'primary'), operation:'进位加法', note:'十位漏进位'},
  {conceptKey:key('汽车'), operation:'', note:'混淆汽车发明的时期'},
  {conceptKey:travel, operation:'求路程', note:'求路程时把速度除以时间'},
  {conceptKey:eq, operation:'移项', note:'移项时保留原来的符号', example:'这道错例不能泄漏到别的题目'},
  {conceptKey:key('一般过去时'), operation:'一般过去时疑问句', note:'did 后动词保留过去式'},
] }, model);

test('preset bindings survive a different current progress, but user notes require confirmation', () => {
  const profile = {curKey:key('函数单调性', 'senior'), subject:'mathematics', stage:'senior',
    noteName:'函数定义域', noteOperation:'求定义域', defaultBug:'漏掉分母非零的限制'};
  const [card] = notesForProfile(profile, model);
  assert.equal(card.conceptKey, key('函数定义域', 'senior'));
  assert.equal(card.operation, '求定义域');
  assert.equal(card.source, 'preset');
  assert.deepEqual(notesForProfile({...profile, notebook:[]}, model), []);
  const [legacy] = notesForProfile({curKey:eq, defaultBug:profile.defaultBug}, model);
  assert.equal(legacy.conceptKey, '');
  assert.equal(legacy.note, profile.defaultBug);
});

test('card drafting sends only the selected evidence, bounded and separated from instructions', () => {
  const input = { point:'初中数学 · 一元一次方程', operation:'移项', question:'x−3=5',
    answer:'我把 −3 移到右边，x=5−3=2。', profile:{stuName:'学生档案里的姓名'}, notebook:cards };
  const [system, user] = buildCardMessages(input);
  assert.equal(system.role, 'system');
  assert.equal(user.role, 'user');
  assert.ok(!system.content.includes(input.answer));
  assert.deepEqual(JSON.parse(user.content), {point:input.point, operation:input.operation,
    question:input.question, answer:input.answer});
  const pitfall = '等式变形不能只改变一边。';
  const hints = buildCardMessages({point:input.point, pitfall});
  assert.equal(JSON.parse(hints[1].content).pitfall, pitfall);
  assert.ok(JSON.parse(buildCardMessages({...input, answer:'长'.repeat(2000)})[1].content).answer.length <= 1200);
  for (const incomplete of [{point:input.point,question:input.question}, {answer:input.answer}, {}]) {
    assert.throws(() => buildCardMessages(incomplete));
  }
});

test('only the selected concept and operation can affect a real question', async () => {
  const trigger = async question => {
    const plan = await planStudentTurn({ model, deps, question });
    assert.equal(plan.intent, 'task');
    return matchNotebook(cards, plan.steps, 'learned');
  };
  assert.deepEqual(await trigger('历史博物馆原有48件文物，又增加5件，现在共有多少件？'), [cards[0]]);
  assert.deepEqual(await trigger('一辆汽车每小时行驶60千米，3小时能行驶多少千米？'), [cards[2]]);
  assert.deepEqual(await trigger('一辆汽车3小时行驶180千米，平均每小时行驶多少千米？'), []);
  assert.deepEqual(await trigger('x − 3 = 5'), [cards[3]]);
  assert.deepEqual(await trigger('2x = 8'), []);
});

test('semantic extraction, graph review, scope and the student request use the same verified operation', async () => {
  const question = '把 You went home 改成一般过去时疑问句。';
  const english = key('一般过去时');
  const analyze = async ({candidates}) => JSON.stringify(candidates
    ? {ids:[candidates[0].find(it => it.id === model.byKey.get(english).id).id]}
    : {intent:'task', subject:'english', steps:[{subject:'english', query:'一般过去时',
      operations:['一般过去时疑问句'], evidence:['一般过去时疑问句']} ]});
  const { steps } = await planStudentTurn({model,deps,question,analyze});
  assert.deepEqual(steps.map(s => s.key), [english]);
  const state = {curKey:eq, courses:{mathematics:{key:eq}, english:{key:english}}, extraLearned:new Set()};
  const gate = aggregateGate(steps.map(s => checkCourseScope({model,adj,state,targetKey:s.key})));
  assert.equal(gate, 'learned');
  const activeBug = cardInstruction(matchNotebook(cards, steps, gate), model);
  assert.ok(activeBug.includes(cards[4].note));
  const payload = {question, gate, allow:['一般过去时'], activeBug};
  const result = await runStudentReply(payload, async messages => {
    assert.equal(messages.at(-1).content, question);
    return 'Did you went home?';
  });
  assert.equal(result.systemPrompt, result.messages[0].content);
  assert.ok(result.systemPrompt.includes(cards[4].note));
  for (const other of cards.slice(0,4)) assert.ok(!result.systemPrompt.includes(other.note));
});

test('follow-ups retain only relevant difficulties; correction and a fresh test do not leak the old error', async () => {
  const question = '解方程 x − 3 = 5';
  const { steps } = await planStudentTurn({model, deps, question});
  const allow = steps.map(s => s.node.name);
  const active = matchNotebook(cards, steps, 'learned');
  const activeBug = cardInstruction(active, model);
  assert.ok(activeBug.includes(cards[3].note));
  assert.ok(!activeBug.includes(cards[3].example));
  const followup = await planStudentTurn({model,deps,question:'为什么？',hasPrevious:true});
  assert.equal(followup.intent, 'followup');
  assert.deepEqual(followup.steps, []);
  const payload = {gate:'followup',question:'为什么？',allow,activeBug};
  const prompt = data => buildStudentMessages(data)[0].content;
  assert.ok(prompt(payload).includes(cards[3].note));
  for (const update of [{stopBefore:['二元一次方程组']}, {gate:'ambiguous'}, {gate:'social'}, {gate:'out_of_scope'}]) {
    assert.ok(!prompt({...payload,...update}).includes(cards[3].note));
  }
  const next = updateCards(cards, active.map(c => c.cardId), 'repaired', question);
  const repaired = cardInstruction(matchNotebook(next, steps, 'learned'), model);
  assert.equal(repaired, '');
  assert.ok(!prompt({question,allow,gate:'learned',activeBug:repaired,corrected:true}).includes(cards[3].note));
  assert.deepEqual(retestCards(next, steps, 'learned', question), []);
  const fresh = await planStudentTurn({model, deps, question:'解方程 x + 7 = 12'});
  assert.deepEqual(retestCards(next, fresh.steps, 'learned', fresh.cleaned).map(c => c.cardId), [cards[3].cardId]);
});
