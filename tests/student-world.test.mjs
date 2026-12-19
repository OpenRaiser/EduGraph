import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { gunzipSync } from 'node:zlib';
import {
  ALL_NODES,
  MBTI_ORDER,
  createRoster,
} from '../web/student-world-engine.mjs';

test('StudentWorld roster covers exactly 16 MBTI × 3 ability tiers = 48 distinct students', () => {
  const roster = createRoster();
  assert.equal(roster.length, 48);
  const pairs = new Set(roster.map(s => `${s.mbti}|${s.tier}`));
  assert.equal(pairs.size, 48);
  for (const mbti of MBTI_ORDER) {
    for (const tier of ['high', 'mid', 'low']) {
      assert.ok(pairs.has(`${mbti}|${tier}`), `missing ${mbti} ${tier}`);
    }
  }
  const names = new Set(roster.map(s => s.name));
  assert.equal(names.size, 48, 'all 48 student names should be unique');
});

test('All StudentWorld curriculum ConceptKeys exist in the real built EduGraph v0.34.0 graph', async () => {
  const graph = JSON.parse(await readFile(new URL('../dist/data/graph.json', import.meta.url), 'utf8'));
  const keys = new Set(graph.nodes.map(n => n.key));
  for (const node of ALL_NODES) {
    assert.ok(keys.has(node.key), `unknown ConceptKey in StudentWorld: ${node.key}`);
  }
  const bundle = JSON.parse(gunzipSync(await readFile(new URL('../web/assets/student-world-closed-loop.json.gz', import.meta.url))).toString('utf8'));
  for (const wid of ['lecture', 'adaptive', 'accelerated']) {
    for (const st of bundle.worlds[wid].students[0].stages) {
      assert.ok(keys.has(st.conceptKey), `unknown closed-loop ConceptKey: ${st.conceptKey}`);
    }
  }
});

test('Two-sided EduGraph closed-loop bundle has student-side edugraph_simulate_student across all 3 methods, teaching-side MCP calls, full wire-level System->Tool->Multi-Turn trajectories, and genuine emergent findings', async () => {
  const bundle = JSON.parse(gunzipSync(await readFile(new URL('../web/assets/student-world-closed-loop.json.gz', import.meta.url))).toString('utf8'));
  assert.equal(bundle.schema, 'student-world-closed-loop/4');
  assert.equal(bundle.student_count, 48);
  assert.equal(bundle.stage_count, 6);
  assert.ok(bundle.total_llm_calls >= 1000, 'must come from full real multi-agent closed-loop run');
  assert.ok(bundle.total_tool_calls >= 800, 'must record real native OpenAI tool_calls');
  assert.equal(bundle.total_student_sim_mcp_calls, 864, 'student simulator side must call edugraph_simulate_student on all 48 × 6 × 3 stages');
  assert.ok(bundle.total_tutor_mcp_calls >= 500, 'teaching side must record real EduGraph MCP calls');
  assert.ok(bundle.total_edugraph_mcp_calls >= 1500, 'must record real two-sided EduGraph v0.34.0 MCP calls');
  assert.ok(bundle.total_tokens >= 500000, 'must record real token telemetry');
  assert.equal(bundle.edugraph_mcp_summary.lecture.studentSimCalls, 288);
  assert.equal(bundle.edugraph_mcp_summary.lecture.tutorMcpCalls, 0, 'lecture teaching side must have EduGraph OFF');
  assert.equal(bundle.edugraph_mcp_summary.adaptive.studentSimCalls, 288);
  assert.equal(bundle.edugraph_mcp_summary.adaptive.scopeAlerts, 0, 'adaptive on-grade lessons must have zero false scope alerts');
  assert.equal(bundle.edugraph_mcp_summary.accelerated.studentSimCalls, 288);
  assert.equal(bundle.edugraph_mcp_summary.accelerated.scopeAlerts, 96, 'accelerated S2/S3 must fire exact 48 × 2 = 96 over-scope alerts');

  const seenEduGraphTools = new Set();
  for (const wid of ['lecture', 'adaptive', 'accelerated']) {
    const w = bundle.worlds[wid];
    assert.equal(w.students.length, 48);
    for (const stu of w.students) {
      assert.equal(stu.stages.length, 6);
      const tr = stu.trajectory;
      assert.ok(tr && Array.isArray(tr.messages) && tr.messages.length >= 13, `${stu.id} missing continuous messages[]`);
      assert.equal(tr.messages[0].role, 'system', `${stu.id} trajectory must start with role: system`);
      assert.match(tr.messages[0].content, /EduGraph/, `${stu.id} system prompt must be grounded on EduGraph`);
      assert.ok(Array.isArray(tr.timeline) && tr.timeline.length >= tr.messages.length, `${stu.id} missing unified timeline[]`);
      assert.equal(
        tr.timeline.filter(ev => ev.actor === 'student_sim_mcp' && ev.tool_name === 'edugraph_simulate_student').length,
        6,
        `${wid}/${stu.id} must execute edugraph_simulate_student on every stage`
      );
      assert.ok(tr.messages.some(m => m.role === 'assistant' && m.tool_calls?.length > 0 && m.telemetry?.usage?.total_tokens > 0));
      assert.ok(tr.messages.some(m => m.role === 'tool' && m.tool_call_id));
      for (const ev of tr.timeline) {
        if (ev.tool_name && ev.tool_name.startsWith('edugraph_')) seenEduGraphTools.add(ev.tool_name);
      }
    }
  }
  for (const requiredTool of ['edugraph_simulate_student', 'edugraph_check_scope', 'edugraph_diagnose_gaps', 'edugraph_learning_path', 'edugraph_resources', 'edugraph_evaluate_tutor']) {
    assert.ok(seenEduGraphTools.has(requiredTool), `missing real EduGraph MCP tool in unified timeline: ${requiredTool}`);
  }

  const m = bundle.metrics;
  assert.ok(m.adaptive.droppedCount < m.lecture.droppedCount);
  assert.ok(m.lecture.droppedCount < m.accelerated.droppedCount);
  assert.ok(m.adaptive.avgInitialRate > m.lecture.avgInitialRate + 0.15);
  assert.ok(m.lecture.ieMidLow.iDropped > m.lecture.ieMidLow.eDropped);
  assert.ok(m.lecture.ieMidLow.eRaises > m.lecture.ieMidLow.iRaises);
  assert.ok(m.lecture.summerPJ.jPass > m.lecture.summerPJ.pPass);
});
