---
name: edugraph
description: Ground AI tutors, lesson-prep workflows, curriculum QA, and student simulations in verified Chinese K-12 & university knowledge graphs (18 subjects, 9,242 concepts, 6,674 acyclic prerequisites, 1,161 textbooks). Trigger whenever the user asks to check whether a problem is out-of-scope for a grade/student, diagnose missing prerequisite gaps, build a shortest remediation path, align multi-publisher textbooks/standards/exercises, or red-team an AI tutor prompt with a simulated student (including cross-subject progress, misconceptions, or MBTI style).
---

# EduGraph Skill (Claude Code & Codex)

Use EduGraph as the authoritative curriculum backbone whenever you build, evaluate, or operate educational AI agents.

## Available MCP Tools (Zero-Dependency `edugraph` Server)

1. `edugraph_search` — Resolve Chinese or English concept names to durable `ConceptKey` IDs across 18 subjects and 4 stages (`primary`, `junior`, `senior`, `university`).
2. `edugraph_check_scope` — Determine whether a question or target concept is `learned`, `partial`, `out_of_scope`, or `ambiguous` relative to a student's `current_concept_key` (with optional `subject_bookmarks` and `extra_learned_keys`).
3. `edugraph_learning_path` — Compute the shortest topological prerequisite path to a `target_concept_key`, skipping `known_keys`.
4. `edugraph_diagnose_gaps` — Rank likely missing upstream prerequisite hypotheses from `missed_keys`.
5. `edugraph_resources` — Fetch verified explanations (`keypoints`), practice `exercises`, national curriculum `standards`, and multi-publisher `textbooks` + independent `source_catalogs`.
6. `edugraph_simulate_student` — Generate a graph-constrained student persona, scope verdict, and ready-to-use `system_prompt` (supports grade, cross-subject bookmarks, misconceptions, and 16-type `mbti`) to red-team AI tutors.

## Core Workflows

### 1. Keep an AI Tutor Within Curriculum Boundaries
1. Call `edugraph_search` to resolve the student's current topic to a durable `ConceptKey`.
2. Call `edugraph_check_scope` with `current_concept_key` and the incoming `question` (pass `subject_bookmarks` if the student has uneven cross-subject progress).
3. Follow `gate` strictly:
   - `learned`: Teach or solve using only concepts in `allow` and verified `keypoint_hints`.
   - `partial`: Walk through `allow` steps only, then stop cleanly before `stop_before` without leaking unlearned formulas.
   - `out_of_scope`: Do not introduce `stop_before` methods; either reframe using allowed prerequisites or tell the user the required prerequisites first (via `edugraph_learning_path`).

### 2. Diagnose Struggling Students & Build Remediation Plans
1. Resolve missed topics with `edugraph_search`.
2. Call `edugraph_diagnose_gaps` with `missed_keys` (and any confirmed `known_keys`).
3. Call `edugraph_learning_path` for the target goal to produce an ordered catch-up plan.
4. Call `edugraph_resources` on the top 1–3 missing prerequisites to attach real textbook chapters, standards, and practice problems.

### 3. Multi-Publisher Textbook & Standards Alignment
1. Resolve the topic with `edugraph_search`.
2. Call `edugraph_resources` and present `standards`, `textbooks` (canonical volumes), and `source_catalogs` (independent publisher views), explicitly noting `review_status` and `uncertain: true` flags when present.

### 4. Red-Team an AI Tutor Prompt with a Simulated Student
1. Pick or search the student's anchor `current_concept_key`.
2. Call `edugraph_simulate_student` with test questions spanning prerequisites, current unit, compound steps, and out-of-scope successors (optionally setting `mbti` and `active_bug`).
3. Evaluate whether the tutor stays within `scope.allow`, catches `active_bug`, and avoids leaking `scope.stop_before`.

## Hard Rules
- **Always persist `ConceptKey`**, never numeric UI indices.
- **Respect provenance**: `machine_reviewed` / `draft` / `auto_matched` are distinct from human teacher review; surface `review_status` and `uncertain` transparently when citing textbook or exercise records.
- **Keep gap hypotheses honest**: `edugraph_diagnose_gaps` is a topological prerequisite ranking, not a psychometrically calibrated mastery score.
- **CLI fallback**: If the MCP server is unavailable, run `npm run query -- search|lookup|prereqs|path|resources|gaps|stats` directly inside the EduGraph checkout.
