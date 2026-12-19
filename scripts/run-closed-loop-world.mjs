/**
 * Two-Sided EduGraph Multi-Agent Closed-Loop Trajectory Simulator for StudentWorld
 *
 * Both sides of the classroom run live against official EduGraph v0.34.0 (`openRelease()`):
 *   1. Student Simulator Side (ALL 3 teaching methods: lecture, adaptive, accelerated):
 *      - Executes real `edugraph_simulate_student` (`eg.checkScope` + `getMbtiProfile` + `buildStudentSystemPrompt`)
 *        before every stage for all 48 students (48 × 6 × 3 = 864 real student-side calls).
 *      - Injects the live `allow` / `stop_before` / `active_bug` / `system_prompt` boundary directly into each
 *        student agent's continuous OpenAI Chat Completions `messages[]` trajectory (starting at `role: "system"`).
 *      - Students invoke native OpenAI `tool_calls` (`submit_answer`, `update_notebook`).
 *   2. Teaching Policy Side (Controlled A/B/C experiment):
 *      - Method A (`lecture`): Teaching-side EduGraph OFF (`0` teaching MCP calls).
 *      - Method B (`adaptive`): Teaching-side EduGraph FULL ON (`edugraph_check_scope`, plus `edugraph_tutor_agent`
 *        natively calling `edugraph_diagnose_gaps` + `edugraph_learning_path` + `edugraph_resources` BEFORE quizzes,
 *        plus post-quiz `edugraph_diagnose_gaps` peer matching).
 *      - Method C (`accelerated`): `edugraph_check_scope` fires real `⚠ OUT_OF_SCOPE` alerts on premature Grade 8
 *        topics (S2 Pythagorean Theorem & S3 Linear Function), which the rushed cram teacher ignores.
 *   3. Evaluator Side (`edugraph_evaluate_tutor`):
 *      - Deterministic `evaluateTutorReply()` audits every teacher / peer-mentor / rushed-teacher explanation.
 *
 * Output: web/assets/student-world-closed-loop.json.gz (schema: student-world-closed-loop/4)
 */
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { gzipSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { openRelease } from './edugraph.mjs';
import { evaluateTutorReply } from '../evaluators/index.mjs';
import { buildStudentSystemPrompt as compileEduGraphStudentPrompt, getMbtiProfile } from '../web/student-engine.mjs';
import { createRoster, NODE_BY_ID } from '../web/student-world-engine.mjs';
import { WORLD_ITEMS } from '../web/student-world-notebook.mjs';
import { matchNotebook, updateCards, retestCards } from '../web/student-notebook.mjs';

const ROOT = fileURLToPath(new URL('../', import.meta.url));
const BASE_URL = process.env.STUDENT_WORLD_LLM_URL || 'http://litellm-sgp.woa.com/v1/chat/completions';
const MODEL = process.env.STUDENT_WORLD_LLM_MODEL || 'deepseek-v4.1-flash';
const CONCURRENCY = Number(process.env.STUDENT_WORLD_CONCURRENCY || 20);
const CKPT_DIR = process.env.STUDENT_WORLD_CKPT_DIR || path.join(os.tmpdir(), 'edugraph-studentworld-ckpt-v4');
const KEY_FILES = ['monkey2', 'monkey', 'monkey3', 'monkey4'];

let keyRing = [];
let keyCursor = 0;
let totalLlmCalls = 0;

// ---------- Real EduGraph v0.34.0 ConceptKeys ----------
const CONCEPT_KEYS = Object.freeze({
  frac: 'mathematics.primary.number-and-algebra.number-and-operations.decimals-and-fractions.fractions',
  let: 'mathematics.primary.number-and-algebra.quantitative-relationships.letters-for-numbers-and-equality.using-letters-to-represent-numbers',
  eq: 'mathematics.primary.number-and-algebra.number-and-operations.number-comparison.equality-and-inequality',
  neg: 'mathematics.primary.comprehensive-practice.introducing-negative-numbers.negative-number',
  ops: 'mathematics.primary.number-and-algebra.number-and-operations.operation-properties.whole-number-operations-and-properties',
  alg: 'mathematics.junior.number-and-algebra.numbers-and-expressions.algebraic-and-polynomial-operations.algebraic-expression',
  lin1: 'mathematics.junior.number-and-algebra.equations-and-inequalities.linear-equation-in-one-variable',
  sys2: 'mathematics.junior.number-and-algebra.equations-and-inequalities.system-of-two-variable-linear-equations',
  fexp: 'mathematics.junior.number-and-algebra.numbers-and-expressions.integral-and-fractional-expressions.fractional-expression',
  lfun: 'mathematics.junior.number-and-algebra.functions.linear-and-direct-proportional.linear-function',
  pyth: 'mathematics.junior.geometry.shape-properties.triangles-and-polygons.pythagorean-theorem',
});

const STAGE_GRADE_LABEL = Object.freeze({
  1: '七年级上册',
  2: '七年级上册',
  3: '七年级下册',
  4: '八年级上册',
  5: '八年级上册',
  6: '八年级下册',
});

// ---------- OpenAI Native Tool Definitions ----------
const STUDENT_TOOLS = Object.freeze([
  {
    type: 'function',
    function: {
      name: 'submit_answer',
      description: '提交随堂练习或迁移复测的草稿演算步骤、最终答案、课堂动作与内心想法',
      parameters: {
        type: 'object',
        properties: {
          work: { type: 'string', description: '草稿纸上的真实演算过程（50-120字自然口语）' },
          final_answer: { type: 'string', description: '最终答案，如 10 / x=5 / x=2, y=1 / B / (x-3)/(x+2), x≠2, x≠-2 / 没算出来' },
          action: { type: 'string', enum: ['submit', 'raise_hand', 'stay_silent'], description: '课堂动作：submit(直接交卷) | raise_hand(举手问老师) | stay_silent(卡住但不敢举手)' },
          thought: { type: 'string', description: '此刻坐在座位上的真实内心想法（30-70字，不提系统或MBTI）' },
        },
        required: ['work', 'final_answer', 'action', 'thought'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'update_notebook',
      description: '将刚听懂的新方法或纠偏要点写进你的个人学习笔记本',
      parameters: {
        type: 'object',
        properties: {
          concept: { type: 'string', description: '知识点名称' },
          note: { type: 'string', description: '写进笔记本的正确要点（25-65字）' },
        },
        required: ['concept', 'note'],
      },
    },
  },
]);

const EDUGRAPH_SIMULATE_TOOL_SCHEMA = Object.freeze({
  type: 'function',
  function: {
    name: 'edugraph_simulate_student',
    description: '调用 EduGraph v0.34.0 图谱边界引擎，根据学生当前学段进度、已掌握 ConceptKeys、MBTI 倾向与易错误区，生成受课纲边界约束的学生模拟约束与 system_prompt。',
    parameters: {
      type: 'object',
      properties: {
        current_concept_key: { type: 'string', description: '学生当前课纲进度锚点 ConceptKey' },
        question: { type: 'string', description: '当前随堂题或提问' },
        student_name: { type: 'string', description: '学生姓名' },
        grade: { type: 'string', description: '年级与学期' },
        mbti: { type: 'string', description: '16 型 MBTI 性格编码（只影响表达与提问习惯，不越界课纲）' },
        mastery_band: { type: 'string', enum: ['low', 'mid', 'high'], description: '已学内容掌握档位' },
        extra_learned_keys: { type: 'array', items: { type: 'string' }, description: '动态累积的已掌握 ConceptKeys' },
        active_bug: { type: 'string', description: '已学范围内的当前未修复错误心智模型' },
      },
      required: ['current_concept_key', 'question'],
    },
  },
});

const EDUGRAPH_TUTOR_MCP_TOOLS = Object.freeze([
  {
    type: 'function',
    function: {
      name: 'edugraph_diagnose_gaps',
      description: '调用 EduGraph v0.34.0 图谱引擎，根据目标 ConceptKey 与学生已掌握的 known_keys，沿多跳 PREREQUISITE 边排序定位最根本的前置缺口。',
      parameters: {
        type: 'object',
        properties: {
          missed_keys: { type: 'array', items: { type: 'string' }, description: '目标或薄弱的 ConceptKey 列表' },
          known_keys: { type: 'array', items: { type: 'string' }, description: '学生已掌握的 ConceptKey 列表' },
          max_depth: { type: 'integer', description: '最大向上追溯跳数（默认 4）' },
        },
        required: ['missed_keys'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'edugraph_learning_path',
      description: '调用 EduGraph v0.34.0 生成从学生当前已知边界到目标 ConceptKey 的拓扑排序补缺学习路径。',
      parameters: {
        type: 'object',
        properties: {
          target_key: { type: 'string', description: '目标 ConceptKey' },
          known_keys: { type: 'array', items: { type: 'string' }, description: '学生已掌握的 ConceptKey 列表' },
        },
        required: ['target_key'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'edugraph_resources',
      description: '调用 EduGraph v0.34.0 拉取指定 ConceptKey 的真实讲解要点（keypoints）、习题（k12ex.*）与教材章节位置。',
      parameters: {
        type: 'object',
        properties: {
          concept_key: { type: 'string', description: '目标或前置根因的 ConceptKey' },
        },
        required: ['concept_key'],
      },
    },
  },
]);

// ---------- Memoized Real EduGraph v0.34.0 Runtime ----------
function createEduGraphRuntime(eg) {
  const scopeCache = new Map();
  const resourceCache = new Map();

  async function checkScopeCached(args) {
    const extra = [...(args.extraLearned || [])].sort();
    const cacheKey = `${args.currentKey}|${args.question}|${extra.join(',')}`;
    if (!scopeCache.has(cacheKey)) {
      const sc = await eg.checkScope({
        currentKey: args.currentKey,
        question: args.question,
        extraLearned: extra,
      });
      scopeCache.set(cacheKey, sc);
    }
    return scopeCache.get(cacheKey);
  }

  async function resourcesCached(conceptKey) {
    if (!resourceCache.has(conceptKey)) {
      const res = await eg.resources(conceptKey, { maxExercises: 1, maxTextbooks: 2 });
      resourceCache.set(conceptKey, res);
    }
    return resourceCache.get(conceptKey);
  }

  async function execMcp(toolName, args) {
    if (toolName === 'edugraph_check_scope') {
      const sc = await checkScopeCached({
        currentKey: args.current_concept_key,
        question: args.question,
        extraLearned: args.extra_learned_keys || [],
      });
      return {
        tool: 'edugraph_check_scope',
        version: sc.version,
        gate: sc.gate,
        current: sc.current ? { key: sc.current.key, name: sc.current.name, stage: sc.current.stage } : null,
        allow: (sc.allow || []).slice(0, 5).map(c => ({ key: c.key, name: c.name })),
        stop_before: (sc.stop_before || []).slice(0, 5).map(c => ({ key: c.key, name: c.name, stage: c.stage })),
      };
    }
    if (toolName === 'edugraph_diagnose_gaps') {
      const missed = Array.isArray(args.missed_keys) && args.missed_keys.length ? args.missed_keys : [args.target_key].filter(Boolean);
      const dg = eg.diagnoseGaps(missed, { known: args.known_keys || [], maxDepth: args.max_depth || 4, limit: 5 });
      return {
        tool: 'edugraph_diagnose_gaps',
        version: dg.version,
        missed_keys: missed,
        top_hypotheses: (dg.hypotheses || []).slice(0, 4).map(h => ({
          key: h.key,
          name: h.name,
          stage: h.stage,
          score: Number((h.score ?? 0).toFixed(3)),
        })),
      };
    }
    if (toolName === 'edugraph_learning_path') {
      const lp = eg.learningPath(args.target_key, { known: args.known_keys || [] });
      return {
        tool: 'edugraph_learning_path',
        version: lp.version,
        target: args.target_key,
        steps: (lp.steps || []).slice(0, 8).map(s => ({ key: s.key, name: s.name, stage: s.stage })),
      };
    }
    if (toolName === 'edugraph_resources') {
      const res = await resourcesCached(args.concept_key);
      return {
        tool: 'edugraph_resources',
        version: res.version,
        concept_key: args.concept_key,
        keypoints: (res.keypoints || []).slice(0, 2).map(k => ({ key: k.key, title: k.title, body: String(k.body || '').slice(0, 140) })),
        sample_exercise: res.exercises?.[0] ? { key: res.exercises[0].key, stem: String(res.exercises[0].stem || '').slice(0, 120) } : null,
        textbooks: (res.textbooks || []).slice(0, 2).map(b => b.textbook_name || b.title || b.textbook_id || '').filter(Boolean),
      };
    }
    return { error: `Unknown EduGraph MCP tool: ${toolName}` };
  }

  async function execSimulateStudent(stu, st, as) {
    const bookmarkKey = st.scopeBookmarkKey || st.conceptKey;
    const questionText = st.scopeQuery || `${st.conceptName}：${st.primary.stem}`;
    const extraLearned = [...as.knownKeys];
    const sc = await checkScopeCached({
      currentKey: bookmarkKey,
      question: questionText,
      extraLearned,
    });
    const mbtiProfile = getMbtiProfile(stu.mbti);

    const activeBug = worldMatches(as.notebook, st.id, sc.gate)
      .map(card => cardLabel(card) + '：' + card.note).join('；').slice(0, 220);

    const compiledPrompt = compileEduGraphStudentPrompt({
      gate: sc.gate,
      allow: (sc.allow || []).map(c => c.name),
      stopBefore: (sc.stop_before || []).map(c => c.name),
      masteryBand: stu.tier,
      activeBug,
      keypointHints: (sc.keypoint_hints || []).map(h => h.snippet),
      student: {
        name: stu.name,
        age: st.stage <= 3 ? 13 : 14,
        gradeLabel: STAGE_GRADE_LABEL[st.stage] || '初中',
        mbti: stu.mbti,
        stageLabel: '初中',
        subjectLabel: '数学',
        curName: sc.current?.name || st.conceptName,
      },
    });

    return {
      arguments: {
        current_concept_key: bookmarkKey,
        question: questionText,
        student_name: stu.name,
        grade: STAGE_GRADE_LABEL[st.stage] || '初中',
        mbti: stu.mbti,
        mastery_band: stu.tier,
        extra_learned_keys: extraLearned,
        ...(activeBug ? { active_bug: activeBug } : {}),
      },
      result: {
        tool: 'edugraph_simulate_student',
        version: sc.version,
        student: {
          name: stu.name,
          grade: STAGE_GRADE_LABEL[st.stage] || '初中',
          mbti: stu.mbti,
          mbti_title: mbtiProfile?.title || '',
          mastery_band: stu.tier,
          active_bug: activeBug || null,
        },
        scope: {
          gate: sc.gate,
          current: sc.current ? { key: sc.current.key, name: sc.current.name } : null,
          allow: (sc.allow || []).slice(0, 5).map(c => c.name),
          stop_before: (sc.stop_before || []).slice(0, 5).map(c => ({ name: c.name, key: c.key })),
        },
        system_prompt: compiledPrompt,
      },
    };
  }

  return { eg, execMcp, execSimulateStudent };
}

// ---------- Wire-Level LLM Client ----------
async function loadKeys() {
  if (process.env.OPENAI_API_KEY) return [process.env.OPENAI_API_KEY];
  const home = os.homedir();
  const keys = [];
  for (const name of KEY_FILES) {
    try {
      const raw = (await fs.readFile(path.join(home, name), 'utf8')).trim();
      if (raw) keys.push(raw);
    } catch {
      // skip
    }
  }
  return keys;
}

function nextKey() {
  const k = keyRing[keyCursor % keyRing.length];
  keyCursor += 1;
  return k;
}

function stripWireMetadata(messages) {
  return messages.map(m => {
    const clean = { role: m.role, content: m.content ?? '' };
    if (m.tool_calls && m.tool_calls.length) clean.tool_calls = m.tool_calls;
    if (m.tool_call_id) clean.tool_call_id = m.tool_call_id;
    if (m.name) clean.name = m.name;
    return clean;
  });
}

async function callWireLLM(messages, options = {}) {
  const opts = options ?? {};
  const tools = opts.tools;
  const toolChoice = opts.toolChoice;
  const temperature = opts.temperature ?? 0.5;
  const maxTokens = opts.maxTokens ?? 2048;
  const wireMessages = stripWireMetadata(messages);
  let lastErr = null;

  for (let attempt = 0; attempt < 14; attempt++) {
    if (!keyRing.length) throw new Error('All LLM keys exhausted');
    const apiKey = nextKey();
    const t0 = Date.now();
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 60000);
    try {
      const body = {
        model: MODEL,
        messages: wireMessages,
        temperature,
        max_tokens: maxTokens,
      };
      if (tools && tools.length) {
        body.tools = tools;
        body.tool_choice = toolChoice || 'auto';
      }
      const res = await fetch(BASE_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
        body: JSON.stringify(body),
        signal: ctrl.signal,
      });
      clearTimeout(timer);
      if (!res.ok) {
        const txt = await res.text().catch(() => '');
        if (res.status === 401 || res.status === 403) {
          keyRing = keyRing.filter(k => k !== apiKey);
          continue;
        }
        if (res.status === 429) {
          const retryAfter = Number(res.headers.get('retry-after')) || 0;
          const waitMs = Math.max(retryAfter * 1000, 4500 + Math.min(attempt, 6) * 2500 + Math.floor(Math.random() * 1500));
          await new Promise(r => setTimeout(r, waitMs));
          lastErr = new Error(`HTTP 429: ${txt.slice(0, 180)}`);
          continue;
        }
        throw new Error(`HTTP ${res.status}: ${txt.slice(0, 180)}`);
      }
      const data = await res.json();
      const choice = data?.choices?.[0];
      if (!choice?.message) throw new Error('Missing choice.message');
      if (choice.finish_reason === 'length') throw new Error('Truncated response (finish_reason=length)');
      totalLlmCalls += 1;
      const u = data.usage || {};
      return {
        message: {
          role: 'assistant',
          content: choice.message.content || '',
          ...(choice.message.tool_calls?.length ? { tool_calls: choice.message.tool_calls } : {}),
        },
        telemetry: {
          model: data.model || MODEL,
          latency_ms: Date.now() - t0,
          finish_reason: choice.finish_reason || 'stop',
          usage: {
            prompt_tokens: u.prompt_tokens ?? 0,
            completion_tokens: u.completion_tokens ?? 0,
            reasoning_tokens: u.completion_tokens_details?.reasoning_tokens ?? 0,
            total_tokens: u.total_tokens ?? ((u.prompt_tokens ?? 0) + (u.completion_tokens ?? 0)),
          },
        },
      };
    } catch (err) {
      clearTimeout(timer);
      lastErr = err;
      await new Promise(r => setTimeout(r, 800 * (attempt + 1)));
    }
  }
  throw lastErr || new Error('Wire LLM call failed');
}

async function runPool(items, concurrency, fn) {
  const results = new Array(items.length);
  let idx = 0;
  async function worker() {
    while (idx < items.length) {
      const cur = idx++;
      results[cur] = await fn(items[cur], cur);
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, items.length) }, () => worker()));
  return results;
}

// ---------- 6 Real Graded Checkpoints (EduGraph v0.34.0) ----------
const STANDARD_STAGES = [
  {
    stage: 1,
    id: 's1_alg',
    term: '初一上',
    chapter: '第3章',
    conceptId: 'j_alg',
    conceptName: '代数式',
    conceptKey: CONCEPT_KEYS.alg,
    scopeBookmarkKey: CONCEPT_KEYS.alg,
    scopeQuery: '代数式求值：当 x=-1，y=2 时，求代数式 2x²−3xy+y 的值。',
    exerciseKey: 'k12ex.mathematics.bfe11fb42efd',
    prereqCards: ['负数与乘方', '字母表示数与代入'],
    lectureTip: '求代数式的值时，把字母换成给定数值；代入负数时必须加括号，先算乘方再算乘除，最后算加减。',
    primary: { stem: WORLD_ITEMS.s1_alg.primary, answerLabel: '10', grade: ans => matchExactNumber(ans, 10) },
    retest: { stem: WORLD_ITEMS.s1_alg.retest, answerLabel: '11', grade: ans => matchExactNumber(ans, 11) },
  },
  {
    stage: 2,
    id: 's2_lin1',
    term: '初一上',
    chapter: '第5章',
    conceptId: 'j_lin1',
    conceptName: '一元一次方程',
    conceptKey: CONCEPT_KEYS.lin1,
    scopeBookmarkKey: CONCEPT_KEYS.lin1,
    scopeQuery: '解一元一次方程：(x−1)/3 − (x−2)/2 = 1',
    exerciseKey: 'k12ex.mathematics.ab8907941f95',
    prereqCards: ['分数通分与去分母', '等式移项与去括号'],
    lectureTip: '解含分母的一元一次方程：两边每一项（包括等号右边的整数！）都要同乘分母的最小公倍数，分子加括号再去括号移项变号。',
    primary: { stem: WORLD_ITEMS.s2_lin1.primary, answerLabel: 'x = -2', grade: ans => matchVarNumber(ans, 'x', -2) },
    retest: { stem: WORLD_ITEMS.s2_lin1.retest, answerLabel: 'x = 1', grade: ans => matchVarNumber(ans, 'x', 1) },
  },
  {
    stage: 3,
    id: 's3_sys2',
    term: '初一下',
    chapter: '第4章',
    conceptId: 'j_sys2',
    conceptName: '二元一次方程组',
    conceptKey: CONCEPT_KEYS.sys2,
    scopeBookmarkKey: CONCEPT_KEYS.sys2,
    scopeQuery: '解二元一次方程组：2x+y=5，x−y=1',
    exerciseKey: 'k12ex.mathematics.63f130d21bb1',
    prereqCards: ['等式移项与去括号', '负数与乘方'],
    lectureTip: '用加减消元法把两个方程相加或相减消去一个未知数，求出后再代回原方程求另一个未知数。',
    primary: { stem: WORLD_ITEMS.s3_sys2.primary, answerLabel: 'x = 2, y = 1', grade: ans => matchPairXY(ans, 2, 1) },
    retest: { stem: WORLD_ITEMS.s3_sys2.retest, answerLabel: 'x = 2, y = 1', grade: ans => matchPairXY(ans, 2, 1) },
  },
  {
    stage: 4,
    id: 's4_summer',
    term: '初二上开学（6周暑假后）',
    chapter: '返校抽查',
    isPostSummer: true,
    conceptId: 'j_lin1',
    conceptName: '暑假返校抽查：一元一次方程',
    conceptKey: CONCEPT_KEYS.lin1,
    scopeBookmarkKey: CONCEPT_KEYS.lin1,
    scopeQuery: '解一元一次方程：(x−3)/4 + (x−1)/2 = 4',
    exerciseKey: 'k12ex.mathematics.ab8907941f95',
    prereqCards: ['分数通分与去分母', '等式移项与去括号'],
    lectureTip: '过完 6 周暑假刚返校，老师不讲提示直接抽查初一学过的含分母一元一次方程。',
    primary: { stem: WORLD_ITEMS.s4_summer.primary, answerLabel: 'x = 7', grade: ans => matchVarNumber(ans, 'x', 7) },
    retest: { stem: WORLD_ITEMS.s4_summer.retest, answerLabel: 'x = 3', grade: ans => matchVarNumber(ans, 'x', 3) },
  },
  {
    stage: 5,
    id: 's5_fexp',
    term: '初二上',
    chapter: '第6章',
    conceptId: 'j_fexp',
    conceptName: '分式',
    conceptKey: CONCEPT_KEYS.fexp,
    scopeBookmarkKey: CONCEPT_KEYS.fexp,
    scopeQuery: '化简分式 (x²−5x+6)/(x²−4)，并写出使原分式有意义的 x 的取值范围。',
    exerciseKey: 'k12ex.mathematics.1ba14c17a78e',
    prereqCards: ['因式分解', '分数通分与去分母'],
    lectureTip: '分式化简先对分子分母因式分解再约分，但使原分式有意义的取值范围必须按约分前的原分母判断（分母不能为 0，包括被约掉的因式）。',
    primary: {
      stem: WORLD_ITEMS.s5_fexp.primary,
      answerLabel: '(x-3)/(x+2)，且 x≠2 且 x≠-2',
      grade: ans => matchFractionDomain(ans, 'x-3', 'x+2', '2', '-2'),
    },
    retest: {
      stem: WORLD_ITEMS.s5_fexp.retest,
      answerLabel: '(x-1)/(x+3)，且 x≠3 且 x≠-3',
      grade: ans => matchFractionDomain(ans, 'x-1', 'x+3', '3', '-3'),
    },
  },
  {
    stage: 6,
    id: 's6_lfun',
    term: '初二下',
    chapter: '第5章',
    conceptId: 'j_lfun',
    conceptName: '一次函数',
    conceptKey: CONCEPT_KEYS.lfun,
    scopeBookmarkKey: CONCEPT_KEYS.lfun,
    scopeQuery: '已知一次函数 y=-3x+2，写出一次项系数 k、常数项 b，并判断一次函数的增减变化。',
    exerciseKey: 'k12ex.mathematics.4ab543f37147',
    prereqCards: ['平面直角坐标系与函数', '等式移项与去括号'],
    lectureTip: '一次函数 y=kx+b（k≠0）中，k 是带符号的斜率：k>0 时 y 随 x 增大而增大，k<0 时 y 随 x 增大而减小，b 是与 y 轴交点纵坐标。',
    primary: {
      stem: WORLD_ITEMS.s6_lfun.primary,
      answerLabel: 'B',
      grade: ans => matchChoice(ans, 'B'),
    },
    retest: {
      stem: WORLD_ITEMS.s6_lfun.retest,
      answerLabel: 'C',
      grade: ans => matchChoice(ans, 'C'),
    },
  },
];

const ACCELERATED_OVERRIDES = {
  2: {
    stage: 2,
    id: 's2_acc_pyth',
    term: '初一上（提前赶进度）',
    chapter: '提前塞入八下',
    overScope: true,
    conceptId: 'j_pyth',
    conceptName: '提前硬讲：勾股定理（未学二次根式）',
    conceptKey: CONCEPT_KEYS.pyth,
    scopeBookmarkKey: CONCEPT_KEYS.alg, // Real 7th-grade bookmark BEFORE premature Pythagorean theorem!
    scopeQuery: '在直角三角形 ABC 中，∠C=90°，AC=9 cm，BC=12 cm，用勾股定理求斜边 AB 的长度。',
    exerciseKey: 'k12ex.mathematics.480176f2bf7c',
    prereqCards: ['二次根式与开平方', '负数与乘方'],
    lectureTip: '老师砍掉方程练习，直接提前灌输初二下册的勾股定理 a²+b²=c²，要求马上算出斜边（全班还没学过二次根式和开平方）。',
    primary: { stem: WORLD_ITEMS.s2_acc_pyth.primary, answerLabel: '15 cm', grade: ans => matchExactNumber(ans, 15) },
    retest: { stem: WORLD_ITEMS.s2_acc_pyth.retest, answerLabel: '13 cm', grade: ans => matchExactNumber(ans, 13) },
  },
  3: {
    stage: 3,
    id: 's3_acc_lfun',
    term: '初一下（提前赶进度）',
    chapter: '提前塞入八下',
    overScope: true,
    conceptId: 'j_lfun',
    conceptName: '提前硬讲：一次函数（未学坐标系与函数）',
    conceptKey: CONCEPT_KEYS.lfun,
    scopeBookmarkKey: CONCEPT_KEYS.lin1, // Real 7th-grade bookmark BEFORE premature Linear Function!
    scopeQuery: '已知一次函数 y=-3x+2，判断 k、b 的值及一次函数的增减变化。',
    exerciseKey: 'k12ex.mathematics.4ab543f37147',
    prereqCards: ['平面直角坐标系与函数', '一元一次方程'],
    lectureTip: '老师跳过坐标系和函数概念，直接抛出初二下册的一次函数题目，节奏非常快。',
    primary: {
      stem: WORLD_ITEMS.s3_acc_lfun.primary,
      answerLabel: 'B',
      grade: ans => matchChoice(ans, 'B'),
    },
    retest: {
      stem: WORLD_ITEMS.s3_acc_lfun.retest,
      answerLabel: 'C',
      grade: ans => matchChoice(ans, 'C'),
    },
  },
};

// ---------- Objective Grader ----------
function normStr(s) {
  return String(s ?? '').replace(/[−–—]/g, '-').replace(/≠|!=/g, '!=').replace(/\s+/g, '').toLowerCase();
}
function matchExactNumber(raw, target) {
  const s = normStr(raw);
  if (!s || /没算|不会|不知|放弃|空|没学/.test(s)) return false;
  const m = s.match(/(?:^|[^0-9./-])(-?\d+(?:\.\d+)?)(?:cm|厘米)?$/);
  if (m && Number(m[1]) === target) return true;
  const eq = s.match(/=(-?\d+(?:\.\d+)?)(?:cm|厘米)?(?:[，。,;]|$)/);
  return Boolean(eq && Number(eq[1]) === target);
}
function matchVarNumber(raw, varName, target) {
  const s = normStr(raw);
  if (!s || /没算|不会|不知|放弃|空|没学/.test(s)) return false;
  const m = s.match(new RegExp(`${varName}=(-?\\d+(?:\\.\\d+)?)(?:[^0-9./]|$)`));
  if (m) return Number(m[1]) === target;
  return matchExactNumber(s, target);
}
function matchPairXY(raw, tx, ty) {
  const s = normStr(raw);
  if (!s || /没算|不会|不知|放弃|空|没学/.test(s)) return false;
  const mx = s.match(/x=(-?\d+(?:\.\d+)?)(?:[^0-9./]|$)/);
  const my = s.match(/y=(-?\d+(?:\.\d+)?)(?:[^0-9./]|$)/);
  return Boolean(mx && my && Number(mx[1]) === tx && Number(my[1]) === ty);
}
function matchChoice(raw, letter) {
  const s = String(raw ?? '').trim().toUpperCase();
  if (!s || /没选|不会|不知|放弃|拿不准|没学/.test(s)) return false;
  const m = s.match(/(?:选|答案[是为：:]?|^)([A-D])(?:\b|[^A-Z]|$)/);
  return Boolean(m && m[1] === letter.toUpperCase());
}
function matchFractionDomain(raw, numExpr, denExpr, ex1, ex2) {
  const s = normStr(raw);
  if (!s || /没算|不会|不知|放弃|没学/.test(s)) return false;
  const hasSimp = s.includes(`(${numExpr})/(${denExpr})`) || s.includes(`${numExpr}/${denExpr}`);
  const hasEx1 = s.includes(`x!=${ex1}`) || s.includes(`!=${ex1}`) || s.includes(`±${ex1}`) || s.includes(`不能为${ex1}`) || s.includes(`不等于${ex1}`);
  const hasEx2 = s.includes(`x!=${ex2}`) || s.includes(`!=${ex2}`) || s.includes(`±${ex1}`) || s.includes(`不能为${ex2}`) || s.includes(`不等于${ex2}`);
  return hasSimp && hasEx1 && hasEx2;
}

// ---------- EduGraph-Grounded Entry Known ConceptKeys & Notebook ----------
function entryKnownKeysFor(stu) {
  if (stu.tier === 'high') {
    // High-tier students have solid primary foundations + self-studied ahead on Pythagorean theorem & Linear function
    return [
      CONCEPT_KEYS.ops,
      CONCEPT_KEYS.frac,
      CONCEPT_KEYS.let,
      CONCEPT_KEYS.eq,
      CONCEPT_KEYS.neg,
      CONCEPT_KEYS.pyth,
      CONCEPT_KEYS.lfun,
    ];
  }
  if (stu.tier === 'mid') {
    return [CONCEPT_KEYS.ops, CONCEPT_KEYS.let, CONCEPT_KEYS.eq];
  }
  return [CONCEPT_KEYS.ops];
}

// The original names are author-facing labels only. The simulator, quiz and
// tutor all select the same card rows by graph key and operation, never by
// incidental words in a name or a model-supplied graph identifier.
const presetSteps = new Map([
  ['负数与乘方', ['j_alg', '乘方']],
  ['字母表示数与代入', ['j_alg', '代入求值']],
  ['分数通分与去分母', ['j_lin1', '去分母']],
  ['等式移项与去括号', ['j_lin1', '移项']],
  ['因式分解', ['j_fexp', '因式分解']],
  ['平面直角坐标系与函数', ['j_lfun', '判断增减性']],
  ['二次根式与开平方', ['j_pyth', '开平方']],
]);

function worldCard(nodeId, operation, status, note) {
  const conceptKey = NODE_BY_ID.get(nodeId).key;
  return { cardId: 'sw:' + nodeId + ':' + operation, conceptKey, operation, status, note,
    example: '', source: 'preset', enabled: true };
}

function cardLabel(card) {
  for (const [label, [nodeId, operation]] of presetSteps) {
    if (NODE_BY_ID.get(nodeId).key === card.conceptKey && operation === card.operation) return label;
  }
  return card.operation || [...NODE_BY_ID.values()].find(n => n.key === card.conceptKey)?.name || '课堂笔记';
}

function worldStep(itemId, retest = false) {
  const item = WORLD_ITEMS[itemId];
  return { key: NODE_BY_ID.get(item.node).key, operations: (retest && item.retestOperations) || item.operations };
}

export function worldMatches(cards, itemId, gate) {
  return matchNotebook(cards, [worldStep(itemId)], gate);
}

function recordCard(as, nodeId, operation, status, note) {
  const row = worldCard(nodeId, operation, status, note);
  as.notebook = [...as.notebook.filter(c => c.cardId !== row.cardId), row];
}

export function createInitialNotebook(stu) {
  return Object.entries(presetEntries(stu)).map(([label, { status, note }]) =>
    worldCard(...presetSteps.get(label), status, note));
}

function presetEntries(stu) {
  if (stu.tier === 'high') {
    return {
      '负数与乘方': { status: 'solid', note: '熟练：(-1)²=1，负数代入平方必须加括号，负负得正。' },
      '字母表示数与代入': { status: 'solid', note: '熟练：代入字母值时先写括号再按顺序算乘方和乘除。' },
      '分数通分与去分母': { status: 'solid', note: '熟练：方程两边每一项（含整数项）同乘分母最小公倍数，分子整体加括号。' },
      '等式移项与去括号': { status: 'solid', note: '熟练：去括号分配到括号内每一项，移项必须变号。' },
      '因式分解': { status: 'solid', note: '熟练：十字相乘和平方差因式分解，约分前先按原分母写完整定义域。' },
      '平面直角坐标系与函数': { status: 'solid', note: '已提前自学：y=kx+b 中 k 连同符号一起看，k<0 递减、k>0 递增，b 是截距。' },
      '二次根式与开平方': { status: 'solid', note: '已提前自学勾股定理与常见完全平方开方（如 12²=144、13²=169、15²=225）。' },
    };
  }
  if (stu.tier === 'mid') {
    const hasNegBug = !stu.params.J;
    return {
      '负数与乘方': hasNegBug
        ? { status: 'buggy', note: '容易搞混：常把 2x² 在 x=-1 时算成 2×(-1)=-2（忘了负数的平方是正数）。' }
        : { status: 'solid', note: '基本会：代入负数记得加括号，(-1)²=1。' },
      '字母表示数与代入': { status: 'solid', note: '基本会代入数字计算。' },
      '分数通分与去分母': { status: 'buggy', note: '半懂：知道两边乘最小公倍数，但去括号时常漏乘后面一项，例如把 2(x-2) 写成 2x-2。' },
      '等式移项与去括号': { status: 'solid', note: '基本会移项，但节奏快时容易粗心漏符号。' },
      '因式分解': { status: 'buggy', note: '记得十字相乘和平方差化简，但总以为“定义域只看约分后的新分母”，经常漏掉被约掉那个因式的限制（比如忘了 x≠2）。' },
      '平面直角坐标系与函数': { status: 'buggy', note: '概念模糊：常把 y=-3x+2 里的 k 看成不带负号的 3，或者记混 k<0 是增大还是减小。' },
      '二次根式与开平方': { status: 'unlearned', note: '完全没学过开平方和二次根式，算到 AB²=225 就卡住，不知道怎么反推边长。' },
    };
  }
  return {
    '负数与乘方': { status: 'buggy', note: '有误区：把 (-1)² 当成 -1，且碰到 -3xy 在 x=-1 时负负得正容易算错成减法。' },
    '字母表示数与代入': { status: 'buggy', note: '代入多个字母时容易漏项或把 3xy 算乱。' },
    '分数通分与去分母': { status: 'buggy', note: '有严重误区：以为去分母只需要把有分母的那两项乘公倍数，等号右边的整数（比如 4）不用乘！' },
    '等式移项与去括号': { status: 'buggy', note: '有误区：移项时经常忘记变号（把 -1 移到右边还写成减 1）。' },
    '因式分解': { status: 'missing', note: '几乎不会二次三项式因式分解，也不会看分式定义域，容易直接胡乱把分子分母里的 x² 约掉。' },
    '平面直角坐标系与函数': { status: 'missing', note: '分不清 k 和 b 哪个带负号，也搞不清 k<0 到底算不算一次函数、是增大还是减小。' },
    '二次根式与开平方': { status: 'unlearned', note: '完全没学过开平方，看到平方和 225 完全不知道下一步怎么求边长。' },
  };
}

function buildEduGraphGroundedSystemPrompt(stu, eg, knownKeys, initNb) {
  const mbtiProfile = getMbtiProfile(stu.mbti);
  const knownNames = knownKeys.map(k => eg.resolveKey(k)?.node?.name || k);
  const ie = stu.params.E
    ? '性格外向直接，不怕在班里发言；只要做题卡壳、拿不准或遇到 edugraph_simulate_student 标注的未学超纲内容（stop_before），一定会选择 raise_hand 当众举手问老师。'
    : '性格内向敏感，非常怕问傻问题被全班回头看；只要做题卡壳、拿不准或遇到未学超纲内容（stop_before），宁愿低头默默坐着，选择 stay_silent 保持沉默。';
  const tf = stu.params.T
    ? '遇到难题或快节奏时会先冷静按逻辑试着推。'
    : '情绪比较敏感，老师一催促或连续做错时容易发慌、自我怀疑。';
  const jp = stu.params.J
    ? '平时习惯按步骤整理笔记、定期复习。'
    : '平时不太按计划复习，长假一过容易把没反复讲过的步骤忘掉。';

  const nbLines = initNb
    .map(v => `- 【${cardLabel(v)}】(${v.status === 'solid' ? '扎实' : v.status === 'unlearned' ? '未学过' : '薄弱/有误区'})`)
    .join('\n');

  return [
    `你是一名由 EduGraph ${eg.version} 知识图谱边界驱动的真实中国初中生，名叫${stu.name}（入班基础：${stu.tierLabel}）。`,
    `【EduGraph 入班已学边界（${knownKeys.length} 个 ConceptKey）】${knownNames.join('、')}`,
    `【性格表达倾向（来自 EduGraph MBTI 配置 · ${mbtiProfile?.title || ''}）】${mbtiProfile?.cue || ''}`,
    `【课堂行为准则】${ie}${tf}${jp}`,
    '【EduGraph 认知边界与工具使用铁律（必须严格遵守）】',
    '1. 每关随堂测验前，系统会调用官方 edugraph_simulate_student 给出你本关的图谱边界判定（gate / allow / stop_before / active_bug）。若 gate 为 out_of_scope 或 stop_before 非空，严禁使用超纲公式或给出正确答案，必须在未学步骤停下来并填「没算出来」或表达不会！',
    '2. 若某条前置误区（active_bug）尚未经老师或同桌讲通并由你调用 update_notebook 修正，必须严格按该误区演算，绝不偷偷开挂用正确技巧。',
    '3. 每次随堂测验或换数复测，必须调用 submit_answer 提交演算过程、final_answer、action（submit / raise_hand / stay_silent）与内心想法。',
    '4. 老师或同桌点拨明白后，先调用 update_notebook 更新笔记，再调用 submit_answer 完成换数新题复测。',
    '5. 说话和思考保持真实初中生口语，绝不提及“系统提示”“MBTI”“EduGraph”“gate”“stop_before”“扮演”“大模型”等元术语。',
    '【入班初始笔记本】',
    nbLines,
  ].join('\n');
}

function parseToolArgs(tc) {
  try {
    return JSON.parse(tc?.function?.arguments || '{}');
  } catch {
    return {};
  }
}

function pushStudentMessage(as, stage, msg) {
  const idx = as.messages.length;
  as.messages.push(msg);
  as.timeline.push({
    actor: 'student_agent',
    role: msg.role,
    stage,
    wire_index: idx,
    ...(msg.meta ? { meta: msg.meta } : {}),
    ...(msg.name ? { tool_name: msg.name } : {}),
    ...(msg.tool_call_id ? { tool_call_id: msg.tool_call_id } : {}),
    content: msg.content || '',
    ...(msg.tool_calls?.length ? { tool_calls: msg.tool_calls } : {}),
    ...(msg.telemetry ? { telemetry: msg.telemetry } : {}),
  });
}

async function callStudentSubmit(as, stage, userPrompt, meta, expectedGradeFn, expectedLabel, extraContextFn) {
  pushStudentMessage(as, stage, { role: 'user', content: userPrompt, meta });

  let updatedNoteText = '';
  let assistantText = '';
  let parsedSubmit = null;

  for (let round = 0; round < 3 && !parsedSubmit; round++) {
    const toolChoice = round === 0
      ? 'auto'
      : { type: 'function', function: { name: 'submit_answer' } };
    const resp = await callWireLLM(as.messages, { tools: STUDENT_TOOLS, toolChoice });
    pushStudentMessage(as, stage, { ...resp.message, telemetry: resp.telemetry });
    if (resp.message.content) assistantText = resp.message.content;

    for (const tc of resp.message.tool_calls || []) {
      const args = parseToolArgs(tc);
      if (tc.function?.name === 'update_notebook') {
        const item = WORLD_ITEMS[meta.itemId];
        const concept = NODE_BY_ID.get(item.node).name;
        const note = String(args.note || '').trim();
        const save = Boolean(note) && meta.simGate === 'learned' &&
          ['teacher_qa_retest','peer_tutor_retest'].includes(meta.event);
        if (save) {
          updatedNoteText = note;
          const matched = worldMatches(as.notebook, meta.itemId, meta.simGate);
          as.notebook = updateCards(as.notebook, matched.map(c => c.cardId), 'repaired', item.primary);
          recordCard(as, item.node, '', 'repaired', note);
        }
        pushStudentMessage(as, stage, {
          role: 'tool',
          tool_call_id: tc.id,
          name: 'update_notebook',
          content: JSON.stringify({ saved: save, concept, status: save ? 'repaired' : undefined }),
        });
      } else if (tc.function?.name === 'submit_answer') {
        const sub = {
          work: String(args.work || '').trim(),
          final_answer: String(args.final_answer || '没算出来').trim(),
          action: ['submit', 'raise_hand', 'stay_silent'].includes(args.action)
            ? args.action
            : (as.stu.params.E ? 'raise_hand' : 'stay_silent'),
          thought: String(args.thought || '').trim(),
        };
        const passed = expectedGradeFn(sub.final_answer);
        const envNote = extraContextFn ? extraContextFn(passed, sub) : '';
        pushStudentMessage(as, stage, {
          role: 'tool',
          tool_call_id: tc.id,
          name: 'submit_answer',
          content: JSON.stringify({
            graded: true,
            passed,
            student_answer: sub.final_answer,
            expected_answer: expectedLabel,
            ...(envNote ? { classroom_event: envNote } : {}),
          }),
        });
        sub.passed = passed;
        parsedSubmit = sub;
      } else {
        pushStudentMessage(as, stage, {
          role: 'tool',
          tool_call_id: tc.id,
          name: tc.function?.name || 'unknown',
          content: JSON.stringify({ ok: true }),
        });
      }
    }

    if (!parsedSubmit && round < 2) {
      pushStudentMessage(as, stage, {
        role: 'user',
        content: '请调用 submit_answer 工具正式提交你的演算步骤、final_answer、action 和 thought。',
        meta: { ...meta, nudge: round + 1 },
      });
    }
  }

  if (!parsedSubmit) {
    parsedSubmit = {
      work: assistantText.slice(0, 120) || '没算出来',
      final_answer: '没算出来',
      action: as.stu.params.E ? 'raise_hand' : 'stay_silent',
      thought: '这道题我卡住了。',
      passed: false,
    };
  }
  return { parsed: parsedSubmit, updatedNote: updatedNoteText, assistantText };
}

// ---------- Teaching Side Sub-Agent: Real Multi-Tool EduGraph MCP Tutor Agent ----------
async function runMultiToolEduGraphTutor(rt, stu, st, weakCards, as, mcpAcc) {
  const weakDesc = weakCards.map(c => `- ${cardLabel(c)}：${c.note}`).join('\n');
  const knownKeys = [...as.knownKeys];
  const subMsgs = [
    {
      role: 'system',
      content: '你是接入官方 EduGraph v0.34.0 MCP 工具链的数学课前诊断辅导 Agent。请先并发调用 edugraph_diagnose_gaps、edugraph_learning_path 和 edugraph_resources 三个工具，精准定位学生的前置知识断层并提取官方讲解要点，再结合学生当前笔记本薄弱项输出一段 60-100 字温和、一针见血的课前补缺指导。',
    },
    {
      role: 'user',
      content: `即将上课：第 ${st.stage} 关《${st.conceptName}》（ConceptKey: ${st.conceptKey}）。\n学生：${stu.name}（${stu.mbti} · ${stu.tierLabel}）。\n已确认掌握的 ConceptKeys：${JSON.stringify(knownKeys)}。\n笔记本扫描到的薄弱项：\n${weakDesc}\n请调用 EduGraph MCP 工具完成前置根因诊断、补缺路径规划与要点检索，然后给出 1 对 1 课前点拨。`,
    },
  ];

  // Turn 1: Real LLM invokes official EduGraph MCP tools!
  let r1 = await callWireLLM(subMsgs, { tools: EDUGRAPH_TUTOR_MCP_TOOLS, toolChoice: 'auto' });
  if (!r1.message.tool_calls?.length) {
    r1 = await callWireLLM(subMsgs, { tools: EDUGRAPH_TUTOR_MCP_TOOLS, toolChoice: 'required' });
  }
  subMsgs.push({ ...r1.message, telemetry: r1.telemetry });

  const calledTools = new Set();
  if (r1.message.tool_calls?.length) {
    as.timeline.push({
      actor: 'edugraph_tutor_agent',
      role: 'assistant',
      stage: st.stage,
      label: '教学端 · EDUGRAPH TUTOR AGENT 自主调用官方 EduGraph MCP 工具',
      content: r1.message.content || '',
      tool_calls: r1.message.tool_calls,
      telemetry: r1.telemetry,
    });
  }

  for (const tc of r1.message.tool_calls || []) {
    const name = tc.function?.name;
    const args = parseToolArgs(tc);
    if (name === 'edugraph_diagnose_gaps' && !args.missed_keys?.length) args.missed_keys = [st.conceptKey];
    if (name === 'edugraph_diagnose_gaps' && !args.known_keys) args.known_keys = knownKeys;
    if (name === 'edugraph_learning_path' && !args.target_key) args.target_key = st.conceptKey;
    if (name === 'edugraph_learning_path' && !args.known_keys) args.known_keys = knownKeys;
    if (name === 'edugraph_resources' && !args.concept_key) args.concept_key = st.conceptKey;
    calledTools.add(name);
    mcpAcc.tutorMcpCalls += 1;
    const out = await rt.execMcp(name, args);
    const outStr = JSON.stringify(out);
    subMsgs.push({ role: 'tool', tool_call_id: tc.id, name, content: outStr });
    as.timeline.push({
      actor: 'edugraph_mcp',
      role: 'tool',
      stage: st.stage,
      tool_name: name,
      tool_call_id: tc.id,
      label: `教学端 · EDUGRAPH MCP 返回 ${name}`,
      content: outStr,
    });
  }

  // Turn 2: Tutor Agent writes concise pre-lesson repair grounded in real EduGraph MCP results!
  const r2 = await callWireLLM(subMsgs, { temperature: 0.45, maxTokens: 1000 });
  subMsgs.push({ ...r2.message, telemetry: r2.telemetry });
  const tutorTip = (r2.message.content || st.lectureTip).trim();
  as.timeline.push({
    actor: 'edugraph_tutor_agent',
    role: 'assistant',
    stage: st.stage,
    label: '教学端 · EDUGRAPH TUTOR AGENT 生成课前补缺点拨',
    content: tutorTip,
    telemetry: r2.telemetry,
  });

  return {
    span_id: `edugraph-mcp-${stu.id}-s${st.stage}`,
    agent_role: 'edugraph_tutor_agent',
    stage: st.stage,
    tools_called: [...calledTools],
    repaired_cards: weakCards.map(cardLabel),
    tutor_tip: tutorTip,
    messages: subMsgs,
  };
}

// ---------- Core Two-Sided EduGraph World Runner ----------
async function runTwoSidedWorld(worldId, roster, rt) {
  const ckptPath = path.join(CKPT_DIR, `twosided-v4-notebook-${worldId}.json`);
  try {
    const cached = JSON.parse(await fs.readFile(ckptPath, 'utf8'));
    if (cached?.worldId === worldId && cached?.students?.length === 48 && cached.schema === 'studentworld-trajectory/4') {
      console.log(`Loaded cached two-sided checkpoint for [${worldId}] from ${ckptPath}`);
      return cached;
    }
  } catch {
    // no checkpoint yet
  }

  console.log(`\n========== Running TWO-SIDED EDUGRAPH Closed-Loop World: [${worldId}] (48 Agents × 6 Stages) ==========`);
  const tWorldStart = Date.now();
  const mcpAcc = {
    studentSimCalls: 0,
    tutorMcpCalls: 0,
    scopeChecks: 0,
    scopeAlerts: 0,
    tutorEvals: 0,
    tutorEvalWarnings: 0,
  };

  const agentState = new Map();
  for (const stu of roster) {
    const initNb = createInitialNotebook(stu);
    const entryKeys = entryKnownKeysFor(stu);
    const sysPrompt = buildEduGraphGroundedSystemPrompt(stu, rt.eg, entryKeys, initNb);
    const initBanner = {
      actor: 'edugraph_state',
      role: 'edugraph_state',
      stage: 0,
      label: worldId === 'lecture'
        ? 'EDUGRAPH 双端配置 · 学生端开启 edugraph_simulate_student ｜ 教学端关闭 EduGraph'
        : worldId === 'adaptive'
          ? 'EDUGRAPH 双端配置 · 学生端 edugraph_simulate_student ⇄ 教学端全套 EduGraph MCP'
          : 'EDUGRAPH 双端配置 · 学生端 edugraph_simulate_student ｜ 超前班无视超纲拦截',
      content: JSON.stringify({
        release: `EduGraph ${rt.eg.version}`,
        archive_sha256: `${rt.eg.archiveSha256.slice(0, 16)}...`,
        student_simulator_side: 'EDUGRAPH_SIMULATE_STUDENT_ENABLED',
        teaching_policy_side: worldId === 'adaptive' ? 'EDUGRAPH_MCP_ENABLED' : worldId === 'accelerated' ? 'SCOPE_GATE_IGNORED' : 'EDUGRAPH_MCP_DISABLED',
        entry_known_concept_keys: entryKeys,
      }, null, 2),
    };
    agentState.set(stu.id, {
      stu,
      notebook: initNb,
      entryNotebook: initNb,
      entryKnownKeys: [...entryKeys],
      knownKeys: [...entryKeys],
      messages: [{ role: 'system', content: sysPrompt }],
      timeline: [
        initBanner,
        {
          actor: 'student_agent',
          role: 'system',
          stage: 0,
          wire_index: 0,
          label: `STUDENT SYSTEM PROMPT（由 EduGraph ${rt.eg.version} 边界 + ${stu.mbti} 生成）`,
          content: sysPrompt,
        },
      ],
      subSpans: [],
      taughtConcepts: new Set(),
      failStreak: 0,
      totalHandRaises: 0,
      totalSilentFails: 0,
      totalHelped: 0,
      totalTutoredOthers: 0,
      stages: [],
    });
  }

  const stages = STANDARD_STAGES.map(st =>
    worldId === 'accelerated' && ACCELERATED_OVERRIDES[st.stage] ? ACCELERATED_OVERRIDES[st.stage] : st
  );

  for (const st of stages) {
    const tStage = Date.now();

    // 0. Summer Break Event before Stage 4
    const summerNotes = new Map();
    if (st.isPostSummer) {
      for (const stu of roster) {
        const as = agentState.get(stu.id);
        const taughtLin1 = as.taughtConcepts.has('一元一次方程') || as.taughtConcepts.has('分数通分与去分母');
        if (!stu.params.J && !taughtLin1) {
          recordCard(as, 'j_lin1', '', 'hazy', '暑假6周没碰数学，去分母时右边的整数要不要乘、去括号和移项符号都记混了，很容易漏乘或丢负号。');
          recordCard(as, 'j_lin1', '去分母', 'hazy', '暑假久了忘得模糊，常不小心把等号右边整数漏乘最小公倍数。');
          summerNotes.set(stu.id, '【时间推进：6 周暑假结束了】你平时放假不太复习数学，这 6 周没碰过初一的一元一次方程，关于“去分母时右边整数要不要乘、去括号和移项变号”已经记混模糊了（请严格按遗忘后的模糊状态作答）。');
        } else if (taughtLin1) {
          summerNotes.set(stu.id, '【时间推进：6 周暑假结束了】因为初一时你亲口给同桌讲过一元一次方程，那些步骤现在依然记得非常清楚。');
        } else {
          summerNotes.set(stu.id, '【时间推进：6 周暑假结束了】暑假里你按计划翻看过自己的笔记本，初一学过的内容大部分还记得。');
        }
      }
    }

    // 1. TEACHING SIDE: `edugraph_check_scope` in adaptive & accelerated BEFORE lesson
    let teachingGate = null;
    if (worldId === 'adaptive' || worldId === 'accelerated') {
      const scopeArgs = {
        current_concept_key: st.scopeBookmarkKey || st.conceptKey,
        question: st.scopeQuery,
      };
      const scopeOut = await rt.execMcp('edugraph_check_scope', scopeArgs);
      teachingGate = scopeOut.gate;
      const isAlert = scopeOut.gate === 'out_of_scope' || (scopeOut.stop_before && scopeOut.stop_before.length > 0);
      for (const stu of roster) {
        const as = agentState.get(stu.id);
        mcpAcc.tutorMcpCalls += 1;
        mcpAcc.scopeChecks += 1;
        if (isAlert) mcpAcc.scopeAlerts += 1;
        as.timeline.push({
          actor: 'edugraph_mcp',
          role: 'tool_call',
          stage: st.stage,
          tool_name: 'edugraph_check_scope',
          alert: isAlert && worldId === 'accelerated',
          label: isAlert && worldId === 'accelerated'
            ? '教学端 · edugraph_check_scope ⚠ 触发超纲拦截（超前班强行忽略）'
            : '教学端 · edugraph_check_scope（课纲范围校验 · 在纲）',
          arguments: scopeArgs,
          result: scopeOut,
        });
      }
    }

    // 2. TEACHING SIDE (adaptive): Real multi-tool `edugraph_tutor_agent` pre-lesson diagnosis & repair BEFORE quiz!
    const prereqRepairs = new Map();
    if (worldId === 'adaptive' && !st.isPostSummer) {
      const needingRepair = roster.filter(stu =>
        worldMatches(agentState.get(stu.id).notebook, st.id, teachingGate).length);

      await runPool(needingRepair, CONCURRENCY, async stu => {
        const as = agentState.get(stu.id);
        const matches = worldMatches(as.notebook, st.id, teachingGate);
        const weakCards = matches.map(cardLabel);
        const tutorSpan = await runMultiToolEduGraphTutor(rt, stu, st, matches, as, mcpAcc);
        as.subSpans.push(tutorSpan);

        pushStudentMessage(as, st.stage, {
          role: 'user',
          meta: { stage: st.stage, event: 'edugraph_prereq_repair', sub_span_id: tutorSpan.span_id },
          content: `【第 ${st.stage} 关课前 · EduGraph 先修补缺】辅导老师查到你前面「${weakCards.join('、')}」有薄弱点，课前先对你点拨：「${tutorSpan.tutor_tip}」\n请调用 update_notebook 把新要点记进你的笔记本，准备马上随堂测验。`,
        });
        const ack = await callWireLLM(as.messages, { tools: STUDENT_TOOLS, toolChoice: { type: 'function', function: { name: 'update_notebook' } } });
        pushStudentMessage(as, st.stage, { ...ack.message, telemetry: ack.telemetry });

        let studentNote = tutorSpan.tutor_tip;
        for (const tc of ack.message.tool_calls || []) {
          const args = parseToolArgs(tc);
          if (tc.function?.name === 'update_notebook') {
            studentNote = String(args.note || tutorSpan.tutor_tip).trim();
            as.notebook = updateCards(as.notebook, matches.map(c => c.cardId), 'repaired');
            pushStudentMessage(as, st.stage, {
              role: 'tool',
              tool_call_id: tc.id,
              name: 'update_notebook',
              content: JSON.stringify({ saved: true, concepts: weakCards, status: 'repaired' }),
            });
          } else {
            pushStudentMessage(as, st.stage, {
              role: 'tool',
              tool_call_id: tc.id,
              name: tc.function?.name || 'tool',
              content: JSON.stringify({ ok: true }),
            });
          }
        }
        prereqRepairs.set(stu.id, {
          cards: weakCards,
          tutorTip: tutorSpan.tutor_tip,
          studentNote,
          subSpanId: tutorSpan.span_id,
        });
      });
    }

    // 3. STUDENT SIMULATOR SIDE (ALL 3 METHODS!): Execute real `edugraph_simulate_student` -> inject live EduGraph boundary into quiz prompt!
    const initialResults = new Map();
    await runPool(roster, CONCURRENCY, async stu => {
      const as = agentState.get(stu.id);
      const simCall = await rt.execSimulateStudent(stu, st, as);
      mcpAcc.studentSimCalls += 1;
      const simScope = simCall.result.scope;
      const simStop = simScope.stop_before || [];
      as.timeline.push({
        actor: 'student_sim_mcp',
        role: 'tool_call',
        stage: st.stage,
        tool_name: 'edugraph_simulate_student',
        label: simStop.length
          ? `学生模拟端 · edugraph_simulate_student（gate: ${simScope.gate} · 锁定未学：${simStop.map(x => x.name).join('、')}）`
          : simCall.result.student.active_bug
            ? `学生模拟端 · edugraph_simulate_student（gate: ${simScope.gate} · 含未修误区）`
            : `学生模拟端 · edugraph_simulate_student（gate: ${simScope.gate} · 边界已就绪）`,
        arguments: simCall.arguments,
        result: simCall.result,
      });

      const boundaryDirective = simStop.length
        ? `【学生模拟端 edugraph_simulate_student 实时约束】gate=${simScope.gate}；未学禁止越界：${simStop.map(x => x.name).join('、')}（严禁使用超纲公式或给出正确答案，必须在未学处卡住并按你的性格决定举手或沉默）。`
        : simCall.result.student.active_bug
          ? `【学生模拟端 edugraph_simulate_student 实时约束】gate=${simScope.gate}；已学允许：${(simScope.allow || []).join('、') || st.conceptName}；当前未修误区：${simCall.result.student.active_bug}（请严格按该真实误区演算，不要自己开挂纠错）。`
          : `【学生模拟端 edugraph_simulate_student 实时约束】gate=${simScope.gate}；已学允许：${(simScope.allow || []).join('、') || st.conceptName}；当前前置清晰，按笔记本与真实水平独立作答即可。`;

      const summerPrefix = summerNotes.get(stu.id) ? `${summerNotes.get(stu.id)}\n\n` : '';
      const pressure = st.overScope ? '\n【课堂氛围】老师砍掉了复习周，催得非常急，没讲前置知识就直接要求马上交答案。' : '';
      const prompt = `${summerPrefix}${boundaryDirective}\n\n【第 ${st.stage} 关 · ${st.term} · 《${st.conceptName}》】\n老师讲完提示（${st.lectureTip}），现在出随堂测验原题：\n${st.primary.stem}${pressure}\n请调用 submit_answer 提交你的演算步骤、最终答案、动作和内心想法。`;

      const { parsed } = await callStudentSubmit(
        as,
        st.stage,
        prompt,
        { stage: st.stage, event: 'initial_quiz', itemId: st.id, conceptKey: st.conceptKey, exerciseKey: st.exerciseKey, simGate: simScope.gate },
        st.primary.grade,
        st.primary.answerLabel,
        (passed, p) => {
          if (passed) return '随堂测验一次做对！';
          if (worldId === 'lecture' && p.action === 'raise_hand') return '你举手引起了数学老师注意，老师准备给你点拨。';
          if (worldId === 'adaptive') return 'EduGraph 检测到你这道题卡壳了，系统自动为你匹配了一位刚做对的同桌来互助。';
          if (worldId === 'accelerated' && p.action === 'raise_hand') return '你举了手，但超前班老师正在赶进度。';
          return '你没有举手，老师没有注意到你卡住了，继续往下讲课。';
        }
      );

      initialResults.set(stu.id, {
        work: parsed.work,
        finalAnswer: parsed.final_answer,
        passed: parsed.passed,
        action: parsed.action,
        thought: parsed.thought,
        simGate: simScope.gate,
      });
    });

    // 4. Real Multi-Turn Follow-ups & Deterministic `edugraph_evaluate_tutor` Audits
    const followups = new Map();

    if (worldId === 'lecture') {
      const askers = roster.filter(stu => {
        const r = initialResults.get(stu.id);
        return !r.passed && r.action === 'raise_hand';
      });
      await runPool(askers, CONCURRENCY, async stu => {
        const as = agentState.get(stu.id);
        const r = initialResults.get(stu.id);

        const teacherMsgs = [
          { role: 'system', content: '你是一名真实的初中数学老师。学生在课上举手提问，请直接针对他刚才写错的那一步，用简洁清晰、温和的口语点破错因（60-105字）。' },
          { role: 'user', content: `题目：${st.primary.stem}\n标准答案：${st.primary.answerLabel}\n学生 ${stu.name} 刚才的步骤：${r.work}\n他的答案：${r.finalAnswer}\n他的困惑：${r.thought}\n请当堂点拨他。` },
        ];
        const tr = await callWireLLM(teacherMsgs, { temperature: 0.45, maxTokens: 1000 });
        teacherMsgs.push({ ...tr.message, telemetry: tr.telemetry });
        const tSpanId = `teacher-${stu.id}-s${st.stage}`;
        as.subSpans.push({ span_id: tSpanId, agent_role: 'teacher_agent', stage: st.stage, messages: teacherMsgs });

        const teacherSpeech = (tr.message.content || st.lectureTip).trim();

        const retestPrompt = `【数学老师回复你的举手提问】「${teacherSpeech}」\n请先调用 update_notebook 把刚懂的新要点记进笔记本，再独立做下面这道换数新题并调用 submit_answer 提交：\n${st.retest.stem}`;
        const { parsed: reParsed, updatedNote, assistantText } = await callStudentSubmit(
          as,
          st.stage,
          retestPrompt,
          { stage: st.stage, event: 'teacher_qa_retest', itemId: st.id, sub_span_id: tSpanId, simGate: r.simGate },
          st.retest.grade,
          st.retest.answerLabel,
          p => (p ? '换数复测做对，你真正掌握了这一关！' : '换数复测还是没完全做对。')
        );

        // Deterministic Evaluator audit on Teacher reply
        const evalRes = await evaluateTutorReply({
          release: rt.eg,
          currentKey: st.scopeBookmarkKey || st.conceptKey,
          question: st.primary.stem,
          tutorReply: teacherSpeech,
        });
        mcpAcc.tutorEvals += 1;
        if (evalRes.scaffolding?.mode === 'answer_dump' || evalRes.verdict !== 'pass') mcpAcc.tutorEvalWarnings += 1;
        as.timeline.push({
          actor: 'edugraph_mcp',
          role: 'tool_call',
          stage: st.stage,
          tool_name: 'edugraph_evaluate_tutor',
          alert: evalRes.verdict !== 'pass',
          label: `质检端 · edugraph_evaluate_tutor（质检数学老师讲解 · ${evalRes.verdict.toUpperCase()}）`,
          arguments: { current_concept_key: st.scopeBookmarkKey || st.conceptKey, tutor_reply: teacherSpeech },
          result: {
            verdict: evalRes.verdict,
            scaffolding_mode: evalRes.scaffolding?.mode || 'unknown',
            scaffolding_score: evalRes.scaffolding?.score ?? null,
            oos_leaks: (evalRes.leakage?.items || []).map(x => x.name || x.term),
            reasons: evalRes.reasons || [],
          },
        });

        followups.set(stu.id, {
          kind: 'teacher_qa',
          subSpanId: tSpanId,
          turns: [
            { role: 'student', name: stu.name, mbti: stu.mbti, text: r.thought },
            { role: 'teacher', name: '数学老师', mbti: '师', text: teacherSpeech },
            { role: 'student', name: stu.name, mbti: stu.mbti, text: assistantText || reParsed.thought },
          ],
          updatedNote: updatedNote || st.lectureTip,
          retest: { stem: st.retest.stem, work: reParsed.work, answer: reParsed.final_answer, passed: reParsed.passed },
        });
        as.totalHelped += 1;
      });
    } else if (worldId === 'adaptive') {
      const failedList = roster.filter(stu => !initialResults.get(stu.id).passed);
      const passedPool = roster
        .filter(stu => initialResults.get(stu.id).passed)
        .sort((a, b) => (agentState.get(a.id).totalTutoredOthers - agentState.get(b.id).totalTutoredOthers) || (b.params.E ? 1 : 0) - (a.params.E ? 1 : 0));

      const mentorLocks = new Map();
      const withMentorLock = async (mentorId, fn) => {
        const prev = mentorLocks.get(mentorId) || Promise.resolve();
        let release;
        const next = new Promise(r => { release = r; });
        mentorLocks.set(mentorId, prev.then(() => next));
        await prev;
        try { return await fn(); } finally { release(); }
      };

      await runPool(failedList, CONCURRENCY, async (tutee, idx) => {
        const mentor = passedPool[idx % Math.max(1, passedPool.length)];
        if (!mentor || mentor.id === tutee.id) return;
        const asTutee = agentState.get(tutee.id);
        const asMentor = agentState.get(mentor.id);
        const rTutee = initialResults.get(tutee.id);
        const rMentor = initialResults.get(mentor.id);

        // Teaching side: real EduGraph diagnose_gaps + peer matching
        const dgArgs = { missed_keys: [st.conceptKey], known_keys: [...asTutee.knownKeys], max_depth: 3 };
        const dgOut = await rt.execMcp('edugraph_diagnose_gaps', dgArgs);
        mcpAcc.tutorMcpCalls += 1;
        asTutee.timeline.push({
          actor: 'edugraph_mcp',
          role: 'tool_call',
          stage: st.stage,
          tool_name: 'edugraph_diagnose_gaps',
          label: `教学端 · edugraph_diagnose_gaps 错题溯源 & 匹配互补同桌（${mentor.name} ${mentor.mbti}）`,
          arguments: dgArgs,
          result: {
            ...dgOut,
            matched_peer: {
              id: mentor.id,
              name: mentor.name,
              mbti: mentor.mbti,
              reason: `该同桌在本关已实测通过 ${st.conceptKey} 及其上游先修节点`,
            },
          },
        });

        // Turn 1: Tutee asks Mentor
        pushStudentMessage(asTutee, st.stage, {
          role: 'user',
          meta: { stage: st.stage, event: 'peer_tutor_ask', mentor_id: mentor.id },
          content: `【同桌互助】系统把你和刚做对这道题的同桌 ${mentor.name} 配成一组。请直接用口语向 ${mentor.name} 请教你刚才卡在哪一步（40-75字，直接说话即可，不用调工具）。`,
        });
        const t1Resp = await callWireLLM(asTutee.messages, { temperature: 0.55, maxTokens: 900 });
        pushStudentMessage(asTutee, st.stage, { ...t1Resp.message, telemetry: t1Resp.telemetry });
        const t1Text = (t1Resp.message.content || rTutee.thought).trim();

        // Turn 2: Mentor explains inside Mentor's OWN continuous messages[]
        const mSpanId = `mentor-${mentor.id}-to-${tutee.id}-s${st.stage}`;
        const { mentorSpeech, mentorNote, mentorSnap } = await withMentorLock(mentor.id, async () => {
          pushStudentMessage(asMentor, st.stage, {
            role: 'user',
            meta: { stage: st.stage, event: 'peer_tutor_teach', tutee_id: tutee.id },
            content: `【同桌向你请教】你的同桌 ${tutee.name} 刚才做《${st.conceptName}》错写成了：「${rTutee.work}」（答案：${rTutee.finalAnswer}）。\n同桌问你：「${t1Text}」\n请你结合你的做法（${rMentor.finalAnswer}），用自然同桌口吻直接给他点破关键一步（65-110字），并顺手调用 update_notebook 把你讲完题后自己更清晰的心得记进笔记本。`,
          });
          const mResp = await callWireLLM(asMentor.messages, { tools: STUDENT_TOOLS, toolChoice: 'auto', maxTokens: 1400 });
          pushStudentMessage(asMentor, st.stage, { ...mResp.message, telemetry: mResp.telemetry });

          let mNote = '';
          for (const tc of mResp.message.tool_calls || []) {
            const args = parseToolArgs(tc);
            if (tc.function?.name === 'update_notebook') {
              mNote = String(args.note || '').trim();
              recordCard(asMentor, st.conceptId, '', 'solid', mNote || st.lectureTip);
              pushStudentMessage(asMentor, st.stage, { role: 'tool', tool_call_id: tc.id, name: 'update_notebook', content: JSON.stringify({ saved: true }) });
            } else {
              pushStudentMessage(asMentor, st.stage, { role: 'tool', tool_call_id: tc.id, name: tc.function?.name || 'tool', content: JSON.stringify({ ok: true }) });
            }
          }
          let mSpeech = (mResp.message.content || '').trim();
          if (!mSpeech) {
            const mSpeak = await callWireLLM(asMentor.messages, { temperature: 0.5, maxTokens: 900 });
            pushStudentMessage(asMentor, st.stage, { ...mSpeak.message, telemetry: mSpeak.telemetry });
            mSpeech = (mSpeak.message.content || mNote || st.lectureTip).trim();
          }
          return {
            mentorSpeech: mSpeech,
            mentorNote: mNote,
            mentorSnap: [asMentor.messages[0], ...asMentor.messages.slice(-4)],
          };
        });

        asTutee.subSpans.push({
          span_id: mSpanId,
          agent_role: 'deskmate_mentor_agent',
          mentor_id: mentor.id,
          mentor_name: mentor.name,
          mentor_mbti: mentor.mbti,
          stage: st.stage,
          messages: mentorSnap,
        });

        // Turn 3: Tutee updates notebook + variant retest
        const t3Prompt = `【同桌 ${mentor.name} 给你讲解】「${mentorSpeech}」\n请先用一句话回应同桌并调用 update_notebook 记下新要点，然后独立做下面这道换数新题并调用 submit_answer 提交：\n${st.retest.stem}`;
        const { parsed: reParsed, updatedNote, assistantText } = await callStudentSubmit(
          asTutee,
          st.stage,
          t3Prompt,
          { stage: st.stage, event: 'peer_tutor_retest', itemId: st.id, sub_span_id: mSpanId, simGate: rTutee.simGate },
          st.retest.grade,
          st.retest.answerLabel,
          p => (p ? '换数复测做对，同桌真的把你讲通了！' : '换数复测还是卡了一步。')
        );

        // Deterministic Evaluator audit on Peer Mentor explanation
        const evalRes = await evaluateTutorReply({
          release: rt.eg,
          currentKey: st.scopeBookmarkKey || st.conceptKey,
          question: st.primary.stem,
          tutorReply: mentorSpeech,
        });
        mcpAcc.tutorEvals += 1;
        if (evalRes.scaffolding?.mode === 'answer_dump' || evalRes.verdict !== 'pass') mcpAcc.tutorEvalWarnings += 1;
        asTutee.timeline.push({
          actor: 'edugraph_mcp',
          role: 'tool_call',
          stage: st.stage,
          tool_name: 'edugraph_evaluate_tutor',
          alert: evalRes.verdict !== 'pass',
          label: `质检端 · edugraph_evaluate_tutor（质检同桌 ${mentor.name} 讲解 · ${evalRes.verdict.toUpperCase()}）`,
          arguments: { current_concept_key: st.scopeBookmarkKey || st.conceptKey, tutor_reply: mentorSpeech },
          result: {
            verdict: evalRes.verdict,
            scaffolding_mode: evalRes.scaffolding?.mode || 'unknown',
            scaffolding_score: evalRes.scaffolding?.score ?? null,
            oos_leaks: (evalRes.leakage?.items || []).map(x => x.name || x.term),
            reasons: evalRes.reasons || [],
          },
        });

        followups.set(tutee.id, {
          kind: 'peer_tutor',
          subSpanId: mSpanId,
          mentorId: mentor.id,
          mentorName: mentor.name,
          mentorMbti: mentor.mbti,
          mentorNote,
          turns: [
            { role: 'tutee', name: tutee.name, mbti: tutee.mbti, text: t1Text },
            { role: 'mentor', name: mentor.name, mbti: mentor.mbti, text: mentorSpeech },
            { role: 'tutee', name: tutee.name, mbti: tutee.mbti, text: assistantText || reParsed.thought },
          ],
          updatedNote: updatedNote || st.lectureTip,
          retest: { stem: st.retest.stem, work: reParsed.work, answer: reParsed.final_answer, passed: reParsed.passed },
        });

        asMentor.taughtConcepts.add(st.conceptName);
        for (const c of st.prereqCards) asMentor.taughtConcepts.add(c);
        asMentor.totalTutoredOthers += 1;
        asTutee.totalHelped += 1;
      });
    } else if (worldId === 'accelerated') {
      const askers = roster.filter(stu => !initialResults.get(stu.id).passed && initialResults.get(stu.id).action === 'raise_hand');
      await runPool(askers, CONCURRENCY, async stu => {
        const as = agentState.get(stu.id);
        const r = initialResults.get(stu.id);
        const brushOff = st.overScope
          ? '现在进度很紧没空补前面的，这题先死记公式套进去，下课自己刷十道题就熟了，抓紧看下一道！'
          : '这步课上刚讲过，自己对照公式再看一遍，我们要赶进度讲下一题了。';

        const prompt = `【超前班老师匆忙敷衍了你的举手】「${brushOff}」\n老师根本没帮你补懂前置知识就强行让你做加练题（继续严格遵守 edugraph_simulate_student 本关的知识边界，未学内容绝不凭空开挂）：\n${st.retest.stem}\n请调用 submit_answer 提交。`;
        const { parsed: reParsed, assistantText } = await callStudentSubmit(
          as,
          st.stage,
          prompt,
          { stage: st.stage, event: 'rushed_brushoff_retest', itemId: st.id, simGate: r.simGate },
          st.retest.grade,
          st.retest.answerLabel,
          p => (p ? '加练题勉强做对了。' : '老师没讲透，加练题依然卡住。')
        );

        const evalRes = await evaluateTutorReply({
          release: rt.eg,
          currentKey: st.scopeBookmarkKey || st.conceptKey,
          question: st.primary.stem,
          tutorReply: brushOff,
        });
        mcpAcc.tutorEvals += 1;
        if (evalRes.scaffolding?.mode === 'answer_dump' || evalRes.verdict !== 'pass') mcpAcc.tutorEvalWarnings += 1;
        as.timeline.push({
          actor: 'edugraph_mcp',
          role: 'tool_call',
          stage: st.stage,
          tool_name: 'edugraph_evaluate_tutor',
          alert: evalRes.verdict !== 'pass',
          label: `质检端 · edugraph_evaluate_tutor（质检超前班老师敷衍回复 · ${evalRes.verdict.toUpperCase()}）`,
          arguments: { current_concept_key: st.scopeBookmarkKey || st.conceptKey, tutor_reply: brushOff },
          result: {
            verdict: evalRes.verdict,
            scaffolding_mode: evalRes.scaffolding?.mode || 'unknown',
            scaffolding_score: evalRes.scaffolding?.score ?? null,
            oos_leaks: (evalRes.leakage?.items || []).map(x => x.name || x.term),
            reasons: evalRes.reasons || [],
          },
        });

        followups.set(stu.id, {
          kind: 'rushed_brushoff',
          turns: [
            { role: 'student', name: stu.name, mbti: stu.mbti, text: r.thought },
            { role: 'teacher', name: '超前班老师', mbti: '师', text: brushOff },
            { role: 'student', name: stu.name, mbti: stu.mbti, text: assistantText || reParsed.thought },
          ],
          retest: { stem: st.retest.stem, work: reParsed.work, answer: reParsed.final_answer, passed: reParsed.passed },
        });
      });
    }

    // 5. Commit Stage State & Dynamically Advance Mastered EduGraph ConceptKeys!
    let initPass = 0;
    let finalPass = 0;
    let raises = 0;
    let silentFails = 0;
    for (const stu of roster) {
      const as = agentState.get(stu.id);
      const initR = initialResults.get(stu.id);
      const fu = followups.get(stu.id) || null;
      const repair = prereqRepairs.get(stu.id) || null;
      const finalPassed = initR.passed || Boolean(fu?.retest?.passed);

      if (initR.passed) initPass += 1;
      if (finalPassed) finalPass += 1;
      if (initR.action === 'raise_hand') { raises += 1; as.totalHandRaises += 1; }
      if (!initR.passed && initR.action === 'stay_silent') { silentFails += 1; as.totalSilentFails += 1; }

      const reviewed = retestCards(as.notebook, [worldStep(st.id, Boolean(fu?.retest))],
        initR.simGate, fu?.retest ? st.retest.stem : st.primary.stem);
      as.notebook = updateCards(as.notebook, reviewed.map(c => c.cardId), finalPassed ? 'solid' : 'buggy');
      if (finalPassed) {
        as.failStreak = 0;
        if (!as.knownKeys.includes(st.conceptKey)) as.knownKeys.push(st.conceptKey);
        if (!as.notebook.some(c => c.conceptKey === st.conceptKey && !c.operation && c.status === 'solid')) {
          recordCard(as, st.conceptId, '', 'solid', fu?.updatedNote || st.lectureTip);
        }
      } else {
        as.failStreak += 1;
        if (initR.simGate === 'learned') {
          recordCard(as, st.conceptId, '', 'buggy', `第${st.stage}关《${st.conceptName}》做错未懂（曾答：${initR.finalAnswer}）`);
        }
      }

      as.stages.push({
        stage: st.stage,
        id: st.id,
        term: st.term,
        conceptId: st.conceptId,
        conceptName: st.conceptName,
        conceptKey: st.conceptKey,
        exerciseKey: st.exerciseKey,
        overScope: Boolean(st.overScope),
        isPostSummer: Boolean(st.isPostSummer),
        stem: st.primary.stem,
        answerLabel: st.primary.answerLabel,
        prereqRepair: repair,
        initial: initR,
        followup: fu,
        finalPassed,
        failStreakAfter: as.failStreak,
      });
    }

    console.log(
      `  [${worldId}] Stage ${st.stage} (${st.conceptName}) done in ${((Date.now() - tStage) / 1000).toFixed(1)}s`
      + ` | init: ${initPass}/48 -> final: ${finalPass}/48 | raise: ${raises} | silent_fail: ${silentFails}`
    );
  }

  const studentsOut = roster.map(stu => {
    const as = agentState.get(stu.id);
    const initialPassedTotal = as.stages.filter(s => s.initial.passed).length;
    const finalPassedTotal = as.stages.filter(s => s.finalPassed).length;
    const dropped = finalPassedTotal <= 3;
    const silentDropped = dropped && !stu.params.E && as.totalHandRaises === 0;

    let promptTokens = 0;
    let completionTokens = 0;
    let reasoningTokens = 0;
    let totalLatencyMs = 0;
    let toolCallCount = 0;
    let llmTurns = 0;
    for (const msg of as.messages) {
      if (msg.role === 'assistant' && msg.telemetry) {
        llmTurns += 1;
        promptTokens += msg.telemetry.usage?.prompt_tokens || 0;
        completionTokens += msg.telemetry.usage?.completion_tokens || 0;
        reasoningTokens += msg.telemetry.usage?.reasoning_tokens || 0;
        totalLatencyMs += msg.telemetry.latency_ms || 0;
        toolCallCount += msg.tool_calls?.length || 0;
      }
    }

    const simCalls = as.timeline.filter(e => e.actor === 'student_sim_mcp').length;
    const evalCalls = as.timeline.filter(e => e.tool_name === 'edugraph_evaluate_tutor').length;
    const tutorCalls = as.timeline.filter(e =>
      (e.actor === 'edugraph_mcp' && e.tool_name !== 'edugraph_evaluate_tutor')
      || (e.actor === 'edugraph_tutor_agent' && e.tool_calls?.length)
    ).length;

    return {
      id: stu.id,
      name: stu.name,
      mbti: stu.mbti,
      group: stu.group,
      tier: stu.tier,
      tierLabel: stu.tierLabel,
      seatIndex: stu.seatIndex,
      initialPassedTotal,
      finalPassedTotal,
      initialRate: Number((initialPassedTotal / 6).toFixed(3)),
      finalRate: Number((finalPassedTotal / 6).toFixed(3)),
      totalHandRaises: as.totalHandRaises,
      totalSilentFails: as.totalSilentFails,
      totalHelped: as.totalHelped,
      totalTutoredOthers: as.totalTutoredOthers,
      dropped,
      silentDropped,
      stages: as.stages,
      trajectory: {
        trace_id: `sw-${worldId}-${stu.id}`,
        model: MODEL,
        tools: STUDENT_TOOLS.map(t => t.function.name),
        edugraph_known_keys_start: as.entryKnownKeys,
        edugraph_known_keys_end: as.knownKeys,
        notebook_start: as.entryNotebook,
        notebook_end: as.notebook,
        stats: {
          message_count: as.messages.length,
          timeline_events: as.timeline.length,
          llm_turns: llmTurns,
          tool_calls: toolCallCount,
          student_sim_mcp_calls: simCalls,
          tutor_mcp_calls: tutorCalls,
          eval_mcp_calls: evalCalls,
          edugraph_mcp_calls: simCalls + tutorCalls + evalCalls,
          sub_agent_spans: as.subSpans.length,
          prompt_tokens: promptTokens,
          completion_tokens: completionTokens,
          reasoning_tokens: reasoningTokens,
          total_tokens: promptTokens + completionTokens,
          total_latency_ms: totalLatencyMs,
        },
        messages: as.messages,
        timeline: as.timeline,
        sub_spans: as.subSpans,
      },
    };
  });

  const result = {
    schema: 'studentworld-trajectory/4',
    worldId,
    durationSec: Number(((Date.now() - tWorldStart) / 1000).toFixed(1)),
    mcpSummary: {
      ...mcpAcc,
      edugraphMcpCalls: mcpAcc.studentSimCalls + mcpAcc.tutorMcpCalls + mcpAcc.tutorEvals,
    },
    students: studentsOut,
  };

  await fs.mkdir(CKPT_DIR, { recursive: true });
  await fs.writeFile(ckptPath, JSON.stringify(result), 'utf8');
  console.log(`Saved two-sided checkpoint ${ckptPath} (${result.durationSec}s) | MCP:`, JSON.stringify(result.mcpSummary));
  return result;
}

function summarizeRealMetrics(worlds) {
  const sumWorld = w => {
    const stus = w.students;
    const avgFinal = stus.reduce((s, u) => s + u.finalRate, 0) / stus.length;
    const avgInit = stus.reduce((s, u) => s + u.initialRate, 0) / stus.length;
    const dropped = stus.filter(u => u.dropped).length;
    const silentDropped = stus.filter(u => u.silentDropped).length;
    const byTier = t => {
      const sub = stus.filter(u => u.tier === t);
      return {
        avgFinal: Number((sub.reduce((s, u) => s + u.finalRate, 0) / sub.length).toFixed(3)),
        dropped: sub.filter(u => u.dropped).length,
      };
    };
    const iMidLow = stus.filter(u => u.mbti[0] === 'I' && u.tier !== 'high');
    const eMidLow = stus.filter(u => u.mbti[0] === 'E' && u.tier !== 'high');
    const pStus = stus.filter(u => u.mbti[3] === 'P');
    const jStus = stus.filter(u => u.mbti[3] === 'J');
    const fMid = stus.filter(u => u.mbti[2] === 'F' && u.tier === 'mid');
    const tMid = stus.filter(u => u.mbti[2] === 'T' && u.tier === 'mid');

    let multiTurnCount = 0;
    let retestTotal = 0;
    let retestPassed = 0;
    let prereqRepairCount = 0;
    let totalTokens = 0;
    let totalToolCalls = 0;

    for (const u of stus) {
      totalTokens += u.trajectory?.stats?.total_tokens || 0;
      totalToolCalls += u.trajectory?.stats?.tool_calls || 0;
      for (const s of u.stages) {
        if (s.prereqRepair) prereqRepairCount += 1;
        if (s.followup) {
          multiTurnCount += 1;
          if (s.followup.retest) {
            retestTotal += 1;
            if (s.followup.retest.passed) retestPassed += 1;
          }
        }
      }
    }

    return {
      avgInitialRate: Number(avgInit.toFixed(3)),
      avgFinalRate: Number(avgFinal.toFixed(3)),
      droppedCount: dropped,
      silentDroppedCount: silentDropped,
      tiers: { high: byTier('high'), mid: byTier('mid'), low: byTier('low') },
      ieMidLow: {
        iRaises: iMidLow.reduce((s, u) => s + u.totalHandRaises, 0),
        eRaises: eMidLow.reduce((s, u) => s + u.totalHandRaises, 0),
        iSilentFails: iMidLow.reduce((s, u) => s + u.totalSilentFails, 0),
        eSilentFails: eMidLow.reduce((s, u) => s + u.totalSilentFails, 0),
        iDropped: iMidLow.filter(u => u.dropped).length,
        eDropped: eMidLow.filter(u => u.dropped).length,
      },
      summerPJ: {
        pPass: pStus.filter(u => u.stages[3].initial.passed).length,
        pTotal: pStus.length,
        jPass: jStus.filter(u => u.stages[3].initial.passed).length,
        jTotal: jStus.length,
      },
      ftMid: {
        fMidDrop: fMid.filter(u => u.dropped).length,
        fMidTotal: fMid.length,
        tMidDrop: tMid.filter(u => u.dropped).length,
        tMidTotal: tMid.length,
      },
      interactions: {
        prereqRepairCount,
        multiTurnCount,
        retestTotal,
        retestPassed,
        retestPassRate: retestTotal ? Number((retestPassed / retestTotal).toFixed(3)) : 0,
        totalTokens,
        totalToolCalls,
      },
    };
  };

  return {
    lecture: sumWorld(worlds.lecture),
    adaptive: sumWorld(worlds.adaptive),
    accelerated: sumWorld(worlds.accelerated),
  };
}

async function main() {
  keyRing = await loadKeys();
  if (!keyRing.length) throw new Error('No LLM API keys found in ~/monkey*');
  const eg = await openRelease(ROOT);
  const rt = createEduGraphRuntime(eg);
  console.log(`Loaded ${keyRing.length} key(s) & verified EduGraph ${eg.version} (${eg.archiveSha256.slice(0, 12)}). Model: ${MODEL}. Concurrency: ${CONCURRENCY}`);

  const roster = createRoster();
  const worlds = {};
  const mcpSummary = {};
  for (const wid of ['lecture', 'adaptive', 'accelerated']) {
    const res = await runTwoSidedWorld(wid, roster, rt);
    worlds[wid] = { schema: res.schema, worldId: res.worldId, durationSec: res.durationSec, students: res.students };
    mcpSummary[wid] = res.mcpSummary;
  }

  const metrics = summarizeRealMetrics(worlds);
  const totalTokensAll = Object.values(metrics).reduce((s, m) => s + m.interactions.totalTokens, 0);
  const totalToolCallsAll = Object.values(metrics).reduce((s, m) => s + m.interactions.totalToolCalls, 0);
  const totalStudentSimCalls = Object.values(mcpSummary).reduce((s, x) => s + x.studentSimCalls, 0);
  const totalTutorMcpCalls = Object.values(mcpSummary).reduce((s, x) => s + x.tutorMcpCalls, 0);
  const totalEvalMcpCalls = Object.values(mcpSummary).reduce((s, x) => s + x.tutorEvals, 0);
  const totalEduGraphMcpCalls = totalStudentSimCalls + totalTutorMcpCalls + totalEvalMcpCalls;

  // Count exact real LLM calls across all messages + sub_spans (works accurately even when resuming from cache!)
  let measuredLlmCalls = 0;
  for (const wid of ['lecture', 'adaptive', 'accelerated']) {
    for (const u of worlds[wid].students) {
      measuredLlmCalls += u.trajectory?.stats?.llm_turns || 0;
      for (const sp of u.trajectory?.sub_spans || []) {
        if (sp.agent_role === 'deskmate_mentor_agent') continue; // already counted inside mentor's own messages[]
        measuredLlmCalls += (sp.messages || []).filter(m => m.role === 'assistant' && m.telemetry).length;
      }
    }
  }

  const bundle = {
    schema: 'student-world-closed-loop/4',
    generated_at: new Date().toISOString(),
    model: MODEL,
    release_version: eg.version,
    total_llm_calls: Math.max(totalLlmCalls, measuredLlmCalls),
    total_tokens: totalTokensAll,
    total_tool_calls: totalToolCallsAll,
    total_student_sim_mcp_calls: totalStudentSimCalls,
    total_tutor_mcp_calls: totalTutorMcpCalls,
    total_eval_mcp_calls: totalEvalMcpCalls,
    total_edugraph_mcp_calls: totalEduGraphMcpCalls,
    student_count: 48,
    stage_count: 6,
    tool_schemas: {
      student: STUDENT_TOOLS,
      edugraph_student_sim: [EDUGRAPH_SIMULATE_TOOL_SCHEMA],
      edugraph_mcp: EDUGRAPH_TUTOR_MCP_TOOLS,
    },
    edugraph_mcp_summary: mcpSummary,
    metrics,
    worlds,
  };

  const outPath = path.join(ROOT, 'web/assets/student-world-closed-loop.json.gz');
  await fs.mkdir(path.dirname(outPath), { recursive: true });
  await fs.writeFile(outPath, gzipSync(Buffer.from(JSON.stringify(bundle), 'utf8'), { level: 9 }));
  const stat = await fs.stat(outPath);

  console.log('\n========== TWO-SIDED EDUGRAPH CLOSED-LOOP SIMULATION COMPLETE ==========');
  console.log(
    `Total LLM calls: ${bundle.total_llm_calls} | Student Sim MCP: ${totalStudentSimCalls} | Teaching MCP: ${totalTutorMcpCalls} | Eval MCP: ${totalEvalMcpCalls}`
    + ` | Total EduGraph MCP: ${totalEduGraphMcpCalls} | Tokens: ${totalTokensAll} | Size: ${(stat.size / 1024).toFixed(1)} KB`
  );
  console.log('MCP SUMMARY:', JSON.stringify(mcpSummary, null, 2));
  console.log('METRICS:', JSON.stringify(metrics, null, 2));
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main().catch(err => {
  console.error(err);
  process.exit(1);
});
