---
name: edugraph
description: Entry router and SDK/MCP reference for EduGraph's Chinese K-12 & university curriculum graph (9 MCP tools, ConceptKey & provenance rules). Use when the user asks about EduGraph's MCP/SDK directly, or asks which workflow to choose—then dispatch to one specialized cn-* skill when a teaching workflow applies.
---

# EduGraph Router Skill

EduGraph grounds educational AI agents in SHA-256-pinned Chinese K-12 & university curriculum data (18 subjects, 9,242 concepts, 6,674 acyclic prerequisites, 5,631 curriculum standards, 1,161 textbooks).

## Dispatch Table & Tie-Breakers

- **Pure SDK / CLI / MCP integration questions** (e.g., wiring `openRelease()` or listing MCP tools): answer directly using the tool catalog below without forcing a `cn-*` dispatch.
- **Teaching / auditing workflows**: choose **one** primary skill using these tie-breakers:

| User Goal | Load This Skill | Tie-Breaker |
|:---|:---|:---|
| Gate one tutor reply or check if a question is out of scope | `cn-tutor-boundary-guard` | Single-turn question/reply check |
| Plan a forward lesson, unit outline, or textbook/standards syllabus | `cn-lesson-planning` | Forward instruction from a target standard/topic |
| Diagnose a struggling student, plan catch-up, or differentiate 3 tiers | `cn-remediation-differentiation` | Driven by missed work / prerequisite gaps (even if tiered) |
| Generate a grade/edition-grounded student profile or red-team a tutor prompt | `cn-tutor-redteam` | Student profile synthesis or multi-probe persona stress test |

## All 9 Built-in MCP Tools
1. `edugraph_search` — Resolve Chinese/English concept names to durable `ConceptKey` IDs.
2. `edugraph_search_standards` — Search 2022 Compulsory / 2017 Senior / Gaokao / University standards and linked concepts.
3. `edugraph_standard_progression` — Trace prerequisite (`previous`) and successor (`next`) standards across grades/stages.
4. `edugraph_check_scope` — Gate any question or compound problem against a student's `current_concept_key` and cross-subject bookmarks.
5. `edugraph_learning_path` — Compute the shortest topological prerequisite path, skipping `known_keys`.
6. `edugraph_diagnose_gaps` — Rank likely missing upstream prerequisite hypotheses from missed concepts.
7. `edugraph_resources` — Fetch explanations (`keypoints`), exercises, standards, and multi-publisher chapter alignments.
8. `edugraph_simulate_student` — Build a graph-constrained simulated student verdict and system prompt (supports 16-type `mbti` and `active_bug`).
9. `edugraph_evaluate_tutor` — Deterministically audit a tutor reply for out-of-scope leakage, scaffolding cues, and valid citations.

## Shared Hard Rules
- **Always persist `ConceptKey`** (never numeric UI indices).
- **Surface provenance honestly**: `draft`, `llm-draft`, `machine_reviewed`, and `auto_matched` are distinct from human teacher review; flag `uncertain: true` when present.
- **No psychometric overclaiming**: `edugraph_diagnose_gaps` is a topological hypothesis ranking, not a calibrated mastery score; `edugraph_evaluate_tutor` is deterministic heuristic/graph auditing.
- **CLI fallback**: Run `npm run query -- search|scope|standards|std-progression|path|resources|gaps` or `npm run eval -- tutor|student|alignment` inside the EduGraph checkout.
