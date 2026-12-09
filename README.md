<div align="center">

<a href="https://openraiser.github.io/EduGraph/">
  <img src="docs/assets/edugraph-banner.svg" alt="EduGraph — Open Educational Knowledge Graph for AI Agents" width="1100" />
</a>

# EduGraph

**Open Educational Knowledge Graph, Interactive Explorer & Dynamic Student Simulator for AI Agents**

**English** · [简体中文](README.zh-CN.md)

Pick any school or university concept and inspect what comes before it, which textbooks teach it, which curriculum standards require it, and how a simulated student reasons within that exact knowledge boundary.

<p>
  <a href="https://openraiser.github.io/EduGraph/"><img src="https://img.shields.io/badge/Live_Explorer-Try_Online-1d1f1b?style=for-the-badge&amp;logo=githubpages&amp;logoColor=dff48e" alt="Try EduGraph Explorer Online"></a>
  <a href="https://openraiser.github.io/EduGraph/student-demo.html"><img src="https://img.shields.io/badge/Student_Simulator-Try_Online-228260?style=for-the-badge" alt="Try Dynamic Student Simulator Online"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/Code-Apache_2.0-4d5148?style=for-the-badge" alt="Code License: Apache 2.0"></a>
  <a href="LICENSE-DATA"><img src="https://img.shields.io/badge/Data-CC_BY--SA_4.0-34507d?style=for-the-badge" alt="Data License: CC BY-SA 4.0"></a>
</p>

[Live Explorer](https://openraiser.github.io/EduGraph/) · [Student Simulator](https://openraiser.github.io/EduGraph/student-demo.html) · [Data Card](DATA_CARD.md) · [JSON Schema](docs/schemas/k12-graph-v0.1.schema.json) · [Student Agent Benchmark](student-agent/README.md) · [Contributing](CONTRIBUTING.md) · [Citation](CITATION.cff)

</div>

---

## 60-Second Quick Start

**Requirements:** Node.js `≥ 20.11` and `tar` — **no `npm install`, no external npm dependencies, no API key required.**

> **Language note:** The interactive Explorer and Student Simulator UI is in Chinese (matching Chinese K-12 & university curriculum standards), while durable `ConceptKey` identifiers, the JSON Schema, Data Card, CLI, and Python recipe are documented in English.

### 1. Try Online (1 click)
- Open the [**Knowledge Graph Explorer**](https://openraiser.github.io/EduGraph/) to browse all 18 subjects (or jump straight to a rich sample concept, [**Primary Math · Fractions (分数)**](https://openraiser.github.io/EduGraph/#/concept/mathematics.primary.number-and-algebra.number-and-operations.decimals-and-fractions.fractions), to inspect prerequisites, explanations, exercises, curriculum standards, and 20 textbook alignments).
- Open the [**Dynamic Student Simulator**](https://openraiser.github.io/EduGraph/student-demo.html) to switch or create student profiles, inspect per-subject mastery graphs across 18 subjects, and test real-time out-of-scope gating.

### 2. Query the Data in One Command (No Website Build)

**Zero-clone check** (count primary mathematics textbooks in `v0.33.0` → expected: `113`):

```bash
node --input-type=module -e "const m = await (await fetch('https://openraiser.github.io/EduGraph/data/manifest.json')).json(); console.log(m.counts.textbook_partitions['mathematics/primary'])"
```

**Local CLI & Examples** (verifies the pinned `v0.33.0` archive SHA-256 automatically — no `npm run build` needed):

```bash
git clone --depth 1 https://github.com/OpenRaiser/EduGraph.git
cd EduGraph

# Zero-dependency CLI (search, lookup, prereqs, path, resources, gaps, stats)
npm run query -- search 分数 --subject mathematics --stage primary --limit 3
npm run query -- path mathematics.junior.number-and-algebra.numbers-and-expressions.integral-and-fractional-expressions.fractional-expression
npm run query -- resources mathematics.primary.number-and-algebra.number-and-operations.decimals-and-fractions.fractions

# Tested programmatic examples (Node ESM + standard-library Python)
node examples/query.mjs
python3 examples/query.py data/edugraph-v0.33.0.tar.gz
```

Every CLI command and `openRelease()` query result includes `version`, `schema_version`, and immutable `archive_sha256` (the JS handle itself exposes `version`, `schemaVersion`, and `archiveSha256`). Concept and edge queries return durable `ConceptKey` IDs with `review_status` plus alias-chain and split-tombstone resolution; `evidence_type` labels each prerequisite/path/resource item and the `gaps` ranking response. Inside `resources`, `review_meta` appears on `keypoints`, `exercises`, `textbooks`, and `source_catalogs`, while `uncertain` appears on `textbooks` and `source_catalogs`.

### 3. Run the Web Explorer Locally

```bash
npm run build && npm run dev
```

Open `http://127.0.0.1:4173/EduGraph/` (Explorer) or `http://127.0.0.1:4173/EduGraph/student-demo.html` (Student Simulator). After editing `web/`, rerun `npm run build`.

> **Optional LLM mode for the Student Simulator:**
> - **Local proxy:** copy `.env.example` to `.env` (automatically loaded by `npm run dev`, or pass `node --env-file=.env scripts/serve.mjs`) and set `OPENAI_BASE_URL`, `OPENAI_API_KEY`, `OPENAI_MODEL`.
> - **Browser-direct mode:** enter any OpenAI-compatible endpoint and API key in the simulator panel. **Privacy disclosure:** EduGraph does not save or collect your key; browser-direct mode sends your key, question, and recent turns directly from your browser to the model provider endpoint you configure. Only use a trusted endpoint that permits browser requests.

---

## Visual Tour

### Knowledge Graph Explorer

Warm editorial two-column workspace with left-to-right Sugiyama prerequisite layout, drag-to-reroute obstacle avoidance, topic hierarchy, explanations, exercises, curriculum standards, and topological learning paths.

<p align="center">
  <a href="https://openraiser.github.io/EduGraph/"><img src="docs/assets/explorer-preview.png" alt="EduGraph Knowledge Graph Explorer preview" width="1100" /></a>
</p>

### Multi-Publisher Textbook Shelf & Offline LaTeX Rendering

<table>
  <tr>
    <td width="50%" valign="top">
      <a href="https://openraiser.github.io/EduGraph/#/concept/mathematics.primary.number-and-algebra.number-and-operations.decimals-and-fractions.fractions"><img src="docs/assets/textbook-shelf-preview.png" alt="Multi-publisher textbook shelf and Swiss chapter covers" /></a>
      <p align="center"><sub><b>Textbook Shelf &amp; Verified Chapter Labels</b> — Switch publishers with one click, inspect verified printed chapter titles &amp; page numbers, real covers, and geometric unit plates.</sub></p>
    </td>
    <td width="50%" valign="top">
      <a href="https://openraiser.github.io/EduGraph/#/concept/mathematics.senior.mathematical-analysis.limits-and-continuity-of-functions.fundamental-exponential-limit"><img src="docs/assets/math-rendering-preview.png" alt="Zero-dependency offline LaTeX math rendering" /></a>
      <p align="center"><sub><b>Offline Native Math Rendering</b> — Zero-CDN recursive-descent LaTeX renderer for fractions, roots, limits, matrices, piecewise cases, and chemistry reaction arrows.</sub></p>
    </td>
  </tr>
</table>

### Per-Student Subject Knowledge Graph & 18-Subject Panorama

<table>
  <tr>
    <td width="50%" valign="top">
      <a href="https://openraiser.github.io/EduGraph/student-demo.html"><img src="docs/assets/student-graph-preview.png" alt="Interactive per-student subject knowledge graph" /></a>
      <p align="center"><sub><b>Per-Student Subject Graph</b> — Color-codes mastered prerequisites, current bookmark, out-of-scope successors, and active question hits; click any node to ask, repin, or teach.</sub></p>
    </td>
    <td width="50%" valign="top">
      <a href="https://openraiser.github.io/EduGraph/student-demo.html"><img src="docs/assets/student-panorama-preview.png" alt="18-subject student mastery panorama" /></a>
      <p align="center"><sub><b>18-Subject Mastery Panorama</b> — Inspect cross-subject progress across all 4 stages (including custom profiles with uneven subject mastery) and drill into any subject graph.</sub></p>
    </td>
  </tr>
</table>

---

## Direct Explorer Examples

| Example | What to Inspect |
|:---|:---|
| [**Primary Math · Fractions (分数)** →](https://openraiser.github.io/EduGraph/#/concept/mathematics.primary.number-and-algebra.number-and-operations.decimals-and-fractions.fractions) | Prerequisite/successor DAG, explanations, exercises, curriculum standards, and 20 textbook alignments. |
| [**Decimal–Fraction Conversion · 小数与分数的互化** →](https://openraiser.github.io/EduGraph/#/concept/mathematics.primary.number-and-algebra.number-and-operations.decimals-and-fractions.decimal-fraction-conversion) | Bidirectional prerequisites and topological learning-path planning. |
| [**Fundamental Exponential Limit · 第二重要极限** →](https://openraiser.github.io/EduGraph/#/concept/mathematics.senior.mathematical-analysis.limits-and-continuity-of-functions.fundamental-exponential-limit) | High-school calculus prerequisites and offline LaTeX formula rendering. |
| [**Curvature · 曲率（大学高数）** →](https://openraiser.github.io/EduGraph/#/concept/mathematics.university.advanced-mathematics.mean-value-theorems-and-derivative-applications.curvature) | Cross-stage prerequisite chains and university syllabus requirements. |
| [**Dynamic Student Simulator** →](https://openraiser.github.io/EduGraph/student-demo.html) | Preset & custom profiles, 18-subject graphs, real-time boundary gating, and opt-in LLM dialogue. |
| [**Public Release Download** →](https://openraiser.github.io/EduGraph/#/about) | Immutable `v0.33.0` JSONL archive with pinned SHA-256 (`311543a18c38…`). |

---

## Dataset Scale & Coverage (`v0.33.0`)

Spans **18 subjects** across **4 stages** (`primary`, `junior`, `senior`, `university`). See [DATA_CARD.md](DATA_CARD.md) for full provenance, review-status breakdown, and known errata, and [docs/schemas/k12-graph-v0.1.schema.json](docs/schemas/k12-graph-v0.1.schema.json) for the machine-readable schema:

| Knowledge & Relations | Count | Teaching Resources | Count |
|:---|---:|:---|---:|
| Concepts (`knowledge_point`) | **9,242** | KeyPoints (explanations) | **20,215** |
| Topics (`topic`) | **1,717** | Exercises | **11,099** |
| `PREREQUISITE` edges (acyclic) | **6,674** | Textbooks (canonical volumes) | **1,161** |
| `REFINES` edges | **10,644** | Independent catalog views | **1,217** |
| `COVERS` edges | **13,956** | Catalog chapter nodes | **11,738** |
| `TEACHES` edges | **23,411** | Chapter-to-Concept mappings | **3,198** |

---

## Repository Structure

```text
EduGraph/
├── data/                # Pinned release archive (edugraph-v0.33.0.tar.gz + .sha256) & source views
├── docs/                # Attribution (SOURCES.md), JSON Schema (schemas/), README assets
├── examples/            # Tested Node ESM (query.mjs) and stdlib Python (query.py) recipes
├── scripts/             # Build, openRelease SDK, query CLI, dev server, lint, publication verifiers
├── web/                 # Zero-dependency Explorer, offline LaTeX engine, Student Simulator & core graph
├── student-agent/       # Reproducible 8-student benchmark (2,880 answers, 504 style groups, verifier)
├── tests/               # Node test suite (graph, schema, CLI/Python, math, covers, catalogs, student sim)
├── DATA_CARD.md         # Dataset contract, provenance breakdown, and release errata
├── CITATION.cff         # Version-pinned dataset citation metadata
└── CONTRIBUTING.md      # Verification steps, data-issue reporting, and repo boundaries
```

---

## Student Agent Benchmark & Verification

[student-agent/](student-agent/README.md) publishes an offline, hash-pinned benchmark across **8 simulated students** (grades 5–12, Chinese / Mathematics / English):
- **2,880 answer records** (`2,878` distinct question texts), including **480 out-of-scope questions** scored for boundary adherence, plus **504 style groups** (`1,512` rubric observations including 24 three-turn dialogues).
- Baseline results: **17 / 24** student–subject pairs fall inside target mastery ranges, **82.1%** overall scope adherence (`394 / 480`), and **98.3%** style conformity (`1,486 / 1,512`).
- Run `npm run check` to execute the full contributor verification pipeline (`build` + `lint` + `test` + `student-agent/scripts/verify.mjs`). Optional Playwright smoke verification is in [tests/browser-smoke.cjs](tests/browser-smoke.cjs) (requires external Playwright + Chromium and `npm run dev`).

---

## License & Citation

- **Code**: [Apache License 2.0](LICENSE)
- **Structured Public Data**: [Creative Commons Attribution-ShareAlike 4.0 International](LICENSE-DATA)
- **Source Attribution & Cover Notices**: [docs/SOURCES.md](docs/SOURCES.md) · [web/assets/covers/NOTICE.txt](web/assets/covers/NOTICE.txt)
- **Citation**: see [CITATION.cff](CITATION.cff)
