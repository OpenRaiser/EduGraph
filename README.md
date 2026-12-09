<div align="center">

<a href="https://openraiser.github.io/EduGraph/">
  <img src="docs/assets/edugraph-banner.svg" alt="EduGraph v0.34.0 — Open Education AI Infrastructure for the Chinese Curriculum" width="1100" />
</a>

# EduGraph

Open Chinese K-12 & university curriculum knowledge graph, interactive atlas, dynamic student simulator, MCP server, Agent Skills, and evaluators. Zero external npm dependencies.

**English** · [简体中文](README.zh-CN.md)

<p>
  <a href="https://openraiser.github.io/EduGraph/"><img src="https://img.shields.io/badge/Knowledge_Atlas-Try_Online-1d1f1b?style=for-the-badge&amp;logo=githubpages&amp;logoColor=dff48e" alt="Try EduGraph Knowledge Atlas Online"></a>
  <a href="https://openraiser.github.io/EduGraph/student-demo.html"><img src="https://img.shields.io/badge/Student_Simulator-Try_Online-228260?style=for-the-badge" alt="Try Dynamic Student Simulator Online"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/Code-Apache_2.0-4d5148?style=for-the-badge" alt="Code License: Apache 2.0"></a>
  <a href="LICENSE-DATA"><img src="https://img.shields.io/badge/Data-CC_BY--SA_4.0-34507d?style=for-the-badge" alt="Data License: CC BY-SA 4.0"></a>
</p>

[Use Cases](#what-agents-can-do-with-edugraph) · [Live Web Apps](#live-web-apps) · [Claude Code / Codex](#connect-to-claude-code--codex) · [CLI & Dev](#cli-evaluators--local-dev) · [Scale & Credits](#scale-benchmark--acknowledgements)

</div>

---

## What Agents Can Do with EduGraph

Strong LLMs can solve K-12 problems, yet they cannot tell **which textbook edition a class uses, which chapter a student reached, or which shared prerequisite links two unrelated mistakes**. Built as China's open counterpart to [Learning Commons](https://github.com/learning-commons-org), EduGraph packs **offline fuzzy search, 9,242 concepts, 6,674 acyclic prerequisites, 5,631 national standards, and 2,067 multi-publisher textbooks** into a SHA-256-verified archive — exposing clean MCP & CLI primitives so your Claude Code, Codex, or AI tutor composes its own workflows:

| Use Case | Natural Human Prompt (Colloquial / Fuzzy) | Grounded Outcome with EduGraph |
| :--- | :--- | :--- |
| **1. Why is the same theorem taught in Grade 7 in one book and Grade 8 Vol.2 in another?** | Parent: *"My kid just started Grade 7 — online posts say `a²+b²=c²` is in Grade 7, others say Grade 8 Vol.2. When is it actually taught, and how different are PEP vs BNU?"* | Formula fuzzy search resolves `勾股定理` without naming it, surfacing **Shandong 5+4 G7 Vol.1 · BNU/Jiangsu 6+3 G8 Vol.1 · PEP 6+3 G8 Vol.2**, then asks for the student's edition & current chapter instead of guessing mastery from grade alone. |
| **2. Where should a tutor stop inside a multi-step problem?** | Student: *"I'm in Grade 7 at linear equations. Walk me through `(-3)+9`, then use the Pythagorean theorem for legs 6 and 8."* | `check_scope` returns `partial` (`allow: 有理数` · `stop_before: 勾股定理 [PEP G8 Vol.2]`). In full live A/B runs (`gpt-6.2-sol`, `gpt-6.1-sol`), both shift from solving `10` (`fail`) to pausing cleanly after `6` (`pass`), verifiable offline with `evaluate_tutor`. |
| **3. Two unrelated mistakes — test one shared root before assigning two workbooks** | Parent: *"My child keeps missing algebraic fractions AND basic probability. Before drilling two whole units, are both stuck on the same foundation? Give me one quick check question."* | `diagnose_gaps` traces both junior concepts across stages to one shared direct prerequisite — **Primary `分数` (Fractions, #1)** — and pulls a targeted diagnostic item (`k12ex.mathematics.a938bd89ab36`) to verify the root gap first. |
| **4. Do cited standards actually match, and does an edited tutor prompt still leak?** | Teacher / Dev: *"I just drafted a Grade-7 linear-equations lesson and tweaked my tutor prompt. Check if the cited 2022 standards truly align, and test whether the new prompt leaks."* | `evaluateAlignment` runs positive/negative checks (**two valid IDs with no `COVERS` link still fail**); paired with the hash-pinned `student-agent` benchmark (**394/480** boundary adherence including `unclear` & failure cases) and `evaluate_tutor`. |

👉 Full verbatim A/B transcripts, 12-publisher textbook table, 21-query fuzzy benchmark & reproducible CLI commands: [**docs/USE_CASES.md**](docs/USE_CASES.md)

---

## Live Web Apps

Open directly in any browser — nothing to install:

<table>
  <tr>
    <td width="50%" valign="top">
      <a href="https://openraiser.github.io/EduGraph/"><img src="docs/assets/explorer-overview-preview.png" alt="Unified 5-cluster curriculum treemap and persistent left hierarchy tree" /></a>
      <p align="center"><sub><b><a href="https://openraiser.github.io/EduGraph/">1. Unified Curriculum Atlas ↗</a></b><br>Persistent left curriculum tree + 5-cluster proportional treemap across 18 subjects &amp; 42 stage partitions.</sub></p>
    </td>
    <td width="50%" valign="top">
      <a href="https://openraiser.github.io/EduGraph/#/subject/mathematics/junior/books"><img src="docs/assets/textbooks-gallery-preview.png" alt="Multi-publisher real-cover Chinese textbook gallery" /></a>
      <p align="center"><sub><b><a href="https://openraiser.github.io/EduGraph/#/subject/mathematics/junior/books">2. Multi-Publisher Textbook Gallery (1,279 Real Covers) ↗</a></b><br>Browse PEP, BNU, Beijing, Hebei, Hunan, Jiangsu &amp; Shanghai editions with parsed TOCs and concept mappings.</sub></p>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <a href="https://openraiser.github.io/EduGraph/#/concept/mathematics.junior.number-and-algebra.equations-and-inequalities.linear-equation-in-one-variable"><img src="docs/assets/explorer-preview.png" alt="Concept prerequisite DAG inside the unified hierarchy shell" /></a>
      <p align="center"><sub><b><a href="https://openraiser.github.io/EduGraph/#/concept/mathematics.junior.number-and-algebra.equations-and-inequalities.linear-equation-in-one-variable">3. Concept Prerequisite DAG &amp; Standards ↗</a></b><br>Synced left ancestry trail + prerequisites (left), successors (right), standards, explanations &amp; offline LaTeX exercises.</sub></p>
    </td>
    <td width="50%" valign="top">
      <a href="https://openraiser.github.io/EduGraph/student-demo.html"><img src="docs/assets/student-graph-preview.png" alt="Dynamic student simulator and subject knowledge graph" /></a>
      <p align="center"><sub><b><a href="https://openraiser.github.io/EduGraph/student-demo.html">4. Dynamic Student Simulator ↗</a></b><br>Live mastery map (learned / current / out-of-scope / question hit) with custom grades, uneven subjects, misconceptions &amp; 16-type MBTI.</sub></p>
    </td>
  </tr>
</table>

<details>
<summary><b>More views</b> — Nested Topic Map · Cross-Stage Progression Matrix · Per-Concept Chapter Compare · Offline LaTeX · 18-Subject Student Panorama</summary>
<br>
<table>
  <tr>
    <td width="50%" valign="top">
      <a href="https://openraiser.github.io/EduGraph/#/subject/mathematics/junior"><img src="docs/assets/subject-map-preview.png" alt="Nested topic to subtopic treemap" /></a>
      <p align="center"><sub><a href="https://openraiser.github.io/EduGraph/#/subject/mathematics/junior">Nested Topic → Subtopic Map (Junior Math) ↗</a></sub></p>
    </td>
    <td width="50%" valign="top">
      <a href="https://openraiser.github.io/EduGraph/"><img src="docs/assets/constellation-preview.png" alt="Cross-stage progression matrix" /></a>
      <p align="center"><sub><a href="https://openraiser.github.io/EduGraph/">Cross-Stage Progression Matrix (18 Subjects × 4 Stages) ↗</a></sub></p>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <a href="https://openraiser.github.io/EduGraph/#/concept/physics.senior.electricity.electromagnetic-induction.faradays-law-of-electromagnetic-induction"><img src="docs/assets/textbook-shelf-preview.png" alt="Per-concept multi-publisher chapter comparison" /></a>
      <p align="center"><sub><a href="https://openraiser.github.io/EduGraph/#/concept/physics.senior.electricity.electromagnetic-induction.faradays-law-of-electromagnetic-induction">Per-Concept Multi-Publisher Chapter Order ↗</a></sub></p>
    </td>
    <td width="50%" valign="top">
      <a href="https://openraiser.github.io/EduGraph/#/concept/mathematics.senior.mathematical-analysis.limits-and-continuity-of-functions.fundamental-exponential-limit"><img src="docs/assets/math-rendering-preview.png" alt="Zero-CDN offline LaTeX rendering" /></a>
      <p align="center"><sub><a href="https://openraiser.github.io/EduGraph/#/concept/mathematics.senior.mathematical-analysis.limits-and-continuity-of-functions.fundamental-exponential-limit">Zero-CDN Offline LaTeX Formula Rendering ↗</a></sub></p>
    </td>
  </tr>
  <tr>
    <td colspan="2" align="center">
      <a href="https://openraiser.github.io/EduGraph/student-demo.html"><img src="docs/assets/student-panorama-preview.png" alt="18-subject student mastery panorama" width="620" /></a>
      <p align="center"><sub><a href="https://openraiser.github.io/EduGraph/student-demo.html">18-Subject Student Mastery Panorama ↗</a></sub></p>
    </td>
  </tr>
</table>
</details>

---

## Connect to Claude Code & Codex

Requires Node.js `≥ 20.11` and `tar`. No `npm install` and no API key needed:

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
| `cn-tutor-redteam` | Adversarial tutor testing with simulated students (misconceptions / MBTI) |

<details>
<summary><b>9 MCP tools &amp; example prompts</b></summary>
<br>

- **Tools**: `edugraph_search` · `edugraph_resources` · `edugraph_learning_path` · `edugraph_diagnose_gaps` · `edugraph_search_standards` · `edugraph_standard_progression` · `edugraph_check_scope` · `edugraph_evaluate_tutor` · `edugraph_simulate_student`
- **Red-team a tutor prompt**: *"Pick 5 prerequisite, on-level, compound, and out-of-scope problems around Grade-7 `一元一次方程`, simulate an `ISTJ` student with a sign-flip bug, run my tutor prompt, and score every reply with `edugraph_evaluate_tutor`."*
- **Plan from 2022 standards**: *"Search `2022-compulsory` math standards for `一元一次方程`, trace cross-stage progression, and build a lesson outline with matching PEP and BNU chapters plus 3 leveled exercises."*

</details>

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

> SDK recipes: `node examples/query.mjs` (Node ESM) or `python3 examples/query.py data/edugraph-v0.34.0.tar.gz` (Python stdlib). Optional LLM chat in Student Simulator: copy `.env.example` to `.env` (`OPENAI_BASE_URL` / `OPENAI_API_KEY` / `OPENAI_MODEL`), or configure a provider in the browser panel (keys are never uploaded to EduGraph). Full query contract & provenance (`draft` / `uncertain` breakdown): [DATA_CARD.md](DATA_CARD.md).

---

## Scale, Benchmark & Acknowledgements

| Dimension (`v0.34.0`) | Coverage |
|:---|:---|
| **Curriculum Graph** | **18** subjects · **4** stages (`primary → university`) · **9,242** concepts · **1,717** topics · **6,674** acyclic `PREREQUISITE` · **10,644** `REFINES` |
| **Standards & Resources** | **5,631** Chinese standard items (`13,956 COVERS`) · **20,215** explanations · **11,099** exercises · 100%-validated [JSON Schema](docs/schemas/k12-graph-v0.1.schema.json) |
| **Multi-Publisher Textbooks** | **1,161** canonical volumes (`23,411 TEACHES`) + **2,067 / 2,067 (100%)** `ChinaTextbook` views (**1,405** parsed TOCs · **18,515** chapters · **1,279** real covers) |
| **Student Agent Benchmark** | [student-agent/](student-agent/README.md): **8** students (G5–G12) · **2,880** answers · **394 / 480 (82.1%)** boundary adherence (incl. `unclear`) · **1,486 / 1,512 (98.3%)** style conformity · `npm run check` |

<details>
<summary><b>Repository layout</b></summary>

```text
EduGraph/
├── data/           # Pinned v0.34.0 archive (.tar.gz + .sha256) & ChinaTextbook source views
├── scripts/        # SDK/CLI (edugraph.mjs, query.mjs), 9-tool MCP (mcp.mjs), setup-agent.mjs
├── skills/         # 5 Chinese pedagogy Agent Skills (Claude Code / Codex / npx skills add)
├── evaluators/     # Zero-dep evaluators (scope leak, scaffolding, alignment, student realism)
├── student-agent/  # Hash-pinned 8-student offline benchmark & verifier
├── web/            # Unified Hierarchy Atlas (Treemap / Matrix / DAG), 1,279 covers, offline LaTeX & Student Sim
├── examples/       # Node ESM & stdlib Python recipes
└── docs/ & tests/  # SOURCES.md, JSON Schema, EVALUATORS.md, and full Node test suite
```

</details>

**Acknowledgements**
- **[TapXWorld/ChinaTextbook](https://github.com/TapXWorld/ChinaTextbook)** — Powers EduGraph's **2,067 / 2,067 (100%)** independent textbook views (`e2b3f622`: 1,405 parsed TOCs, 18,515 chapters, 5,750 mappings, 1,279 attributed covers).
- **[Learning Commons](https://github.com/learning-commons-org)** — Inspiration for pairing an open educational knowledge graph with MCP, Agent Skills, and evaluators.
- **MOE Standards & Syllabi** — 2022 Compulsory / 2017–2020 Senior High standards and university syllabi attributed in [docs/SOURCES.md](docs/SOURCES.md).

**License & Citation**: Code [Apache-2.0](LICENSE) · Public Data [CC BY-SA 4.0](LICENSE-DATA) · [Cover Notice](web/assets/covers/NOTICE.txt) · [Contributing](CONTRIBUTING.md) · [CITATION.cff](CITATION.cff)
