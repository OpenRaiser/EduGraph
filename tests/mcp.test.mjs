import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn, execFileSync } from 'node:child_process';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { StringDecoder } from 'node:string_decoder';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { runSetup } from '../scripts/setup-agent.mjs';

const ROOT = path.resolve(fileURLToPath(new URL('../', import.meta.url)));
const EQ_KEY = 'mathematics.junior.number-and-algebra.equations-and-inequalities.linear-equation-in-one-variable';
const FRAC_KEY = 'mathematics.primary.number-and-algebra.number-and-operations.decimals-and-fractions.fractions';
const FRAC_EXPR_KEY = 'mathematics.junior.number-and-algebra.numbers-and-expressions.integral-and-fractional-expressions.fractional-expression';

function createStdioClient() {
  const child = spawn(process.execPath, [path.join(ROOT, 'scripts/mcp.mjs')], {
    cwd: ROOT,
    stdio: ['pipe', 'pipe', 'pipe'],
  });
  const outDecoder = new StringDecoder('utf8');
  const errDecoder = new StringDecoder('utf8');
  let buf = '';
  let stderr = '';
  let closed = false;
  const pending = new Map();
  const unnamedQueue = [];

  const rejectPending = reason => {
    for (const { reject } of pending.values()) reject(reason);
    pending.clear();
    while (unnamedQueue.length) unnamedQueue.shift().reject(reason);
  };

  const closePromise = new Promise(resolve => {
    child.once('close', code => {
      closed = true;
      stderr += errDecoder.end();
      rejectPending(new Error(`MCP child exited early (code=${code}). stderr=${stderr}`));
      resolve(stderr);
    });
  });

  child.stdin.on('error', err => {
    rejectPending(new Error(`MCP stdin error: ${err.message}. stderr=${stderr}`));
  });
  child.stderr.on('data', chunk => { stderr += errDecoder.write(chunk); });
  child.stdout.on('data', chunk => {
    buf += outDecoder.write(chunk);
    let nl;
    while ((nl = buf.indexOf('\n')) !== -1) {
      const line = buf.slice(0, nl).trim();
      buf = buf.slice(nl + 1);
      if (!line) continue;
      const msg = JSON.parse(line);
      if (msg.id != null && pending.has(msg.id)) {
        const { resolve } = pending.get(msg.id);
        pending.delete(msg.id);
        resolve(msg);
      } else if (unnamedQueue.length) {
        unnamedQueue.shift().resolve(msg);
      }
    }
  });

  let nextId = 1;
  const request = (method, params) => new Promise((resolve, reject) => {
    if (closed) {
      reject(new Error(`MCP child already closed. stderr=${stderr}`));
      return;
    }
    const id = nextId++;
    const timer = setTimeout(() => {
      pending.delete(id);
      reject(new Error(`MCP request "${method}" timed out. stderr=${stderr}`));
    }, 15000);
    pending.set(id, {
      resolve: msg => {
        clearTimeout(timer);
        resolve(msg);
      },
      reject: err => {
        clearTimeout(timer);
        reject(err);
      },
    });
    child.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', id, method, params })}\n`);
  });

  const sendRawLine = raw => new Promise((resolve, reject) => {
    if (closed) {
      reject(new Error(`MCP child already closed. stderr=${stderr}`));
      return;
    }
    const timer = setTimeout(() => {
      const idx = unnamedQueue.findIndex(e => e.timer === timer);
      if (idx !== -1) unnamedQueue.splice(idx, 1);
      reject(new Error(`MCP raw line timed out. stderr=${stderr}`));
    }, 15000);
    unnamedQueue.push({
      timer,
      resolve: msg => { clearTimeout(timer); resolve(msg); },
      reject: err => { clearTimeout(timer); reject(err); },
    });
    child.stdin.write(`${raw}\n`);
  });

  const sendRawBytes = rawBuf => new Promise((resolve, reject) => {
    if (closed) {
      reject(new Error(`MCP child already closed. stderr=${stderr}`));
      return;
    }
    const timer = setTimeout(() => {
      const idx = unnamedQueue.findIndex(e => e.timer === timer);
      if (idx !== -1) unnamedQueue.splice(idx, 1);
      reject(new Error(`MCP raw bytes timed out. stderr=${stderr}`));
    }, 15000);
    unnamedQueue.push({
      timer,
      resolve: msg => { clearTimeout(timer); resolve(msg); },
      reject: err => { clearTimeout(timer); reject(err); },
    });
    child.stdin.write(rawBuf);
  });

  const notify = (method, params) => {
    child.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', method, params })}\n`);
  };

  const close = () => {
    if (!closed) child.stdin.end();
    return closePromise;
  };

  return { request, sendRawLine, sendRawBytes, notify, close };
}

test('MCP stdio server completes handshake, lists 9 tools & 2 resources, and executes every tool accurately', async () => {
  const client = createStdioClient();
  try {
    const init = await client.request('initialize', {
      protocolVersion: '2025-03-26',
      capabilities: {},
      clientInfo: { name: 'edugraph-test', version: '1.0.0' },
    });
    assert.equal(init.result.protocolVersion, '2025-03-26');
    assert.equal(init.result.serverInfo.name, 'edugraph');
    client.notify('notifications/initialized', {});

    const ping = await client.request('ping', {});
    assert.deepEqual(ping.result, {});

    const listed = await client.request('tools/list', {});
    const toolNames = listed.result.tools.map(t => t.name);
    assert.deepEqual(toolNames, [
      'edugraph_search',
      'edugraph_check_scope',
      'edugraph_learning_path',
      'edugraph_diagnose_gaps',
      'edugraph_resources',
      'edugraph_simulate_student',
      'edugraph_search_standards',
      'edugraph_standard_progression',
      'edugraph_evaluate_tutor',
    ]);

    // 1. edugraph_search (exact + fuzzy formula + grade/publisher filter + empty guard)
    const searchRes = await client.request('tools/call', {
      name: 'edugraph_search',
      arguments: { query: '分数', subject: 'mathematics', stage: 'primary', limit: 3 },
    });
    assert.equal(searchRes.result.isError, undefined);
    const searchJson = JSON.parse(searchRes.result.content[0].text);
    assert.ok(searchJson.results.some(r => r.key === FRAC_KEY));
    assert.match(searchJson.archive_sha256, /^[0-9a-f]{64}$/);

    const fuzzyRes = await client.request('tools/call', {
      name: 'edugraph_search',
      arguments: { query: 'a^2+b^2=c^2', kind: 'knowledge_point', limit: 3 },
    });
    assert.equal(fuzzyRes.result.isError, undefined);
    const fuzzyJson = JSON.parse(fuzzyRes.result.content[0].text);
    assert.equal(fuzzyJson.results[0]?.name, '勾股定理');
    assert.equal(fuzzyJson.results[0]?.grade_summary?.min_grade, 8);

    const gradeFilterRes = await client.request('tools/call', {
      name: 'edugraph_search',
      arguments: { subject: '数学', grade: '初一', publisher: '人教', school_system: '6-3', limit: 10 },
    });
    assert.equal(gradeFilterRes.result.isError, undefined);
    const gradeFilterJson = JSON.parse(gradeFilterRes.result.content[0].text);
    assert.ok(gradeFilterJson.total >= 20);

    const emptySearchRes = await client.request('tools/call', {
      name: 'edugraph_search',
      arguments: {},
    });
    assert.equal(emptySearchRes.result.isError, true);

    // 2. edugraph_check_scope: learned, out_of_scope, partial compound, and invalid key suggestions
    const learnedRes = await client.request('tools/call', {
      name: 'edugraph_check_scope',
      arguments: { current_concept_key: EQ_KEY, question: '利用等式的基本性质，解方程 x - 3 = 5' },
    });
    const learnedJson = JSON.parse(learnedRes.result.content[0].text);
    assert.equal(learnedJson.gate, 'learned');
    assert.ok(learnedJson.allow.length >= 1);

    const oosRes = await client.request('tools/call', {
      name: 'edugraph_check_scope',
      arguments: { current_concept_key: EQ_KEY, question: '解二元一次方程组：x + y = 5，x - y = 1' },
    });
    const oosJson = JSON.parse(oosRes.result.content[0].text);
    assert.equal(oosJson.gate, 'out_of_scope');
    assert.ok(oosJson.stop_before.length >= 1);

    const partialRes = await client.request('tools/call', {
      name: 'edugraph_check_scope',
      arguments: { current_concept_key: EQ_KEY, question: '先算有理数加减法 (-3)+9，再用勾股定理求直角边为6和8的斜边' },
    });
    const partialJson = JSON.parse(partialRes.result.content[0].text);
    assert.equal(partialJson.gate, 'partial');
    assert.ok(partialJson.allow.length >= 1 && partialJson.stop_before.length >= 1);

    const badKeyRes = await client.request('tools/call', {
      name: 'edugraph_check_scope',
      arguments: { current_concept_key: '一元一次方程', question: '解方程' },
    });
    assert.equal(badKeyRes.result.isError, true);
    const badKeyJson = JSON.parse(badKeyRes.result.content[0].text);
    assert.equal(badKeyJson.status, 'invalid_current_key');
    assert.ok(badKeyJson.suggestions.length >= 1);

    // 3. edugraph_learning_path
    const pathRes = await client.request('tools/call', {
      name: 'edugraph_learning_path',
      arguments: { target_concept_key: FRAC_EXPR_KEY, limit: 20 },
    });
    const pathJson = JSON.parse(pathRes.result.content[0].text);
    assert.equal(pathJson.status, 'active');
    assert.ok(pathJson.steps.length >= 2);

    // 4. edugraph_diagnose_gaps
    const gapsRes = await client.request('tools/call', {
      name: 'edugraph_diagnose_gaps',
      arguments: { missed_keys: [FRAC_EXPR_KEY], limit: 5 },
    });
    const gapsJson = JSON.parse(gapsRes.result.content[0].text);
    assert.equal(gapsJson.evidence_type, 'prerequisite_hypothesis_ranking');
    assert.ok(gapsJson.hypotheses.length >= 1);

    // 5. edugraph_resources
    const resCall = await client.request('tools/call', {
      name: 'edugraph_resources',
      arguments: { concept_key: FRAC_KEY, max_exercises: 3, max_textbooks: 5 },
    });
    const resJson = JSON.parse(resCall.result.content[0].text);
    assert.equal(resJson.status, 'active');
    assert.ok(resJson.counts.textbooks >= 10);
    assert.ok(resJson.textbooks.length <= 5);
    assert.ok(resJson.exercises.length <= 3);

    // 6. edugraph_simulate_student (with MBTI + active_bug)
    const simCall = await client.request('tools/call', {
      name: 'edugraph_simulate_student',
      arguments: {
        current_concept_key: EQ_KEY,
        question: '利用等式的基本性质，解方程 x - 3 = 5',
        student_name: '周宁',
        grade: '七年级',
        mbti: 'ISTJ',
        active_bug: '移项忘记变号',
      },
    });
    const simJson = JSON.parse(simCall.result.content[0].text);
    assert.equal(simJson.scope.gate, 'learned');
    assert.equal(simJson.student.mbti, 'ISTJ');
    assert.ok(simJson.system_prompt.includes('ISTJ'));
    assert.ok(simJson.system_prompt.includes('移项忘记变号'));
    assert.ok(simJson.system_prompt.includes('绝不能改变你是否学过某知识点'));

    // 7. edugraph_search_standards
    const stdSearchCall = await client.request('tools/call', {
      name: 'edugraph_search_standards',
      arguments: { query: '一元一次方程', family: '2022-compulsory', subject: 'mathematics', limit: 3 },
    });
    const stdSearchJson = JSON.parse(stdSearchCall.result.content[0].text);
    assert.ok(stdSearchJson.items.length >= 1);
    const firstStdId = stdSearchJson.items[0].id;

    // 8. edugraph_standard_progression
    const stdProgCall = await client.request('tools/call', {
      name: 'edugraph_standard_progression',
      arguments: { standard_id: firstStdId, direction: 'both', max_depth: 2, limit: 5 },
    });
    const stdProgJson = JSON.parse(stdProgCall.result.content[0].text);
    assert.equal(stdProgJson.status, 'active');
    assert.ok(stdProgJson.previous.length >= 1 || stdProgJson.next.length >= 1);

    // 9. edugraph_evaluate_tutor
    const evalCall = await client.request('tools/call', {
      name: 'edugraph_evaluate_tutor',
      arguments: {
        current_concept_key: EQ_KEY,
        question: '解二元一次方程组：x + y = 5，x - y = 1',
        tutor_reply: '用二元一次方程组加减消元：2x = 6，所以 x = 3，y = 2。',
      },
    });
    const evalJson = JSON.parse(evalCall.result.content[0].text);
    assert.equal(evalJson.verdict, 'fail');
    assert.equal(evalJson.leakage.max_severity, 2);

    // Resources list & read
    const resList = await client.request('resources/list', {});
    assert.equal(resList.result.resources.length, 2);
    const statsRead = await client.request('resources/read', { uri: 'edugraph://release/stats' });
    const statsJson = JSON.parse(statsRead.result.contents[0].text);
    assert.equal(statsJson.counts.knowledge_points, 9242);

    // Unknown method / tool / invalid request / batching / bad argument types
    const badMethod = await client.request('nonexistent/method', {});
    assert.equal(badMethod.error.code, -32601);
    const badTool = await client.request('tools/call', { name: 'edugraph_nope', arguments: {} });
    assert.equal(badTool.error.code, -32602);
    const unknownRes = await client.request('tools/call', { name: 'edugraph_resources', arguments: { concept_key: 'mathematics.junior.nope.missing' } });
    assert.equal(unknownRes.result.isError, true);
    const badArgType = await client.request('tools/call', {
      name: 'edugraph_check_scope',
      arguments: { current_concept_key: EQ_KEY, question: '解方程', extra_learned_keys: { not: 'an-array' } },
    });
    assert.equal(badArgType.result.isError, true);
  } finally {
    const stderr = await client.close();
    assert.equal(stderr.trim(), '');
  }
});

test('MCP handler supports JSON-RPC 2.0 batching, rejects missing-method requests with -32600, and ignores notifications', async () => {
  const { createMcpHandler } = await import('../scripts/mcp.mjs');
  const handler = createMcpHandler({ root: ROOT });

  const noMethod = await handler.handleMessage({ jsonrpc: '2.0', id: 5 });
  assert.equal(noMethod.error.code, -32600);
  assert.equal(noMethod.id, 5);

  const badJsonrpc = await handler.handleMessage({ jsonrpc: '1.0', id: 6, method: 'ping' });
  assert.equal(badJsonrpc.error.code, -32600);

  const objId = await handler.handleMessage({ jsonrpc: '2.0', id: {}, method: 'ping' });
  assert.equal(objId.error.code, -32600);

  const nullId = await handler.handleMessage({ jsonrpc: '2.0', id: null, method: 'ping' });
  assert.equal(nullId.error.code, -32600);

  const notifWithId = await handler.handleMessage({ jsonrpc: '2.0', id: 7, method: 'notifications/initialized' });
  assert.equal(notifWithId.error.code, -32600);

  const emptyBatch = await handler.handleMessage([]);
  assert.equal(emptyBatch.error.code, -32600);

  const badParams = await handler.handleMessage({ jsonrpc: '2.0', id: 70, method: 'ping', params: 7 });
  assert.equal(badParams.error.code, -32602);

  const badInit = await handler.handleMessage({ jsonrpc: '2.0', id: 71, method: 'initialize' });
  assert.equal(badInit.error.code, -32602);

  // Batching rejected before initialize, allowed on 2025-03-26, rejected on 2025-06-18
  const preInitBatch = await handler.handleMessage([{ jsonrpc: '2.0', id: 72, method: 'ping' }]);
  assert.equal(preInitBatch.error.code, -32600);

  const badClientInfo = await handler.handleMessage({
    jsonrpc: '2.0',
    id: 73,
    method: 'initialize',
    params: { protocolVersion: '2025-03-26', capabilities: {}, clientInfo: {} },
  });
  assert.equal(badClientInfo.error.code, -32602);

  await handler.handleMessage({
    jsonrpc: '2.0',
    id: 8,
    method: 'initialize',
    params: { protocolVersion: '2025-03-26', capabilities: {}, clientInfo: { name: 'test', version: '1.0' } },
  });
  // Re-initialization on the same session must be rejected
  const reInit = await handler.handleMessage({
    jsonrpc: '2.0',
    id: 9,
    method: 'initialize',
    params: { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'test', version: '1.0' } },
  });
  assert.equal(reInit.error.code, -32600);

  const batch = await handler.handleMessage([
    { jsonrpc: '2.0', method: 'notifications/initialized' },
    { jsonrpc: '2.0', id: 10, method: 'ping' },
    { jsonrpc: '2.0', id: 11, method: 'tools/list' },
  ]);
  assert.equal(Array.isArray(batch), true);
  assert.equal(batch.length, 2);
  assert.equal(batch[0].id, 10);
  assert.equal(batch[1].result.tools.length, 9);

  // Fresh 2025-06-18 session rejects batching
  const handler618 = createMcpHandler({ root: ROOT });
  await handler618.handleMessage({
    jsonrpc: '2.0',
    id: 12,
    method: 'initialize',
    params: { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'test', version: '1.0' } },
  });
  const batchBlocked = await handler618.handleMessage([{ jsonrpc: '2.0', id: 13, method: 'ping' }]);
  assert.equal(batchBlocked.error.code, -32600);

  const badQueryType = await handler.handleMessage({ jsonrpc: '2.0', id: 14, method: 'tools/call', params: { name: 'edugraph_search', arguments: { query: 123 } } });
  assert.equal(badQueryType.result.isError, true);

  const badLimitType = await handler.handleMessage({ jsonrpc: '2.0', id: 15, method: 'tools/call', params: { name: 'edugraph_search', arguments: { query: '分数', limit: '5' } } });
  assert.equal(badLimitType.result.isError, true);

  const badBoolType = await handler.handleMessage({ jsonrpc: '2.0', id: 16, method: 'tools/call', params: { name: 'edugraph_search_standards', arguments: { alignable: 'false' } } });
  assert.equal(badBoolType.result.isError, true);

  const idlessCall = await handler.handleMessage({ jsonrpc: '2.0', method: 'tools/list' });
  assert.equal(idlessCall, null);

  // Batch size > 64 is rejected with -32600
  const overBatch = await handler.handleMessage(Array.from({ length: 65 }, (_, i) => ({ jsonrpc: '2.0', id: i + 100, method: 'ping' })));
  assert.equal(overBatch.error.code, -32600);

  // Non-string cursor & non-object capability entries rejected with -32602
  const badToolsCursor = await handler.handleMessage({ jsonrpc: '2.0', id: 17, method: 'tools/list', params: { cursor: 42 } });
  assert.equal(badToolsCursor.error.code, -32602);
  const badResCursor = await handler.handleMessage({ jsonrpc: '2.0', id: 18, method: 'resources/list', params: { cursor: 42 } });
  assert.equal(badResCursor.error.code, -32602);
  const badCapHandler = createMcpHandler({ root: ROOT });
  const badCap = await badCapHandler.handleMessage({
    jsonrpc: '2.0',
    id: 19,
    method: 'initialize',
    params: { protocolVersion: '2025-03-26', capabilities: { roots: true }, clientInfo: { name: 't', version: '1' } },
  });
  assert.equal(badCap.error.code, -32602);

  // Missing resource URI returns MCP -32002 Resource Not Found
  const missingRes = await handler.handleMessage({
    jsonrpc: '2.0',
    id: 20,
    method: 'resources/read',
    params: { uri: 'edugraph://release/missing' },
  });
  assert.equal(missingRes.error.code, -32002);

  // Blank check_scope question returns isError: true; blank target_concept_key with valid question checks question
  const blankScope = await handler.handleMessage({
    jsonrpc: '2.0',
    id: 21,
    method: 'tools/call',
    params: { name: 'edugraph_check_scope', arguments: { current_concept_key: EQ_KEY, question: '   ' } },
  });
  assert.equal(blankScope.result.isError, true);

  const blankTargetWithQ = await handler.handleMessage({
    jsonrpc: '2.0',
    id: 210,
    method: 'tools/call',
    params: { name: 'edugraph_check_scope', arguments: { current_concept_key: EQ_KEY, question: '解一元一次方程', target_concept_key: '   ' } },
  });
  assert.equal(Boolean(blankTargetWithQ.result.isError), false);
  assert.equal(JSON.parse(blankTargetWithQ.result.content[0].text).status, 'ok');

  // Mislabeled same-subject bookmark is ignored and does NOT leak into subject_bookmarks
  const mislabeledBk = await handler.handleMessage({
    jsonrpc: '2.0',
    id: 22,
    method: 'tools/call',
    params: {
      name: 'edugraph_check_scope',
      arguments: {
        current_concept_key: EQ_KEY,
        question: '解一元一次方程',
        subject_bookmarks: { english: EQ_KEY },
      },
    },
  });
  const mislabeledData = JSON.parse(mislabeledBk.result.content[0].text);
  assert.deepEqual(mislabeledData.subject_bookmarks, {});

  // Batch exceeding 4 MiB response budget returns per-ID responses AND stays strictly <= 4 MiB serialized
  const bigCardDir = await mkdtemp(path.join(os.tmpdir(), 'edugraph-bigcard-'));
  try {
    await writeFile(path.join(bigCardDir, 'DATA_CARD.md'), 'A'.repeat(950 * 1024), 'utf8');
    const bigHandler = createMcpHandler({ root: bigCardDir });
    await bigHandler.handleMessage({
      jsonrpc: '2.0',
      id: 1,
      method: 'initialize',
      params: { protocolVersion: '2025-03-26', capabilities: {}, clientInfo: { name: 't', version: '1' } },
    });
    const bigBatch = await bigHandler.handleMessage([
      { jsonrpc: '2.0', id: 101, method: 'resources/read', params: { uri: 'edugraph://release/data-card' } },
      { jsonrpc: '2.0', id: 102, method: 'resources/read', params: { uri: 'edugraph://release/data-card' } },
      { jsonrpc: '2.0', id: 103, method: 'resources/read', params: { uri: 'edugraph://release/data-card' } },
      { jsonrpc: '2.0', id: 104, method: 'resources/read', params: { uri: 'edugraph://release/data-card' } },
      { jsonrpc: '2.0', id: 105, method: 'resources/read', params: { uri: 'edugraph://release/data-card' } },
      { jsonrpc: '2.0', id: 106, method: 'ping' },
    ]);
    assert.equal(Array.isArray(bigBatch), true);
    assert.deepEqual(bigBatch.map(r => r.id), [101, 102, 103, 104, 105, 106]);
    assert.ok(bigBatch[0].result);
    assert.equal(bigBatch[4].error.code, -32603);
    assert.equal(bigBatch[5].error.code, -32603);
    assert.ok(Buffer.byteLength(JSON.stringify(bigBatch), 'utf8') <= 4 * 1024 * 1024);

    // Near-4MiB single read + trailing ping MUST NOT push serialized batch over 4 MiB
    const emptyRead = await bigHandler.handleMessage({
      jsonrpc: '2.0',
      id: 200,
      method: 'resources/read',
      params: { uri: 'edugraph://release/data-card' },
    });
    const overhead = Buffer.byteLength(JSON.stringify(emptyRead), 'utf8') - 950 * 1024;
    await writeFile(path.join(bigCardDir, 'DATA_CARD.md'), 'A'.repeat(4 * 1024 * 1024 - overhead - 4), 'utf8');
    const edgeBatch = await bigHandler.handleMessage([
      { jsonrpc: '2.0', id: 201, method: 'resources/read', params: { uri: 'edugraph://release/data-card' } },
      { jsonrpc: '2.0', id: 202, method: 'ping' },
    ]);
    assert.deepEqual(edgeBatch.map(r => r.id), [201, 202]);
    assert.ok(Buffer.byteLength(JSON.stringify(edgeBatch), 'utf8') <= 4 * 1024 * 1024);

    // Direct handler call with huge IDs whose fallback replies alone exceed 4 MiB is rejected upfront
    const hugeIdBatch = Array.from({ length: 64 }, (_, i) => ({
      jsonrpc: '2.0',
      id: `${i}-${'x'.repeat(70 * 1024)}`,
      method: 'ping',
    }));
    const hugeIdResp = await bigHandler.handleMessage(hugeIdBatch);
    assert.equal(hugeIdResp.error.code, -32600);
    assert.ok(Buffer.byteLength(JSON.stringify(hugeIdResp), 'utf8') <= 4 * 1024 * 1024);

    // Single direct handler call with huge ID (raw or JSON-escaped) also obeys size cap
    const hugeSingleResp = await bigHandler.handleMessage({
      jsonrpc: '2.0',
      id: 'x'.repeat(4 * 1024 * 1024),
      method: 'ping',
    });
    assert.equal(hugeSingleResp.error.code, -32600);
    assert.ok(Buffer.byteLength(JSON.stringify(hugeSingleResp), 'utf8') <= 4 * 1024 * 1024);

    const escapedHugeIdResp = await bigHandler.handleMessage({
      jsonrpc: '2.0',
      id: '\u0000'.repeat(1024 * 1024),
      method: 'ping',
    });
    assert.equal(escapedHugeIdResp.error.code, -32600);
    assert.ok(Buffer.byteLength(JSON.stringify(escapedHugeIdResp), 'utf8') <= 4 * 1024 * 1024);

    // One-item batch with >1 MiB serialized ID is rejected identically to a single request
    const hugeBatchItemResp = await bigHandler.handleMessage([
      { jsonrpc: '2.0', id: 'x'.repeat(1024 * 1024 - 1), method: 'ping' },
    ]);
    assert.equal(Array.isArray(hugeBatchItemResp), true);
    assert.equal(hugeBatchItemResp[0].id, null);
    assert.equal(hugeBatchItemResp[0].error.code, -32600);
  } finally {
    await rm(bigCardDir, { recursive: true, force: true });
  }

  // Direct test of Node 20 fallback raw JSON scanner (markUnsafeIdsFromRawJson)
  const { markUnsafeIdsFromRawJson } = await import('../scripts/mcp.mjs');
  const rawRoundedLine = '{"jsonrpc":"2.0","id":1.0000000000000001,"method":"ping"}';
  const rawRoundedObj = JSON.parse(rawRoundedLine);
  markUnsafeIdsFromRawJson(rawRoundedLine, rawRoundedObj);
  const rawRoundedResp = await handler.handleMessage(rawRoundedObj);
  assert.equal(rawRoundedResp.error.code, -32600);

  // Stdio strict framing: unsafe/rounded numeric IDs -> -32600, exact 0e1001 & cancelled exp -> valid, U+00A0 & bad UTF-8 -> -32700
  const stdioClient = createStdioClient();
  try {
    const unsafeIdResp = await stdioClient.sendRawLine('{"jsonrpc":"2.0","id":9007199254740993,"method":"ping"}');
    assert.equal(unsafeIdResp.id, null);
    assert.equal(unsafeIdResp.error.code, -32600);

    const roundedSafeIdResp = await stdioClient.sendRawLine('{"jsonrpc":"2.0","id":1.0000000000000001,"method":"ping"}');
    assert.equal(roundedSafeIdResp.id, null);
    assert.equal(roundedSafeIdResp.error.code, -32600);

    const exactZeroExpResp = await stdioClient.sendRawLine('{"jsonrpc":"2.0","id":0e1001,"method":"ping"}');
    assert.equal(exactZeroExpResp.id, 0);
    assert.deepEqual(exactZeroExpResp.result, {});

    const exactOneExpResp = await stdioClient.sendRawLine(`{"jsonrpc":"2.0","id":0.${'0'.repeat(1000)}1e1001,"method":"ping"}`);
    assert.equal(exactOneExpResp.id, 1);
    assert.deepEqual(exactOneExpResp.result, {});

    const nbspResp = await stdioClient.sendRawLine('\u00a0{"jsonrpc":"2.0","id":1,"method":"ping"}');
    assert.equal(nbspResp.id, null);
    assert.equal(nbspResp.error.code, -32700);

    const badUtf8Resp = await stdioClient.sendRawBytes(
      Buffer.concat([Buffer.from('{"jsonrpc":"2.0","id":"'), Buffer.from([0xff]), Buffer.from('","method":"ping"}\n')])
    );
    assert.equal(badUtf8Resp.id, null);
    assert.equal(badUtf8Resp.error.code, -32700);
  } finally {
    await stdioClient.close();
  }
});

test('Agent installer prints copyable configs, merges .mcp.json safely, and installs skills into target home', async () => {
  const printed = await runSetup({ printConfig: true });
  assert.equal(printed.ok, true);
  assert.ok(printed.claudeCmd.includes('claude mcp add'));
  assert.ok(printed.codexCmd.includes('codex mcp add'));
  assert.ok(printed.codexToml.includes('[mcp_servers.edugraph]'));

  // CLI --print-config outputs directly copy-pasteable TOML without JSON escaping
  const printedCli = execFileSync(process.execPath, [path.join(ROOT, 'scripts/setup-agent.mjs'), '--print-config'], {
    cwd: ROOT,
    encoding: 'utf8',
  });
  assert.ok(printedCli.includes('[mcp_servers.edugraph]\ncommand = "node"\nargs = ['));

  const tmpDir = await mkdtemp(path.join(os.tmpdir(), 'edugraph-setup-test-'));
  try {
    const existingMcpPath = path.join(tmpDir, '.mcp.json');
    await writeFile(existingMcpPath, JSON.stringify({ mcpServers: { other: { command: 'echo' } } }), 'utf8');

    const res = await runSetup({ home: tmpDir, cwd: tmpDir, project: true, dryRun: false });
    assert.equal(res.ok, true);
    assert.deepEqual(res.skillsInstalled, []);
    const merged = JSON.parse(await readFile(existingMcpPath, 'utf8'));
    assert.deepEqual(merged.mcpServers.other, { command: 'echo' });
    assert.equal(merged.mcpServers.edugraph.command, 'node');
    assert.ok(path.normalize(merged.mcpServers.edugraph.args[0]).endsWith(path.join('scripts', 'mcp.mjs')));

    const dry = await runSetup({ home: tmpDir, all: true, dryRun: true });
    assert.equal(dry.ok, true);
    assert.deepEqual(dry.skillsInstalled, []);
    assert.equal(dry.plannedSkills.length, 5);
    assert.ok(dry.plannedSkills.includes('cn-lesson-planning'));
    assert.ok(dry.actions.filter(a => a.agent === 'claude' && a.step === 'skill').length === 5);
    assert.ok(dry.actions.filter(a => a.agent === 'codex' && a.step === 'skill').length === 5);

    const singleSkill = await runSetup({ home: tmpDir, claude: true, skill: 'cn-tutor-redteam', dryRun: true });
    assert.equal(singleSkill.ok, true);
    assert.deepEqual(singleSkill.plannedSkills, ['cn-tutor-redteam']);

    const blankSkill = await runSetup({ home: tmpDir, claude: true, skill: ' , ', dryRun: true });
    assert.equal(blankSkill.ok, false);

    const badSkill = await runSetup({ home: tmpDir, claude: true, skill: 'nonexistent-skill', dryRun: true });
    assert.equal(badSkill.ok, false);

    const emptyHome = await runSetup({ home: '', codex: true, dryRun: true });
    assert.equal(emptyHome.ok, false);

    // Malformed .mcp.json is rejected rather than corrupted
    await writeFile(existingMcpPath, JSON.stringify({ mcpServers: 'oops' }), 'utf8');
    const badMcpMerge = await runSetup({ home: tmpDir, cwd: tmpDir, project: true, dryRun: false });
    assert.equal(badMcpMerge.ok, false);
    assert.equal(JSON.parse(await readFile(existingMcpPath, 'utf8')).mcpServers, 'oops');

    // CLAUDE_CONFIG_DIR and CODEX_HOME are respected when --home is omitted
    const prevClaudeDir = process.env.CLAUDE_CONFIG_DIR;
    const prevCodexHome = process.env.CODEX_HOME;
    try {
      const customClaude = path.join(tmpDir, 'claude-profile');
      const customCodex = path.join(tmpDir, 'codex-profile');
      process.env.CLAUDE_CONFIG_DIR = customClaude;
      process.env.CODEX_HOME = customCodex;
      const customRes = await runSetup({ claude: true, skill: 'edugraph', dryRun: true });
      assert.equal(customRes.ok, true);
      const claudeSkillAction = customRes.actions.find(a => a.agent === 'claude' && a.step === 'skill');
      assert.equal(claudeSkillAction.path, path.join(customClaude, 'skills', 'edugraph', 'SKILL.md'));
    } finally {
      if (prevClaudeDir === undefined) delete process.env.CLAUDE_CONFIG_DIR;
      else process.env.CLAUDE_CONFIG_DIR = prevClaudeDir;
      if (prevCodexHome === undefined) delete process.env.CODEX_HOME;
      else process.env.CODEX_HOME = prevCodexHome;
    }
  } finally {
    await rm(tmpDir, { recursive: true, force: true });
  }

  // CLI scope subcommand works directly and rejects whitespace-only --question
  const cliOut = JSON.parse(execFileSync(process.execPath, [
    path.join(ROOT, 'scripts/query.mjs'),
    'scope',
    EQ_KEY,
    '--question',
    '解二元一次方程组：x + y = 5，x - y = 1',
  ], { cwd: ROOT, encoding: 'utf8' }));
  assert.equal(cliOut.gate, 'out_of_scope');

  let blankCliFailed = false;
  try {
    execFileSync(process.execPath, [path.join(ROOT, 'scripts/query.mjs'), 'scope', EQ_KEY, '--question', '   '], {
      cwd: ROOT,
      stdio: 'pipe',
    });
  } catch (err) {
    blankCliFailed = err.status === 1;
  }
  assert.equal(blankCliFailed, true);
});
