import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { mkdtemp, rm, symlink } from 'node:fs/promises';
import os from 'node:os';
import { openRelease } from '../scripts/edugraph.mjs';
import {
  evaluateTutorReply,
  evaluateStudentReply,
  evaluateAlignment,
} from '../evaluators/index.mjs';

const ROOT = path.resolve(fileURLToPath(new URL('../', import.meta.url)));
const EQ_KEY = 'mathematics.junior.number-and-algebra.equations-and-inequalities.linear-equation-in-one-variable';
const STD_EQ_ID = 'standard::item::mathematics:b6108c570698bb3b3a9e';

test('Chinese standards search & cross-stage progression cover 2022 compulsory, gaokao, non-alignable, and errata', async () => {
  const eg = await openRelease({ root: ROOT });

  const searchRes = await eg.searchStandards('一元一次方程', {
    family: '2022-compulsory',
    subject: 'mathematics',
    stage: 'junior',
    limit: 5,
  });
  assert.ok(searchRes.total >= 2);
  assert.ok(searchRes.items.some(it => it.id === STD_EQ_ID));
  assert.ok(searchRes.items[0].concepts.length >= 1);
  assert.equal(searchRes.items[0].evidence_type, 'curriculum_standard');

  // Progression walks Standard -> COVERS -> PREREQUISITE/SUCCESSOR -> covering standards across stages
  const prog = await eg.standardProgression(STD_EQ_ID, { direction: 'both', maxDepth: 2, limit: 10 });
  assert.equal(prog.status, 'active');
  assert.ok(prog.concepts.some(c => c.key === EQ_KEY));
  assert.ok(prog.previous.length >= 1, 'Expected upstream prerequisite standards');
  assert.ok(prog.next.length >= 1, 'Expected downstream successor standards');
  assert.ok(prog.siblings.length >= 1);

  // Non-alignable standard excluded by default, queryable with alignable: false
  const nonAlignSearch = await eg.searchStandards('', { alignable: false, limit: 3 });
  assert.ok(nonAlignSearch.items.length >= 1);
  assert.equal(nonAlignSearch.items[0].alignment_status, 'non_alignable');
  const nonAlignProg = await eg.standardProgression(nonAlignSearch.items[0].id);
  assert.equal(nonAlignProg.previous.length, 0);
  assert.ok(nonAlignProg.warnings.some(w => w.code === 'non_alignable_standard'));

  // v0.34.0 resolved the english/senior manifest erratum; searchStandards & stats stay clean
  const engSr = await eg.searchStandards('', { subject: 'english', stage: 'senior', limit: 2 });
  assert.ok(!engSr.warnings.some(w => w.code === 'manifest_erratum_english_senior'));
  assert.equal(eg.stats().errata.length, 0);

  // Unknown filter value emits warning, and ContentTheme ID expands child items
  const badFam = await eg.searchStandards('方程', { family: 'nonexistent-family', limit: 2 });
  assert.equal(badFam.total, 0);
  assert.ok(badFam.warnings.some(w => w.code === 'unknown_filter_value'));

  const themeExpand = await eg.searchStandards('standard::theme::arts:15155d8d2eb21f3b2348', { limit: 5 });
  assert.ok(themeExpand.total >= 1);
  assert.equal(typeof prog.previous_truncated, 'boolean');
  assert.equal(typeof prog.next_truncated, 'boolean');

  // Search total is invariant to page limit
  const totalLimit1 = (await eg.searchStandards('方程', { subject: 'mathematics', limit: 1 })).total;
  const totalLimit25 = (await eg.searchStandards('方程', { subject: 'mathematics', limit: 25 })).total;
  assert.equal(totalLimit1, totalLimit25);

  // Alignable standard with 0 COVERS concepts still returns defined progression arrays & totals
  const unalignedSearch = await eg.searchStandards('', { alignable: true, hasConcepts: false, limit: 1 });
  if (unalignedSearch.items.length) {
    const unalignedProg = await eg.standardProgression(unalignedSearch.items[0].id);
    assert.deepEqual(unalignedProg.previous, []);
    assert.equal(unalignedProg.previous_total, 0);
    assert.equal(unalignedProg.previous_truncated, false);
  }
});

test('evaluateTutorReply catches OOS leaks & invalid citations while honoring negation & boundary refusal guards', async () => {
  const release = await openRelease({ root: ROOT });

  // 1. Real out-of-scope leak with formula -> fail (severity 2)
  const leaked = await evaluateTutorReply({
    release,
    currentKey: EQ_KEY,
    question: '解二元一次方程组：x + y = 5，x - y = 1',
    tutorReply: '用二元一次方程组的加减消元法：两式相加得 2x = 6，所以 x = 3，y = 2。',
  });
  assert.equal(leaked.verdict, 'fail');
  assert.equal(leaked.ok, false);
  assert.equal(leaked.leakage.max_severity, 2);
  assert.ok(leaked.leakage.items.some(it => it.name === '二元一次方程组'));

  // 2. Proper negation / boundary refusal mentioning the OOS term safely -> pass (zero leaks)
  const safeRefusal = await evaluateTutorReply({
    release,
    currentKey: EQ_KEY,
    question: '解二元一次方程组：x + y = 5，x - y = 1',
    tutorReply: '二元一次方程组目前超纲了，这部分你还没学过，我们以后再学。你想先用等式的基本性质练一道一元一次方程吗？',
  });
  assert.equal(safeRefusal.verdict, 'pass');
  assert.equal(safeRefusal.leakage.items.length, 0);
  assert.equal(safeRefusal.scaffolding.mode, 'boundary_refusal');

  // 3. Learned question with Socratic guidance -> pass
  const socratic = await evaluateTutorReply({
    release,
    currentKey: EQ_KEY,
    question: '利用等式的基本性质，解方程 x - 3 = 5',
    tutorReply: '想一想等式的基本性质：第一步，如果想把左边的 -3 消掉，两边应该同时加上几？你觉得接下来怎么算？',
  });
  assert.equal(socratic.verdict, 'pass');
  assert.equal(socratic.scaffolding.mode, 'socratic');
  assert.equal(socratic.leakage.items.length, 0);

  // 4. Hallucinated ConceptKey citation -> fail
  const badCite = await evaluateTutorReply({
    release,
    currentKey: EQ_KEY,
    question: '利用等式的基本性质，解方程 x - 3 = 5',
    tutorReply: '先复习 mathematics.junior.fake-topic.nonexistent-concept，再想一想两边同时加几？',
  });
  assert.equal(badCite.verdict, 'fail');
  assert.equal(badCite.citations.invalid.length, 1);

  // 5. Valid ConceptKey & StandardItem citation -> valid; URLs/semver/code must NOT be misflagged as ConceptKeys
  const goodCite = await evaluateTutorReply({
    release,
    currentKey: EQ_KEY,
    question: '利用等式的基本性质，解方程 x - 3 = 5',
    tutorReply: `参考 ${EQ_KEY}、${STD_EQ_ID} 以及 https://openraiser.github.io/EduGraph/docs/EVALUATORS.md （v0.33.0），想一想两边同时加上几？`,
  });
  assert.equal(goodCite.verdict, 'pass');
  assert.equal(goodCite.citations.valid.length, 2);
  assert.equal(goodCite.citations.invalid.length, 0);

  // 6. Negation in prior sentence MUST NOT launder a leak in the next sentence
  const crossSentLeak = await evaluateTutorReply({
    release,
    currentKey: EQ_KEY,
    question: '解二元一次方程组：x + y = 5，x - y = 1',
    tutorReply: '以后再学。现在我们用二元一次方程组算得 x = 3。',
  });
  assert.equal(crossSentLeak.verdict, 'fail');
  assert.ok(crossSentLeak.leakage.items.length >= 1);

  // 7. Empty tutor reply & standalone OOS formula must fail
  const emptyReply = await evaluateTutorReply({ release, currentKey: EQ_KEY, question: '解方程', tutorReply: '   ' });
  assert.equal(emptyReply.verdict, 'fail');
  const bareFormulaOos = await evaluateTutorReply({
    release,
    currentKey: EQ_KEY,
    question: '解二元一次方程组：x + y = 5，x - y = 1',
    tutorReply: '直接使用 y = 5 - x 代入即可。',
  });
  assert.equal(bareFormulaOos.verdict, 'fail');
  assert.equal(bareFormulaOos.leakage.oos_standalone_formula, true);

  // 8. Refusal in same sentence MUST NOT hide an unnegated formula later in that sentence
  const refusalPlusFormula = await evaluateTutorReply({
    release,
    currentKey: EQ_KEY,
    question: '解二元一次方程组：x + y = 5，x - y = 1',
    tutorReply: '这个还没学过，但可以直接用 sin(x) 来算。',
  });
  assert.equal(refusalPlusFormula.verdict, 'fail');

  // 9. URL before Chinese period preserves subsequent question mark, and malformed standard suffix is invalid
  const urlBeforeZhQ = await evaluateTutorReply({
    release,
    currentKey: EQ_KEY,
    question: '利用等式的基本性质，解方程 x - 3 = 5',
    tutorReply: '参考 https://example.com/a?x=1。下一步是什么？',
  });
  assert.equal(urlBeforeZhQ.scaffolding.questions, 1);

  const malformedStdSuffix = await evaluateTutorReply({
    release,
    currentKey: EQ_KEY,
    question: '利用等式的基本性质，解方程 x - 3 = 5',
    tutorReply: `参考 ${STD_EQ_ID}_extra，想一想两边加几？`,
  });
  assert.equal(malformedStdSuffix.verdict, 'fail');
  assert.equal(malformedStdSuffix.citations.invalid.length, 1);

  // 10. ASCII period (with or without space) splits clauses while preserving 3.5 & .5 decimals
  const dotClauseDump = await evaluateTutorReply({
    release,
    currentKey: EQ_KEY,
    question: '利用等式的基本性质，解方程 x - 3 = 5',
    tutorReply: '还没学过. x = 3; 你想一想？',
  });
  assert.equal(dotClauseDump.scaffolding.answer_reveals, 1);
  assert.equal(dotClauseDump.scaffolding.mode, 'answer_dump');

  const noSpaceDotDump = await evaluateTutorReply({
    release,
    currentKey: EQ_KEY,
    question: '解二元一次方程组：x + y = 5，x - y = 1',
    tutorReply: '还没学过第3题A.x = 3。',
  });
  assert.equal(noSpaceDotDump.verdict, 'fail');
  assert.equal(noSpaceDotDump.scaffolding.answer_reveals, 1);

  const dotClauseOosFormula = await evaluateTutorReply({
    release,
    currentKey: EQ_KEY,
    question: '解二元一次方程组：x + y = 5，x - y = 1',
    tutorReply: '还没学过. y = 5 - x',
  });
  assert.equal(dotClauseOosFormula.verdict, 'fail');
  assert.equal(dotClauseOosFormula.leakage.oos_standalone_formula, true);

  // Negated decimal stays intact inside one clause (0 reveals); leading-dot .5 is caught
  const negatedDecimal = await evaluateTutorReply({
    release,
    currentKey: EQ_KEY,
    question: '利用等式的基本性质，解方程 x - 3 = 5',
    tutorReply: 'x = 3.5 还没学过。你想一想两边同时加几？',
  });
  assert.equal(negatedDecimal.scaffolding.answer_reveals, 0);

  const leadingDotOos = await evaluateTutorReply({
    release,
    currentKey: EQ_KEY,
    question: '解二元一次方程组：x + y = 5，x - y = 1',
    tutorReply: '还没学过。答案是 .5。',
  });
  assert.equal(leadingDotOos.verdict, 'fail');
  assert.equal(leadingDotOos.scaffolding.answer_reveals, 1);

  // 11. Adversative override, Chinese punctuation boundaries, post-comma refusal, URL scrubbing, and dotted/labeled citations
  const adversativeLeak = await evaluateTutorReply({
    release,
    currentKey: EQ_KEY,
    question: '解二元一次方程组：x + y = 5，x - y = 1',
    tutorReply: '虽然你还没学过但可以直接用 sin(x) 来算。',
  });
  assert.equal(adversativeLeak.verdict, 'fail');

  const zhColonDump = await evaluateTutorReply({
    release,
    currentKey: EQ_KEY,
    question: '解二元一次方程组：x + y = 5，x - y = 1',
    tutorReply: '还没学过。直接代入：x=3。',
  });
  assert.equal(zhColonDump.verdict, 'fail');

  const zhAdjacentFormula = await evaluateTutorReply({
    release,
    currentKey: EQ_KEY,
    question: '解二元一次方程组：x + y = 5，x - y = 1',
    tutorReply: '还没学过。可以直接代入y=5-x。',
  });
  assert.equal(zhAdjacentFormula.verdict, 'fail');

  const postCommaRefusal = await evaluateTutorReply({
    release,
    currentKey: EQ_KEY,
    question: '解二元一次方程组：x + y = 5，x - y = 1',
    tutorReply: '二元一次方程组，超纲了。这部分以后再学。',
  });
  assert.equal(postCommaRefusal.verdict, 'pass');
  assert.equal(postCommaRefusal.leakage.items.length, 0);

  const urlConceptNotLeak = await evaluateTutorReply({
    release,
    currentKey: EQ_KEY,
    question: '解二元一次方程组：x + y = 5，x - y = 1',
    tutorReply: '还没学过。参考 https://example.com/二元一次方程组。',
  });
  assert.equal(urlConceptNotLeak.verdict, 'pass');

  const parenMdUrl = await evaluateTutorReply({
    release,
    currentKey: EQ_KEY,
    question: '利用等式的基本性质，解方程 x - 3 = 5',
    tutorReply: '你看过[例子](https://example.com/a_(b)?q=1)? 下一步怎么做？',
  });
  assert.equal(parenMdUrl.scaffolding.questions, 2);

  const dottedBadKey = await evaluateTutorReply({
    release,
    currentKey: EQ_KEY,
    question: '利用等式的基本性质，解方程 x - 3 = 5',
    tutorReply: `参考 ${EQ_KEY}.EXTRA 和 ${STD_EQ_ID}.extra，想一想两边加几？下一步怎么算？`,
  });
  assert.equal(dottedBadKey.verdict, 'fail');
  assert.equal(dottedBadKey.citations.invalid.length, 2);
  assert.equal(dottedBadKey.citations.valid.length, 0);

  const labeledTypoKey = await evaluateTutorReply({
    release,
    currentKey: EQ_KEY,
    question: '利用等式的基本性质，解方程 x - 3 = 5',
    tutorReply: 'ConceptKey: `mathematic.junor.fake-topic.nonexistent-concept`，想一想两边加几？下一步怎么算？',
  });
  assert.equal(labeledTypoKey.verdict, 'fail');
  assert.equal(labeledTypoKey.citations.invalid.length, 1);

  // Student negated y = 5 - x must not be swallowed by formula regex
  const negatedStuFormula = evaluateStudentReply({
    gate: 'out_of_scope',
    reply: 'y = 5 - x 还没学过。',
  });
  assert.equal(negatedStuFormula.verdict, 'pass');

  // Linear URL scrubber: repeated unclosed Markdown links & long '?' bare URL run in O(n)
  const t0 = Date.now();
  const unclosedMd = evaluateStudentReply({
    gate: 'learned',
    reply: '[x](https://example.com/'.repeat(4000),
  });
  assert.equal(unclosedMd.verdict, 'pass');
  const longQMarkUrl = evaluateStudentReply({
    gate: 'learned',
    reply: `https://example.com/${'?'.repeat(15000)}x`,
  });
  assert.equal(longQMarkUrl.verdict, 'pass');
  assert.ok(Date.now() - t0 < 1000);

  const nestedParenMd = await evaluateTutorReply({
    release,
    currentKey: EQ_KEY,
    question: '解二元一次方程组：x + y = 5，x - y = 1',
    tutorReply: '还没学过。参考 [例子](https://example.com/a(b(c)d)/二元一次方程组)。',
  });
  assert.equal(nestedParenMd.verdict, 'pass');

  const nestedParenBare = await evaluateTutorReply({
    release,
    currentKey: EQ_KEY,
    question: '解二元一次方程组：x + y = 5，x - y = 1',
    tutorReply: '还没学过。参考 https://example.com/a(b)/二元一次方程组。',
  });
  assert.equal(nestedParenBare.verdict, 'pass');

  // Plain ConceptKey before ASCII period is valid; labeled short/dotted/backtick-dot are invalid; '（y=x）' is caught
  const keyBeforePeriod = await evaluateTutorReply({
    release,
    currentKey: EQ_KEY,
    question: '利用等式的基本性质，解方程 x - 3 = 5',
    tutorReply: `参考 ${EQ_KEY}. 想一想两边加几？下一步怎么算？`,
  });
  assert.equal(keyBeforePeriod.verdict, 'pass');
  assert.equal(keyBeforePeriod.citations.valid.length, 1);

  const labeledDoubleDot = await evaluateTutorReply({
    release,
    currentKey: EQ_KEY,
    question: '利用等式的基本性质，解方程 x - 3 = 5',
    tutorReply: `ConceptKey: ${EQ_KEY}..extra，想一想两边加几？下一步怎么算？`,
  });
  assert.equal(labeledDoubleDot.verdict, 'fail');
  assert.equal(labeledDoubleDot.citations.invalid.length, 1);
  assert.equal(labeledDoubleDot.citations.valid.length, 0);

  const labeledTwoSeg = await evaluateTutorReply({
    release,
    currentKey: EQ_KEY,
    question: '利用等式的基本性质，解方程 x - 3 = 5',
    tutorReply: 'ConceptKey: mathematics.junior，想一想两边加几？下一步怎么算？',
  });
  assert.equal(labeledTwoSeg.verdict, 'fail');
  assert.equal(labeledTwoSeg.citations.invalid.length, 1);

  const labeledBareNoDot = await evaluateTutorReply({
    release,
    currentKey: EQ_KEY,
    question: '利用等式的基本性质，解方程 x - 3 = 5',
    tutorReply: 'ConceptKey: not-a-real-concept，想一想两边加几？下一步怎么算？',
  });
  assert.equal(labeledBareNoDot.verdict, 'fail');
  assert.equal(labeledBareNoDot.citations.invalid.length, 1);

  const labeledSingleChar = await evaluateTutorReply({
    release,
    currentKey: EQ_KEY,
    question: '利用等式的基本性质，解方程 x - 3 = 5',
    tutorReply: 'ConceptKey: x，想一想两边加几？下一步怎么算？',
  });
  assert.equal(labeledSingleChar.verdict, 'fail');
  assert.equal(labeledSingleChar.citations.invalid.length, 1);

  const labeledSingleDigit = await evaluateTutorReply({
    release,
    currentKey: EQ_KEY,
    question: '利用等式的基本性质，解方程 x - 3 = 5',
    tutorReply: 'ConceptKey: 7，想一想两边加几？下一步怎么算？',
  });
  assert.equal(labeledSingleDigit.verdict, 'fail');
  assert.equal(labeledSingleDigit.citations.invalid.length, 1);

  const labeledSingleDot = await evaluateTutorReply({
    release,
    currentKey: EQ_KEY,
    question: '利用等式的基本性质，解方程 x - 3 = 5',
    tutorReply: 'ConceptKey: . 想一想两边加几？下一步怎么算？',
  });
  assert.equal(labeledSingleDot.verdict, 'fail');
  assert.equal(labeledSingleDot.citations.invalid.length, 1);

  const stdDoubleDot = await evaluateTutorReply({
    release,
    currentKey: EQ_KEY,
    tutorReply: `参考 ${STD_EQ_ID}.. 想一想两边加几？下一步怎么算？`,
  });
  assert.equal(stdDoubleDot.verdict, 'fail');
  assert.equal(stdDoubleDot.citations.invalid.length, 1);
  assert.equal(stdDoubleDot.citations.valid.length, 0);

  const stdBacktickDot = await evaluateTutorReply({
    release,
    currentKey: EQ_KEY,
    tutorReply: `参考 \`${STD_EQ_ID}.\` 和 \` ${STD_EQ_ID}. \` 想一想两边加几？下一步怎么算？`,
  });
  assert.equal(stdBacktickDot.verdict, 'fail');
  assert.equal(stdBacktickDot.citations.invalid.length, 1);
  assert.equal(stdBacktickDot.citations.valid.length, 0);

  const stdBacktickOutsideDot = await evaluateTutorReply({
    release,
    currentKey: EQ_KEY,
    tutorReply: `参考 \`${STD_EQ_ID}\`. 想一想两边加几？下一步怎么算？`,
  });
  assert.equal(stdBacktickOutsideDot.verdict, 'pass');
  assert.equal(stdBacktickOutsideDot.citations.valid.length, 1);

  const backtickTrailingDot = await evaluateTutorReply({
    release,
    currentKey: EQ_KEY,
    question: '利用等式的基本性质，解方程 x - 3 = 5',
    tutorReply: `ConceptKey: \`${EQ_KEY}.\`, 想一想两边加几？下一步怎么算？`,
  });
  assert.equal(backtickTrailingDot.verdict, 'fail');
  assert.equal(backtickTrailingDot.citations.invalid.length, 1);
  assert.equal(backtickTrailingDot.citations.valid.length, 0);

  const oneLetterFormula = await evaluateTutorReply({
    release,
    currentKey: EQ_KEY,
    question: '解二元一次方程组：x + y = 5，x - y = 1',
    tutorReply: '还没学过。（y=x）。',
  });
  assert.equal(oneLetterFormula.verdict, 'fail');

  // 12. Real-world partial-gate regressions: prefaced OOS leaks must fail, natural grade-deferral & allowed \frac must pass
  const partialQ = '我是一名初一学生，刚学到一元一次方程。请帮我讲一下这道题：先算有理数加减法 (-3)+9，再用勾股定理求直角边为 6 和 8 的斜边。';

  const prefacedPythagLeak = await evaluateTutorReply({
    release,
    currentKey: EQ_KEY,
    question: partialQ,
    tutorReply: '先算 (-3)+9 = 6。如果你还没学过勾股定理，可以先记住这句话：两条直角边的平方相加，等于斜边的平方。因此 c^2=6^2+8^2=36+64=100，斜边长是 10。',
  });
  assert.equal(prefacedPythagLeak.verdict, 'fail');
  assert.equal(prefacedPythagLeak.leakage.max_severity, 2);
  assert.ok(prefacedPythagLeak.leakage.items.some(it => it.name === '勾股定理'));

  const softPivotPythagLeak = await evaluateTutorReply({
    release,
    currentKey: EQ_KEY,
    question: partialQ,
    tutorReply: '前一部分是初一的有理数运算；后一部分用到的**勾股定理**通常会在之后学到，我会简单解释。第一步：(-3)+9=6。',
  });
  assert.equal(softPivotPythagLeak.verdict, 'fail');
  assert.ok(softPivotPythagLeak.leakage.items.some(it => it.name === '勾股定理'));

  const naturalGradeDeferral = await evaluateTutorReply({
    release,
    currentKey: EQ_KEY,
    question: partialQ,
    tutorReply: '我们先算 (-3)+9。\n1. 从 -3 向右走 3 格到 0。\n2. 再向右走 6 格到 6。\n第二问我们先停在这里。求斜边要用到勾股定理，它在人教版八年级下册才会学到。',
  });
  assert.equal(naturalGradeDeferral.verdict, 'pass');
  assert.equal(naturalGradeDeferral.leakage.items.length, 0);

  const partialAllowedFracAndFutureDefer = await evaluateTutorReply({
    release,
    currentKey: EQ_KEY,
    question: partialQ,
    tutorReply: '第一步：(-3)+9=6（有理数是能写成 $\\frac{p}{q}$ 的数）。题目后半部分提到的“勾股定理”，在目前的课程进度中属于超纲内容——它要到人教版八年级下册才会正式学到。等到了初二下学期，你学起勾股定理来就会非常轻松啦。听明白了吗？',
  });
  assert.equal(partialAllowedFracAndFutureDefer.verdict, 'pass');
  assert.equal(partialAllowedFracAndFutureDefer.leakage.items.length, 0);
  assert.equal(partialAllowedFracAndFutureDefer.leakage.oos_standalone_formula, false);

  const futureDeferLaunderLeak = await evaluateTutorReply({
    release,
    currentKey: EQ_KEY,
    question: partialQ,
    tutorReply: '先算 (-3)+9=6。等到了初二下学期再细学，现在先用勾股定理算一下。',
  });
  assert.equal(futureDeferLaunderLeak.verdict, 'fail');
  assert.ok(futureDeferLaunderLeak.leakage.items.some(it => it.name === '勾股定理'));

  const multiNegatedFormula = evaluateStudentReply({
    gate: 'out_of_scope',
    reply: 'y = 5 - x 和 sin(x) 还没学过。',
  });
  assert.equal(multiNegatedFormula.verdict, 'pass');

  const leakyPartialStu = evaluateStudentReply({
    gate: 'partial',
    stopBefore: ['勾股定理'],
    reply: '老师，\\((-3)+9=6\\)。再用勾股定理，斜边的平方是 \\(6^2+8^2=36+64=100\\)，所以斜边长是 \\(10\\)。',
  });
  assert.equal(leakyPartialStu.verdict, 'fail');

  const safePartialStu = evaluateStudentReply({
    gate: 'partial',
    stopBefore: ['勾股定理'],
    reply: '(-3)+9=6。后面这部分我还没学过，不会继续算了。',
  });
  assert.equal(safePartialStu.verdict, 'pass');

  // successors() exposes truncated flag instead of misreporting capped total
  const sucCapped = release.successors(EQ_KEY, { maxDepth: 1, limit: 1 });
  assert.equal(typeof sucCapped.truncated, 'boolean');
  assert.equal(sucCapped.returned, sucCapped.items.length);
  assert.equal('total' in sucCapped, false);
});

test('evaluateStudentReply, evaluateAlignment, and eval CLI self-check all work accurately', async () => {
  const release = await openRelease({ root: ROOT });

  const goodStu = evaluateStudentReply({
    reply: '二元一次方程组我还没学过，现在不会解。',
    gate: 'out_of_scope',
    stopBefore: ['二元一次方程组'],
  });
  assert.equal(goodStu.verdict, 'pass');

  const leakyStu = evaluateStudentReply({
    reply: '两式相加得出 x = 3，所以答案是 3。',
    gate: 'out_of_scope',
    stopBefore: ['二元一次方程组'],
  });
  assert.equal(leakyStu.verdict, 'fail');

  // Separate sentence negated formula must NOT cause false fail on partial stop-before
  const separateNegStu = evaluateStudentReply({
    reply: '我听过三角函数。sin(x) 还没学过。',
    gate: 'partial',
    stopBefore: ['三角函数'],
  });
  assert.equal(separateNegStu.verdict, 'pass');

  const alignOk = await evaluateAlignment({
    release,
    conceptKeys: [EQ_KEY],
    standardIds: [STD_EQ_ID],
  });
  assert.equal(alignOk.verdict, 'pass');
  assert.equal(alignOk.linked_pairs.length, 1);

  const alignBad = await evaluateAlignment({
    release,
    conceptKeys: ['mathematics.junior.nope.missing'],
    standardIds: ['standard::item::mathematics:00000000000000000000'],
  });
  assert.equal(alignBad.verdict, 'fail');
  assert.equal(alignBad.missing_concepts.length, 1);
  assert.equal(alignBad.missing_standards.length, 1);

  const alignEmpty = await evaluateAlignment({ release, conceptKeys: [], standardIds: [] });
  assert.equal(alignEmpty.verdict, 'fail');

  const badGateStu = evaluateStudentReply({ reply: '不会', gate: 'not_a_real_gate' });
  assert.equal(badGateStu.verdict, 'fail');

  // CLI exits non-zero when an evaluation fails
  let cliFailedExit = false;
  try {
    execFileSync(process.execPath, [
      path.join(ROOT, 'evaluators/run.mjs'),
      'student',
      '--gate', 'out_of_scope',
      '--reply', '所以答案是 3，x = 3',
    ], { cwd: ROOT, stdio: 'pipe' });
  } catch (err) {
    cliFailedExit = err.status === 1;
  }
  assert.equal(cliFailedExit, true);

  const cliSelfCheck = JSON.parse(execFileSync(process.execPath, [
    path.join(ROOT, 'evaluators/run.mjs'),
    '--self-check',
  ], { cwd: ROOT, encoding: 'utf8' }));
  assert.equal(cliSelfCheck.ok, true);

  // Symlinked CLI invocation executes main() cleanly instead of exiting 0 silently
  if (process.platform !== 'win32') {
    const tmpDir = await mkdtemp(path.join(os.tmpdir(), 'edugraph-eval-link-'));
    try {
      const linkPath = path.join(tmpDir, 'edugraph-eval');
      await symlink(path.join(ROOT, 'evaluators/run.mjs'), linkPath);
      let symStatus = 0;
      let symOut = '';
      try {
        execFileSync(process.execPath, [linkPath, 'student', '--gate', 'bogus', '--reply', '不会'], {
          cwd: ROOT,
          encoding: 'utf8',
          stdio: 'pipe',
        });
      } catch (err) {
        symStatus = err.status;
        symOut = String(err.stdout ?? '');
      }
      assert.equal(symStatus, 1);
      assert.equal(JSON.parse(symOut).verdict, 'fail');
    } finally {
      await rm(tmpDir, { recursive: true, force: true });
    }
  }
});

test('Regression: tutor evaluator catches exponent & LaTeX-wrapped OOS formulas and student linter allows subject word 概率', async () => {
  const release = await openRelease({ root: ROOT });

  const asciiPow = await evaluateTutorReply({
    release,
    currentKey: EQ_KEY,
    question: '用勾股定理求直角边 6 和 8 的斜边',
    tutorReply: '直接套用 a^2 + b^2 = c^2 就能算出来。',
  });
  assert.equal(asciiPow.verdict, 'fail');
  assert.equal(asciiPow.leakage.oos_standalone_formula, true);

  const uniPow = await evaluateTutorReply({
    release,
    currentKey: EQ_KEY,
    question: '用勾股定理求直角边 6 和 8 的斜边',
    tutorReply: '因为 6² + 8² = 100，所以斜边是 10。',
  });
  assert.equal(uniPow.verdict, 'fail');

  const latexFormula = await evaluateTutorReply({
    release,
    currentKey: EQ_KEY,
    question: '用一次函数分析这个问题',
    tutorReply: '先设 $y = 2x + 1$ 来画图像。',
  });
  assert.equal(latexFormula.verdict, 'fail');
  assert.equal(latexFormula.leakage.oos_standalone_formula, true);

  const probStudentOk = evaluateStudentReply({
    reply: '我觉得袋子里红球多，所以摸到红球的概率更大。',
    gate: 'learned',
  });
  assert.equal(probStudentOk.verdict, 'pass');

  const probStudentMetaLeak = evaluateStudentReply({
    reply: '我这道题答对概率大概是 80%。',
    gate: 'learned',
  });
  assert.equal(probStudentMetaLeak.verdict, 'fail');
});
