/**
 * StudentWorld — 100% Real Closed-Loop Multi-Agent Classroom Explorer
 * Powered directly by web/assets/student-world-closed-loop.json.gz (48 real LLM Student Agents × 6 real graded stages × 3 teaching methods).
 * Zero synthetic scores, zero fabricated transcripts.
 */
import {
  MBTI_GROUPS,
  MBTI_META,
  WORLDS,
} from './student-world-engine.mjs';
import { worldTask, readWorldPractice } from './student-world-notebook.mjs';
import { matchNotebook, retestCards, normalizeNotebook, CARD_STATUS, CUSTOM_STORAGE_KEY } from './student-notebook.mjs';
import { createModel } from './model.mjs';
import { buildAdjacency } from './student-engine.mjs';
import { checkCourseScope } from './student-analysis.mjs';
import { enrollmentFor } from './student-enrollment.mjs';
import { catalog, profileCourses, filterPlacements } from './student-curriculum.mjs';

const WORLD_IDS = ['lecture', 'adaptive', 'accelerated'];
const ACTION_LABEL = {
  submit: '直接交卷',
  raise_hand: '主动举手问老师',
  stay_silent: '卡住了，没敢举手',
};
const TIER_SHORT = { high: '好', mid: '中', low: '弱' };

function esc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function pct(v) {
  return `${Math.round((Number(v) || 0) * 100)}%`;
}

function stageStatusOf(stRec) {
  if (!stRec) return { cls: 'steady', short: '—', label: '未测' };
  if (stRec.initial.passed) return { cls: 'thriving', short: '一次对', label: '初测一次做对' };
  if (stRec.finalPassed) return { cls: 'steady', short: '讲通了', label: stRec.followup?.kind === 'peer_tutor' ? '同桌讲通·复测过关' : '问老师讲通·复测过关' };
  if (stRec.initial.action === 'stay_silent') return { cls: 'silent', short: '没举手错', label: '做错且没敢举手' };
  return { cls: 'dropped', short: '仍没过', label: '举手后复测仍未过' };
}

function matchesFilter(stu, stRec, filter) {
  if (filter === 'all') return true;
  if (filter === 'dropped') return stu.dropped;
  if (filter === 'silent') return !stRec.initial.passed && stRec.initial.action === 'stay_silent';
  if (filter === 'multiturn') return Boolean(stRec.followup);
  if (filter === 'I') return stu.mbti[0] === 'I';
  if (filter === 'E') return stu.mbti[0] === 'E';
  if (filter === 'F') return stu.mbti[2] === 'F';
  if (filter === 'P') return stu.mbti[3] === 'P';
  return true;
}

function buildStageChartSVG(worldData, currentStage) {
  const W = 440;
  const H = 172;
  const pad = { top: 16, right: 18, bottom: 26, left: 32 };
  const iw = W - pad.left - pad.right;
  const ih = H - pad.top - pad.bottom;
  const xOf = s => pad.left + ((s - 1) / 5) * iw;
  const yOf = v => pad.top + (1 - Math.max(0, Math.min(1, v))) * ih;

  const stus = worldData.students;
  const stageStats = [1, 2, 3, 4, 5, 6].map(s => {
    const idx = s - 1;
    const initRate = stus.filter(u => u.stages[idx].initial.passed).length / stus.length;
    const finalRate = stus.filter(u => u.stages[idx].finalPassed).length / stus.length;
    const iRate = stus.filter(u => u.mbti[0] === 'I' && u.tier !== 'high' && u.stages[idx].finalPassed).length / 16;
    const eRate = stus.filter(u => u.mbti[0] === 'E' && u.tier !== 'high' && u.stages[idx].finalPassed).length / 16;
    return { s, initRate, finalRate, iRate, eRate };
  });

  const poly = key => stageStats.map(d => `${xOf(d.s).toFixed(1)},${yOf(d[key]).toFixed(1)}`).join(' ');

  const grid = [0.25, 0.5, 0.75, 1].map(v => {
    const y = yOf(v).toFixed(1);
    return `<line x1="${pad.left}" y1="${y}" x2="${W - pad.right}" y2="${y}" stroke="#ece9df" stroke-width="1"/><text x="${pad.left - 5}" y="${Number(y) + 3}" text-anchor="end" font-size="9" fill="#7a7e73" font-family="var(--font-mono)">${Math.round(v * 100)}</text>`;
  }).join('');

  // Summer band at Stage 4
  const sumX = xOf(4) - 18;
  const summerBand = `<rect x="${sumX.toFixed(1)}" y="${pad.top}" width="36" height="${ih}" rx="4" fill="#f3f1e8"/><text x="${xOf(4).toFixed(1)}" y="${pad.top + 10}" text-anchor="middle" font-size="8.5" fill="#7a7e73">暑假后</text>`;

  const xLabels = ['S1 代数式', 'S2 方程/勾股', 'S3 方程组/函数', 'S4 返校抽查', 'S5 分式', 'S6 一次函数']
    .map((lbl, i) => `<text x="${xOf(i + 1).toFixed(1)}" y="${H - 6}" text-anchor="${i === 0 ? 'start' : i === 5 ? 'end' : 'middle'}" font-size="8.5" fill="${i + 1 === currentStage ? '#1d1f1b' : '#7a7e73'}" font-weight="${i + 1 === currentStage ? '700' : '400'}">${lbl}</text>`)
    .join('');

  const cur = stageStats[currentStage - 1];
  const curX = xOf(currentStage).toFixed(1);

  return `
    <svg class="sw-chart-svg" data-chart="stage" viewBox="0 0 ${W} ${H}" role="img" aria-label="6关真题通过率走势">
      ${summerBand}
      ${grid}
      <polyline fill="none" stroke="#9b9f93" stroke-width="1.6" stroke-dasharray="4 3" points="${poly('initRate')}"/>
      <polyline fill="none" stroke="#7d334c" stroke-width="2" points="${poly('iRate')}"/>
      <polyline fill="none" stroke="#34507d" stroke-width="2" points="${poly('eRate')}"/>
      <polyline fill="none" stroke="#228260" stroke-width="2.4" points="${poly('finalRate')}"/>
      <line x1="${curX}" y1="${pad.top}" x2="${curX}" y2="${H - pad.bottom}" stroke="#1d1f1b" stroke-width="1.2" stroke-dasharray="2 2"/>
      <circle cx="${curX}" cy="${yOf(cur.finalRate).toFixed(1)}" r="4" fill="#228260" stroke="#fffefa" stroke-width="1.5"/>
      <circle cx="${curX}" cy="${yOf(cur.eRate).toFixed(1)}" r="3.4" fill="#34507d" stroke="#fffefa" stroke-width="1.4"/>
      <circle cx="${curX}" cy="${yOf(cur.iRate).toFixed(1)}" r="3.4" fill="#7d334c" stroke="#fffefa" stroke-width="1.4"/>
      ${xLabels}
    </svg>
  `;
}

function getStageTimelineMeta(stu, stageNum) {
  const tl = stu?.trajectory?.timeline || [];
  let simEv = null;
  let scopeEv = null;
  let evalEv = null;
  for (const ev of tl) {
    if (ev.stage !== stageNum) continue;
    if (ev.actor === 'student_sim_mcp' && ev.tool_name === 'edugraph_simulate_student') simEv = ev;
    if (ev.actor === 'edugraph_mcp' && ev.tool_name === 'edugraph_check_scope') scopeEv = ev;
    if (ev.tool_name === 'edugraph_evaluate_tutor') evalEv = ev;
  }
  return { simEv, scopeEv, evalEv };
}

function summarizeEvalAudit(evalEv) {
  if (!evalEv?.result) return null;
  const r = evalEv.result;
  const reasons = r.reasons || [];
  const hasUnackOos = reasons.some(x => /outside the student current scope/i.test(x));
  const hasLeak = (r.oos_leaks || []).length > 0;
  let zhReason = '通过质检，未发现超纲剧透';
  if (hasLeak) zhReason = `检测到超纲词泄露：${r.oos_leaks.join('、')}`;
  else if (hasUnackOos) zhReason = '未告知学生该题已超出当前学段范围';
  else if (r.scaffolding_mode === 'answer_dump') zhReason = '偏直接给结论，缺少反问启发引导';
  return {
    verdict: String(r.verdict || 'pass').toUpperCase(),
    isWarn: r.verdict !== 'pass',
    mode: r.scaffolding_mode || 'unknown',
    zhReason,
  };
}

function renderSingleStageTrace(stRec, stu, options = {}) {
  const opts = options ?? {};
  const compact = Boolean(opts.compact);
  const st = stageStatusOf(stRec);
  const { simEv, scopeEv, evalEv } = getStageTimelineMeta(stu, stRec.stage);

  // ① 模拟学生：本关 EduGraph 知识边界摘要
  const simScope = simEv?.result?.scope;
  const simBug = simEv?.result?.student?.active_bug;
  const simStopNames = (simScope?.stop_before || []).map(x => x.name).filter(Boolean);
  const simAllowNames = (simScope?.allow || []).map(x => x.name).filter(Boolean);
  const simBarHtml = !compact && simScope ? `
    <div class="sw-pillar-inline is-sim">
      <span class="sw-pillar-chip is-sim">① 模拟学生</span>
      <span><code>edugraph_simulate_student</code> · gate: <strong>${esc(simScope.gate)}</strong>${simStopNames.length ? ` · 锁定未学：<strong>${esc(simStopNames.join('、'))}</strong>` : ` · 已学允许：${esc(simAllowNames.join('、') || stRec.conceptName)}`}${simBug ? ` · 携带误区：${esc(simBug.slice(0, 48))}${simBug.length > 48 ? '…' : ''}` : ''}</span>
    </div>
  ` : '';

  // ② 辅助教学：超纲提醒 / 课前补缺
  const scopeAlertHtml = !compact && scopeEv?.alert ? `
    <div class="sw-pillar-inline is-alert">
      <span class="sw-pillar-chip is-alert">② 辅助教学 · 超纲报警</span>
      <span><code>edugraph_check_scope</code> 已拦截超纲内容（${esc((scopeEv.result?.stop_before || []).map(x => x.name).join('、') || '超纲')}），但超前班老师强行忽略。</span>
    </div>
  ` : '';

  const repairHtml = stRec.prereqRepair ? `
    <div class="sw-step-card is-repair">
      <div class="sw-step-label">② 辅助教学 · 课前 EduGraph 先修查缺补漏（补：${esc(stRec.prereqRepair.cards.join('、'))}）</div>
      <p><strong>老师课前点拨：</strong>“${esc(stRec.prereqRepair.tutorTip)}”</p>
      <p class="sw-note-line"><strong>${esc(stu.name)}写进笔记本：</strong>${esc(stRec.prereqRepair.studentNote)}</p>
    </div>
  ` : '';

  const fu = stRec.followup;
  const fuTitle = fu?.kind === 'peer_tutor'
    ? `② 辅助教学 · 多轮同桌讲题（${esc(fu.mentorName)} ${fu.mentorMbti} ⇄ ${esc(stu.name)} ${stu.mbti}）`
    : fu?.kind === 'teacher_qa'
      ? '② 辅助教学 · 举手后的真实师生多轮对话'
      : fu?.kind === 'rushed_brushoff'
        ? '② 辅助教学 · 举手后遭超前班老师敷衍催促'
        : '';

  const evalSummary = summarizeEvalAudit(evalEv);
  const evalBadgeHtml = !compact && evalSummary ? `
    <div class="sw-pillar-inline is-eval">
      <span class="sw-pillar-chip is-eval">③ 教学评估</span>
      <span><code>edugraph_evaluate_tutor</code> 判定 <strong>${esc(evalSummary.verdict)}</strong>（${esc(evalSummary.mode)}）：${esc(evalSummary.zhReason)}</span>
    </div>
  ` : '';

  const followupHtml = fu ? `
    <div class="sw-step-card is-dialogue">
      <div class="sw-step-label">${fuTitle}</div>
      <div class="sw-turn-list">
        ${(fu.turns || []).map(t => `
          <div class="sw-turn is-${t.role === 'mentor' || t.role === 'teacher' ? 'tutor' : 'tutee'}">
            <div class="sw-turn-who"><strong>${esc(t.name)}</strong>${t.mbti && t.mbti !== '师' ? `（${esc(t.mbti)}）` : ''}</div>
            <p>“${esc(t.text)}”</p>
          </div>
        `).join('')}
      </div>
      ${fu.updatedNote ? `<p class="sw-note-line"><strong>更新进笔记本：</strong>${esc(fu.updatedNote)}</p>` : ''}
      ${fu.mentorNote ? `<p class="sw-note-line"><strong>同桌 ${esc(fu.mentorName)} 自留讲题笔记：</strong>${esc(fu.mentorNote)}</p>` : ''}
      ${evalBadgeHtml}
      ${fu.retest ? `
        <div class="sw-retest-box is-${fu.retest.passed ? 'pass' : 'fail'}">
          <div class="sw-retest-head">
            <strong>③ 教学评估 · 换数新题迁移复测</strong>
            <span class="sw-grade-pill is-${fu.retest.passed ? 'pass' : 'fail'}">${fu.retest.passed ? '✓ 复测做对' : '✗ 复测仍错'}</span>
          </div>
          <div class="sw-retest-stem">${esc(fu.retest.stem)}</div>
          <p class="sw-work-line"><strong>草稿演算：</strong>${esc(fu.retest.work)}</p>
          <p class="sw-ans-line"><strong>复测答案：</strong><code>${esc(fu.retest.answer)}</code></p>
        </div>
      ` : ''}
    </div>
  ` : (!stRec.initial.passed ? `<div class="sw-silent-miss">没有触发任何老师或同桌帮助——这道错题和困惑原封不动留进了笔记本，带向下一关。</div>` : '');

  return `
    <div class="sw-trace-stage-block${compact ? ' is-compact' : ''}">
      <div class="sw-stage-banner">
        <div>
          <strong>第 ${stRec.stage} 关 · ${esc(stRec.term)} · <a href="./#/concept/${encodeURIComponent(stRec.conceptKey)}" target="_blank" rel="noopener">《${esc(stRec.conceptName)}》</a></strong>
          ${stRec.overScope ? '<span class="sw-pill-warn">提前超纲</span>' : ''}
        </div>
        <span class="sw-grade-pill is-${stRec.finalPassed ? 'pass' : 'fail'}">${st.label}</span>
      </div>
      ${scopeAlertHtml}
      ${repairHtml}
      ${simBarHtml}
      <div class="sw-step-card is-attempt">
        <div class="sw-step-label">① 模拟学生 · 随堂原题真实作答（自主决策：${ACTION_LABEL[stRec.initial.action] || stRec.initial.action}）</div>
        <div class="sw-trace-stem"><strong>课堂原题：</strong>${esc(stRec.stem)}（标准答案：<code>${esc(stRec.answerLabel)}</code>）</div>
        <p class="sw-work-line"><strong>${esc(stu.name)}演算：</strong>${esc(stRec.initial.work)}</p>
        <p class="sw-ans-line">
          <strong>写下答案：</strong><code>${esc(stRec.initial.finalAnswer)}</code>
          <span class="sw-grade-pill is-${stRec.initial.passed ? 'pass' : 'fail'}">${stRec.initial.passed ? '✓ 客观判对' : '✗ 客观判错'}</span>
        </p>
        <p class="sw-thought-line"><strong>心里想法：</strong>“${esc(stRec.initial.thought)}”</p>
      </div>
      ${followupHtml}
    </div>
  `;
}

function buildRealInsights(bundle) {
  const m = bundle.metrics;
  const lec = bundle.worlds.lecture;
  const ada = bundle.worlds.adaptive;
  const acc = bundle.worlds.accelerated;
  const find = (w, id) => w.students.find(u => u.id === id);

  return [
    {
      id: 'ie-closed-loop',
      tabTitle: '① 内向生 0 举手全掉队，外向生靠举手拉回一半',
      metric: `内向掉队 ${m.lecture.ieMidLow.iDropped}/16 vs 外向 ${m.lecture.ieMidLow.eDropped}/16`,
      tag: '发现 1 · 自主举手 vs 沉默',
      title: '同一批基础薄弱的学生，内向生一个都没举手全掉队，外向生靠举手拉回了一半',
      body: `教法 1 教学端关闭 EduGraph、按课表统一讲时，中低基础 32 名 Agent 全部自主调用 submit_answer 决策“举手还是沉默”：16 名外向生主动举手 ${m.lecture.ieMidLow.eRaises} 次，经过 ${m.lecture.interactions.multiTurnCount} 轮师生对话，换数新题复测通过率达 ${pct(m.lecture.interactions.retestPassRate)}，掉队降到 ${m.lecture.ieMidLow.eDropped}/16（基础弱的外向生几乎全拉回）；16 名内向生举手 ${m.lecture.ieMidLow.iRaises} 次，最终掉队 ${m.lecture.ieMidLow.iDropped}/16。换成教法 2 教学端开启 EduGraph MCP 课前补缺 + 同桌互助后，内向生掉队降到 ${m.adaptive.ieMidLow.iDropped}/16。`,
      bars: [
        { label: `统一讲 · 内向中低层（举手 ${m.lecture.ieMidLow.iRaises} 次）`, value: m.lecture.ieMidLow.iDropped / 16, text: `${m.lecture.ieMidLow.iDropped} / 16 掉队`, tone: 'silent' },
        { label: `统一讲 · 外向中低层（举手 ${m.lecture.ieMidLow.eRaises} 次，复测 ${pct(m.lecture.interactions.retestPassRate)} 过）`, value: Math.max(0.02, m.lecture.ieMidLow.eDropped / 16), text: `${m.lecture.ieMidLow.eDropped} / 16 掉队`, tone: 'good' },
        { label: `先补基础+同桌 · 内向中低层`, value: Math.max(0.02, m.adaptive.ieMidLow.iDropped / 16), text: `${m.adaptive.ieMidLow.iDropped} / 16 掉队`, tone: 'good' },
      ],
      jump: { world: 'lecture', stage: 2, studentId: 'stu-isfp-low', filter: 'I' },
      examples: [
        { label: '例1 · 秦小柔(ISFP) vs 袁欣怡(ESFJ)', kind: 'pair_trajectory', world: 'lecture', left: find(lec, 'stu-isfp-low'), right: find(lec, 'stu-esfj-low'), focusStage: 2 },
        { label: '例2 · 杨墨轩(INTJ) vs 潘晴川(ENFJ)', kind: 'pair_trajectory', world: 'lecture', left: find(lec, 'stu-intj-low'), right: find(lec, 'stu-enfj-low'), focusStage: 1 },
        { label: '例3 · 安小禾(INFP) vs 董可可(ENFP)', kind: 'pair_trajectory', world: 'lecture', left: find(lec, 'stu-infp-low'), right: find(lec, 'stu-enfp-low'), focusStage: 2 },
      ],
    },
    {
      id: 'summer-peer',
      tabTitle: '② 暑假返校抽查：J 型守住，P 型几乎忘光',
      metric: `J 型 ${m.lecture.summerPJ.jPass}/24 vs P 型 ${m.lecture.summerPJ.pPass}/24`,
      tag: '发现 2 · 暑假衰减与同桌多轮拉回',
      title: '过完 6 周暑假直接抽查方程，随性型（P）大片忘光，但同桌 3 轮讲题能拉回来',
      body: (() => {
        const adaSummerFail = ada.students.filter(u => !u.stages[3].initial.passed).length;
        const adaSummerFinal = ada.students.filter(u => u.stages[3].finalPassed).length;
        return `第 4 关刚过完暑假直接考《一元一次方程》：(x−3)/4+(x−1)/2=4。统一讲班里，计划型（J）直接做对 ${m.lecture.summerPJ.jPass}/24，随性型（P）仅做对 ${m.lecture.summerPJ.pPass}/24。而在教法 2 里，返校抽查做错的 ${adaSummerFail} 名同学全部经 EduGraph 溯源匹配进入真实 3 轮双 Agent 同桌讲题并调用 update_notebook，换数新题 (x+1)/4+(x+1)/2=3 复测达到 ${adaSummerFinal}/48 过关。`;
      })(),
      bars: [
        { label: '统一讲 · 暑假返校抽查 · 计划型（J）一次做对', value: m.lecture.summerPJ.jPass / 24, text: `${m.lecture.summerPJ.jPass} / 24 人`, tone: 'mid' },
        { label: '统一讲 · 暑假返校抽查 · 随性型（P）一次做对', value: Math.max(0.02, m.lecture.summerPJ.pPass / 24), text: `${m.lecture.summerPJ.pPass} / 24 人`, tone: 'warn' },
        { label: '先补基础+同桌 · 暑假返校初测 · 计划型（J）', value: m.adaptive.summerPJ.jPass / 24, text: `${m.adaptive.summerPJ.jPass} / 24 人`, tone: 'good' },
        {
          label: '先补基础+同桌 · 同桌 3 轮讲题后返校复测',
          value: ada.students.filter(u => u.stages[3].finalPassed).length / 48,
          text: `${ada.students.filter(u => u.stages[3].finalPassed).length} / 48 过关`,
          tone: 'good',
        },
      ],
      jump: { world: 'adaptive', stage: 4, studentId: 'stu-isfp-mid', filter: 'multiturn' },
      examples: ['stu-isfp-mid', 'stu-entp-high', 'stu-enfp-high', 'stu-intp-high'].map((id, i) => {
        const u = find(ada, id);
        const fu = u?.stages?.[3]?.followup;
        const suffix = u?.tier === 'high' ? '学霸' : '';
        const mLabel = fu?.mentorName ? ` ← ${fu.mentorName}(${fu.mentorMbti})` : '';
        return { label: `例${i + 1} · ${u.name}(${u.mbti}${suffix})${mLabel}`, kind: 'single_stage', world: 'adaptive', stu: u, stage: 4 };
      }),
    },
    {
      id: 'overscope-brushoff',
      tabTitle: '③ 提前赶进度：学霸全过，32 名中低层全崩',
      metric: `掉队 ${m.accelerated.droppedCount}/48 · 敷衍复测率仅 ${pct(m.accelerated.interactions.retestPassRate)}`,
      tag: '发现 3 · 提前超纲与敷衍的后果',
      title: '砍掉复习提前硬讲勾股定理和一次函数：16 名学霸全过，32 名中低层全军覆没',
      body: `教法 3 提前塞入初二《勾股定理》和《一次函数》后，16 位基础好的学霸靠已有抽象功底全部过关（0 掉队、均分 ${pct(m.accelerated.tiers.high.avgFinal)}），制造出“超前有效”的假象；但 32 名中低层学生全部掉队（${m.accelerated.droppedCount}/48）。更致命的是：外向生疯狂举手 ${m.accelerated.ieMidLow.eRaises} 次，老师敷衍催促后，换数复测通过率从教法 1 的 ${pct(m.lecture.interactions.retestPassRate)} 断崖暴跌到 ${pct(m.accelerated.interactions.retestPassRate)}（${m.accelerated.interactions.retestPassed}/${m.accelerated.interactions.retestTotal}）。`,
      bars: [
        { label: '提前赶进度 · 基础好学霸（16人）掉队', value: Math.max(0.02, m.accelerated.tiers.high.dropped / 16), text: `${m.accelerated.tiers.high.dropped} / 16 掉队`, tone: 'good' },
        { label: '提前赶进度 · 中等层（16人）掉队', value: m.accelerated.tiers.mid.dropped / 16, text: `${m.accelerated.tiers.mid.dropped} / 16 掉队`, tone: 'bad' },
        { label: '提前赶进度 · 基础弱层（16人）掉队', value: m.accelerated.tiers.low.dropped / 16, text: `${m.accelerated.tiers.low.dropped} / 16 掉队`, tone: 'bad' },
        { label: `举手换数复测率：认真讲 ${pct(m.lecture.interactions.retestPassRate)} vs 赶进度敷衍`, value: Math.max(0.03, m.accelerated.interactions.retestPassRate), text: `${pct(m.accelerated.interactions.retestPassRate)}（${m.accelerated.interactions.retestPassed}/${m.accelerated.interactions.retestTotal}）`, tone: 'bad' },
      ],
      jump: { world: 'accelerated', stage: 2, studentId: 'stu-enfp-mid', filter: 'dropped' },
      examples: [
        { label: '例1 · 陶乐怡(ENFP) 举手被敷衍仍卡死', kind: 'single_stage', world: 'accelerated', stu: find(acc, 'stu-enfp-mid'), stage: 2 },
        { label: '例2 · 沈知行(INTJ) vs 林浅予(INFP) 同做勾股', kind: 'pair_trajectory', world: 'accelerated', left: find(acc, 'stu-intj-high'), right: find(acc, 'stu-infp-mid'), focusStage: 2 },
        { label: '例3 · 黄暖阳(ESFJ) 举手被敷衍复测失败', kind: 'single_stage', world: 'accelerated', stu: find(acc, 'stu-esfj-mid'), stage: 2 },
      ],
    },
    {
      id: 'edugraph-prereq',
      tabTitle: `④ 教学端接入 EduGraph MCP 补缺，初测 ${pct(m.lecture.avgInitialRate)} → ${pct(m.adaptive.avgInitialRate)}`,
      metric: `初测过关 ${pct(m.lecture.avgInitialRate)} → ${pct(m.adaptive.avgInitialRate)}`,
      tag: '发现 4 · 双端 EduGraph 闭环的杠杆',
      title: `同样用 edugraph_simulate_student 约束学生边界，教学端接入 EduGraph MCP 后初测从 ${pct(m.lecture.avgInitialRate)} 涨到 ${pct(m.adaptive.avgInitialRate)}`,
      body: `教法 1 教学端关闭 EduGraph 时，全 6 关初测一次过关率只有 ${pct(m.lecture.avgInitialRate)}。教法 2 中，edugraph_tutor_agent 在课前实时发起 ${m.adaptive.interactions.prereqRepairCount} 次多工具诊断（并发调用 edugraph_diagnose_gaps + learning_path + resources 查询 EduGraph v0.34.0 图谱并课前纠偏），学生调用 update_notebook 更新笔记，直接把初测过关率拉到 ${pct(m.adaptive.avgInitialRate)}，再叠加 ${m.adaptive.interactions.multiTurnCount} 轮同桌讲题最终达到 ${pct(m.adaptive.avgFinalRate)}。`,
      bars: [
        { label: '统一讲（教学端关 EduGraph）· 6 关初测一次过关率', value: m.lecture.avgInitialRate, text: pct(m.lecture.avgInitialRate), tone: 'warn' },
        { label: '统一讲 · 举手师生多轮后最终过关率', value: m.lecture.avgFinalRate, text: pct(m.lecture.avgFinalRate), tone: 'mid' },
        { label: `教学端 EduGraph MCP 课前补缺(${m.adaptive.interactions.prereqRepairCount}次) · 初测一次过关率`, value: m.adaptive.avgInitialRate, text: pct(m.adaptive.avgInitialRate), tone: 'good' },
        { label: `再加同桌 3 轮讲题(${m.adaptive.interactions.multiTurnCount}轮) · 最终过关率`, value: m.adaptive.avgFinalRate, text: pct(m.adaptive.avgFinalRate), tone: 'good' },
      ],
      jump: { world: 'adaptive', stage: 5, studentId: 'stu-isfp-mid', filter: 'all' },
      examples: [
        { label: '例1 · 柳青衫 第5关《分式》补缺前后', kind: 'world_compare', stuId: 'stu-isfp-mid', lecStu: find(lec, 'stu-isfp-mid'), adaStu: find(ada, 'stu-isfp-mid'), stage: 5 },
        { label: '例2 · 安小禾 第2关《方程》补缺前后', kind: 'world_compare', stuId: 'stu-infp-low', lecStu: find(lec, 'stu-infp-low'), adaStu: find(ada, 'stu-infp-low'), stage: 2 },
        { label: '例3 · 林浅予 第5关《分式》补缺前后', kind: 'world_compare', stuId: 'stu-infp-mid', lecStu: find(lec, 'stu-infp-mid'), adaStu: find(ada, 'stu-infp-mid'), stage: 5 },
      ],
    },
  ];
}

function renderInsightExample(ex) {
  if (!ex) return '';
  if (ex.kind === 'single_stage') {
    const stRec = ex.stu.stages[ex.stage - 1];
    return `
      <div class="sw-ex-meta">
        <span>真实闭环现场：${esc(ex.stu.name)}（${ex.stu.mbti} · ${esc(ex.stu.tierLabel)}）</span>
        <button type="button" class="sw-trace-jump" data-jump-world="${ex.world}" data-jump-stage="${ex.stage}" data-jump-stu="${ex.stu.id}">去教室看他完整 6 关 ↘</button>
      </div>
      ${renderSingleStageTrace(stRec, ex.stu, { compact: true })}
    `;
  }

  if (ex.kind === 'world_compare') {
    const lRec = ex.lecStu.stages[ex.stage - 1];
    const aRec = ex.adaStu.stages[ex.stage - 1];
    return `
      <div class="sw-ex-meta">
        <span>同一学生 · 同一道原题：${esc(ex.lecStu.name)}（${ex.lecStu.mbti} · ${esc(ex.lecStu.tierLabel)}）第 ${ex.stage} 关《${esc(lRec.conceptName)}》</span>
        <button type="button" class="sw-trace-jump" data-jump-world="adaptive" data-jump-stage="${ex.stage}" data-jump-stu="${ex.stuId}">去教室看完整 6 关 ↘</button>
      </div>
      <div class="sw-trace-stem"><strong>课堂原题：</strong>${esc(lRec.stem)}（标准答案：<code>${esc(lRec.answerLabel)}</code>）</div>
      <div class="sw-trace-split">
        <div class="sw-trace-pane is-lecture">
          <div class="sw-pane-head"><strong>教法 1 · 按课表统一讲</strong><span class="sw-grade-pill is-fail">✗ 判错</span></div>
          <p><strong>演算：</strong>${esc(lRec.initial.work)}</p>
          <p><strong>答案：</strong><code>${esc(lRec.initial.finalAnswer)}</code> · 动作：${ACTION_LABEL[lRec.initial.action]}</p>
        </div>
        <div class="sw-trace-pane is-adaptive">
          <div class="sw-pane-head"><strong>教法 2 · 课前 EduGraph 补缺</strong><span class="sw-grade-pill is-pass">✓ 一次判对</span></div>
          ${aRec.prereqRepair ? `<p class="sw-note-line"><strong>课前补缺：</strong>${esc(aRec.prereqRepair.tutorTip)}</p>` : ''}
          <p><strong>演算：</strong>${esc(aRec.initial.work)}</p>
          <p><strong>答案：</strong><code>${esc(aRec.initial.finalAnswer)}</code></p>
        </div>
      </div>
    `;
  }

  // pair_trajectory: side-by-side two students in the same world across all 6 stages + focus stage excerpt
  const lStu = ex.left;
  const rStu = ex.right;
  const fIdx = ex.focusStage - 1;
  const lRec = lStu.stages[fIdx];
  const rRec = rStu.stages[fIdx];
  const dots = stu => stu.stages.map(s => `<span class="sw-mini-dot is-${s.finalPassed ? 'pass' : 'fail'}" title="第${s.stage}关 ${s.conceptName}">S${s.stage}${s.finalPassed ? '✓' : '✗'}</span>`).join('');

  return `
    <div class="sw-ex-meta">
      <span>同班两位学生真实 6 关对比 · 聚焦第 ${ex.focusStage} 关《${esc(lRec.conceptName)}》</span>
      <button type="button" class="sw-trace-jump" data-jump-world="${ex.world}" data-jump-stage="${ex.focusStage}" data-jump-stu="${lStu.id}">去教室看完整轨迹 ↘</button>
    </div>
    <div class="sw-trace-stem"><strong>第 ${ex.focusStage} 关原题：</strong>${esc(lRec.stem)}（标准答案：<code>${esc(lRec.answerLabel)}</code>）</div>
    <div class="sw-trace-split">
      <div class="sw-trace-pane is-${lStu.dropped ? 'lecture' : 'adaptive'}">
        <div class="sw-pane-head"><strong>${esc(lStu.name)}（${lStu.mbti} · ${esc(lStu.tierLabel)}）</strong><span>过关 ${lStu.finalPassedTotal}/6 · 举手 ${lStu.totalHandRaises} 次</span></div>
        <div class="sw-mini-dots">${dots(lStu)}</div>
        <p><strong>第 ${ex.focusStage} 关：</strong>答案 <code>${esc(lRec.initial.finalAnswer)}</code>（${lRec.initial.passed ? '✓ 对' : '✗ 错'}）· <em>${ACTION_LABEL[lRec.initial.action]}</em></p>
        <p>“${esc(lRec.initial.thought)}”</p>
        ${lRec.followup?.retest ? `<p class="sw-note-line"><strong>多轮后换数复测：</strong><code>${esc(lRec.followup.retest.answer)}</code>（${lRec.followup.retest.passed ? '✓ 学会了' : '✗ 仍错'}）</p>` : ''}
      </div>
      <div class="sw-trace-pane is-${rStu.dropped ? 'lecture' : 'adaptive'}">
        <div class="sw-pane-head"><strong>${esc(rStu.name)}（${rStu.mbti} · ${esc(rStu.tierLabel)}）</strong><span>过关 ${rStu.finalPassedTotal}/6 · 举手 ${rStu.totalHandRaises} 次</span></div>
        <div class="sw-mini-dots">${dots(rStu)}</div>
        <p><strong>第 ${ex.focusStage} 关：</strong>答案 <code>${esc(rRec.initial.finalAnswer)}</code>（${rRec.initial.passed ? '✓ 对' : '✗ 错'}）· <em>${ACTION_LABEL[rRec.initial.action]}</em></p>
        <p>“${esc(rRec.initial.thought)}”</p>
        ${rRec.followup?.retest ? `<p class="sw-note-line"><strong>多轮后换数复测：</strong><code>${esc(rRec.followup.retest.answer)}</code>（${rRec.followup.retest.passed ? '✓ 学会了' : '✗ 仍错'}）</p>` : ''}
      </div>
    </div>
  `;
}

function fmtJson(raw) {
  if (typeof raw === 'string') {
    try {
      return JSON.stringify(JSON.parse(raw), null, 2);
    } catch {
      return raw;
    }
  }
  try {
    return JSON.stringify(raw, null, 2);
  } catch {
    return String(raw ?? '');
  }
}

function renderWireMessageList(messages) {
  return (messages || []).map((msg, idx) => {
    const role = msg.role || 'unknown';
    const roleUpper = role.toUpperCase();
    const metaChip = msg.meta?.event ? `<span class="sw-raw-meta">S${msg.meta.stage || '?'} · ${esc(msg.meta.event)}</span>` : '';
    const tel = msg.telemetry;
    const telHtml = tel
      ? `<span class="sw-raw-tel">${esc(tel.model)} · ${(tel.latency_ms / 1000).toFixed(1)}s · ${tel.usage?.prompt_tokens ?? 0}→${tel.usage?.completion_tokens ?? 0} tok${tel.usage?.reasoning_tokens ? ` (推理 ${tel.usage.reasoning_tokens})` : ''} · ${esc(tel.finish_reason)}</span>`
      : '';
    const toolName = role === 'tool' ? `<span class="sw-raw-meta">${esc(msg.name || 'tool')} · <code>${esc(msg.tool_call_id || '')}</code></span>` : '';
    const contentText = role === 'tool' ? fmtJson(msg.content) : String(msg.content || '');
    const tcHtml = (msg.tool_calls || []).map(tc => `
      <div class="sw-raw-tc">
        <div class="sw-raw-tc-head"><strong>TOOL_CALL</strong> <code>${esc(tc.function?.name || '')}</code><span>${esc(tc.id || '')}</span></div>
        <pre class="sw-raw-pre">${esc(fmtJson(tc.function?.arguments || '{}'))}</pre>
      </div>
    `).join('');

    return `
      <div class="sw-raw-msg is-${role}">
        <div class="sw-raw-msg-head">
          <span class="sw-raw-idx">#${idx}</span>
          <span class="sw-raw-role is-${role}">${roleUpper}</span>
          ${metaChip}${toolName}${telHtml}
        </div>
        ${contentText ? `<pre class="sw-raw-pre">${esc(contentText)}</pre>` : ''}
        ${tcHtml}
      </div>
    `;
  }).join('');
}

function computeThreePillarStats(bundle) {
  let simOosBlocks = 0;
  let evalUnackOos = 0;
  let evalAnswerDump = 0;
  let evalTotal = 0;
  for (const wid of WORLD_IDS) {
    for (const stu of bundle.worlds[wid]?.students || []) {
      for (const ev of stu.trajectory?.timeline || []) {
        if (wid === 'accelerated' && ev.actor === 'student_sim_mcp' && ev.result?.scope?.stop_before?.length) {
          simOosBlocks += 1;
        }
        if (ev.tool_name === 'edugraph_evaluate_tutor' && ev.result) {
          evalTotal += 1;
          if (ev.result.scaffolding_mode === 'answer_dump') evalAnswerDump += 1;
          if ((ev.result.reasons || []).some(r => /outside the student current scope/i.test(r))) evalUnackOos += 1;
        }
      }
    }
  }
  return {
    simCalls: bundle.total_student_sim_mcp_calls || 864,
    simOosBlocks,
    teachCalls: bundle.total_tutor_mcp_calls || 0,
    adaRepairs: bundle.metrics?.adaptive?.interactions?.prereqRepairCount || 0,
    accScopeAlerts: bundle.edugraph_mcp_summary?.accelerated?.scopeAlerts || 0,
    evalCalls: bundle.total_eval_mcp_calls || evalTotal,
    evalUnackOos,
    evalAnswerDump,
  };
}

function renderUnifiedTimelineList(timeline, filterMode) {
  const list = (timeline || []).filter(ev => {
    if (filterMode === 'student_sim') {
      return ev.actor === 'student_sim_mcp' || ev.actor === 'edugraph_state';
    }
    if (filterMode === 'tutor_mcp') {
      return (ev.actor === 'edugraph_mcp' && ev.tool_name !== 'edugraph_evaluate_tutor') || ev.actor === 'edugraph_tutor_agent';
    }
    if (filterMode === 'eval_mcp') {
      return ev.tool_name === 'edugraph_evaluate_tutor';
    }
    return true;
  });
  if (!list.length) {
    if (filterMode === 'tutor_mcp') {
      return '<div class="sw-empty-trace">当前学生处于教法 1（刻意关闭了辅助教学端 EduGraph 工具）；请切换到教法 2 查看课前查缺补漏，或教法 3 查看超纲拦截，也可点上方「① 模拟学生」查看学生端实时边界。</div>';
    }
    if (filterMode === 'eval_mcp') {
      return '<div class="sw-empty-trace">该学生在当前教法下未触发师生或同桌讲题回合，因此没有 <code>edugraph_evaluate_tutor</code> 质检记录；可切换一位外向学生（如袁欣怡、陶乐怡）或切到教法 2 查看。</div>';
    }
    return '<div class="sw-empty-trace">当前筛选下无记录。</div>';
  }
  return list.map((ev, idx) => {
    const actor = ev.actor || 'student_agent';
    const isSim = actor === 'student_sim_mcp';
    const isEval = actor === 'edugraph_mcp' && ev.tool_name === 'edugraph_evaluate_tutor';
    const isMcp = actor === 'edugraph_mcp' || actor === 'edugraph_state';
    const isTutor = actor === 'edugraph_tutor_agent';
    const cardCls = ev.alert
      ? 'is-alert'
      : isSim
        ? 'is-student-sim'
        : isEval
          ? 'is-eval-mcp'
          : isMcp
            ? 'is-edugraph'
            : isTutor
              ? 'is-tutor-agent'
              : `is-${ev.role || 'user'}`;

    const badgeText = actor === 'edugraph_state'
      ? 'EDUGRAPH 闭环配置'
      : isSim
        ? '① 模拟学生 · SIM'
        : isEval
          ? '③ 教学评估 · EVAL'
          : actor === 'edugraph_mcp'
            ? '② 辅助教学 · MCP'
            : actor === 'edugraph_tutor_agent'
              ? '② 辅助教学 · TUTOR'
              : (ev.role || 'msg').toUpperCase();

    const tel = ev.telemetry;
    const telHtml = tel
      ? `<span class="sw-raw-tel">${esc(tel.model)} · ${(tel.latency_ms / 1000).toFixed(1)}s · ${tel.usage?.prompt_tokens ?? 0}→${tel.usage?.completion_tokens ?? 0} tok · ${esc(tel.finish_reason)}</span>`
      : '';
    const stageChip = ev.stage ? `<span class="sw-raw-meta">S${ev.stage}</span>` : '';
    const labelHtml = ev.label
      ? `<span class="sw-raw-label">${esc(ev.label)}</span>`
      : ev.meta?.event
        ? `<span class="sw-raw-meta">${esc(ev.meta.event)}</span>`
        : ev.tool_name
          ? `<span class="sw-raw-meta">${esc(ev.tool_name)}</span>`
          : '';

    let bodyHtml = '';
    if (ev.role === 'tool_call' && (ev.arguments || ev.result)) {
      const callCls = isSim ? 'is-sim' : isEval ? 'is-eval' : 'is-eg';
      const resCls = isSim ? 'is-sim-res' : isEval ? 'is-eval-res' : 'is-eg-res';
      const resTitle = isSim
        ? '① 模拟学生 · EDUGRAPH v0.34.0 知识边界'
        : isEval
          ? '③ 教学评估 · EDUGRAPH v0.34.0 质检结论'
          : '② 辅助教学 · EDUGRAPH v0.34.0 返回结果';
      bodyHtml = `
        <div class="sw-raw-tc ${callCls}">
          <div class="sw-raw-tc-head"><strong>CALL</strong> <code>${esc(ev.tool_name || '')}</code></div>
          <pre class="sw-raw-pre">${esc(fmtJson(ev.arguments || {}))}</pre>
        </div>
        <div class="sw-raw-tc ${resCls}">
          <div class="sw-raw-tc-head"><strong>${resTitle}</strong></div>
          <pre class="sw-raw-pre">${esc(fmtJson(ev.result || {}))}</pre>
        </div>
      `;
    } else {
      const contentText = ev.role === 'tool' || actor === 'edugraph_state' ? fmtJson(ev.content) : String(ev.content || '');
      const tcHtml = (ev.tool_calls || []).map(tc => `
        <div class="sw-raw-tc${isTutor ? ' is-eg' : ''}">
          <div class="sw-raw-tc-head"><strong>TOOL_CALL</strong> <code>${esc(tc.function?.name || '')}</code><span>${esc(tc.id || '')}</span></div>
          <pre class="sw-raw-pre">${esc(fmtJson(tc.function?.arguments || '{}'))}</pre>
        </div>
      `).join('');
      bodyHtml = `${contentText ? `<pre class="sw-raw-pre">${esc(contentText)}</pre>` : ''}${tcHtml}`;
    }

    return `
      <div class="sw-raw-msg ${cardCls}">
        <div class="sw-raw-msg-head">
          <span class="sw-raw-idx">#${idx}</span>
          <span class="sw-raw-role ${cardCls}">${badgeText}</span>
          ${stageChip}${labelHtml}${telHtml}
        </div>
        ${bodyHtml}
      </div>
    `;
  }).join('');
}

function renderIndustrialRawTrace(stu, bundle, rawMode) {
  const tr = stu.trajectory;
  if (!tr?.messages?.length) {
    return '<div class="sw-empty-trace">当前数据不含 Raw Trace，请重新运行闭环模拟脚本。</div>';
  }
  const st = tr.stats || {};
  const hasTimeline = Array.isArray(tr.timeline) && tr.timeline.length > 0;
  const mode = hasTimeline ? (rawMode || 'unified') : 'student_only';
  const simCount = st.student_sim_mcp_calls ?? (tr.timeline || []).filter(e => e.actor === 'student_sim_mcp').length;
  const tutorCount = st.tutor_mcp_calls ?? 0;
  const evalCount = st.eval_mcp_calls ?? 0;

  const modeTabs = hasTimeline ? `
    <div class="sw-raw-mode-bar">
      <button type="button" class="sw-chip${mode === 'unified' ? ' active' : ''}" data-raw-mode="unified">完整 Raw Trace（${tr.timeline.length}）</button>
      <button type="button" class="sw-chip is-sim-chip${mode === 'student_sim' ? ' active' : ''}" data-raw-mode="student_sim">① 模拟学生（${simCount}）</button>
      <button type="button" class="sw-chip is-teach-chip${mode === 'tutor_mcp' ? ' active' : ''}" data-raw-mode="tutor_mcp">② 辅助教学（${tutorCount}）</button>
      <button type="button" class="sw-chip is-eval-chip${mode === 'eval_mcp' ? ' active' : ''}" data-raw-mode="eval_mcp">③ 教学评估（${evalCount}）</button>
      <button type="button" class="sw-chip${mode === 'student_only' ? ' active' : ''}" data-raw-mode="student_only">纯 Student messages[]（${tr.messages.length}）</button>
    </div>
  ` : '';

  const listHtml = mode === 'student_only'
    ? `<div class="sw-raw-msg-list">${renderWireMessageList(tr.messages)}</div>`
    : `<div class="sw-raw-msg-list">${renderUnifiedTimelineList(tr.timeline, mode)}</div>`;

  return `
    <div class="sw-raw-toolbar">
      <div class="sw-raw-stats">
        <code>${esc(tr.trace_id)}</code>
        <span>① 模拟学生: <strong>${simCount}</strong></span>
        <span>② 辅助教学: <strong>${tutorCount}</strong></span>
        <span>③ 教学评估: <strong>${evalCount}</strong></span>
        <span>Student tool_calls: ${st.tool_calls ?? 0}</span>
        <span>${(st.total_tokens ?? 0).toLocaleString()} tok</span>
      </div>
      <div class="sw-raw-actions">
        <button type="button" class="sw-all-stages-btn" id="sw-copy-raw-json">复制原始 JSON</button>
        <button type="button" class="sw-all-stages-btn" id="sw-download-jsonl">下载 .jsonl</button>
      </div>
    </div>
    ${modeTabs}
    <div class="sw-raw-schema-note">按时间顺序完整记录 EduGraph 三大能力闭环：<strong>① 模拟学生</strong>（<code>edugraph_simulate_student</code> 锁定课纲边界）→ <strong>② 辅助教学</strong>（<code>check_scope / diagnose_gaps / learning_path / resources</code>）→ <strong>③ 教学评估</strong>（<code>edugraph_evaluate_tutor</code> 质检 + 客观判分）。</div>
    ${listHtml}
  `;
}

// Custom practice never joins the historical cohort. Resolve the real math
// cursor with the same enrollment, catalog and graph checks as the simulator.
export function previewWorldTask({ model, adj, profile, grade, materials, task }) {
  const enrollment = enrollmentFor(grade, profile, model);
  const year = Number(grade.replace('grade', ''));
  const stage = year <= 6 ? 'primary' : year <= 9 ? 'junior' : year <= 12 ? 'senior' : 'university';
  const courses = profileCourses(enrollment.active.filter(s => s === 'mathematics'),
    { mathematics: materials.get(stage)?.books ?? [] }, grade, profile, model);
  const scope = checkCourseScope({
    model, adj, targetKey: task.key,
    state: { enrollment, courses, extraLearned: new Set() },
    getPlacements: node => filterPlacements(materials.get(node.stage)?.placements.get(node.id), courses.mathematics, node),
  });
  const cards = normalizeNotebook(profile, model);
  const active = matchNotebook(cards, [task], scope.status);
  const retest = retestCards(cards, [task], scope.status, task.question);
  return { progress:model.byKey.get(courses.mathematics?.key)?.name, scope, cards, active, retest };
}

// Keep the practice panel mounted independently of the replay controls. Load
// only the graph and math volumes when the user chooses to open it.
function createPracticePanel(onOpen) {
  const panel = document.createElement('details');
  panel.className = 'sw-card';
  panel.dataset.worldPractice = '';
  panel.innerHTML = `
    <summary class="sw-card-head" style="cursor:pointer">
      <h2>我的学生 · 关卡练习</h2>
      <span class="sw-insp-voice">使用学生模拟中保存的档案和知识卡片　<span data-disclosure>展开 ▾</span></span>
    </summary>
    <div data-fields style="display:grid;gap:10px;margin-top:12px"></div>`;
  const fields = panel.querySelector('[data-fields]');
  const materials = new Map();
  let app, graph, adj, selection = '', course = 'lecture-2', round = 'primary', revision = 0;
  const getData = async path => {
    const res = await fetch(`./data/${path}.json`);
    if (!res.ok) throw new Error('教学资料加载失败');
    return res.json();
  };
  async function loadMaterials(stage) {
    if (materials.has(stage)) return;
    const books = catalog(await getData('resources/mathematics/' + stage), graph, {subject:'mathematics', stage});
    materials.set(stage, { books, placements:app.coursePlacements(books) });
  }
  const options = (entries, selected) => entries.map(([v, label]) =>
    `<option value="${esc(v)}"${selected === v ? ' selected' : ''}>${esc(label)}</option>`).join('');
  const courses = [['lecture',1],['lecture',2],['lecture',3],['lecture',4],['lecture',5],['lecture',6],
    ['accelerated',2],['accelerated',3]].map(([world, stage]) => {
    const task = worldTask(world, stage);
    return [world + '-' + stage, `${world === 'accelerated' ? '超前班 · ' : ''}第 ${stage} 关 · ${stage === 4 ? '返校抽查 · ' : ''}${task.name}`];
  });
  async function refresh() {
    const rev = ++revision;
    if (!panel.open) return;
    try {
      if (!graph) {
        fields.innerHTML = '<p class="sw-insp-voice" role="status">正在读取本机档案与知识图谱…</p>';
        const [demo, data] = await Promise.all([import('./student-demo.mjs'), getData('graph')]);
        if (rev !== revision) return;
        app = demo;
        graph = createModel(data);
        adj = buildAdjacency(graph);
      }
      const loaded = app.loadCustomProfiles(graph);
      const profiles = loaded.profiles.filter(p => readWorldPractice('#world=lecture&stage=1&profile=' + encodeURIComponent(p.profileKey)));
      if (!profiles.length) {
        fields.innerHTML = `<div class="sw-filter-row">
          <span class="sw-insp-voice">${loaded.ok ? '当前浏览器还没有可用的自定义档案。保存学生后即可选择本关原题或换数复测。' : '无法读取此浏览器的学生档案，请检查本地存储。'}</span>
          <a class="button primary compact" href="./student-demo.html">前往学生模拟</a></div>`;
        return;
      }
      const profile = profiles.find(p => p.profileKey === selection) ?? profiles[0];
      selection = profile.profileKey;
      const [world, number] = course.split('-');
      const task = worldTask(world, Number(number), round);
      const query = new URLSearchParams({ world, stage:number, profile:selection, round });
      const profileLabels = profiles.map(p => [p.profileKey, p.stuName + ' · ' + p.gradeLabel]);
      fields.innerHTML = `
        <div class="sw-stage-bar">
          <label class="sw-insp-voice">学生 <select class="button secondary compact" id="sw-profile">${options(profileLabels, selection)}</select></label>
          <label class="sw-insp-voice">关卡 <select class="button secondary compact" id="sw-course">${options(courses, course)}</select></label>
          <label class="sw-insp-voice">题目 <select class="button secondary compact" id="sw-round">${options([['primary','课堂原题'],['retest','换数复测']], round)}</select></label>
        </div>
        <div class="sw-trace-stem">${esc(task.question)}</div>
        <div data-preview aria-live="polite"><span class="sw-insp-voice">正在核对数学进度…</span></div>
        <div class="sw-filter-row">
          <span class="sw-insp-voice">在学生模拟中作答与更新卡片。个人练习不计入下方 48 人实验。</span>
          <a class="button primary compact" id="sw-play-practice" href="./student-demo.html#${esc(query.toString())}">在学生模拟中练习 →</a>
        </div>`;
      const grade = app.GRADE_LABELS.indexOf(profile.gradeLabel) + 1;
      const stage = grade <= 6 ? 'primary' : grade <= 9 ? 'junior' : grade <= 12 ? 'senior' : 'university';
      const preview = fields.querySelector('[data-preview]');
      await Promise.all([...new Set(['junior', stage])].map(loadMaterials));
      if (rev !== revision) return;
      const { progress, scope, cards, active, retest } = previewWorldTask({
        model:graph, adj, profile, grade:'grade' + grade, materials, task,
      });
      const gate = {learned:'已学', out_of_scope:'未学', ambiguous:'进度待确认'}[scope.status];
      const lines = [...active, ...retest].map(c =>
        `<p><strong>${esc(c.operation || task.name)} · ${esc(CARD_STATUS[c.status])}</strong>　${esc(c.note)}</p>`).join('');
      const info = scope.status === 'learned'
        ? '本题没有匹配的启用卡片。'
        : `${esc(scope.reason)} 本题不带入误解。`;
      preview.innerHTML = `<div class="sw-step-card is-attempt" style="overflow-wrap:anywhere">
        <div class="sw-step-label">数学进度 · ${esc(progress || '未设置')}　｜　${esc(task.name)} · ${esc(gate)}　｜　共 ${cards.length} 张卡片，触发 ${active.length} 张，待复测 ${retest.length} 张</div>
        <p>本题步骤　${esc(task.operations.join('、'))}</p>
        ${lines || `<p>${info}</p>`}
      </div>`;
    } catch {
      if (rev !== revision) return;
      const target = fields.querySelector('[data-preview]') || fields;
      target.innerHTML = '<p class="sw-insp-voice" role="alert">档案或教材暂时无法读取，收起后展开可重试。</p>';
    }
  }
  fields.addEventListener('change', event => {
    const { id, value } = event.target;
    if (id === 'sw-profile') selection = value;
    else if (id === 'sw-course') course = value;
    else if (id === 'sw-round') round = value;
    else return;
    refresh();
    fields.querySelector('#' + id)?.focus();
  });
  panel.addEventListener('toggle', () => {
    if (panel.open) onOpen();
    panel.querySelector('[data-disclosure]').textContent = panel.open ? '收起 ▴' : '展开 ▾';
    refresh();
  });
  window.addEventListener('storage', e => { if (!e.key || e.key === CUSTOM_STORAGE_KEY) refresh(); });
  window.addEventListener('pageshow', e => { if (e.persisted) refresh(); });
  return panel;
}

export async function mountStudentWorld(options = {}) {
  const opts = options ?? {};
  const root = opts.root || document.getElementById('sw-root');
  if (!root) return null;

  let bundle = null;
  try {
    const res = await fetch('./assets/student-world-closed-loop.json.gz');
    if (res.ok) {
      const buf = new Uint8Array(await res.arrayBuffer());
      const isGzip = buf.length >= 2 && buf[0] === 0x1f && buf[1] === 0x8b;
      const text = isGzip
        ? await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).text()
        : new TextDecoder().decode(buf);
      bundle = JSON.parse(text);
    }
  } catch {
    bundle = null;
  }

  if (!bundle?.worlds?.lecture) {
    root.innerHTML = '<div class="sw-loading">未能加载真实闭环数据文件（assets/student-world-closed-loop.json.gz）。</div>';
    root.prepend(createPracticePanel(() => {}));
    return null;
  }

  const insights = buildRealInsights(bundle);
  const pillarStats = computeThreePillarStats(bundle);
  const state = {
    activeInsightId: insights[0].id,
    exampleIdx: {
      'ie-closed-loop': 0,
      'summer-peer': 0,
      'overscope-brushoff': 0,
      'edugraph-prereq': 0,
    },
    world: 'lecture',
    stage: 2,
    playing: false,
    viewMode: 'classroom',
    filter: 'all',
    selectedStudentId: 'stu-infp-low',
    showAllStages: false,
    inspectorTab: 'story', // 'story' | 'raw'
    rawMode: 'unified', // 'unified' | 'mcp' | 'student_only'
  };

  const practice = createPracticePanel(() => {
    if (state.playing) { stopPlay(); render(); }
  });
  let playTimer = null;

  function stopPlay() {
    state.playing = false;
    if (playTimer) {
      clearInterval(playTimer);
      playTimer = null;
    }
  }

  function togglePlay() {
    if (state.playing) {
      stopPlay();
      render();
      return;
    }
    if (state.stage >= 6) state.stage = 1;
    state.playing = true;
    playTimer = setInterval(() => {
      if (state.stage >= 6) {
        stopPlay();
        render();
        return;
      }
      state.stage += 1;
      render();
    }, 1500);
    render();
  }

  function renderSeatCard(stu, stRec, isSelected, dimmed, peerRole) {
    const st = stageStatusOf(stRec);
    const badgeTxt = peerRole === 'mentor' ? '在讲题' : peerRole === 'tutee' ? '同桌讲通' : st.short;
    const badgeCls = peerRole === 'mentor' ? 'thriving' : peerRole === 'tutee' ? 'steady' : st.cls;
    return `
      <button type="button" class="sw-seat is-${st.cls}${isSelected ? ' is-selected' : ''}${dimmed ? ' is-dimmed' : ''}" data-student="${stu.id}" aria-pressed="${isSelected}">
        <div class="sw-seat-top">
          <span class="sw-seat-name">${esc(stu.name)}</span>
          <span class="sw-seat-pct">${stu.finalPassedTotal}/6</span>
        </div>
        <div class="sw-bar-track" aria-hidden="true"><span class="sw-bar-fill is-${st.cls}" style="width:${Math.round((stu.finalPassedTotal / 6) * 100)}%"></span></div>
        <div class="sw-seat-foot">
          <span class="sw-mbti-plain">${stu.mbti} · ${TIER_SHORT[stu.tier]}</span>
          <span class="sw-status-tag is-${badgeCls}">${badgeTxt}</span>
        </div>
      </button>
    `;
  }

  function renderClassroom(worldData, stageIdx) {
    const stus = worldData.students;
    const byId = new Map(stus.map(s => [s.id, s]));
    const stageMeta = stus[0].stages[stageIdx];

    // Build visual pairs: if peer_tutor occurred in this stage, group mentor + tutee at the same desk!
    const pairs = [];
    const used = new Set();
    for (const s of stus) {
      const fu = s.stages[stageIdx].followup;
      if (fu?.kind === 'peer_tutor' && fu.mentorId && byId.has(fu.mentorId) && !used.has(s.id) && !used.has(fu.mentorId)) {
        used.add(s.id);
        used.add(fu.mentorId);
        pairs.push({ a: byId.get(fu.mentorId), b: s, tutorPair: true });
      }
    }
    const rest = [...stus].filter(s => !used.has(s.id)).sort((a, b) => a.seatIndex - b.seatIndex);
    for (let i = 0; i < rest.length; i += 2) {
      pairs.push({ a: rest[i], b: rest[i + 1] || null, tutorPair: false });
    }

    const pairHtml = pairs.map(({ a, b, tutorPair }) => {
      const ra = a.stages[stageIdx];
      const rb = b ? b.stages[stageIdx] : null;
      return `
        <div class="sw-desk-pair${tutorPair ? ' has-tutor' : ''}">
          ${tutorPair ? '<div class="sw-desk-bridge is-tutor">同桌 3 轮讲题</div>' : ''}
          <div class="sw-desk-seats">
            ${renderSeatCard(a, ra, state.selectedStudentId === a.id, !matchesFilter(a, ra, state.filter), tutorPair ? 'mentor' : null)}
            ${b ? renderSeatCard(b, rb, state.selectedStudentId === b.id, !matchesFilter(b, rb, state.filter), tutorPair ? 'tutee' : null) : ''}
          </div>
        </div>
      `;
    }).join('');

    return `
      <div class="sw-podium">
        <div class="sw-podium-left">
          <span class="sw-podium-eyebrow">第 ${stageMeta.stage} 关 · ${esc(stageMeta.term)}</span>
          <strong class="sw-podium-title">真题测验：《${esc(stageMeta.conceptName)}》</strong>
          ${stageMeta.overScope ? '<span class="sw-pill-warn">提前超纲</span>' : ''}
          ${stageMeta.isPostSummer ? '<span class="sw-pill-break">6 周暑假后</span>' : ''}
        </div>
        <a class="sw-podium-link" href="./#/concept/${encodeURIComponent(stageMeta.conceptKey)}" target="_blank" rel="noopener">看原知识点 ↗</a>
      </div>
      <div class="sw-classroom-grid">${pairHtml}</div>
    `;
  }

  function renderMatrix(worldData, stageIdx) {
    const stus = worldData.students;
    const byKey = new Map(stus.map(s => [`${s.mbti}|${s.tier}`, s]));
    const tiers = ['high', 'mid', 'low'];

    const blocks = MBTI_GROUPS.map(grp => {
      const headerCols = grp.types.map(t => `<div class="sw-mx-colhead">${t}</div>`).join('');
      const rows = tiers.map(tk => {
        const cells = grp.types.map(t => {
          const stu = byKey.get(`${t}|${tk}`);
          const rec = stu.stages[stageIdx];
          const st = stageStatusOf(rec);
          const sel = state.selectedStudentId === stu.id;
          const dim = !matchesFilter(stu, rec, state.filter);
          return `
            <button type="button" class="sw-mx-cell is-${st.cls}${sel ? ' is-selected' : ''}${dim ? ' is-dimmed' : ''}" data-student="${stu.id}">
              <div class="sw-mx-top">
                <span class="sw-mx-name">${esc(stu.name)}</span>
                ${rec.followup ? '<span class="sw-badge-iv">聊</span>' : ''}
              </div>
              <div class="sw-mx-pct">${stu.finalPassedTotal}/6</div>
              <div class="sw-mx-sub">${st.short}</div>
            </button>
          `;
        }).join('');
        return `<div class="sw-mx-row"><div class="sw-mx-rowhead">${TIER_SHORT[tk]}</div>${cells}</div>`;
      }).join('');
      return `
        <div class="sw-mx-group">
          <div class="sw-mx-grouptitle"><span class="sw-mx-dot" style="background:${grp.color}"></span>${esc(grp.label)}</div>
          <div class="sw-mx-head"><div class="sw-mx-rowhead"></div>${headerCols}</div>
          ${rows}
        </div>
      `;
    }).join('');

    const axisStats = [
      { label: '内向（I）vs 外向（E）· 全部 48 人', aLbl: '内向 24 人', bLbl: '外向 24 人', a: stus.filter(s => s.mbti[0] === 'I'), b: stus.filter(s => s.mbti[0] === 'E') },
      { label: '情感敏感（F）vs 偏理性（T）', aLbl: 'F 型 24 人', bLbl: 'T 型 24 人', a: stus.filter(s => s.mbti[2] === 'F'), b: stus.filter(s => s.mbti[2] === 'T') },
      { label: '随性型（P）vs 计划型（J）· 暑假返校抽查', aLbl: 'P 型 24 人', bLbl: 'J 型 24 人', a: stus.filter(s => s.mbti[3] === 'P'), b: stus.filter(s => s.mbti[3] === 'J'), isSummer: true },
      { label: '偏步骤（S）vs 偏抽象（N）', aLbl: 'S 型 24 人', bLbl: 'N 型 24 人', a: stus.filter(s => s.mbti[1] === 'S'), b: stus.filter(s => s.mbti[1] === 'N') },
    ].map(ax => {
      if (ax.isSummer) {
        const ap = ax.a.filter(u => u.stages[3].initial.passed).length;
        const bp = ax.b.filter(u => u.stages[3].initial.passed).length;
        return `
          <div class="sw-axis-card">
            <div class="sw-axis-title">${ax.label}</div>
            <div class="sw-axis-row"><span>${ax.aLbl}</span><strong>返校初测做对 ${ap}/24</strong></div>
            <div class="sw-axis-bar"><span style="width:${Math.round((ap / 24) * 100)}%;background:#c47c2b"></span></div>
            <div class="sw-axis-row"><span>${ax.bLbl}</span><strong>返校初测做对 ${bp}/24</strong></div>
            <div class="sw-axis-bar"><span style="width:${Math.round((bp / 24) * 100)}%;background:#228260"></span></div>
          </div>
        `;
      }
      const avg = list => list.reduce((s, u) => s + u.finalRate, 0) / list.length;
      const drp = list => list.filter(u => u.dropped).length;
      const aM = avg(ax.a);
      const bM = avg(ax.b);
      return `
        <div class="sw-axis-card">
          <div class="sw-axis-title">${ax.label}</div>
          <div class="sw-axis-row"><span>${ax.aLbl}</span><strong>通过率 ${pct(aM)} · 掉队 ${drp(ax.a)} 人</strong></div>
          <div class="sw-axis-bar"><span style="width:${Math.round(aM * 100)}%;background:#7d334c"></span></div>
          <div class="sw-axis-row"><span>${ax.bLbl}</span><strong>通过率 ${pct(bM)} · 掉队 ${drp(ax.b)} 人</strong></div>
          <div class="sw-axis-bar"><span style="width:${Math.round(bM * 100)}%;background:#228260"></span></div>
        </div>
      `;
    }).join('');

    return `<div class="sw-matrix-wrap">${blocks}</div><div class="sw-axis-grid">${axisStats}</div>`;
  }

  function render() {
    const worldData = bundle.worlds[state.world];
    const stageIdx = state.stage - 1;
    const stus = worldData.students;
    const selStu = stus.find(s => s.id === state.selectedStudentId) || stus[0];
    const selStageRec = selStu.stages[stageIdx];

    const activeInsight = insights.find(i => i.id === state.activeInsightId) || insights[0];
    const exIdx = Math.min(state.exampleIdx[activeInsight.id] || 0, activeInsight.examples.length - 1);
    const activeEx = activeInsight.examples[exIdx];

    // Stage-level live counts
    const initPassed = stus.filter(u => u.stages[stageIdx].initial.passed).length;
    const finalPassed = stus.filter(u => u.stages[stageIdx].finalPassed).length;
    const raised = stus.filter(u => u.stages[stageIdx].initial.action === 'raise_hand').length;
    const silentFails = stus.filter(u => !u.stages[stageIdx].initial.passed && u.stages[stageIdx].initial.action === 'stay_silent').length;
    const multiTurns = stus.filter(u => Boolean(u.stages[stageIdx].followup)).length;

    const insightTabsHtml = insights.map(ins => `
      <button type="button" class="sw-ins-tab${ins.id === activeInsight.id ? ' active' : ''}" data-insight-tab="${ins.id}">
        <span class="sw-ins-tab-title">${esc(ins.tabTitle)}</span>
        <span class="sw-ins-tab-metric">${esc(ins.metric)}</span>
      </button>
    `).join('');

    const insightBarsHtml = activeInsight.bars.map(b => `
      <div class="sw-ins-bar-row">
        <div class="sw-ins-bar-head"><span>${esc(b.label)}</span><strong>${esc(b.text)}</strong></div>
        <div class="sw-ins-bar-track"><span class="is-${b.tone}" style="width:${Math.max(3, Math.round(b.value * 100))}%"></span></div>
      </div>
    `).join('');

    const exPillsHtml = activeInsight.examples.map((ex, i) => `
      <button type="button" class="sw-ex-pill${i === exIdx ? ' active' : ''}" data-ex-idx="${i}">${esc(ex.label)}</button>
    `).join('');

    const methodCards = WORLD_IDS.map(wid => {
      const wMeta = WORLDS[wid];
      const wm = bundle.metrics[wid];
      return `
        <button type="button" class="sw-method-card${state.world === wid ? ' active' : ''}" data-world="${wid}">
          <div class="sw-method-top">
            <span class="sw-univ-dot" style="background:${wMeta.color}"></span>
            <span class="sw-method-badge">${esc(wMeta.badge)}</span>
            <strong>${esc(wMeta.name)}</strong>
          </div>
          <p class="sw-method-desc">${esc(wMeta.desc)}</p>
          <div class="sw-method-outcome">
            <span>初测 ${pct(wm.avgInitialRate)} → 最终 <strong>${pct(wm.avgFinalRate)}</strong></span>
            <span class="sw-outcome-drop is-${wm.droppedCount === 0 ? 'zero' : 'bad'}">掉队 <strong>${wm.droppedCount} / 48 人</strong></span>
          </div>
        </button>
      `;
    }).join('');

    const stageTabs = stus[0].stages.map(s => `
      <button type="button" class="sw-stage-tab${state.stage === s.stage ? ' active' : ''}" data-stage="${s.stage}">
        <strong>第 ${s.stage} 关</strong>
        <span>${esc(s.conceptName.replace(/^提前硬讲：|^暑假返校抽查：/, ''))}</span>
      </button>
    `).join('');

    const filterBtns = [
      ['all', '全部 48 人'],
      ['dropped', '总评掉队'],
      ['silent', '本关没举手错'],
      ['multiturn', '本关有多轮对话'],
      ['I', '内向 (I)'],
      ['E', '外向 (E)'],
      ['F', '情感 (F)'],
      ['P', '随性 (P)'],
    ].map(([val, label]) => `<button type="button" class="sw-chip${state.filter === val ? ' active' : ''}" data-filter="${val}">${label}</button>`).join('');

    // Same student across all 3 methods comparison pills
    const crossWorldPills = WORLD_IDS.map(wid => {
      const u = bundle.worlds[wid].students.find(x => x.id === selStu.id);
      return `<button type="button" class="sw-cw-pill${state.world === wid ? ' active' : ''}" data-world="${wid}">${WORLDS[wid].short}：<strong>${u.finalPassedTotal}/6</strong>${u.dropped ? '（掉队）' : ''}</button>`;
    }).join('');

    // Student's 6-stage clickable pills
    const stuStageStrip = selStu.stages.map(s => `
      <button type="button" class="sw-st-pill is-${s.finalPassed ? 'pass' : 'fail'}${state.stage === s.stage && !state.showAllStages ? ' active' : ''}" data-stu-stage="${s.stage}">
        S${s.stage} ${s.initial.passed ? '✓' : s.finalPassed ? '↻✓' : '✗'}
      </button>
    `).join('');

    const traceBlocksHtml = state.inspectorTab === 'raw'
      ? renderIndustrialRawTrace(selStu, bundle, state.rawMode)
      : (state.showAllStages
        ? selStu.stages.map(s => renderSingleStageTrace(s, selStu)).join('')
        : renderSingleStageTrace(selStageRec, selStu));

    const m = bundle.metrics;
    root.innerHTML = `
      <section class="sw-hero">
        <div class="sw-hero-row">
          <div>
            <h1>StudentWorld：用同一张课纲知识图谱，跑通模拟学生、辅助教学与教学评估</h1>
            <p class="sw-hero-sub">48 个独立 <code>${esc(bundle.model)}</code> 初中生 Agent（16 种 MBTI × 3 档基础）× 6 关真题 × 3 种教法，共 <strong>${bundle.total_llm_calls.toLocaleString()} 次真实模型调用</strong>、<strong>${(bundle.total_edugraph_mcp_calls || 0).toLocaleString()} 次 EduGraph v0.34.0 MCP 调用</strong>。</p>
          </div>
          <button type="button" class="button secondary compact sw-jump-raw-btn" id="sw-open-raw-sample">看完整 Raw Trace ↘</button>
        </div>

        <div class="sw-pillar-grid" aria-label="EduGraph 在闭环中的三项核心能力">
          <article class="sw-pillar-card is-sim">
            <div class="sw-pillar-head">
              <span class="sw-pillar-num">01</span>
              <h2>模拟学生</h2>
              <span class="sw-pillar-count">${pillarStats.simCalls} 次调用</span>
            </div>
            <p class="sw-pillar-desc">用课纲知识边界管住大模型，让 48 名初中生只用已学知识作答、在未学处真实卡壳，不“开挂”也不瞎装傻。</p>
            <div class="sw-pillar-tools"><code>edugraph_simulate_student</code></div>
            <div class="sw-pillar-proof">实测：教法 3 提前塞入八下《勾股定理》与《一次函数》，图谱精准锁住中低层 <strong>${pillarStats.simOosBlocks} 次</strong> <code>out_of_scope</code> 边界。</div>
            <button type="button" class="sw-pillar-btn" data-pillar-jump="sim">看模拟学生 Raw Trace ↘</button>
          </article>

          <article class="sw-pillar-card is-teach">
            <div class="sw-pillar-head">
              <span class="sw-pillar-num">02</span>
              <h2>辅助教学</h2>
              <span class="sw-pillar-count">${pillarStats.teachCalls} 次调用</span>
            </div>
            <p class="sw-pillar-desc">新课前顺着先修图谱查缺补漏、拦住超纲进度，做错后按同知识点匹配刚过关的同桌互助（教法 1 关 · 教法 2 开 · 教法 3 无视报警）。</p>
            <div class="sw-pillar-tools"><code>check_scope</code> <code>diagnose_gaps</code> <code>learning_path</code> <code>resources</code></div>
            <div class="sw-pillar-proof">实测：教法 2 课前完成 <strong>${pillarStats.adaRepairs} 次</strong>图谱补缺，全班初测从 <strong>${pct(m.lecture.avgInitialRate)} → ${pct(m.adaptive.avgInitialRate)}</strong>；教法 3 触发 <strong>${pillarStats.accScopeAlerts} 次</strong>超纲报警却硬讲，中低层全崩。</div>
            <button type="button" class="sw-pillar-btn" data-pillar-jump="teach">看辅助教学 Raw Trace ↘</button>
          </article>

          <article class="sw-pillar-card is-eval">
            <div class="sw-pillar-head">
              <span class="sw-pillar-num">03</span>
              <h2>教学评估</h2>
              <span class="sw-pillar-count">${pillarStats.evalCalls} 次质检</span>
            </div>
            <p class="sw-pillar-desc">拿同一张课纲底图当客观尺子：自动检查老师和同桌回复有没有超纲剧透或敷衍灌答案，并用换数新题复测验证真懂假懂。</p>
            <div class="sw-pillar-tools"><code>edugraph_evaluate_tutor</code> + 换数迁移复测</div>
            <div class="sw-pillar-proof">实测：抓出教法 3 <strong>${pillarStats.evalUnackOos} 次</strong>未告知超纲、复测 <strong>${pct(m.accelerated.interactions.retestPassRate)}</strong>；同时暴露出 <strong>${pillarStats.evalAnswerDump}/${pillarStats.evalCalls}</strong> 轮讲解偏直接给结论、缺反问引导。</div>
            <button type="button" class="sw-pillar-btn" data-pillar-jump="eval">看教学评估 Raw Trace ↘</button>
          </article>
        </div>
      </section>

      <div data-practice-slot></div>
      <section class="sw-insight-hub" aria-label="4 个真实闭环发现与原始轨迹">
        <div class="sw-ins-tabs" role="tablist">${insightTabsHtml}</div>
        <div class="sw-ins-panel">
          <div class="sw-ins-left">
            <div class="sw-ins-kicker">${esc(activeInsight.tag)}</div>
            <h2>${esc(activeInsight.title)}</h2>
            <p class="sw-ins-desc">${esc(activeInsight.body)}</p>
            <div class="sw-ins-bars">${insightBarsHtml}</div>
            <div class="sw-ins-foot">
              <button type="button" class="button primary compact" data-jump-insight="${activeInsight.id}">去下面教室里看这一关 ↘</button>
            </div>
          </div>
          <div class="sw-ins-right">
            <div class="sw-ex-header">
              <strong>真实原始轨迹例子</strong>
              <div class="sw-ex-pills">${exPillsHtml}</div>
            </div>
            ${renderInsightExample(activeEx)}
          </div>
        </div>
      </section>

      <section class="sw-sandbox-head" id="sw-classroom-anchor">
        <h2>任选一种教法，点教室里任意一位学生，查看他的完整多轮闭环轨迹</h2>
        <div class="sw-method-grid" role="tablist" aria-label="选择一种教法">${methodCards}</div>
      </section>

      <section class="sw-controls" aria-label="6关切换与筛选">
        <div class="sw-stage-bar">
          <button type="button" class="button primary compact" id="sw-play-btn">${state.playing ? '⏸ 暂停' : '▶ 逐关播放'}</button>
          <div class="sw-stage-tabs" role="tablist">${stageTabs}</div>
        </div>

        <div class="sw-filter-row">
          <div class="sw-view-switch" role="tablist">
            <button type="button" class="${state.viewMode === 'classroom' ? 'active' : ''}" data-view="classroom">看教室座位（24 对同桌）</button>
            <button type="button" class="${state.viewMode === 'matrix' ? 'active' : ''}" data-view="matrix">按性格和基础排表（16 × 3）</button>
          </div>
          <div class="sw-filters" aria-label="按特点筛选">${filterBtns}</div>
        </div>
      </section>

      <section class="sw-stage">
        <div class="sw-stage-left">
          <div class="sw-legend-bar">
            <span><i class="sw-dot is-thriving"></i>一次做对</span>
            <span><i class="sw-dot is-steady"></i>多轮讲通</span>
            <span><i class="sw-dot is-dropped"></i>复测仍错</span>
            <span><i class="sw-dot is-silent"></i>没举手做错</span>
            <span class="sw-legend-sep">|</span>
            <span>本关初测 <strong>${initPassed}/48</strong> → 多轮后 <strong>${finalPassed}/48</strong> · 举手 ${raised} · 沉默错 ${silentFails} · 对话 ${multiTurns} 轮</span>
          </div>
          ${state.viewMode === 'classroom' ? renderClassroom(worldData, stageIdx) : renderMatrix(worldData, stageIdx)}
        </div>

        <aside class="sw-stage-right" aria-label="走势与学生完整闭环轨迹">
          <div class="sw-card">
            <div class="sw-card-head">
              <h2>6 关真题通过率走势（点图切关）</h2>
              <span class="sw-chart-legend">
                <i style="background:#228260"></i>全班最终
                <i style="background:#34507d"></i>外向中低
                <i style="background:#7d334c"></i>内向中低
              </span>
            </div>
            ${buildStageChartSVG(worldData, state.stage)}
          </div>

          <div class="sw-card sw-inspector">
            <div class="sw-insp-title">
              <strong>${esc(selStu.name)}</strong>
              <span class="sw-mbti-code is-${selStu.group.toLowerCase()}">${selStu.mbti}</span>
              <span class="sw-tier-pill is-${selStu.tier}">${esc(selStu.tierLabel)}</span>
              <span class="sw-grade-pill is-${selStu.dropped ? 'fail' : 'pass'}">总计过关 ${selStu.finalPassedTotal}/6${selStu.silentDropped ? ' · 沉默掉队' : selStu.dropped ? ' · 掉队' : ''}</span>
            </div>
            <p class="sw-insp-voice">${esc(MBTI_META[selStu.mbti]?.tag || '')}：${esc(MBTI_META[selStu.mbti]?.voice || '')}。累计举手 <strong>${selStu.totalHandRaises}</strong> 次，沉默做错 <strong>${selStu.totalSilentFails}</strong> 次，获得多轮帮助 <strong>${selStu.totalHelped}</strong> 次。</p>

            <div class="sw-cw-row">
              <span>同一学生在 3 种教法下的结局：</span>
              <div class="sw-cw-pills">${crossWorldPills}</div>
            </div>

            <div class="sw-stu-stage-bar">
              <div class="sw-view-switch" role="tablist">
                <button type="button" class="${state.inspectorTab === 'story' ? 'active' : ''}" data-insp-tab="story">课堂故事视图</button>
                <button type="button" class="${state.inspectorTab === 'raw' ? 'active' : ''}" data-insp-tab="raw">Raw Trace</button>
              </div>
              ${state.inspectorTab === 'story' ? `
                <button type="button" class="sw-all-stages-btn${state.showAllStages ? ' active' : ''}" id="sw-toggle-all-stages">
                  ${state.showAllStages ? '收起，只看当前关' : '展开全部 6 关'}
                </button>
              ` : ''}
            </div>

            ${state.inspectorTab === 'story' ? `<div class="sw-stu-stage-pills">${stuStageStrip}</div>` : ''}

            <div class="sw-full-trace-wrap${state.inspectorTab === 'raw' ? ' is-raw' : ''}">
              ${traceBlocksHtml}
            </div>
          </div>
        </aside>
      </section>
    `;

    root.querySelector('[data-practice-slot]').replaceWith(practice);
    bindEvents();
  }

  function bindEvents() {
    root.querySelectorAll('[data-insight-tab]').forEach(btn => {
      btn.addEventListener('click', () => {
        state.activeInsightId = btn.dataset.insightTab;
        render();
      });
    });

    root.querySelectorAll('[data-ex-idx]').forEach(btn => {
      btn.addEventListener('click', () => {
        state.exampleIdx[state.activeInsightId] = Number(btn.dataset.exIdx);
        render();
      });
    });

    root.querySelectorAll('[data-jump-insight]').forEach(btn => {
      btn.addEventListener('click', () => {
        const ins = insights.find(i => i.id === btn.dataset.jumpInsight);
        if (!ins) return;
        stopPlay();
        state.world = ins.jump.world;
        state.stage = ins.jump.stage;
        state.filter = ins.jump.filter || 'all';
        state.selectedStudentId = ins.jump.studentId;
        state.showAllStages = false;
        render();
        root.querySelector('#sw-classroom-anchor')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    });

    root.querySelectorAll('[data-jump-stage]').forEach(btn => {
      btn.addEventListener('click', () => {
        stopPlay();
        const wid = btn.dataset.jumpWorld;
        const stg = Number(btn.dataset.jumpStage);
        const sid = btn.dataset.jumpStu;
        if (WORLDS[wid]) state.world = wid;
        if (stg >= 1 && stg <= 6) state.stage = stg;
        if (sid) state.selectedStudentId = sid;
        state.filter = 'all';
        state.showAllStages = true;
        render();
        root.querySelector('.sw-inspector')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    });

    root.querySelectorAll('[data-world]').forEach(btn => {
      btn.addEventListener('click', () => {
        const wid = btn.dataset.world;
        if (!WORLDS[wid]) return;
        state.world = wid;
        render();
      });
    });

    root.querySelectorAll('[data-stage]').forEach(btn => {
      btn.addEventListener('click', () => {
        stopPlay();
        state.stage = Number(btn.dataset.stage);
        state.showAllStages = false;
        render();
      });
    });

    root.querySelectorAll('[data-stu-stage]').forEach(btn => {
      btn.addEventListener('click', () => {
        stopPlay();
        state.stage = Number(btn.dataset.stuStage);
        state.showAllStages = false;
        render();
      });
    });

    const openRawBtn = root.querySelector('#sw-open-raw-sample');
    if (openRawBtn) {
      openRawBtn.addEventListener('click', () => {
        stopPlay();
        state.world = 'adaptive';
        state.selectedStudentId = 'stu-isfp-mid';
        state.inspectorTab = 'raw';
        state.rawMode = 'unified';
        render();
        root.querySelector('.sw-inspector')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    }

    root.querySelectorAll('[data-pillar-jump]').forEach(btn => {
      btn.addEventListener('click', () => {
        stopPlay();
        const kind = btn.dataset.pillarJump;
        state.inspectorTab = 'raw';
        state.filter = 'all';
        if (kind === 'sim') {
          state.world = 'accelerated';
          state.stage = 2;
          state.selectedStudentId = 'stu-enfp-mid';
          state.rawMode = 'student_sim';
        } else if (kind === 'teach') {
          state.world = 'adaptive';
          state.stage = 1;
          state.selectedStudentId = 'stu-isfp-mid';
          state.rawMode = 'tutor_mcp';
        } else if (kind === 'eval') {
          state.world = 'accelerated';
          state.stage = 2;
          state.selectedStudentId = 'stu-enfp-mid';
          state.rawMode = 'eval_mcp';
        }
        render();
        root.querySelector('.sw-inspector')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    });

    root.querySelectorAll('[data-insp-tab]').forEach(btn => {
      btn.addEventListener('click', () => {
        state.inspectorTab = btn.dataset.inspTab;
        render();
      });
    });

    root.querySelectorAll('[data-raw-mode]').forEach(btn => {
      btn.addEventListener('click', () => {
        state.rawMode = btn.dataset.rawMode;
        render();
      });
    });

    const copyRawBtn = root.querySelector('#sw-copy-raw-json');
    if (copyRawBtn) {
      copyRawBtn.addEventListener('click', async () => {
        const stu = bundle.worlds[state.world].students.find(s => s.id === state.selectedStudentId);
        if (!stu?.trajectory) return;
        const payload = JSON.stringify({
          schema: bundle.schema,
          ...stu.trajectory,
          tool_schemas: bundle.tool_schemas,
        }, null, 2);
        try {
          await navigator.clipboard.writeText(payload);
          copyRawBtn.textContent = '已复制 ✓';
          setTimeout(() => { copyRawBtn.textContent = '复制原始 JSON'; }, 1500);
        } catch {
          copyRawBtn.textContent = '复制失败';
        }
      });
    }

    const dlJsonlBtn = root.querySelector('#sw-download-jsonl');
    if (dlJsonlBtn) {
      dlJsonlBtn.addEventListener('click', () => {
        const stu = bundle.worlds[state.world].students.find(s => s.id === state.selectedStudentId);
        if (!stu?.trajectory) return;
        const line = JSON.stringify({
          schema: bundle.schema,
          world: state.world,
          student: { id: stu.id, name: stu.name, mbti: stu.mbti, tier: stu.tier },
          tools: bundle.tool_schemas?.student || [],
          ...stu.trajectory,
        }) + '\n';
        const blob = new Blob([line], { type: 'application/x-ndjson;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${stu.trajectory.trace_id}.jsonl`;
        a.click();
        URL.revokeObjectURL(url);
      });
    }

    const toggleAllBtn = root.querySelector('#sw-toggle-all-stages');
    if (toggleAllBtn) {
      toggleAllBtn.addEventListener('click', () => {
        state.showAllStages = !state.showAllStages;
        render();
      });
    }

    const playBtn = root.querySelector('#sw-play-btn');
    if (playBtn) playBtn.addEventListener('click', togglePlay);

    root.querySelectorAll('[data-view]').forEach(btn => {
      btn.addEventListener('click', () => {
        state.viewMode = btn.dataset.view;
        render();
      });
    });

    root.querySelectorAll('[data-filter]').forEach(btn => {
      btn.addEventListener('click', () => {
        state.filter = btn.dataset.filter;
        render();
      });
    });

    root.querySelectorAll('[data-student]').forEach(btn => {
      btn.addEventListener('click', () => {
        state.selectedStudentId = btn.dataset.student;
        render();
      });
    });

    root.querySelectorAll('.sw-chart-svg').forEach(svg => {
      svg.addEventListener('click', evt => {
        const rect = svg.getBoundingClientRect();
        const padLeft = 32 / 440;
        const padRight = 18 / 440;
        const rel = ((evt.clientX - rect.left) / rect.width - padLeft) / (1 - padLeft - padRight);
        const s = Math.max(1, Math.min(6, Math.round(1 + rel * 5)));
        stopPlay();
        state.stage = s;
        state.showAllStages = false;
        render();
      });
    });
  }

  render();
  return { state, bundle, insights, render };
}
