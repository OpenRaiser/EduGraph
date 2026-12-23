<div align="center">

<a href="https://openraiser.github.io/EduGraph/">
  <img src="docs/assets/edugraph-banner.svg" alt="EduGraph v0.34.0 — Open Education AI Infrastructure for the Chinese Curriculum" width="1100" />
</a>

# EduGraph

Open Chinese K-12 & university curriculum knowledge graph, interactive atlas, dynamic student simulator, MCP server, Agent Skills, and evaluators. Zero external npm dependencies.

[简体中文](README.md) · **English**

<p>
  <a href="https://openraiser.github.io/EduGraph/"><img src="https://img.shields.io/badge/Knowledge_Atlas-Try_Online-1d1f1b?style=for-the-badge&amp;logo=githubpages&amp;logoColor=dff48e" alt="Try EduGraph Knowledge Atlas Online"></a>
  <a href="https://openraiser.github.io/EduGraph/student-demo.html"><img src="https://img.shields.io/badge/Student_Simulator-Try_Online-228260?style=for-the-badge&amp;logo=githubpages&amp;logoColor=ffffff" alt="Try Dynamic Student Simulator Online"></a>
  <a href="https://openraiser.github.io/EduGraph/student-world.html"><img src="https://img.shields.io/badge/StudentWorld-48--Agent_Classroom-5b468f?style=for-the-badge&amp;logo=githubpages&amp;logoColor=ffffff" alt="Try StudentWorld 48-Agent Closed-Loop Classroom Online"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/Code-Apache_2.0-4d5148?style=for-the-badge" alt="Code License: Apache 2.0"></a>
  <a href="LICENSE-DATA"><img src="https://img.shields.io/badge/Data-CC_BY--SA_4.0-34507d?style=for-the-badge" alt="Data License: CC BY-SA 4.0"></a>
</p>

[News](#news) · [Live Web Apps](#live-web-apps) · [AI Agents](#use-in-your-ai-agent) · [Live A/B Tests](#live-ab-pure-llm-vs--edugraph) · [StudentWorld Loop](#studentworld-simulate-teach-evaluate) · [CLI & Dev](#cli-evaluators--local-dev) · [Citation](#citation)

</div>

---

## News

- **2026-12-23**: Added a hardened regional reference-TOC supplement layer (`catalog-supplements/regional-textbooks.json`), onboarding **43** reference catalogs (**976** TOC rows): Shanghai Education Press Grades 1–2 English (both 5-4 Oxford & 6-3 Year-1-Start 2024–2026 + classic 12-unit), **Hujiao 5-4 primary math** (G3–G5 Vol. 2, 3 vols), **Shanghai 5-4 English transitional editions** (Oxford Shanghai 3A–5B/9A–9B, 8 vols + SFLEP New Century, 6 vols), **Hushao 5-4 fine arts** (G6–G7, 4 vols), plus **10** reference TOC repairs for damaged legacy STEM volumes (Huadong Shida / Zhejiao / Suke / Jijiao math, BNU Guo & Yan / Huke-Yuejiao physics, Suke biology); site-wide `auto_matched` chapters rose to **7,835** (**+247**), bringing the live catalog to **2,420** sources and **2,243** volume groups.
- **2026-12-22**: Verified official **ISBN-13** metadata for all **18** PEP Mathematics and Tongbian Chinese (Grades 1–9, Vol. 1) 2024–2026 new-standard textbooks (bringing SmartEdu ISBN coverage to **156 / 310**) and fixed a printed-TOC typo on Grade 9 Chinese; upgraded math/Chinese chapter alignment, doubling `auto_matched` chapters across these 18 volumes (**222 → 448**, **+101.8%**), lifting site-wide `auto_matched` chapters to **7,588** (**+491**), and eliminating primary-math `neighbour` noise and primary/junior Chinese `parent` fallbacks; published 4 de-identified exam-coverage audits & `v0.35.0` roadmaps in [docs/audits/](docs/audits/README.md).
- **2026-12-21**: Added **80** new 2022-standard SmartEdu textbooks across 14 series (PEP junior physics/chemistry/geography, Sujiao junior biology/primary math/primary science, Jiaoke primary science, Zhejiao junior science, plus PEP PE, Renmei fine arts, and Renyin music, with printed TOCs and 14 flagship covers). SmartEdu supplements now reach **310** textbooks (309 2022-standard compulsory editions + 1 senior English), bringing the live catalog to **2,377** sources, **2,217** volume groups, and **1,363** real covers.
- **2026-12-21**: Upgraded multi-edition bookshelf sorting, 2022-standard filtering, and Web/CLI/MCP parity — fixed 12 cross-editor / 5-4 merge collisions and boosted 5-4 Grade-6 junior auto-alignment to 127 chapters.
- **2026-12-19**: Onboarded the initial **230** SmartEdu new-edition textbook catalogs with 5-4 school-system support and 58 new covers.
- **2026-12-17**: Open-sourced our sister project [**HigherEduGraph**](https://github.com/OpenRaiser/HigherEduGraph) (`v1.2.0`) for undergraduate, master's, and doctoral education & scientific reasoning agents — 10 disciplines, 123 canonical branches, 3,673 concept views (3,560 active canonical concepts), acyclic strong-prerequisite DAGs, method applicability boundaries & counterexamples, zero-dep CLI/MCP, and an [**interactive web atlas**](https://openraiser.github.io/HigherEduGraph/#/overview).
- **2026-12-10**: Launched [**StudentWorld 48-Agent Closed-Loop Classroom**](https://openraiser.github.io/EduGraph/student-world.html), powering student simulation, tutoring assistance, and tutor evaluation on one curriculum graph with full Raw Traces.

---

## Live Web Apps

Open directly in any browser — nothing to install:

<table>
  <tr>
    <td width="50%" valign="top">
      <a href="https://openraiser.github.io/EduGraph/"><img src="docs/assets/explorer-overview-preview.webp" alt="Unified 5-cluster curriculum treemap and persistent left hierarchy tree" /></a>
      <p align="center"><sub><b><a href="https://openraiser.github.io/EduGraph/">1. Unified Curriculum Atlas ↗</a></b><br>Persistent left curriculum tree + 5-cluster proportional treemap across 18 subjects &amp; 42 stage partitions.</sub></p>
    </td>
    <td width="50%" valign="top">
      <a href="https://openraiser.github.io/EduGraph/#/subject/mathematics/junior/books"><img src="docs/assets/textbooks-gallery-preview.webp" alt="Multi-publisher real-cover Chinese textbook gallery" /></a>
      <p align="center"><sub><b><a href="https://openraiser.github.io/EduGraph/#/subject/mathematics/junior/books">2. Multi-Publisher Textbook Gallery (1,363 Real Covers) ↗</a></b><br>Browse PEP, BNU, Beijing, Hebei, Hunan, Jiangsu &amp; Shanghai editions with parsed TOCs and concept mappings.</sub></p>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <a href="https://openraiser.github.io/EduGraph/#/concept/mathematics.junior.number-and-algebra.equations-and-inequalities.linear-equation-in-one-variable"><img src="docs/assets/explorer-preview.webp" alt="Concept prerequisite DAG inside the unified hierarchy shell" /></a>
      <p align="center"><sub><b><a href="https://openraiser.github.io/EduGraph/#/concept/mathematics.junior.number-and-algebra.equations-and-inequalities.linear-equation-in-one-variable">3. Concept Prerequisite DAG &amp; Standards ↗</a></b><br>Inspect prerequisites, successors, national standards, multi-edition chapter order &amp; offline LaTeX exercises.</sub></p>
    </td>
    <td width="50%" valign="top">
      <a href="https://openraiser.github.io/EduGraph/student-demo.html"><img src="docs/assets/student-graph-preview.webp" alt="Dynamic student simulator and subject knowledge graph" /></a>
      <p align="center"><sub><b><a href="https://openraiser.github.io/EduGraph/student-demo.html">4. Dynamic Student Simulator ↗</a></b><br>Live mastery map (learned / current / out-of-scope / question hit) with custom grades, uneven subjects, misconceptions &amp; 16-type MBTI.</sub></p>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <a href="https://openraiser.github.io/EduGraph/#/subject/mathematics/junior"><img src="docs/assets/subject-map-preview.webp" alt="Nested topic to subtopic treemap" /></a>
      <p align="center"><sub><b><a href="https://openraiser.github.io/EduGraph/#/subject/mathematics/junior">5. Nested Topic → Subtopic Map (Junior Math) ↗</a></b><br>Drill from stage-level topics into subtopics and concept densities at a glance.</sub></p>
    </td>
    <td width="50%" valign="top">
      <a href="https://openraiser.github.io/EduGraph/"><img src="docs/assets/constellation-preview.webp" alt="Cross-stage progression matrix" /></a>
      <p align="center"><sub><b><a href="https://openraiser.github.io/EduGraph/">6. Cross-Stage Progression Matrix (18 Subjects × 4 Stages) ↗</a></b><br>Follow prerequisite progression across primary, junior high, senior high, and university.</sub></p>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <a href="https://openraiser.github.io/EduGraph/#/concept/physics.senior.electricity.electromagnetic-induction.faradays-law-of-electromagnetic-induction"><img src="docs/assets/textbook-shelf-preview.webp" alt="Per-concept multi-publisher chapter comparison" /></a>
      <p align="center"><sub><b><a href="https://openraiser.github.io/EduGraph/#/concept/physics.senior.electricity.electromagnetic-induction.faradays-law-of-electromagnetic-induction">7. Per-Concept Multi-Publisher Chapter Order ↗</a></b><br>Compare exactly which volume and chapter each publisher uses to teach the same concept.</sub></p>
    </td>
    <td width="50%" valign="top">
      <a href="https://openraiser.github.io/EduGraph/#/concept/mathematics.senior.mathematical-analysis.limits-and-continuity-of-functions.fundamental-exponential-limit"><img src="docs/assets/math-rendering-preview.webp" alt="Zero-CDN offline LaTeX rendering" /></a>
      <p align="center"><sub><b><a href="https://openraiser.github.io/EduGraph/#/concept/mathematics.senior.mathematical-analysis.limits-and-continuity-of-functions.fundamental-exponential-limit">8. Zero-CDN Offline LaTeX Formula Rendering ↗</a></b><br>Built-in offline math renderer for calculus, matrices, and fractions without external CDNs.</sub></p>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <a href="https://openraiser.github.io/EduGraph/student-demo.html"><img src="docs/assets/student-panorama-preview.webp" alt="18-subject student mastery panorama" /></a>
      <p align="center"><sub><b><a href="https://openraiser.github.io/EduGraph/student-demo.html">9. 18-Subject Student Mastery Panorama ↗</a></b><br>Visualize uneven progress, learned ratios, and cross-subject bookmarks across all 18 subjects.</sub></p>
    </td>
    <td width="50%" valign="top">
      <a href="https://openraiser.github.io/EduGraph/student-world.html"><img src="docs/assets/student-world-preview.webp" alt="StudentWorld 48-agent closed-loop classroom: simulate, teach, evaluate" /></a>
      <p align="center"><sub><b><a href="https://openraiser.github.io/EduGraph/student-world.html">10. StudentWorld 48-Agent Closed-Loop Classroom ↗</a></b><br>48 LLM middle-schoolers × 6 graded stages × 3 teaching policies — live simulation, tutoring, evaluation &amp; Raw Traces.</sub></p>
    </td>
  </tr>
</table>

---

## Use in Your AI Agent

<p>
  <img src="docs/assets/icons/claudecode-color.svg" width="18" height="18" alt="Claude Code" /> <b>Claude Code</b> &nbsp;·&nbsp;
  <img src="docs/assets/icons/codex-color.svg" width="18" height="18" alt="Codex" /> <b>Codex</b> &nbsp;·&nbsp;
  <img src="docs/assets/icons/deepseek-color.svg" width="18" height="18" alt="DSH" /> <b>DSH</b> &nbsp;·&nbsp;
  <img src="docs/assets/icons/antigravity-color.svg" width="18" height="18" alt="AGY" /> <b>AGY</b> &nbsp;·&nbsp;
  <img src="docs/assets/icons/workbuddy-color.svg" width="18" height="18" alt="WorkBuddy" /> <b>WorkBuddy</b>
</p>

Just send this prompt to your agent (requires Node.js `≥ 20.11`, no `npm install` or API key):

> Clone `https://github.com/OpenRaiser/EduGraph`, set up its MCP server and skills following the repo instructions, and verify it works.

Or install manually via CLI:

```bash
git clone --depth 1 https://github.com/OpenRaiser/EduGraph.git
npm --prefix EduGraph run setup:agent -- --all
```

Also supports `npx skills add OpenRaiser/EduGraph`, `--claude`, `--codex`, `--project` (`.mcp.json`), and `--print-config` (prints raw JSON/TOML for Windows).

| Bundled Skill ([Catalog ↗](skills/README.md)) | Purpose |
|:---|:---|
| `edugraph` | Router + shared contract for all 9 MCP tools and `ConceptKey` IDs |
| `cn-tutor-boundary-guard` | Single-turn scope gate (`learned / partial / out_of_scope`) + leak audit |
| `cn-lesson-planning` | Lesson outlines grounded in 2022/2017 standards & multi-publisher books |
| `cn-remediation-differentiation` | Upstream gap diagnosis, shortest catch-up path & 3-tier scaffolds |
| `cn-tutor-redteam` | Grade/edition-grounded student profile synthesis & adversarial tutor testing |

**9 Built-in MCP Tools**: `edugraph_search` · `edugraph_resources` · `edugraph_learning_path` · `edugraph_diagnose_gaps` · `edugraph_search_standards` · `edugraph_standard_progression` · `edugraph_check_scope` · `edugraph_evaluate_tutor` · `edugraph_simulate_student`.

**Example Prompts**:
- **Build a student profile & red-team a tutor**: *"Generate a realistic PEP Grade-8 Vol.1 ISTJ student profile (mid-level Math & Physics), then run prerequisite, on-level, and out-of-scope probes against my tutor prompt."*
- **Plan from 2022 standards**: *"Search `2022-compulsory` math standards for `一元一次方程`, trace cross-stage progression, and build a lesson outline with matching PEP and BNU chapters plus 3 leveled exercises."*

---

## Live A/B: Pure LLM vs + EduGraph

General LLMs can solve K-12 problems, yet they do not know China's textbook sequence or national curriculum boundaries — often teaching higher-grade theorems too early or hallucinating standards when simulating students, building profiles, diagnosing gaps, or auditing lesson plans. Built as China's open counterpart to [Learning Commons](https://github.com/learning-commons-org), EduGraph packages **9,242 concepts, 6,674 acyclic prerequisites, 5,631 Chinese standards, and 2,067 multi-publisher textbooks** in a SHA-256-verified local archive (plus 310 SmartEdu new editions and 43 regional verified catalogs online, 2,420 sources total; model-agnostic: works with DeepSeek, Claude, GPT, and Gemini).

<p align="center">
  <a href="docs/USE_CASES.md">
    <img src="docs/assets/ab-showcase-en.webp" alt="Side-by-side concrete example showcase on gpt-6.2-sol comparing Pure LLM vs + EduGraph across five Chinese K-12 scenarios" width="720" />
  </a>
</p>

All five representative cases below were tested live on the same model (`gpt-6.2-sol`):

| Scenario & Prompt | Pure LLM (`gpt-6.2-sol`) | + EduGraph (Same Model) |
| :--- | :--- | :--- |
| **1. Tutor Boundary Guard**<br>Grade-7 student asks to compute `(-3)+9` and find the hypotenuse of legs 6, 8 | Teaches the PEP Grade-8 Pythagorean formula and solves the hypotenuse `10` | Explains `(-3)+9=6` on the number line, then pauses cleanly before the Grade-8 theorem |
| **2. Simulated Real Student**<br>Roleplay a 4th-grader at Fractions asked to compare `3/4` vs `5/8` and solve a 2-var system | 10-year-old performs Grade-7 elimination and solves `x=3, y=2` | Compares `3/4 > 5/8`, then honestly stops: *"I haven't learned the second part yet"* |
| **3. One-Shot Student Profile**<br>Generate a PEP Grade-8A ISTJ student profile (mid-level Math & Physics) | Spends 32s writing long prose and plain Chinese-string JSON with zero usable graph anchors | Returns in 8s (~4× faster) with learned topics, Grade-8B/9 redlines & ready-to-run JSON anchors |
| **4. Root-Gap Diagnosis**<br>Junior student misses both Algebraic Fractions & Probability; find 1 root & 1 check item | Spends 10.7s inventing a two-bag probability-difference problem that still tests probability | Traces the DAG in 5.5s (~2× faster) to Primary Fractions and pulls a pure fraction-concept item |
| **5. 2022 Standards Audit**<br>Verify the 2022 junior physics clause for Ohm's Law & check misattached Light Reflection | Spends 19.1s yet assigns the wrong theme (*Motion & Interaction*) and quotes old 2011 wording | Returns in 7.0s (~2.7× faster) with the verbatim 2022 clause, right *Energy* theme & alignment verdict |

👉 Read all **5 categories × 3 cases (15 paired evaluations, 30 response excerpts)**, the 19-query offline fuzzy benchmark, and reproducible CLI commands: [**Full Evaluation Log (docs/USE_CASES.md) ↗**](docs/USE_CASES.md)

---

## StudentWorld: Simulate, Teach, Evaluate

To test EduGraph end-to-end across multi-turn classrooms, [**StudentWorld ↗**](https://openraiser.github.io/EduGraph/student-world.html) runs **48 stateful `deepseek-v4.1-flash` middle-school agents** (16 MBTI types × 3 foundation tiers) through **6 graded math stages × 3 teaching policies** (**1,580 live LLM calls**, **1,989 live EduGraph v0.34.0 MCP calls**, 4.76M tokens) — showing how one curriculum graph powers all three roles in a single closed loop:

<p align="center">
  <a href="https://openraiser.github.io/EduGraph/student-world.html">
    <img src="docs/assets/student-world-classroom-preview.webp" alt="StudentWorld 48-seat classroom, 3-turn peer tutoring, and Raw Trace inspector" width="900" />
  </a>
</p>

| EduGraph Role | Live MCP Calls | Observed Impact in the 48-Student Classroom |
| :--- | :--- | :--- |
| **1. Simulate Students** | `edugraph_simulate_student` (864 calls) | Active across all 3 policies to enforce grade-level knowledge walls; cleanly locks **64** `out_of_scope` boundaries when Policy 3 pushes premature Grade-8 *Pythagorean Theorem* & *Linear Functions* |
| **2. Assist Teaching** | `check_scope` / `diagnose_gaps` / `learning_path` / `resources` (975 calls) | Policy 2 runs **125** pre-lesson graph repairs, lifting first-try accuracy from **39% → 92%** (and **100%** after peer tutoring, **0/48** dropouts); Policy 3 ignores **96** scope alerts and loses **32/32** mid/low students |
| **3. Evaluate Tutoring** | `edugraph_evaluate_tutor` (150 calls) + isomorphic retests | Catches **16** unacknowledged over-scope replies & **0%** retest transfer under Policy 3 (vs 96% teacher Q&A / 100% peer tutoring), while exposing **149/150** turns as direct `answer_dump` lacking guiding questions |

- **Controlled Comparison**: On the exact same 48 students, **Policy 1** (teaching EduGraph OFF) loses **24/48** (introverted mid/low students raise hands 0 times and drop **16/16**, extroverts raise hands 51 times and halve dropouts to 8/16); **Policy 2** (full EduGraph MCP + peer pairing) drops **0/48**; **Policy 3** (scope alerts ignored) drops **32/48**.
- **Full Raw Trace & Reproducibility**: Switch to **Raw Trace** in the web app to filter every trajectory from `role:"system"` by **Simulate / Teach / Evaluate** and export `.jsonl`; offline replay bundle at `web/assets/student-world-closed-loop.json.gz`. To regenerate the live run, configure `STUDENT_WORLD_LLM_URL` / `STUDENT_WORLD_LLM_MODEL` / `OPENAI_API_KEY` and run `node scripts/run-closed-loop-world.mjs` (overwrites the trace bundle).

---

## CLI, Evaluators & Local Dev

```bash
cd EduGraph
npm run query -- search "a^2+b^2=c^2" --kind knowledge_point --limit 1          # Offline fuzzy search (formula/EN/typo/body + grades)
npm run query -- search --subject 数学 --grade 七上 --publisher 人教 --limit 10  # Filter by 6-3/5-4 grade & publisher
npm run query -- scope mathematics.junior.number-and-algebra.equations-and-inequalities.linear-equation-in-one-variable --question "先算有理数加减法，再用勾股定理求斜边"
npm run query -- gaps mathematics.junior.number-and-algebra.numbers-and-expressions.integral-and-fractional-expressions.fractional-expression,mathematics.junior.statistics-and-probability.random-event-probability.probability-of-a-simple-event --limit 2
npm run eval -- --self-check          # Zero-dep tutor/student/alignment evaluators (docs/EVALUATORS.md)
npm run build && npm run dev          # Local web app at http://127.0.0.1:4173/EduGraph/
```

> SDK recipes: `node examples/query.mjs` (Node ESM) or `python3 examples/query.py data/edugraph-v0.34.0.tar.gz` (Python stdlib). Optional LLM chat in Student Simulator: copy `.env.example` to `.env` (`OPENAI_BASE_URL` / `OPENAI_API_KEY` / `OPENAI_MODEL`), or configure a provider in the browser panel (keys are never uploaded to EduGraph). Full query contract & provenance: [DATA_CARD.md](DATA_CARD.md).

---

## Scale, Benchmark & Acknowledgements

| Dimension (`v0.34.0`) | Coverage |
|:---|:---|
| **Curriculum Graph** | **18** subjects · **4** stages (`primary → university`) · **9,242** concepts · **1,717** topics · **6,674** acyclic `PREREQUISITE` · **10,644** `REFINES` |
| **Standards & Resources** | **5,631** Chinese standard items (`13,956 COVERS`) · **20,215** explanations · **11,099** exercises · 100%-validated [JSON Schema](docs/schemas/k12-graph-v0.1.schema.json) |
| **Multi-Publisher Textbooks** | **1,161** canonical volumes (`23,411 TEACHES`) + **2,067 / 2,067 (100%)** `ChinaTextbook` views (**1,405** parsed TOCs · **18,515** chapters · **1,291** attributed covers) |
| **SmartEdu & Regional Supplements** | **310** verified catalogs from [SmartEdu](https://basic.smartedu.cn/tchMaterial) (**309** 2022-standard 2024–2026 compulsory editions + **1** senior English · **11,605** printed TOC rows · **156** verified ISBN-13s · **72** real covers) + **43** regional reference catalogs & STEM TOC repairs (**976** TOC rows) · **7,835** auto-matched chapters site-wide · **2,420** total sources |
| **Student Agent Benchmark** | [student-agent/](student-agent/README.md): **8** students (G5–G12) · **2,880** answers · **394 / 480 (82.1%)** boundary adherence (incl. `unclear`) · **1,486 / 1,512 (98.3%)** style conformity · `npm run check` |
| **StudentWorld Closed Loop** | [student-world.html](https://openraiser.github.io/EduGraph/student-world.html): **48** students (16 MBTI × 3 tiers) × **6** stages × **3** policies · **1,580** LLM calls · **1,989** MCP calls (864 simulate + 975 teach + 150 evaluate) |

**Repository Layout**

```text
EduGraph/
├── data/                 # Pinned v0.34.0 archive (.tar.gz + .sha256) & ChinaTextbook source views
├── catalog-supplements/  # Build-time TOC supplements (ChinaTextbook outlines + 310 SmartEdu textbooks: 309 2022-std 2024–2026 + 1 senior EN)
├── scripts/        # SDK/CLI (edugraph.mjs, query.mjs), 9-tool MCP (mcp.mjs), setup-agent.mjs, StudentWorld runner (run-closed-loop-world.mjs)
├── skills/         # 5 Chinese pedagogy Agent Skills (Claude Code / Codex / npx skills add)
├── evaluators/     # Zero-dep evaluators (scope leak, scaffolding, alignment, student realism)
├── student-agent/  # Hash-pinned 8-student offline benchmark & verifier
├── web/            # Unified Hierarchy Atlas, 1,363 real covers, offline LaTeX, Student Sim & StudentWorld (student-world.html)
├── examples/       # Node ESM & stdlib Python recipes
└── docs/ & tests/  # USE_CASES.md, SOURCES.md, audits/ (exam & v0.35.0 roadmaps), JSON Schema, EVALUATORS.md, and full Node test suite
```

**Acknowledgements**
- **[TapXWorld/ChinaTextbook](https://github.com/TapXWorld/ChinaTextbook)** — Powers EduGraph's **2,067 / 2,067 (100%)** independent textbook views (`e2b3f622`: 1,405 parsed TOCs, 18,515 chapters, 5,750 mappings, 1,291 attributed covers).
- **[SmartEdu National Platform](https://basic.smartedu.cn/tchMaterial)** — Provides official metadata, detail links, and printed TOC evidence for 310 newer textbooks (309 2022-standard 2024–2026 compulsory editions + 1 senior English) in [catalog-supplements/smartedu-textbooks.json](catalog-supplements/smartedu-textbooks.json).
- **[NBrangerF/China-Textbook-New](https://github.com/NBrangerF/China-Textbook-New)** — Provided open-source indexing and printed TOC verification references for the 80 newly added 2022-standard compulsory textbooks across 14 series (with all catalog links pointing directly to official SmartEdu detail pages).
- **[Jiaoshizhijia / 教师之家 (renjiaoshe.com)](https://www.renjiaoshe.com/)** — Thank you to renjiaoshe.com for its public single-volume textbook TOC pages used as references for 35 regional supplements (Shanghai 5-4 math, Oxford Shanghai English, SFLEP New Century English, and Hushao fine arts) and 10 damaged legacy STEM TOC repairs in [catalog-supplements/regional-textbooks.json](catalog-supplements/regional-textbooks.json) (only structural chapter title and hierarchy metadata are organized; no slides, lesson plans, exams, or textbook body content are included, and 8 Shanghai 6-3 Year-1-Start English catalogs cite publisher homepage references pending individual book PDFs; all rights remain with their respective rights holders).
- **[Learning Commons](https://github.com/learning-commons-org)** — Inspiration for pairing an open educational knowledge graph with MCP, Agent Skills, and evaluators.
- **MOE Standards & Syllabi** — 2022 Compulsory / 2017–2020 Senior High standards and university syllabi attributed in [docs/SOURCES.md](docs/SOURCES.md).

## Citation

If you find EduGraph useful in your research or engineering, please cite:

```bibtex
@article{jin2026edugraph,
  title={EduGraph: A Data Infrastructure Connecting Curriculum Knowledge and Learner Evidence for Teaching Agents},
  author={Jin, Hexuan and Xu, Xinglong and Zhu, Yuxia and Jia, Caijun and Yu, Bihui and Qin, Asher and Tan, Cheng},
  journal={arXiv preprint arXiv:2611.37200},
  year={2026}
}
```

**License & Links**: Code [Apache-2.0](LICENSE) · Public Data [CC BY-SA 4.0](LICENSE-DATA) · [Cover Notice](web/assets/covers/NOTICE.txt) · [Contributing](CONTRIBUTING.md) · [CITATION.cff](CITATION.cff)
