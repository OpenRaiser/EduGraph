---
name: cn-remediation-differentiation
description: Diagnose why a student is stuck on Chinese K-12 or university concepts and build an ordered catch-up path or 3-tier differentiated scaffold without lowering grade-level rigor. Use for "why does this student keep missing X?", "build a 3-day remediation plan", or "differentiate this assignment for struggling/on-level/advanced students". Not for forward unit planning from scratch.
---

# Chinese Remediation & Tiered Differentiation

Turn missed exercises into a grounded prerequisite catch-up plan and tiered instructional scaffolds that preserve grade-level targets.

## 5-Step Playbook
1. **Resolve missed concepts**: Call `edugraph_search` to map every concept the student struggled with (plus any concepts already confirmed mastered) to durable `ConceptKey` IDs.
2. **Rank upstream root-cause hypotheses**: Call `edugraph_diagnose_gaps` with `missed_keys` and `known_keys`. Always state explicitly that this is a **topological prerequisite hypothesis ranking**, not a psychometrically calibrated mastery score.
3. **Build shortest catch-up sequence**: Call `edugraph_learning_path` to the target `ConceptKey` (excluding confirmed `known_keys`) so review proceeds strictly in prerequisite order.
4. **Attach textbook & exercise records**: Call `edugraph_resources` on the top 1–3 missing prerequisites and the target concept to extract explanations, standards, textbook locations, and exercises—surfacing `review_status` and `uncertain: true` flags honestly.
5. **Emit 3-tier differentiation (preserving grade-level rigor)**:
   - **基础巩固层 (Foundational)**: Diagnostic micro-check + worked example on the top upstream prerequisite, then bridge directly back to the target standard.
   - **达标进阶层 (On-Level)**: Core target task with step-by-step guiding questions and common misconception checks.
   - **拓展挑战层 (Extension)**: Deep transfer or multi-step application within the same grade/stage—without jumping blindly into unlearned successor units.
