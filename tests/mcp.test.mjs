import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn, execFileSync } from 'node:child_process';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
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
  let buf = '';
  let stderr = '';
  const pending = new Map();

  child.stderr.on('data', chunk => { stderr += chunk.toString('utf8'); });
  child.stdout.on('data', chunk => {
    buf += chunk.toString('utf8');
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
      }
    }
  });

  let nextId = 1;
  const request = (method, params) => new Promise((resolve, reject) => {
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
    });
    child.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', id, method, params })}\n`);
  });

  const notify = (method, params) => {
    child.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', method, params })}\n`);
  };

  const close = () => new Promise(resolve => {
    child.once('close', () => resolve(stderr));
    child.stdin.end();
  });

  return { request, notify, close };
}

test('MCP stdio server completes handshake, lists 6 tools & 2 resources, and executes every tool accurately', async () => {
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
    ]);

    // 1. edugraph_search
    const searchRes = await client.request('tools/call', {
      name: 'edugraph_search',
      arguments: { query: '分数', subject: 'mathematics', stage: 'primary', limit: 3 },
    });
    assert.equal(searchRes.result.isError, undefined);
    const searchJson = JSON.parse(searchRes.result.content[0].text);
    assert.ok(searchJson.results.some(r => r.key === FRAC_KEY));
    assert.match(searchJson.archive_sha256, /^[0-9a-f]{64}$/);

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

    // Resources list & read
    const resList = await client.request('resources/list', {});
    assert.equal(resList.result.resources.length, 2);
    const statsRead = await client.request('resources/read', { uri: 'edugraph://release/stats' });
    const statsJson = JSON.parse(statsRead.result.contents[0].text);
    assert.equal(statsJson.counts.knowledge_points, 9242);

    // Unknown method / tool errors
    const badMethod = await client.request('nonexistent/method', {});
    assert.equal(badMethod.error.code, -32601);
    const badTool = await client.request('tools/call', { name: 'edugraph_nope', arguments: {} });
    assert.equal(badTool.error.code, -32602);
  } finally {
    const stderr = await client.close();
    assert.equal(stderr.trim(), '');
  }
});

test('Agent installer prints copyable configs, merges .mcp.json safely, and installs skills into target home', async () => {
  const printed = await runSetup({ printConfig: true });
  assert.equal(printed.ok, true);
  assert.ok(printed.claudeCmd.includes('claude mcp add'));
  assert.ok(printed.codexCmd.includes('codex mcp add'));
  assert.ok(printed.codexToml.includes('[mcp_servers.edugraph]'));

  const tmpDir = await mkdtemp(path.join(os.tmpdir(), 'edugraph-setup-test-'));
  try {
    const existingMcpPath = path.join(tmpDir, '.mcp.json');
    await writeFile(existingMcpPath, JSON.stringify({ mcpServers: { other: { command: 'echo' } } }), 'utf8');

    const res = await runSetup({ home: tmpDir, cwd: tmpDir, project: true, dryRun: false });
    assert.equal(res.ok, true);
    const merged = JSON.parse(await readFile(existingMcpPath, 'utf8'));
    assert.deepEqual(merged.mcpServers.other, { command: 'echo' });
    assert.equal(merged.mcpServers.edugraph.command, 'node');
    assert.ok(merged.mcpServers.edugraph.args[0].endsWith('scripts/mcp.mjs'));

    const dry = await runSetup({ home: tmpDir, all: true, dryRun: true });
    assert.equal(dry.ok, true);
    assert.ok(dry.actions.some(a => a.agent === 'claude' && a.step === 'skill' && a.status === 'dry_run'));
    assert.ok(dry.actions.some(a => a.agent === 'codex' && a.step === 'skill' && a.status === 'dry_run'));
  } finally {
    await rm(tmpDir, { recursive: true, force: true });
  }

  // CLI scope subcommand works directly too
  const cliOut = JSON.parse(execFileSync(process.execPath, [
    path.join(ROOT, 'scripts/query.mjs'),
    'scope',
    EQ_KEY,
    '--question',
    '解二元一次方程组：x + y = 5，x - y = 1',
  ], { cwd: ROOT, encoding: 'utf8' }));
  assert.equal(cliOut.gate, 'out_of_scope');
});
