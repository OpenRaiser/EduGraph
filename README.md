<div align="center">

<a href="https://openraiser.github.io/EduGraph/">
  <img src="docs/assets/edugraph-banner.svg" alt="EduGraph v0.34.0 — Open Education AI Infrastructure for the Chinese Curriculum" width="1100" />
</a>

# EduGraph

Chinese K-12 & university curriculum knowledge graph, interactive web explorer, dynamic student simulator, MCP server, Agent Skills, and evaluators. Runs locally with zero external npm dependencies.

**English** · [简体中文](README.zh-CN.md)

<p>
  <a href="https://openraiser.github.io/EduGraph/"><img src="https://img.shields.io/badge/Knowledge_Explorer-Try_Online-1d1f1b?style=for-the-badge&amp;logo=githubpages&amp;logoColor=dff48e" alt="Try EduGraph Knowledge Explorer Online"></a>
  <a href="https://openraiser.github.io/EduGraph/student-demo.html"><img src="https://img.shields.io/badge/Student_Simulator-Try_Online-228260?style=for-the-badge" alt="Try Dynamic Student Simulator Online"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/Code-Apache_2.0-4d5148?style=for-the-badge" alt="Code License: Apache 2.0"></a>
  <a href="LICENSE-DATA"><img src="https://img.shields.io/badge/Data-CC_BY--SA_4.0-34507d?style=for-the-badge" alt="Data License: CC BY-SA 4.0"></a>
</p>

[Interactive Web Apps](#interactive-web-apps) · [What It Does](#what-it-does) · [Claude Code / Codex Setup](#connect-to-claude-code--codex) · [CLI & Evaluators](#cli-evaluators--local-dev) · [Dataset Scale](#dataset-scale--coverage-v0340) · [Acknowledgements](#acknowledgements)

</div>

---

## Interactive Web Apps

Open directly in the browser with nothing installed:

### 1. Knowledge Graph Explorer (`Unified Zoomable Hierarchy Atlas`) · [Open Live Explorer ↗](https://openraiser.github.io/EduGraph/)

One unified full-viewport atlas with a **persistent Left Hierarchy Tree** (`All 18 Subjects › 5 Clusters › 18 Subjects › 4 Stages › Topics › Subtopics › Concepts`) and **Top Zoom & Search Rail** continuously synchronized across every zoom level: start from the **5-cluster mineral treemap** (or 1-click **cross-stage progression matrix**), drill into **nested Level-1 → Level-2 topic maps** and **multi-publisher real-cover textbook galleries (2,067 volumes / 1,279 real covers)**, and inspect any concept's **prerequisite/successor DAG, per-publisher chapter order, standards, and zero-CDN offline LaTeX exercises**.

<p align="center">
  <a href="https://openraiser.github.io/EduGraph/"><img src="docs/assets/explorer-overview-preview.png" alt="EduGraph Unified Hierarchy Atlas: persistent left curriculum tree and 5-cluster mineral treemap across 18 subjects and 42 stages" width="1100" /></a>
</p>

<table>
  <tr>
    <td width="50%" valign="top">
      <a href="https://openraiser.github.io/EduGraph/#/subject/mathematics/junior"><img src="docs/assets/subject-map-preview.png" alt="Nested Level-1 topic to Level-2 subtopic to concept capsules atlas with synced left tree" /></a>
      <p align="center"><sub><b><a href="https://openraiser.github.io/EduGraph/#/subject/mathematics/junior">Nested Topic → Subtopic Atlas (Sample: Junior Math) ↗</a></b><br>Left tree expands in sync while the canvas nests Level-1 Domains ⊃ Level-2 Subtopics ⊃ Concept Capsules, with a 1-click switch to multi-publisher textbooks.</sub></p>
    </td>
    <td width="50%" valign="top">
      <a href="https://openraiser.github.io/EduGraph/#/subject/mathematics/junior"><img src="docs/assets/textbooks-gallery-preview.png" alt="Multi-publisher real-cover Chinese textbook gallery across Beijing, BNU, Hebei, Hunan, and PEP editions" /></a>
      <p align="center"><sub><b><a href="https://openraiser.github.io/EduGraph/#/subject/mathematics/junior">Multi-Publisher Textbook Gallery (2,067 Volumes · 1,279 Real Covers) ↗</a></b><br>Browse PEP, BNU, Beijing, Hebei, Hunan, Jiangsu, and Shanghai editions with parsed TOCs, or compare <a href="https://openraiser.github.io/EduGraph/#/concept/physics.senior.electricity.electromagnetic-induction.faradays-law-of-electromagnetic-induction">chapter order per concept ↗</a>.</sub></p>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <a href="https://openraiser.github.io/EduGraph/#/concept/mathematics.junior.number-and-algebra.equations-and-inequalities.linear-equation-in-one-variable"><img src="docs/assets/explorer-preview.png" alt="Concept prerequisite graph inside the same unified hierarchy shell" /></a>
      <p align="center"><sub><b><a href="https://openraiser.github.io/EduGraph/#/concept/mathematics.junior.number-and-algebra.equations-and-inequalities.linear-equation-in-one-variable">Concept Prerequisite DAG (Sample: Linear Equations) ↗</a></b><br>Active ancestry rail pinpoints the concept in the curriculum tree; view prerequisites (left), successors (right), standards, explanations &amp; <a href="https://openraiser.github.io/EduGraph/#/concept/mathematics.senior.mathematical-analysis.limits-and-continuity-of-functions.fundamental-exponential-limit">offline LaTeX math ↗</a>.</sub></p>
    </td>
    <td width="50%" valign="top">
      <a href="https://openraiser.github.io/EduGraph/"><img src="docs/assets/constellation-preview.png" alt="Cross-stage progression matrix across 18 subjects and 4 school stages" /></a>
      <p align="center"><sub><b><a href="https://openraiser.github.io/EduGraph/">Cross-Stage Progression Matrix ↗</a></b><br>1-click toggle from the treemap: trace real Primary → Junior → Senior → University prerequisite progressions across all 18 subjects.</sub></p>
    </td>
  </tr>
</table>

### 2. Dynamic Student Simulator & 18-Subject Mastery Panorama · [Open Student Simulator ↗](https://openraiser.github.io/EduGraph/student-demo.html)

<table>
  <tr>
    <td width="50%" valign="top">
      <a href="https://openraiser.github.io/EduGraph/student-demo.html"><img src="docs/assets/student-graph-preview.png" alt="Interactive per-student subject knowledge graph" /></a>
      <p align="center"><sub><b>Inspect a Student's Knowledge Map</b><br>Green = learned, black = current unit, red = out-of-scope, blue ring = question hit. Customize grade, cross-subject progress, misconceptions &amp; 16-type MBTI; click any node to quiz, repin, or teach live.</sub></p>
    </td>
    <td width="50%" valign="top">
      <a href="https://openraiser.github.io/EduGraph/student-demo.html"><img src="docs/assets/student-panorama-preview.png" alt="18-subject student mastery panorama" /></a>
      <p align="center"><sub><b>Compare All 18 Subjects at Once</b><br>See a student's progress across Primary → Junior → Senior → University in one view and click any card to drill into its graph.</sub></p>
    </td>
  </tr>
</table>

---

## What It Does

LLMs mix concepts from every grade together and routinely explain 5th-grade problems with high-school math. EduGraph packages China's national curriculum standards (`2022-compulsory`, `2017-senior-2020`, Gaokao outlines, university syllabi), **9,242** concepts, **6,674** prerequisite edges, **1,161** canonical textbooks, and **2,067** ChinaTextbook catalog views into a SHA-256-verified dataset, wired into coding agents via a 9-tool MCP server, 5 Skills, and deterministic evaluators.

| Capability | Details | Entry Point |
|:---|:---|:---|
| **Unified visual curriculum atlas** | Drill seamlessly from 5-cluster treemap & cross-stage constellation to nested topic maps, concept DAGs, 1,279 real textbook covers, and zero-CDN LaTeX math | [Live Explorer ↗](https://openraiser.github.io/EduGraph/) · `npm run dev` |
| **Curriculum & standards lookup** | Search 5,631 Chinese standard items, trace cross-stage prerequisite/successor progressions, and look up PEP/BNU/Jiangsu/Shanghai chapters | MCP `edugraph_search_standards` · `edugraph_standard_progression` · `edugraph_resources` |
| **Tutor scope guard & audit** | Classify a question (`learned` / `partial` / `out_of_scope`) against a student's progress and audit replies for out-of-scope leaks or invalid citations | MCP `edugraph_check_scope` · `edugraph_evaluate_tutor` · `npm run eval` |
| **Gap diagnosis & remediation** | Rank likely missing upstream prerequisites from missed concepts and output shortest catch-up paths | MCP `edugraph_diagnose_gaps` · `edugraph_learning_path` |
| **Simulated student sandbox** | Red-team AI tutor prompts against graph-constrained student profiles (uneven subjects, misconceptions, 16-type MBTI) | MCP `edugraph_simulate_student` · [Student Simulator ↗](https://openraiser.github.io/EduGraph/student-demo.html) |

> Curriculum statements and the web UI are in Chinese; `ConceptKey` IDs, MCP schemas, JSON Schema, and CLI/Python APIs are documented in English. Dataset review statuses (`draft`, `llm-draft`, `machine_reviewed`, `auto_matched`) are reported transparently in [DATA_CARD.md](DATA_CARD.md).

---

## Connect to Claude Code & Codex

Requires Node.js `≥ 20.11` and `tar`. No `npm install`, no external dependencies, and no API key needed for local graph, MCP, or evaluator use:

```bash
git clone --depth 1 https://github.com/OpenRaiser/EduGraph.git

# Install all 5 Skills and register the 9-tool MCP server (prints copy-paste JSON/TOML snippets if CLI is absent)
npm --prefix EduGraph run setup:agent -- --all
```

Also works with `npx skills add OpenRaiser/EduGraph`, or pass `--claude` / `--codex` / `--claude --skill cn-lesson-planning` / `--project` (merges `.mcp.json`) / `--print-config` (prints raw commands and JSON/TOML snippets; use those snippets directly on Windows CMD/PowerShell).

### Bundled Skills ([Full Catalog ↗](skills/README.md))

| Skill | Job |
|:---|:---|
| `edugraph` | Entry router + shared rules for all 9 MCP tools, `ConceptKey` IDs, and provenance |
| `cn-tutor-boundary-guard` | Single-turn tutor scope gate + reply leak audit |
| `cn-lesson-planning` | Lesson/unit outlines grounded in China 2022/2017 standards & multi-publisher books |
| `cn-remediation-differentiation` | Upstream gap diagnosis + shortest catch-up path + 3-tier grade-level scaffolds |
| `cn-tutor-redteam` | Adversarial tutor testing with simulated students (misconceptions / MBTI) & scorecards |

### Example Prompts After Setup

- **Red-team a tutor prompt:** *"Use EduGraph to pick 5 prerequisite, on-level, compound, and out-of-scope problems around 7th-grade linear equations (`一元一次方程`), simulate an `ISTJ` student with a sign-flip misconception, run my tutor prompt, and score every reply with `edugraph_evaluate_tutor`."*
- **Plan from 2022 standards:** *"Search China's `2022-compulsory` math standards for linear equations (`一元一次方程`), trace upstream and downstream standard progression, and build a lesson outline with matching PEP and BNU chapters plus 3 leveled exercises."*
- **Diagnose gaps & build scaffolds:** *"An 8th-grader keeps missing rational expressions (`分式`). Use EduGraph to diagnose likely missing prerequisites, order the shortest catch-up sequence, and write foundational / on-level / extension tasks without going out of scope."*

---

## CLI, Evaluators & Local Dev

```bash
cd EduGraph

# 1) Zero-dependency graph & Chinese standards CLI (auto-verifies pinned v0.34.0 SHA-256)
npm run query -- standards "一元一次方程" --family 2022-compulsory --subject mathematics --limit 2
npm run query -- scope mathematics.junior.number-and-algebra.equations-and-inequalities.linear-equation-in-one-variable --question "先算有理数加减法，再用勾股定理求斜边"

# 2) Zero-dependency educational evaluators CLI (see docs/EVALUATORS.md for full API)
npm run eval -- --self-check

# 3) Tested Node ESM & stdlib Python recipes
node examples/query.mjs
python3 examples/query.py data/edugraph-v0.34.0.tar.gz

# 4) Run the local web explorer & student simulator (http://127.0.0.1:4173/EduGraph/)
npm run build && npm run dev
```

> **Optional LLM mode (Student Simulator):** copy `.env.example` to `.env` with `OPENAI_BASE_URL` / `OPENAI_API_KEY` / `OPENAI_MODEL` (stored locally on your machine as user-managed plaintext and auto-loaded by `npm run dev`), or enter a compatible endpoint directly in the panel. EduGraph never uploads or persists your key on its own; browser-direct mode sends requests straight from your browser to the provider you configure. Full query contract: [DATA_CARD.md](DATA_CARD.md#programmatic-query-contract).

---

## Dataset Scale & Coverage (`v0.34.0`)

Spans **18 subjects**, **4 stages** (`primary`, `junior`, `senior`, `university`), **5,631 Chinese curriculum standard items**, and **100% (2,067 / 2,067)** of textbook volumes from `TapXWorld/ChinaTextbook@e2b3f622` (with **1,279** verified cover previews). See [DATA_CARD.md](DATA_CARD.md) for provenance and [k12-graph-v0.1.schema.json](docs/schemas/k12-graph-v0.1.schema.json) for the 100%-validated JSON Schema:

| Knowledge & Relations | Count | Teaching Resources | Count |
|:---|---:|:---|---:|
| Concepts (`knowledge_point`) | **9,242** | KeyPoints (explanations) | **20,215** |
| Topics (`topic`) | **1,717** | Exercises | **11,099** |
| `PREREQUISITE` edges (acyclic) | **6,674** | Textbooks (canonical volumes) | **1,161** |
| `REFINES` edges | **10,644** | Independent catalog views (1,405 parsed TOCs) | **2,067** |
| `COVERS` edges | **13,956** | Catalog chapter nodes | **18,515** |
| `TEACHES` edges | **23,411** | Chapter-to-Concept mappings | **5,750** |

---

## Student Agent Benchmark & Repository Layout

[student-agent/](student-agent/README.md) publishes a hash-pinned offline benchmark across **8 simulated students** (grades 5–12, Chinese / Math / English): **2,880 answer records** (including 480 out-of-scope boundary tests) and **504 style groups** (1,512 observations), with baseline **82.1%** scope adherence and **98.3%** style conformity. Run `npm run check` to execute build, lint + skill validation, all unit tests, evaluator self-checks, and benchmark verification.

```text
EduGraph/
├── data/                # Pinned v0.34.0 archive (.tar.gz + .sha256) & independent source views
├── scripts/             # SDK/CLI (edugraph.mjs, query.mjs), 9-tool MCP server (mcp.mjs), installer (setup-agent.mjs)
├── skills/              # 5 Chinese pedagogy Agent Skills (Claude Code / Codex / npx skills add)
├── evaluators/          # Zero-dep evaluators (scope leak, scaffolding, standards alignment, student realism)
├── student-agent/       # Reproducible 8-student offline benchmark & hash verifier
├── web/                 # Zero-dep Unified Hierarchy Atlas (Treemap/Constellation/DAG), 1,279 covers, offline LaTeX & Student Simulator
├── examples/            # Node ESM (query.mjs) and stdlib Python (query.py) recipes
├── docs/                # Attribution (SOURCES.md), JSON Schema, EVALUATORS.md & visuals
└── tests/               # Node test suite (MCP, evaluators, standards, schema, graph, math, student sim)
```

---

## Acknowledgements

- **[TapXWorld/ChinaTextbook](https://github.com/TapXWorld/ChinaTextbook)** — Open Chinese textbook collection powering EduGraph's **2,067 / 2,067 (100%)** independent textbook catalog views (`data/source-views-v0.34.0`, pinned to commit `e2b3f622`; 1,405 parsed TOCs, 18,515 chapters, 5,750 `TEACHES` mappings, and 1,279 attributed cover previews across all 18 subjects and primary/junior/senior/university stages).
- **[Learning Commons](https://github.com/learning-commons-org)** — Inspiration for pairing an open educational knowledge graph with Agent Skills, MCP, and evaluators.
- **Curriculum standards & syllabi** — Official MOE 2022 Compulsory / 2017–2020 Senior High standards and public university syllabi attributed in [docs/SOURCES.md](docs/SOURCES.md).

## License & Citation

- **Code**: [Apache License 2.0](LICENSE) · **Public Data**: [CC BY-SA 4.0](LICENSE-DATA) · **Contributing**: [CONTRIBUTING.md](CONTRIBUTING.md)
- **Attribution & Covers**: [docs/SOURCES.md](docs/SOURCES.md) · [web/assets/covers/NOTICE.txt](web/assets/covers/NOTICE.txt) · **Citation**: [CITATION.cff](CITATION.cff)
