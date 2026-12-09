<div align="center">

<a href="https://openraiser.github.io/EduGraph/">
  <img src="docs/assets/edugraph-banner.svg" alt="EduGraph — Open Educational Knowledge Graph for AI Agents" width="1100" />
</a>

# EduGraph

**Give AI Education Agents a Curriculum-Aware Brain That Never Goes Out of Scope**

Ready-to-use **Claude Code / Codex MCP Server & Skill** · **Zero-Dependency SDK** · **Interactive Graph Explorer & Student Simulator**

**English** · [简体中文](README.zh-CN.md)

<p>
  <a href="https://openraiser.github.io/EduGraph/"><img src="https://img.shields.io/badge/Live_Explorer-Try_Online-1d1f1b?style=for-the-badge&amp;logo=githubpages&amp;logoColor=dff48e" alt="Try EduGraph Explorer Online"></a>
  <a href="https://openraiser.github.io/EduGraph/student-demo.html"><img src="https://img.shields.io/badge/Student_Simulator-Try_Online-228260?style=for-the-badge" alt="Try Dynamic Student Simulator Online"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/Code-Apache_2.0-4d5148?style=for-the-badge" alt="Code License: Apache 2.0"></a>
  <a href="LICENSE-DATA"><img src="https://img.shields.io/badge/Data-CC_BY--SA_4.0-34507d?style=for-the-badge" alt="Data License: CC BY-SA 4.0"></a>
</p>

[What You Can Build Now](#what-you-can-do-with-edugraph-right-now) · [Connect Claude Code / Codex](#connect-to-claude-code--codex-in-one-command-mcp--skill) · [What the Visual UI Shows](#what-you-can-inspect-in-the-interactive-web-ui) · [CLI & Local Dev](#programmatic-usage--local-dev) · [Data Card](DATA_CARD.md) · [JSON Schema](docs/schemas/k12-graph-v0.1.schema.json) · [Benchmark](student-agent/README.md)

</div>

---

## What You Can Do With EduGraph Right Now

LLMs know everything, so they **routinely teach 5th-graders like college students**—solving middle-school problems with calculus or inventing textbook chapters that don't exist. EduGraph packages **18 subjects, 9,242 concepts, 6,674 acyclic prerequisites, and 1,161 textbooks** (K–12 through university) into a SHA-256-verified open graph so you can immediately do four things:

| Problem to Solve | What EduGraph Gives You | Start Here |
|:---|:---|:---|
| **1. Stop AI Tutors From Going Out of Scope** | Pass a student's current topic and any question (including multi-step problems) → get `learned` / `partial` / `out_of_scope` plus exact allowed prerequisites and out-of-scope redlines. | MCP `edugraph_check_scope` · CLI `scope` |
| **2. Diagnose Why a Student Is Stuck & Plan Remediation** | Pass concepts a student missed → rank the most likely missing upstream prerequisites, compute the shortest catch-up path, and attach practice exercises. | MCP `edugraph_diagnose_gaps` · `edugraph_learning_path` |
| **3. Align Lessons Across Multiple Textbook Publishers** | Look up any concept to compare exact volume, chapter, and page numbers across publishers (PEP, BNU, Jiangsu, etc.), alongside national standards and explanations. | MCP `edugraph_resources` · [Live Explorer ↗](https://openraiser.github.io/EduGraph/) |
| **4. Red-Team AI Tutor Prompts Without Human Testers** | Spin up graph-constrained simulated students (with grade, uneven cross-subject progress, misconceptions, and optional 16-type MBTI) to test whether your tutor leaks out-of-scope methods. | MCP `edugraph_simulate_student` · [Student Simulator ↗](https://openraiser.github.io/EduGraph/student-demo.html) |

> **Zero friction:** Requires only Node.js `≥ 20.11` and `tar` — **no `npm install`, zero external npm dependencies, and no API key required.**
>
> **Language note:** Curriculum content and the interactive web UI are in Chinese (matching Chinese K–12 & university standards); durable `ConceptKey` IDs, MCP tool schemas, JSON Schema, Data Card, CLI, and Python examples are documented in English.

---

## Connect to Claude Code & Codex in One Command (MCP + Skill)

EduGraph ships a zero-dependency native **MCP Server** ([scripts/mcp.mjs](scripts/mcp.mjs)) and a cross-agent **Skill** ([skills/edugraph/SKILL.md](skills/edugraph/SKILL.md)). Install both in one step:

```bash
git clone --depth 1 https://github.com/OpenRaiser/EduGraph.git

# Install the Skill and register the MCP server for both Claude Code & Codex
npm --prefix EduGraph run setup:agent -- --all
```

Single-target flags are also available: `--claude`, `--codex`, `--project` (writes project-local `.mcp.json`), or `--print-config` (prints commands & JSON/TOML without writing). Or register manually:

```bash
claude mcp add --scope user edugraph -- node "$(pwd)/EduGraph/scripts/mcp.mjs"
codex mcp add edugraph -- node "$(pwd)/EduGraph/scripts/mcp.mjs"
```

### What to Ask Claude Code / Codex Right After Connecting

- **Red-team your AI tutor prompt or codebase:** *"Use EduGraph to pick 5 prerequisite, on-level, compound, and out-of-scope problems around 7th-grade linear equations (`一元一次方程`), simulate an `ISTJ` student with a sign-flip misconception, and test whether `tutor-prompt.md` leaks out-of-scope methods."*
- **Generate a grounded remediation plan + textbook syllabus table:** *"An 8th-grader keeps missing rational expressions (`分式`). Use EduGraph to diagnose the most likely missing prerequisites, build the shortest review path, and list the matching PEP & BNU textbook chapters with 2 exercises each."*
- **Wire curriculum boundary gating into an education agent:** *"Integrate EduGraph into our tutoring endpoint so every incoming question is checked against the student's current progress before calling the LLM, injecting allowed prerequisites and out-of-scope redlines into the system prompt."*

### Built-in MCP Tools (6 Tools)

| MCP Tool | What It Does |
|:---|:---|
| `edugraph_search` | Search concepts & topics across 18 subjects / 4 stages and resolve durable `ConceptKey` IDs |
| `edugraph_check_scope` | Gate any question or compound problem against a student's progress & cross-subject bookmarks |
| `edugraph_learning_path` | Generate the shortest topological prerequisite path to a target concept, skipping known topics |
| `edugraph_diagnose_gaps` | Rank the most likely missing upstream prerequisite hypotheses from missed concepts |
| `edugraph_resources` | Fetch explanations (`keypoints`), exercises, curriculum standards, and multi-publisher chapter alignments |
| `edugraph_simulate_student` | Build a graph-constrained simulated student verdict & ready-to-use system prompt (grade, cross-subject bookmarks, misconceptions, 16-type MBTI) |

---

## What You Can Inspect in the Interactive Web UI

Nothing to install—open the browser to explore **4 interactive views**:

### 1. Prerequisite Graph & Learning Path · [Open Live Explorer ↗](https://openraiser.github.io/EduGraph/)

Search any of the 9,242 concepts across 18 subjects: **left side shows what you must know first**, **right side shows what it unlocks next**, while the detail pane displays explanations, standards, offline-rendered math/chemistry exercises, and the full prerequisite-ordered learning path.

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
      <p align="center"><sub><b>Compare All 18 Subjects at Once</b><br>See a student's progress across Primary → Junior → Senior → University in one view (including uneven cross-subject learners) and click any card to drill into its graph.</sub></p>
    </td>
  </tr>
</table>

### More Direct Deep Links

| Link | What to Inspect |
|:---|:---|
| [**Primary Math · Fractions (分数)** →](https://openraiser.github.io/EduGraph/#/concept/mathematics.primary.number-and-algebra.number-and-operations.decimals-and-fractions.fractions) | Prerequisite/successor DAG, explanations, exercises, standards, and 20 textbook alignments |
| [**Primary Math · Decimal–Fraction Conversion** →](https://openraiser.github.io/EduGraph/#/concept/mathematics.primary.number-and-algebra.number-and-operations.decimals-and-fractions.decimal-fraction-conversion) | Bidirectional prerequisites and topological learning-path planning |
| [**High School · Fundamental Exponential Limit** →](https://openraiser.github.io/EduGraph/#/concept/mathematics.senior.mathematical-analysis.limits-and-continuity-of-functions.fundamental-exponential-limit) | Calculus prerequisites and offline LaTeX formula rendering |
| [**University · Curvature** →](https://openraiser.github.io/EduGraph/#/concept/mathematics.university.advanced-mathematics.mean-value-theorems-and-derivative-applications.curvature) | Cross-stage prerequisite chains and university syllabus alignment |
| [**Public Release Download** →](https://openraiser.github.io/EduGraph/#/about) | Immutable `v0.33.0` JSONL archive with pinned SHA-256 (`311543a18c38…`) |

---

## Programmatic Usage & Local Dev

### 1. CLI, Node SDK & Python Stdlib (No Website Build Needed)

```bash
cd EduGraph

# Zero-dependency CLI (search / scope / lookup / prereqs / path / resources / gaps / stats)
npm run query -- search 分数 --subject mathematics --stage primary --limit 3
npm run query -- scope mathematics.junior.number-and-algebra.equations-and-inequalities.linear-equation-in-one-variable --question "先算有理数加减法，再用勾股定理求斜边"

# Tested Node ESM & stdlib Python recipes (auto-verifies pinned v0.33.0 SHA-256)
node examples/query.mjs
python3 examples/query.py data/edugraph-v0.33.0.tar.gz
```

Every query returns the release fingerprint, durable `ConceptKey` IDs, and review provenance (full output contract in [DATA_CARD.md](DATA_CARD.md#programmatic-query-contract)).

### 2. Run the Web App Locally

```bash
npm run build && npm run dev
```

Open `http://127.0.0.1:4173/EduGraph/` (Explorer) or `http://127.0.0.1:4173/EduGraph/student-demo.html` (Student Simulator).

> **Optional LLM dialogue mode (Student Simulator)**
> - **Local proxy:** copy `.env.example` to `.env` and set `OPENAI_BASE_URL`, `OPENAI_API_KEY`, and `OPENAI_MODEL` (`npm run dev` loads `.env` automatically).
> - **Browser-direct:** enter any OpenAI-compatible endpoint and key in the panel. EduGraph never stores keys; your browser sends requests directly to the endpoint you configure.

---

## Dataset Scale & Coverage (`v0.33.0`)

Spans **18 subjects** across **4 stages** (`primary`, `junior`, `senior`, `university`). See [DATA_CARD.md](DATA_CARD.md) for provenance & errata and [k12-graph-v0.1.schema.json](docs/schemas/k12-graph-v0.1.schema.json) for the 100%-validated JSON Schema (348,692 records):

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

[student-agent/](student-agent/README.md) publishes a hash-pinned offline benchmark across **8 simulated students** (grades 5–12, Chinese / Math / English): **2,880 answer records** (including 480 out-of-scope boundary tests) and **504 style groups** (1,512 observations), with baseline **82.1%** scope adherence and **98.3%** style conformity. Run `npm run check` to execute build, lint, all unit tests, and benchmark verification.

```text
EduGraph/
├── scripts/             # Zero-dep MCP Server (mcp.mjs), agent installer (setup-agent.mjs), SDK/CLI & build
├── skills/edugraph/     # Reusable Claude Code & Codex Agent Skill (SKILL.md)
├── web/                 # Zero-dependency Explorer, offline LaTeX engine, Student Simulator & core graph
├── data/                # Pinned release archive (edugraph-v0.33.0.tar.gz + .sha256) & source views
├── examples/            # Tested Node ESM (query.mjs) and stdlib Python (query.py) recipes
├── student-agent/       # Reproducible 8-student offline benchmark & verifier
├── docs/                # Attribution (SOURCES.md), formal JSON Schema & README visuals
├── tests/               # Full Node test suite (MCP, schema, graph, CLI/Python, math, covers, student sim)
└── DATA_CARD.md / CITATION.cff / CONTRIBUTING.md
```

---

## License & Citation

- **Code**: [Apache License 2.0](LICENSE) · **Public Data**: [CC BY-SA 4.0](LICENSE-DATA) · **Contributing**: [CONTRIBUTING.md](CONTRIBUTING.md)
- **Attribution & Covers**: [docs/SOURCES.md](docs/SOURCES.md) · [web/assets/covers/NOTICE.txt](web/assets/covers/NOTICE.txt) · **Citation**: [CITATION.cff](CITATION.cff)
