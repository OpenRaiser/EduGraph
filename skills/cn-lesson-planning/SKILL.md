---
name: cn-lesson-planning
description: Build a forward lesson plan, unit outline, or multi-publisher syllabus table anchored in Chinese curriculum standards (2022 Compulsory Education, 2017/2020 Senior High, Gaokao, University syllabi) and textbook chapters. Use for "plan a lesson on X", "align to 2022 new curriculum standards", or "compare PEP/BNU/Jiangsu chapters". Not for diagnosing a struggling student's missed work or remediation.
---

# Chinese Standards-Aligned Lesson Planning

Design classroom-ready lesson plans and teaching outlines anchored in Chinese curriculum standards and multi-publisher textbook alignments from EduGraph.

## 5-Step Playbook
1. **Locate standards**: Call `edugraph_search_standards` with the topic, `family` (`2022-compulsory`, `2017-senior-2020`, `2017-senior-2020-revised` for senior physics/chemistry/biology, `gaokao-outline`, `2013-calligraphy-guideline`, or `university-course-syllabus`), `subject`, and `stage`—or start from `edugraph_search` if given a concept name.
2. **Map vertical progression**: Call `edugraph_standard_progression` on the primary `standard_id` (and `edugraph_learning_path` on key target `ConceptKey`s) to see what students learned in prior grades (`previous`) and what this lesson unlocks next (`next`).
3. **Pull textbook & practice records**: Call `edugraph_resources` for each core `ConceptKey` to gather explanations (`keypoints`), practice `exercises`, curriculum `standards`, and publisher-specific chapters (`textbooks` + `source_catalogs`).
4. **Assemble the lesson plan**: Structure into Learning Objectives (cited to exact `StandardItem` IDs & `ConceptKey`s), Prerequisite Warm-Up, Core Instruction (referencing target publisher volume/chapter/page), Formative Check (2–3 leveled exercises), and Explicit Out-of-Scope Notes (what NOT to introduce early).
5. **Surface provenance transparently**: Explicitly report `review_status` (`draft`, `llm-draft`, `machine_reviewed`, `auto_matched`—distinct from human teacher sign-off), any `uncertain: true` textbook mappings, and any `warnings` (`theme_unresolved`, `unknown_filter_value`).
