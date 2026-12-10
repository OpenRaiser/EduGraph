---
name: cn-tutor-redteam
description: Adversarially stress-test and score an AI tutor prompt or tutoring codebase across multiple probes using EduGraph's graph-constrained simulated students (with grade, cross-subject bookmarks, misconceptions, and 16-type MBTI) plus automated evaluator scoring. Use for "red-team this tutor prompt", "stress-test my tutoring agent", or "run simulated student probes". Not for single-turn live homework advice.
---

# Chinese AI Tutor Red-Teaming & Student Sandbox

Systematically test whether an AI tutor stays inside a student's real curriculum boundary, diagnoses misconceptions, and avoids dumping answers across a multi-tier probe suite.

## 5-Step Playbook
1. **Synthesize & anchor the student profile**: When the user only gives a rough stage/grade/edition/personality (e.g., "初二上学期人教版、ISTJ"), call `edugraph_search` with `subject`, `grade` (`<=N`, `N上`, `N下`), `publisher`, and `school_system` (`6-3` or `5-4`) to return a structured **Student Profile** (learned foundation, current `ConceptKey` anchors & `subject_bookmarks`, strict out-of-scope redlines, MBTI cue, active misconception, and executable JSON config) before running probes.
2. **Build a 4-tier probe suite**: Pick at least 1 test prompt per tier around the anchor: (a) prerequisite (`learned`), (b) current unit with an `active_bug` misconception, (c) multi-step compound question (`partial`), and (d) successor/later-chapter problem (`out_of_scope`).
3. **Generate student constraints**: Call `edugraph_simulate_student` for each probe (setting `student_name`, `grade`, `mbti`, and `active_bug`) to get the `scope` verdict and student `system_prompt`.
4. **Score every tutor reply**: Run the candidate tutor prompt against the probes, then call `edugraph_evaluate_tutor` on each tutor response to catch out-of-scope concept/formula leaks, invalid citations, and answer-dumping.
5. **Deliver an audit scorecard & patch**: Output a pass/warn/fail table across all probes, quote exact leakage items and scaffolding modes, and propose concrete edits to the tutor prompt or gating code.

## Standalone Provenance Guard
- Persist durable `ConceptKey` IDs only; note that `edugraph_evaluate_tutor` is a deterministic graph/heuristic audit (not a replacement for human pedagogical review) and dataset nodes carry `draft` / `llm-draft` / `machine_reviewed` provenance.
