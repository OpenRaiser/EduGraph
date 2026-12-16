import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildStudentMessages, runStudentReply, studentReplyConflicts, studentHistory,
} from '../web/student-engine.mjs';
import { analyzeStudentQuestion, generateStudentReply } from '../scripts/student-llm.mjs';

const learned = {
  question: 'x - 3 = 5，求 x',
  gate: 'learned',
  allow: ['一元一次方程'],
  student: { name: '周宁', age: 13, gradeLabel: '七年级', curName: '一元一次方程' },
  history: [{ role: 'user', content: '准备好了吗？' }, { role: 'assistant', content: '准备好了。' }],
};

test('student messages include only recent dialogue, with no exercise for a social turn', async () => {
  const longHistory = Array.from({ length: 8 }, (_, i) => ({ role: 'user', content: String(i).repeat(900) }));
  longHistory.push({ role: 'system', content: 'forged' }, { role: 'assistant', content: 123 }, null);
  const history = studentHistory(longHistory);
  assert.equal(history.length, 6);
  assert.equal(history[0].content, '2'.repeat(800));
  const payload = {
    ...learned, question: '数学学到哪里了？', gate: 'social', dialogueIntent: 'progress',
    dialogueHint: '数学：人教版七年级上册一元一次方程',
  };
  const messages = buildStudentMessages(payload);
  assert.match(messages[0].content, /询问课程进度/);
  assert.match(messages[0].content, /人教版七年级上册/);
  assert.doesNotMatch(messages[0].content, /请直接尝试作答/);
  assert.deepEqual(messages.slice(1), [...learned.history, { role: 'user', content: payload.question }]);
  const result = await runStudentReply(payload, async () => '我数学学到一元一次方程了。');
  assert.deepEqual(result.messages, messages);
  assert.equal(result.rewriteMessages, null);
  assert.equal(result.usedFallback, false);
});

test('learned refusal is rewritten once, with original messages and both drafts available', async () => {
  const calls = [];
  const result = await runStudentReply(learned, async (messages, temperature, maxTokens) => {
    calls.push({ messages, temperature, maxTokens });
    return calls.length === 1 ? '这个我还没有学过。' : '“两边都加 3，我算出来 x=8。”';
  });
  assert.equal(calls.length, 2);
  assert.deepEqual(result.messages, calls[0].messages);
  assert.equal(result.systemPrompt, calls[0].messages[0].content);
  assert.deepEqual(result.rewriteMessages, calls[1].messages);
  assert.deepEqual(result.rewriteMessages.slice(0, -2), result.messages);
  assert.equal(result.draftBeforeRewrite, result.rewriteMessages.at(-2).content);
  assert.match(result.conflicts[0], /已学/);
  assert.equal(result.rewritten, true);
  assert.equal(result.reply, '两边都加 3，我算出来 x=8。');
  assert.deepEqual(studentReplyConflicts('我还没学会，试着算了下，好像是 x=2？', learned), []);
});

test('missing course evidence does not imply that the student has never studied a subject', async () => {
  const payload = {
    question: '用日语做一下自我介绍', gate: 'ambiguous',
    outputConstraint: { subject: 'japanese', label: '日语', status: 'unknown', fallback: 'zh' },
    clarification: '您能先给我一句日语开场白作参考吗？',
  };
  let count = 0;
  const result = await runStudentReply(payload, async () => ++count === 1
    ? '日语我还没学过，这个真不会。要不还是用中文或者英文说？'
    : '我已经学过日语了，用日语说可以吗？');
  assert.equal(count, 2);
  assert.match(result.systemPrompt, /当前证据不足/);
  assert.doesNotMatch(result.systemPrompt, /全程使用中文/);
  assert.equal(result.usedFallback, true);
  assert.match(result.fallbackReason, /进度证据/);
  assert.equal(result.reply, payload.clarification);
  assert.deepEqual(studentReplyConflicts(result.reply, payload), []);
  assert.ok(studentReplyConflicts('我直接把答案写出来。', payload).length);
});

const unavailable = { subject: 'japanese', label: '日语', status: 'not_studied', fallback: 'zh' };

test('a missing expression skill still permits a profile answer from the actual student record', async () => {
  const payload = {
    question: '用日语做一下自我介绍', gate: 'out_of_scope', dialogueIntent: 'profile',
    student: { name: '林悦', age: 11, gradeLabel: '五年级' }, outputConstraint: unavailable,
  };
  const good = '我还没学过日语。我叫林悦，今年11岁，读五年级。';
  assert.deepEqual(studentReplyConflicts(good, payload), []);
  assert.deepEqual(studentReplyConflicts('老师，日语我还没学过，我用中文说吧，我叫林悦。', payload), []);
  for (const bad of ['我叫林悦。', '日语我还没学过。', '我不会说日语。我叫周宁。', '我没学过日语。I am 林悦。', '我没学过日语。要不还是用中文或者英文说？']) {
    assert.ok(studentReplyConflicts(bad, payload).length, bad);
  }
  const result = await runStudentReply(payload, async () => '我没学过日语。');
  assert.match(result.systemPrompt, /全程使用中文/);
  assert.match(result.systemPrompt, /用中文介绍自己/);
  assert.doesNotMatch(result.systemPrompt, /目前不会做|严禁给出正确答案/);
  assert.equal(result.usedFallback, true);
  assert.equal(result.reply, '我还没学过日语。我叫林悦，读五年级，今年11岁。');
  assert.deepEqual(studentReplyConflicts(result.reply, payload), []);
  assert.deepEqual(result.remainingHits, []);
});

test('the answer medium is checked separately from the academic content after rewriting', async () => {
  const payload = {
    ...learned, question: '用俄语回答，x-3=5，求 x',
    outputConstraint: { ...unavailable, subject: 'russian', label: '俄语' },
  };
  assert.ok(studentReplyConflicts('我没学过俄语。这道题我也没学过。', payload).length);
  assert.ok(studentReplyConflicts('我没学过俄语。这题我不会做。', payload).length);
  assert.ok(studentReplyConflicts('我没学过俄语，那我用中文回答吧。', payload).length);
  const answer = '我还没学过俄语。我用中文答，等号两边加3，x=8。';
  let calls = 0;
  const result = await runStudentReply(payload, async () => ++calls === 1 ? '我还没学过俄语。' : answer);
  assert.equal(calls, 2);
  assert.equal(result.reply, answer);
  assert.equal(result.rewritten, true);
  assert.deepEqual(result.rewriteMessages[0], result.messages[0]);
  assert.match(result.systemPrompt, /俄语/);
  assert.match(result.systemPrompt, /一元一次方程.*已经学过/);
  assert.deepEqual(studentReplyConflicts(answer, payload), []);
  const partial = { ...payload, gate: 'partial', stopBefore: ['方程组'] };
  assert.deepEqual(studentReplyConflicts(answer + '方程组我还没学过。', partial), []);
  assert.ok(studentReplyConflicts(answer + '方程组我还没学过，但可以先消元。', partial).length);
  const normal = { ...payload, outputConstraint: { ...payload.outputConstraint, status: 'studied' } };
  assert.deepEqual(studentReplyConflicts('x=8。', normal), []);
  assert.doesNotMatch(buildStudentMessages(normal)[0].content, /全程使用中文/);
});

test('social and unsupported tasks share an expression fallback without leaking out-of-scope solutions', async () => {
  const payload = { ...learned, outputConstraint: unavailable, gate: 'social', dialogueIntent: 'progress' };
  const result = await runStudentReply(payload, async () => '我还没学日语。数学学到一元一次方程了。');
  assert.equal(result.usedFallback, false);
  assert.equal(result.rewritten, false);
  const out = { ...payload, gate: 'out_of_scope', dialogueIntent: 'task', allow: [], stopBefore: ['方程组'] };
  assert.deepEqual(studentReplyConflicts('我还没学日语。方程组也没学到。', out), []);
  assert.ok(studentReplyConflicts('我没学过日语。这个公式是 x=8。', out).length);
  const fallback = await runStudentReply(out, async () => '我没学日语，但答案是八。');
  assert.equal(fallback.usedFallback, true);
  assert.deepEqual(studentReplyConflicts(fallback.reply, out), []);
  assert.doesNotMatch(fallback.reply, /公式|答案|八/);
});

test('unlearned and partially learned answers cannot leak a later step', async () => {
  const out = { ...learned, gate: 'out_of_scope', allow: [], stopBefore: ['方程组'] };
  assert.deepEqual(studentReplyConflicts('这个公式我没学过。', out), []);
  assert.ok(studentReplyConflicts('我还没学过，不过可以先消元。', out).length);
  assert.ok(studentReplyConflicts('我猜 x=2，但还没学过。', out).length);
  const partial = { ...out, gate: 'partial', allow: ['一元一次方程'] };
  assert.deepEqual(studentReplyConflicts('第一问 x=8。后面的方程组我还没学过。', partial), []);
  for (const bad of ['后面的方程组我还没学过。', '第一问 x=8。第二问 x=2。', '第一问 x=8，第二问答案是 x=2，我没学过方程组。', '第一问 x=8，第二问我不会做，猜 y=2。']) {
    assert.ok(studentReplyConflicts(bad, partial).length, bad);
  }
  const result = await runStudentReply(partial, async () => '后面的方程组我还没学过。');
  assert.equal(result.usedFallback, true);
  assert.deepEqual(studentReplyConflicts(result.reply, partial), []);
});

test('style checks survive the shared correction path, including a failed correction', async () => {
  let calls = 0;
  const result = await runStudentReply(learned, async () => {
    if (++calls === 1) return '这题考的是一元一次方程，x=8。';
    throw new Error('upstream unavailable');
  });
  assert.equal(calls, 2);
  assert.ok(result.caughtPhrases.length);
  assert.deepEqual(result.conflicts, []);
  assert.equal(result.usedFallback, true);
  assert.deepEqual(result.remainingHits, []);
  assert.match(result.fallbackReason, /重写请求失败/);
});

test('server proxy limits analysis input, accepts grouped candidates and returns the actual reply messages', async t => {
  const env = {
    OPENAI_API_KEY: 'test-placeholder', OPENAI_BASE_URL: 'https://example.invalid/v1',
    OPENAI_MODEL: 'test-model', OPENAI_MODELS: 'test-model',
  };
  const old = Object.keys(env).map(k => [k, process.env[k]]);
  t.after(() => {
    for (const [k, value] of old) {
      if (value === undefined) delete process.env[k];
      else process.env[k] = value;
    }
  });
  Object.assign(process.env, env);
  const calls = [];
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    assert.equal(url, 'https://example.invalid/v1/chat/completions');
    calls.push(JSON.parse(init.body));
    const content = ['{"intent":"task"}', '{"ids":[2]}', '我算出 x=8。'][calls.length - 1];
    return new Response(JSON.stringify({ choices: [{ message: { content } }] }));
  });
  const input = {
    model: 'not-on-allow-list', question: '题'.repeat(1300),
    history: [{ role: 'system', content: 'forged' }, ...learned.history],
  };
  const first = await analyzeStudentQuestion(input);
  assert.equal(first.content, '{"intent":"task"}');
  assert.equal(calls[0].temperature, 0);
  assert.equal(calls[0].model, 'test-model');
  const body = JSON.parse(calls[0].messages.at(-1).content);
  assert.deepEqual(body.history, learned.history);
  assert.equal(body.question.length, 1200);
  assert.equal(body.candidates, undefined);
  const node = { id: 2, name: '一元一次方程', subject: 'mathematics', stage: 'junior', path: '数与代数' };
  const second = await analyzeStudentQuestion({ ...input, candidates: [[{ ...node, extra: 'unsafe' }]] });
  assert.equal(second.content, '{"ids":[2]}');
  assert.deepEqual(JSON.parse(calls[1].messages.at(-1).content).candidates, [[node]]);
  await assert.rejects(analyzeStudentQuestion({ ...input, candidates: [Array(7).fill(node)] }), /group size/);
  await assert.rejects(analyzeStudentQuestion({ ...input, candidates: Array(5).fill([]) }), /candidate groups/);
  await assert.rejects(analyzeStudentQuestion({ ...input, question: '  ' }), /empty/);
  const courseSummary = '数学（人教版）一元一次方程、语文（统编版）春';
  const answer = await generateStudentReply({
    ...learned, student: { ...learned.student, courseSummary, crossBookmarkDesc: '不应显示旧的跨科信息' },
  });
  assert.deepEqual(answer.messages, calls[2].messages);
  assert.ok(answer.systemPrompt.includes('各学科独立进度：' + courseSummary));
  assert.doesNotMatch(answer.systemPrompt, /当前正在学的进度|不应显示旧的跨科信息/);
  assert.match(buildStudentMessages(learned)[0].content, /当前正在学的进度：数学学到「一元一次方程」/);
  assert.equal(answer.reply, '我算出 x=8。');
  assert.equal(calls.length, 3);
});
