import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { gunzipSync } from 'node:zlib';
import { createModel } from '../web/model.mjs';
import { buildAdjacency } from '../web/student-engine.mjs';
import { createRoster } from '../web/student-world-engine.mjs';
import { normalizeNotebook, updateCards, operationOptions } from '../web/student-notebook.mjs';
import { previewWorldTask } from '../web/student-world.mjs';
import { worldTask, readWorldPractice } from '../web/student-world-notebook.mjs';
import { createInitialNotebook, worldMatches } from '../scripts/run-closed-loop-world.mjs';
import { catalog } from '../web/student-curriculum.mjs';
import { coursePlacements } from '../web/student-demo.mjs';

const read = async path => JSON.parse(await readFile(new URL('../' + path, import.meta.url), 'utf8'));
const model = createModel(await read('dist/data/graph.json'));
const adj = buildAdjacency(model);
const books = catalog(await read('dist/data/resources/mathematics/junior.json'), model,
  {subject:'mathematics', stage:'junior'});
const materials = new Map([['junior', { books, placements:coursePlacements(books) }]]);
const task = worldTask('lecture', 2);
const preview = (profile, item = task) => previewWorldTask({ model, adj, profile, grade:'grade7', materials, task:item });

test('practice links resolve only a local profile and a fixed StudentWorld task', () => {
  const hash = '#world=lecture&stage=2&profile=custom-2026-foo';
  assert.deepEqual(readWorldPractice(hash), { profileKey:'custom-2026-foo', ...task });
  assert.equal(readWorldPractice(hash + '&round=retest').question, worldTask('lecture', 2, 'retest').question);
  assert.equal(readWorldPractice(hash.replace('stage=2', 'stage=6')).question,
    worldTask('lecture', 6).question.split('\n').join(' '));
  for (const value of [null, '', '#', hash + '&question=forged', hash + '&stage=4', hash + '&round=bad',
      hash.replace('lecture', '__proto__'), hash.replace('2&', '7&'), hash.replace('custom-', 'preset-'),
      hash.replace('foo', '%3Cscript%3E')]) assert.equal(readWorldPractice(value), null);
});

test('all 18 stage selections, graph identifiers and practice stems agree with the immutable replay', async () => {
  const bundle = JSON.parse(gunzipSync(await readFile(new URL('../web/assets/student-world-closed-loop.json.gz', import.meta.url))).toString('utf8'));
  for (const [world, { students }] of Object.entries(bundle.worlds)) {
    for (const record of students[0].stages) {
      const main = worldTask(world, record.stage);
      const retry = worldTask(world, record.stage, 'retest');
      assert.equal(main.key, record.conceptKey);
      assert.equal(main.id, record.id);
      assert.equal(main.question, record.stem);
      assert.notEqual(retry.question, main.question);
      const ops = operationOptions(model.byKey.get(main.key));
      for (const op of [...main.operations, ...retry.operations]) assert.ok(ops.includes(op), op);
      for (const student of students) {
        const actual = student.stages[record.stage - 1].followup?.retest?.stem;
        if (actual) assert.equal(retry.question, actual);
      }
    }
  }
});

test('custom practice uses the simulator course and only the relevant card without mutating either', () => {
  const profile = { curKey: task.key, notebook:[
    { cardId:'move', conceptKey:task.key, operation:'移项', note:'忘记变号' },
    { cardId:'check', conceptKey:task.key, operation:'代入检验', note:'检验时只看等式左边' },
    { cardId:'different', conceptKey:worldTask('lecture', 3).key, operation:'移项', note:'仅限方程组' },
  ]};
  const before = structuredClone(profile);
  const view = preview(profile);
  assert.equal(view.progress, task.name);
  assert.equal(view.scope.status, 'learned');
  assert.deepEqual(view.active.map(c => c.cardId), ['move']);
  assert.deepEqual(preview({...profile, selection:{remove:['mathematics']}}).active, []);
  assert.deepEqual(preview({curKey:task.key, defaultBug:'旧误解未绑定'}).active, []);
  const younger = preview({ ...profile, curKey:worldTask('lecture', 1).key });
  assert.notEqual(younger.scope.status, 'learned');
  assert.deepEqual(younger.active, []);
  const repaired = { ...profile, notebook:updateCards(view.cards, ['move'], 'repaired', task.question) };
  assert.deepEqual(preview(repaired).active, []);
  assert.deepEqual(preview(repaired).retest, []);
  assert.deepEqual(preview(repaired, worldTask('lecture', 2, 'retest')).retest.map(c => c.cardId), ['move']);
  assert.deepEqual(profile, before);
});

test('the offline classroom generator uses the same notebook shape and activation rules as personal practice', () => {
  for (const student of createRoster()) {
    const cards = createInitialNotebook(student);
    assert.ok(cards.every(c => model.byKey.get(c.conceptKey)?.node_kind === 'knowledge_point'));
    assert.deepEqual(normalizeNotebook({notebook:cards}, model), cards);
    assert.deepEqual(worldMatches(cards, task.id, 'out_of_scope'), []);
    const personal = preview({ curKey:task.key, notebook:cards });
    assert.deepEqual(worldMatches(cards, task.id, 'learned'), personal.active);
    if (student.tier === 'low') assert.ok(personal.active.some(c => c.operation === '移项'));
  }
});
