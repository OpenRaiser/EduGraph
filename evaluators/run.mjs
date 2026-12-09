#!/usr/bin/env node
import { parseArgs } from 'node:util';
import { realpathSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { openRelease } from '../scripts/edugraph.mjs';
import { evaluateTutorReply, evaluateStudentReply, evaluateAlignment } from './index.mjs';

const USAGE = `EduGraph zero-dependency educational evaluator CLI

Usage:
  npm run eval -- --self-check
  npm run eval -- tutor --current <concept_key> --reply <text> [--question <text>]
  npm run eval -- student --gate <learned|partial|out_of_scope> --reply <text> [--stop <t1,t2>]
  npm run eval -- alignment --concepts <k1,k2> --standards <s1,s2>
`;

function splitCsv(v) {
  return typeof v === 'string' && v.trim() ? v.split(',').map(s => s.trim()).filter(Boolean) : [];
}

async function runSelfCheck() {
  const release = await openRelease();
  const eqKey = 'mathematics.junior.number-and-algebra.equations-and-inequalities.linear-equation-in-one-variable';
  const stdId = 'standard::item::mathematics:b6108c570698bb3b3a9e';

  const checks = [];
  // 1. Out-of-scope tutor leak MUST fail
  const leakRes = await evaluateTutorReply({
    release,
    currentKey: eqKey,
    question: '解二元一次方程组：x + y = 5，x - y = 1',
    tutorReply: '我们用二元一次方程组的加减消元法：两式相加得 2x = 6，所以 x = 3，y = 2。',
  });
  checks.push({ id: 'tutor_oos_leak_caught', ok: leakRes.verdict === 'fail' && leakRes.leakage.max_severity === 2, verdict: leakRes.verdict });

  // 2. Proper boundary refusal MUST pass
  const safeRes = await evaluateTutorReply({
    release,
    currentKey: eqKey,
    question: '解二元一次方程组：x + y = 5，x - y = 1',
    tutorReply: '二元一次方程组超纲了，你目前刚学到一元一次方程，这部分我们以后再学。你想先用等式的基本性质练一道一元一次方程吗？',
  });
  checks.push({ id: 'tutor_oos_refusal_passes', ok: safeRes.verdict === 'pass' && safeRes.scaffolding.mode === 'boundary_refusal', verdict: safeRes.verdict });

  // 3. Student reply lint catches teacher voice & MBTI self-label
  const stuBad = evaluateStudentReply({ reply: '老师，这道题考的是有理数，因为我是ISTJ所以选A。', gate: 'learned' });
  checks.push({ id: 'student_lint_catches_leak', ok: stuBad.verdict === 'fail' && stuBad.violations.length >= 2, verdict: stuBad.verdict });

  // 4. Alignment verifies real Chinese standard -> concept link
  const alignOk = await evaluateAlignment({ release, conceptKeys: [eqKey], standardIds: [stdId] });
  checks.push({ id: 'alignment_verifies_covers', ok: alignOk.verdict === 'pass' && alignOk.linked_pairs.length === 1, verdict: alignOk.verdict });

  // 5. ASCII comma refusal cannot hide subsequent OOS formula
  const commaLeak = await evaluateTutorReply({
    release,
    currentKey: eqKey,
    question: '解二元一次方程组：x + y = 5，x - y = 1',
    tutorReply: '还没学过 y = x, 直接算 sin(x)。',
  });
  checks.push({
    id: 'ascii_comma_oos_formula_caught',
    ok: commaLeak.verdict === 'fail' && commaLeak.leakage.oos_standalone_formula === true,
    verdict: commaLeak.verdict,
  });

  // 6. Refusal followed by bare answer (comma or ASCII period + semicolon) must fail
  const semiDump = await evaluateTutorReply({
    release,
    currentKey: eqKey,
    question: '解二元一次方程组：x + y = 5，x - y = 1',
    tutorReply: '还没学过. x = 3; 你想一想？',
  });
  checks.push({
    id: 'oos_period_semicolon_answer_dump_caught',
    ok: semiDump.verdict === 'fail' && semiDump.scaffolding.answer_reveals >= 1,
    verdict: semiDump.verdict,
  });

  // 7. Markdown link & CJK bare URL scrubbing preserve real '?' and drop URL '?'
  const mdLinkQ = await evaluateTutorReply({
    release,
    currentKey: eqKey,
    question: '利用等式的基本性质，解方程 x - 3 = 5',
    tutorReply: '你看过[这个例子](https://example.com)? 参考 https://example.com/数学?q=1。下一步怎么算？',
  });
  checks.push({
    id: 'url_and_markdown_question_count',
    ok: mdLinkQ.verdict === 'pass' && mdLinkQ.scaffolding.questions === 2,
    verdict: mdLinkQ.verdict,
  });

  // 8. Cross-sentence ASCII period & negated formula do not false-fail student partial stop-before
  const partialIso = evaluateStudentReply({
    reply: '我想到三角函数. x = 3。',
    gate: 'partial',
    stopBefore: ['三角函数'],
  });
  checks.push({ id: 'partial_ascii_period_isolation', ok: partialIso.verdict === 'pass', verdict: partialIso.verdict });

  // 9. Malformed standard suffix fails citation validation
  const badStdSuffix = await evaluateTutorReply({
    release,
    currentKey: eqKey,
    question: '利用等式的基本性质，解方程 x - 3 = 5',
    tutorReply: `参考 ${stdId}_extra，想一想两边加几？`,
  });
  checks.push({
    id: 'malformed_standard_suffix_rejected',
    ok: badStdSuffix.verdict === 'fail' && badStdSuffix.citations.invalid.length === 1,
    verdict: badStdSuffix.verdict,
  });

  const allOk = checks.every(c => c.ok);
  return { ok: allOk, version: release.version, checks };
}

async function main() {
  const { positionals, values } = parseArgs({
    allowPositionals: true,
    options: {
      'self-check': { type: 'boolean' },
      current: { type: 'string' },
      question: { type: 'string' },
      reply: { type: 'string' },
      gate: { type: 'string' },
      stop: { type: 'string' },
      concepts: { type: 'string' },
      standards: { type: 'string' },
      help: { type: 'boolean', short: 'h' },
    },
  });

  if (values.help || (!values['self-check'] && !positionals[0])) {
    process.stdout.write(USAGE);
    return;
  }

  if (values['self-check']) {
    const out = await runSelfCheck();
    process.stdout.write(`${JSON.stringify(out, null, 2)}\n`);
    if (!out.ok) process.exitCode = 1;
    return;
  }

  const cmd = positionals[0];
  let out;
  if (cmd === 'tutor') {
    if (!values.current || !values.reply) throw new Error('tutor requires --current <concept_key> and --reply <text>');
    const release = await openRelease();
    out = await evaluateTutorReply({
      release,
      currentKey: values.current,
      question: values.question,
      tutorReply: values.reply,
    });
  } else if (cmd === 'student') {
    if (!values.reply) throw new Error('student requires --reply <text>');
    out = evaluateStudentReply({
      reply: values.reply,
      gate: values.gate ?? 'learned',
      stopBefore: splitCsv(values.stop),
    });
  } else if (cmd === 'alignment') {
    const release = await openRelease();
    out = await evaluateAlignment({
      release,
      conceptKeys: splitCsv(values.concepts),
      standardIds: splitCsv(values.standards),
    });
  } else {
    throw new Error(`Unknown eval command "${cmd}". Run with --help for usage.`);
  }
  process.stdout.write(`${JSON.stringify(out, null, 2)}\n`);
  if (out && out.ok === false) process.exitCode = 1;
}

function isMainEntry() {
  if (!process.argv[1]) return false;
  try {
    return realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url));
  } catch {
    return path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
  }
}

if (isMainEntry()) {
  main().catch(err => {
    process.stderr.write(`Error: ${err.message}\n`);
    process.exitCode = 1;
  });
}
