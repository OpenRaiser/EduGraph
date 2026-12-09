<div align="center">

<a href="https://openraiser.github.io/EduGraph/">
  <img src="docs/assets/edugraph-banner.svg" alt="EduGraph — Open Education AI Infrastructure for the Chinese Curriculum" width="1100" />
</a>

# EduGraph

**Open Education AI Infrastructure for the Chinese Curriculum (3-Layer Open Stack · Local & Keyless by Default)**

**L1 Knowledge Graph & Standards** · **L2 Native MCP & 5 Agent Skills** · **L3 Evaluators & Student Sandbox**

**English** · [简体中文](README.zh-CN.md)

<p>
  <a href="https://openraiser.github.io/EduGraph/"><img src="https://img.shields.io/badge/Live_Explorer-Try_Online-1d1f1b?style=for-the-badge&amp;logo=githubpages&amp;logoColor=dff48e" alt="Try EduGraph Explorer Online"></a>
  <a href="https://openraiser.github.io/EduGraph/student-demo.html"><img src="https://img.shields.io/badge/Student_Simulator-Try_Online-228260?style=for-the-badge" alt="Try Dynamic Student Simulator Online"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/Code-Apache_2.0-4d5148?style=for-the-badge" alt="Code License: Apache 2.0"></a>
  <a href="LICENSE-DATA"><img src="https://img.shields.io/badge/Data-CC_BY--SA_4.0-34507d?style=for-the-badge" alt="Data License: CC BY-SA 4.0"></a>
</p>

[3-Layer Architecture](#3-layer-architecture--what-you-can-do-now) · [Connect Claude Code / Codex](#connect-to-claude-code--codex-in-one-command-mcp--5-skills) · [Visual Tour](#what-you-can-inspect-in-the-interactive-web-ui) · [CLI & Evaluators](#cli-evaluators--local-dev) · [Skills Catalog](skills/README.md) · [Evaluators Guide](docs/EVALUATORS.md) · [Data Card](DATA_CARD.md)

</div>

---

## 3-Layer Architecture & What You Can Do Now

General-purpose LLMs draw from all grade levels at once, so they routinely teach 5th-graders like college students. **EduGraph** packages China's 2022 Compulsory Education Standards, 2017/2020 Senior High Standards, Gaokao outlines, university syllabi, and **18 subjects, 9,242 concepts, 6,674 acyclic prerequisites, and 1,161 multi-publisher textbooks** into a three-layer stack where **L1 stores the SHA-256-pinned curriculum graph, L2 exposes deterministic graph queries to agents, and L3 audits outputs against L1**:

| Layer | One-Line Job | Ships As |
|:---|:---|:---|
| **L1 · Knowledge Graph & Standards** | The map: what is taught, in what prerequisite order, which Chinese standard requires it, and which textbook/chapter teaches it | Pinned `v0.33.0` SHA-256 archive · [edugraph.mjs](scripts/edugraph.mjs) SDK / CLI · [JSON Schema](docs/schemas/k12-graph-v0.1.schema.json) |
| **L2 · MCP & Agent Skills** | The plug: let Claude Code, Codex, and Cursor query standards, check scope, and plan lessons mid-conversation | Zero-dep 9-tool [MCP Server](scripts/mcp.mjs) · [5 Chinese pedagogy Skills](skills/README.md) |
| **L3 · Evaluators & Student Sandbox** | The audit & sandbox: run deterministic graph/heuristic checks for scope leaks, scaffolding cues, and ID citations, or red-team against simulated students | Zero-dep [evaluators/](docs/EVALUATORS.md) · [Student Simulator ↗](https://openraiser.github.io/EduGraph/student-demo.html) · [2,880-answer benchmark](student-agent/README.md) |

> **Complementary to [Learning Commons](https://github.com/learning-commons-org):** Inspired by Learning Commons's modular stack (*Knowledge Graph + Agent Skills + Evaluators + MCP*) for U.S. state standards, EduGraph applies a similar three-layer architecture to the **Chinese curriculum ecosystem (2022/2017 national standards, 18 subjects from primary through university, 1,161 multi-publisher textbooks)**—running **locally without API keys or external npm dependencies by default** (optional LLM dialogue in the simulator uses your own endpoint/key), alongside an interactive **graph-constrained student sandbox**. As documented candidly in [DATA_CARD.md](DATA_CARD.md), dataset provenance (`draft`, `llm-draft`, `machine_reviewed`, `auto_matched`) is exposed explicitly rather than claiming human-teacher sign-off.
>
> **Language note:** Curriculum statements and the interactive web UI are in Chinese (matching official Chinese standards); durable `ConceptKey` IDs, MCP schemas, JSON Schema, Evaluators, CLI, and Python recipes are documented in English.

### Solve 4 Concrete Education AI Problems Today

| Problem to Solve | What EduGraph Gives You | Start Here |
|:---|:---|:---|
| **1. Check & Guard AI Tutors Against Out-of-Scope Replies** | Classify a question (`learned` / `partial` / `out_of_scope`) against a student's recorded progress and audit tutor replies for likely concept/formula leaks or invalid citations. | MCP `edugraph_check_scope` · `edugraph_evaluate_tutor` |
| **2. Plan Lessons From Official Chinese Standards** | Search 5,631 Chinese standard items (`2022-compulsory`, `2017-senior-2020`, `gaokao-outline`, `university-course-syllabus`), trace cross-stage progression, and align PEP/BNU/Jiangsu chapters. | MCP `edugraph_search_standards` · `edugraph_standard_progression` · `edugraph_resources` |
| **3. Diagnose Gaps & Differentiate Without Watering Down** | Rank likely missing upstream prerequisites from missed work, generate shortest catch-up paths, and produce 3-tier scaffolds keeping grade-level rigor. | MCP `edugraph_diagnose_gaps` · `edugraph_learning_path` |
| **4. Red-Team AI Tutor Prompts Without Human Testers** | Spin up graph-constrained simulated students (grade, uneven cross-subject progress, misconceptions, 16-type MBTI) and audit tutor responses deterministically. | MCP `edugraph_simulate_student` · [Student Simulator ↗](https://openraiser.github.io/EduGraph/student-demo.html) |

---

## Connect to Claude Code & Codex in One Command (MCP + 5 Skills)

Default local graph and MCP features require only Node.js `≥ 20.11` and `tar` — **no `npm install`, zero external npm dependencies, no API key required by default** (registers MCP automatically when `claude` / `codex` CLI is on `PATH` and directly launchable; otherwise prints copyable JSON/TOML snippets—use those snippets on Windows CMD/PowerShell):

```bash
git clone --depth 1 https://github.com/OpenRaiser/EduGraph.git

# Install all 5 Skills and register the 9-tool MCP server when claude/codex CLI is available
npm --prefix EduGraph run setup:agent -- --all
```

Also compatible with `npx skills add OpenRaiser/EduGraph`, or pass `--claude` / `--codex` / `--claude --skill cn-lesson-planning` / `--project` (merges Claude Code's project `.mcp.json`) / `--print-config` (prints copyable CLI & JSON/TOML configs without writing).

### Bundled 5-Skill China Pedagogy Pack ([Full Catalog ↗](skills/README.md))

| Skill | Job |
|:---|:---|
| `edugraph` | Entry router + all 9 MCP tools, `ConceptKey` and provenance hard rules |
| `cn-tutor-boundary-guard` | Single-turn tutor scope gate + deterministic reply leak audit |
| `cn-lesson-planning` | Standards-aligned lesson/unit outlines across China 2022/2017 standards & multi-publisher books |
| `cn-remediation-differentiation` | Upstream gap diagnosis + shortest catch-up path + 3-tier grade-level scaffolds |
| `cn-tutor-redteam` | Adversarial tutor prompt testing using simulated students (misconceptions / MBTI) & scorecards |

### What to Ask Claude Code / Codex Right After Connecting

- **Red-team an AI tutor:** *"Use EduGraph to pick 5 prerequisite, on-level, compound, and out-of-scope problems around 7th-grade linear equations (`一元一次方程`), simulate an `ISTJ` student with a sign-flip misconception, run my tutor prompt, and score every reply with `edugraph_evaluate_tutor`."*
- **Plan from China's 2022 curriculum standards:** *"Search China's `2022-compulsory` math standards for linear equations (`一元一次方程`), trace upstream and downstream standard progression, and build a lesson outline with matching PEP and BNU textbook chapters plus 3 leveled exercises."*
- **Diagnose gaps & build 3-tier scaffolds:** *"An 8th-grader keeps missing rational expressions (`分式`). Use EduGraph to diagnose the most likely missing prerequisites, order the shortest catch-up sequence, and write foundational / on-level / extension tasks without going out of scope."*

---

## What You Can Inspect in the Interactive Web UI

Nothing to install—open the browser to explore **4 interactive views**:

### 1. Prerequisite Graph & Learning Path · [Open Live Explorer ↗](https://openraiser.github.io/EduGraph/)

Search any of the 9,242 concepts across 18 subjects: **left side shows what you must know first**, **right side shows what it unlocks next**, while the detail pane displays explanations, Chinese curriculum standards, offline-rendered exercises, and the full prerequisite-ordered learning path.

<p align="center">
  <a href="https://openraiser.github.io/EduGraph/"><img src="docs/assets/explorer-preview.png" alt="EduGraph Explorer: prerequisite graph, explanations, and learning path" width="1100" /></a>
</p>

### 2. Multi-Publisher Textbook Shelf & Offline Formula Rendering

<table>
  <tr>
    <td width="50%" valign="top">
      <a href="https://openraiser.github.io/EduGraph/#/concept/mathematics.primary.number-and-algebra.number-and-operations.decimals-and-fractions.fractions"><img src="docs/assets/textbook-shelf-preview.png" alt="Multi-publisher textbook shelf comparison" /></a>
      <p align="center"><sub><b><a href="https://openraiser.github.io/EduGraph/#/concept/mathematics.primary.number-and-algebra.number-and-operations.decimals-and-fractions.fractions">Compare Textbooks (Sample: Primary Math · Fractions) ↗</a></b><br>Switch publishers with one click to inspect exact volumes, verified chapter titles, and page numbers.</sub></p>
    </td>
    <td width="50%" valign="top">
      <a href="https://openraiser.github.io/EduGraph/#/concept/mathematics.senior.mathematical-analysis.limits-and-continuity-of-functions.fundamental-exponential-limit"><img src="docs/assets/math-rendering-preview.png" alt="Offline LaTeX math rendering and learning path" /></a>
      <p align="center"><sub><b><a href="https://openraiser.github.io/EduGraph/#/concept/mathematics.senior.mathematical-analysis.limits-and-continuity-of-functions.fundamental-exponential-limit">Inspect Formulas &amp; Paths (Sample: High School · Fundamental Limit) ↗</a></b><br>Zero-CDN offline rendering for fractions, roots, limits, matrices, cases, and chemistry arrows.</sub></p>
    </td>
  </tr>
</table>

### 3. Per-Student Subject Graph & 4. 18-Subject Mastery Panorama · [Open Student Simulator ↗](https://openraiser.github.io/EduGraph/student-demo.html)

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

## CLI, Evaluators & Local Dev

```bash
cd EduGraph

# 1) Zero-dependency graph & Chinese standards CLI (auto-verifies pinned v0.33.0 SHA-256)
npm run query -- standards "一元一次方程" --family 2022-compulsory --subject mathematics --limit 2
npm run query -- scope mathematics.junior.number-and-algebra.equations-and-inequalities.linear-equation-in-one-variable --question "先算有理数加减法，再用勾股定理求斜边"

# 2) Zero-dependency educational evaluators CLI (see docs/EVALUATORS.md for full API)
npm run eval -- --self-check

# 3) Tested Node ESM & stdlib Python recipes
node examples/query.mjs
python3 examples/query.py data/edugraph-v0.33.0.tar.gz

# 4) Run the local web explorer & student simulator (http://127.0.0.1:4173/EduGraph/)
npm run build && npm run dev
```

> **Optional LLM mode (Student Simulator):** copy `.env.example` to `.env` with `OPENAI_BASE_URL` / `OPENAI_API_KEY` / `OPENAI_MODEL` (stored locally on your machine as user-managed plaintext and auto-loaded by `npm run dev`), or enter a compatible endpoint directly in the panel. EduGraph never uploads or persists your key on its own; browser-direct mode sends requests straight from your browser to the provider you configure. Full query contract: [DATA_CARD.md](DATA_CARD.md#programmatic-query-contract).

---

## Dataset Scale & Coverage (`v0.33.0`)

Spans **18 subjects**, **4 stages** (`primary`, `junior`, `senior`, `university`), and **5,631 Chinese curriculum standard items**. See [DATA_CARD.md](DATA_CARD.md) for provenance & errata and [k12-graph-v0.1.schema.json](docs/schemas/k12-graph-v0.1.schema.json) for the 100%-validated JSON Schema (348,692 records):

| Knowledge & Relations | Count | Teaching Resources | Count |
|:---|---:|:---|---:|
| Concepts (`knowledge_point`) | **9,242** | KeyPoints (explanations) | **20,215** |
| Topics (`topic`) | **1,717** | Exercises | **11,099** |
| `PREREQUISITE` edges (acyclic) | **6,674** | Textbooks (canonical volumes) | **1,161** |
| `REFINES` edges | **10,644** | Independent catalog views | **1,217** |
| `COVERS` edges | **13,956** | Catalog chapter nodes | **11,738** |
| `TEACHES` edges | **23,411** | Chapter-to-Concept mappings | **3,198** |

---

## Student Agent Benchmark & Repository Layout

[student-agent/](student-agent/README.md) publishes a hash-pinned offline benchmark across **8 simulated students** (grades 5–12, Chinese / Math / English): **2,880 answer records** (including 480 out-of-scope boundary tests) and **504 style groups** (1,512 observations), with baseline **82.1%** scope adherence and **98.3%** style conformity. Run `npm run check` to execute build, lint + skill validation, all unit tests, evaluator self-checks, and benchmark verification.

```text
EduGraph/
├── data/                # L1: Pinned v0.33.0 archive (.tar.gz + .sha256) & independent source views
├── scripts/             # L1/L2: SDK/CLI, 9-tool MCP Server (mcp.mjs), multi-skill installer (setup-agent.mjs)
├── skills/              # L2: 5 modular Chinese pedagogy Skills (Claude Code / Codex / npx skills add)
├── evaluators/          # L3: Zero-dep evaluators (scope leak, scaffolding, standards alignment, student realism)
├── student-agent/       # L3: Reproducible 8-student offline benchmark & verifier
├── web/                 # L3: Zero-dependency Explorer, offline LaTeX engine & dynamic Student Simulator
├── examples/            # Tested Node ESM (query.mjs) and stdlib Python (query.py) recipes
├── docs/                # Attribution (SOURCES.md), JSON Schema, EVALUATORS.md & README visuals
└── tests/               # Full Node test suite (MCP, evaluators, standards, schema, graph, math, student sim)
```

---

## License & Citation

- **Code**: [Apache License 2.0](LICENSE) · **Public Data**: [CC BY-SA 4.0](LICENSE-DATA) · **Contributing**: [CONTRIBUTING.md](CONTRIBUTING.md)
- **Attribution & Covers**: [docs/SOURCES.md](docs/SOURCES.md) · [web/assets/covers/NOTICE.txt](web/assets/covers/NOTICE.txt) · **Citation**: [CITATION.cff](CITATION.cff)
