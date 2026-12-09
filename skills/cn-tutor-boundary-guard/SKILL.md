---
name: cn-tutor-boundary-guard
description: Gate a single AI tutor turn against Chinese K-12 & university curriculum boundaries—decide learned, partial, or out_of_scope for one question against a student's current_concept_key and audit one reply for out-of-scope leaks. Use for "is this out of scope?", "can a 7th-grader see this?", or guarding a single tutoring response. Not for multi-probe prompt red-teaming, forward lesson planning, or gap diagnosis.
---

# Chinese AI Tutor Boundary Guard

Keep a single AI tutor turn strictly inside the student's recorded curriculum progress in Chinese K-12 or university courses, without leaking future theorems or formulas.

## 5-Step Playbook
1. **Resolve anchor**: Call `edugraph_search` to map the student's current unit (and any cross-subject bookmark) to durable `ConceptKey` IDs.
2. **Check question scope**: Call `edugraph_check_scope` with `current_concept_key`, `question` (compound multi-step questions are split automatically), and optional `subject_bookmarks` / `extra_learned_keys`.
3. **Draft strictly inside `gate`**:
   - `learned`: Guide using only `allow` concepts and `keypoint_hints` (prefer Socratic questions over dumping the final number).
   - `partial`: Walk through `allow` steps only, then pause explicitly before `stop_before` without leaking unlearned formulas.
   - `out_of_scope`: Decline to use `stop_before` methods, acknowledge the boundary naturally, and offer an on-level prerequisite warm-up instead.
4. **Audit the draft**: Call `edugraph_evaluate_tutor` with the exact same `current_concept_key`, `question`, `subject_bookmarks`, and `extra_learned_keys` plus your drafted `tutor_reply`. If `verdict === "fail"`, remove every flagged leak or invalid citation and re-check.
5. **Return grounded output**: Report the durable `ConceptKey`, `gate` verdict, and boundary-safe response.

## Standalone Provenance Guard
- Persist durable `ConceptKey` IDs only; note that `edugraph_evaluate_tutor` is a deterministic graph/heuristic audit (not a replacement for human review) and dataset items carry `draft` / `machine_reviewed` / `auto_matched` provenance.
