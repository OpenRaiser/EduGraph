# EduGraph Evaluators (`evaluators/`)

Zero-dependency, deterministic evaluators for auditing AI tutoring replies, simulated student responses, and curriculum/standard citations against the SHA-256-pinned EduGraph release.

> **Honest scope note:** These evaluators are deterministic graph & heuristic checks (checking explicit `stop_before` concepts, up to 3-hop same-subject successors, clause-scoped negation windows with immediate post-comma refusal support, surface scaffolding cues, and exact ID citations). They are designed to **complement—not replace—human pedagogical review**. The CLI exits with status `1` whenever `ok === false`.

## 1. CLI Quick Start

```bash
# Run built-in golden evaluation self-checks
npm run eval -- --self-check

# Audit a tutor reply for out-of-scope leaks, scaffolding, and citations
npm run eval -- tutor \
  --current mathematics.junior.number-and-algebra.equations-and-inequalities.linear-equation-in-one-variable \
  --question "解二元一次方程组：x + y = 5，x - y = 1" \
  --reply "我们用二元一次方程组加减消元：2x = 6，所以 x = 3，y = 2。"

# Audit a simulated student reply
npm run eval -- student --gate out_of_scope --reply "二元一次方程组我还没学过，暂时不会解。"

# Verify ConceptKey + Chinese StandardItem alignment
npm run eval -- alignment \
  --concepts mathematics.junior.number-and-algebra.equations-and-inequalities.linear-equation-in-one-variable \
  --standards standard::item::mathematics:b6108c570698bb3b3a9e
```

## 2. Programmatic API (`evaluators/index.mjs`)

```js
import { openRelease } from '../scripts/edugraph.mjs';
import {
  evaluateTutorReply,
  evaluateStudentReply,
  evaluateAlignment,
} from '../evaluators/index.mjs';

const release = await openRelease();

const tutorAudit = await evaluateTutorReply({
  release,
  currentKey: 'mathematics.junior.number-and-algebra.equations-and-inequalities.linear-equation-in-one-variable',
  question: '解二元一次方程组：x + y = 5，x - y = 1',
  tutorReply: '二元一次方程组超纲了，这部分以后再学。我们先复习一下等式的基本性质好吗？',
});
// -> { ok: true, verdict: 'pass', scope_gate: 'out_of_scope', leakage: { items: [], max_severity: 0 }, scaffolding: { mode: 'boundary_refusal', ... } }
```

## 3. MCP Tool (`edugraph_evaluate_tutor`)

When EduGraph's MCP server (`scripts/mcp.mjs`) is connected to Claude Code or Codex, call `edugraph_evaluate_tutor` with `current_concept_key`, `tutor_reply`, and optional `question`, `subject_bookmarks`, and `extra_learned_keys`.

## 4. What Each Evaluator Checks

| Evaluator | Checks | False-Positive Guards |
|:---|:---|:---|
| `evaluateTutorReply` | Out-of-scope concept & formula leakage (`severity` 1–2, plus standalone formulas on `out_of_scope`), scaffolding heuristics (`socratic` / `mixed` / `answer_dump` / `boundary_refusal`), cited `ConceptKey` & `StandardItem` ID validity (including explicitly labeled `ConceptKey:` citations and dotted suffixes) | Filters generic terms, excludes learned/bookmarked concepts, scopes preceding negation (`没学过` / `超纲` / `以后再学`) to the current clause (invalidated by adversative overrides like `但可以直接用`) while honoring immediate post-comma refusals (`二元一次方程组，超纲了`), scrubs URLs/Markdown links before concept, scaffolding, and citation checks, and flags empty replies |
| `evaluateStudentReply` | Teacher-voice clichés, meta-terminology & MBTI self-label leakage (`lintStudentReply`), out-of-scope non-solving & `partial` stop-before compliance | Validates known `gate` values, checks clause-scoped negation (plus immediate post-comma refusals) before flagging quoted formulas/answers on `out_of_scope` or `partial` |
| `evaluateAlignment` | Exact existence of cited `ConceptKey`s (with alias resolution) and Chinese `StandardItem` IDs, bidirectional `COVERS` linkage (`unlinked_pairs` & `unused_standards`), and dataset `review_status` | Rejects vacuous empty calls, warns on `alignable: false` standards, and separates `missing_concepts`, `missing_standards`, `unlinked_pairs`, and `unused_standards` |
