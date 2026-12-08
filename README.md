<div align="center">

<a href="https://openraiser.github.io/EduGraph/">
  <img src="docs/assets/edugraph-banner.svg" alt="EduGraph — Connected Knowledge for Education Agents" width="1100" />
</a>

# EduGraph

**Connected Knowledge for Education Agents**

**English** · [简体中文](README.zh-CN.md)

An open curriculum knowledge graph, zero-dependency static explorer, interactive multi-subject student simulator, and reproducible Student Agent evaluation suite — linking curriculum standards, prerequisite DAGs, multi-publisher textbooks, explanations, and exercises through durable `Concept` keys.

<p>
  <a href="https://openraiser.github.io/EduGraph/"><img src="https://img.shields.io/badge/EXPLORE-LIVE-1d1f1b?style=for-the-badge&amp;logo=githubpages&amp;logoColor=dff48e" alt="Explore EduGraph online"></a>
  <a href="https://openraiser.github.io/EduGraph/student-demo.html"><img src="https://img.shields.io/badge/STUDENT_SIMULATOR-LIVE-228260?style=for-the-badge" alt="Interactive Student Simulator"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/CODE-Apache_2.0-4d5148?style=for-the-badge" alt="Code license Apache 2.0"></a>
  <a href="LICENSE-DATA"><img src="https://img.shields.io/badge/DATA-CC_BY--SA_4.0-34507d?style=for-the-badge" alt="Data license CC BY-SA 4.0"></a>
</p>

[Live Explorer](https://openraiser.github.io/EduGraph/) · [Student Simulator](https://openraiser.github.io/EduGraph/student-demo.html) · [Student Agent Benchmark](student-agent/README.md) · [Data Card](DATA_CARD.md) · [Sources & Attribution](docs/SOURCES.md)

</div>

---

## Highlights

- **Connected Cross-Stage Curriculum Graph** — `9,242` durable concepts and `1,717` topic nodes across **18 subjects** and **4 learning stages** (Primary, Junior High, Senior High, University), linked by `6,674` prerequisite edges and `13,956` curriculum standard alignments.
- **Multi-Publisher Textbook & Editorial Chapter Views** — `1,161` textbooks and `1,217` independent catalog views with attributed cover previews, publisher quick-jump navigation, and deterministic Swiss-style unit covers.
- **Offline-First LaTeX Math Rendering** — Zero-dependency recursive-descent TeX renderer supporting delimited and bare LaTeX (`\frac`, `\binom`, `\sqrt`, `\lim`, `\begin{pmatrix|vmatrix|cases|array}`, `\xrightarrow`), plain scripts, and chemical reaction conditions with zero external CDN requests.
- **Interactive Student Simulator & Multi-Subject Visual Graph** — Inspect each simulated student's knowledge map across all 18 subjects, visualize learned prerequisites vs. out-of-scope successors in real time, create custom student profiles with reference templates and cross-subject bookmarks, and optionally connect any OpenAI-compatible LLM for live role-played replies.
- **Zero External npm Dependencies** — Built entirely on standard Node.js (`≥ 20.11`) and native browser ES modules; builds directly into a static GitHub Pages bundle with full SHA-256 verification.

---

## Visual Tour

### Knowledge Graph Explorer

Explore prerequisite DAGs, topic hierarchies, explanations, exercises, curriculum standards, and prerequisite-ordered learning paths in a distraction-free editorial workspace.

<p align="center">
  <a href="https://openraiser.github.io/EduGraph/"><img src="docs/assets/explorer-preview.png" alt="EduGraph Knowledge Graph Explorer" width="1100" /></a>
</p>

### Multi-Publisher Textbooks & Offline Math Rendering

<table>
  <tr>
    <td width="50%" valign="top">
      <a href="https://openraiser.github.io/EduGraph/#/concept/mathematics.primary.number-and-algebra.number-and-operations.decimals-and-fractions.fractions"><img src="docs/assets/textbook-shelf-preview.png" alt="Multi-publisher textbook shelf and Swiss chapter covers" /></a>
      <p align="center"><sub><b>Textbook &amp; Chapter Shelf</b> — Compare chapter placements across publishers with real book covers and deterministic unit covers.</sub></p>
    </td>
    <td width="50%" valign="top">
      <a href="https://openraiser.github.io/EduGraph/#/concept/mathematics.senior.mathematical-analysis.limits-and-continuity-of-functions.fundamental-exponential-limit"><img src="docs/assets/math-rendering-preview.png" alt="Offline LaTeX formula rendering and learning path bar" /></a>
      <p align="center"><sub><b>Offline LaTeX &amp; Learning Paths</b> — Native offline formula typesetting for fractions, limits, matrices, cases, and chemical arrows.</sub></p>
    </td>
  </tr>
</table>

### Interactive Student Simulator & Multi-Subject Panorama

<table>
  <tr>
    <td width="50%" valign="top">
      <a href="https://openraiser.github.io/EduGraph/student-demo.html"><img src="docs/assets/student-graph-preview.png" alt="Per-student interactive subject knowledge graph with live question hit highlighting" /></a>
      <p align="center"><sub><b>Per-Student Subject Graph</b> — Green learned prerequisites, obsidian current progress, terracotta out-of-scope successors, and live question hit highlighting.</sub></p>
    </td>
    <td width="50%" valign="top">
      <a href="https://openraiser.github.io/EduGraph/student-demo.html"><img src="docs/assets/student-panorama-preview.png" alt="18-subject student mastery panorama" /></a>
      <p align="center"><sub><b>18-Subject Mastery Panorama</b> — Inspect cross-subject progress (e.g., Grade 3 math + Junior High English) and drill into any subject graph in one click.</sub></p>
    </td>
  </tr>
</table>

---

## Live Entry Points

| Entry | What to explore |
|:---|:---|
| [**Fractions** →](https://openraiser.github.io/EduGraph/#/concept/mathematics.primary.number-and-algebra.number-and-operations.decimals-and-fractions.fractions) | Prerequisite/successor DAG, explanations, exercises, curriculum standards, and 20 aligned textbook volumes. |
| [**Decimal–Fraction Conversion** →](https://openraiser.github.io/EduGraph/#/concept/mathematics.primary.number-and-algebra.number-and-operations.decimals-and-fractions.decimal-fraction-conversion) | Bidirectional prerequisite graph and prerequisite-ordered learning path dialog. |
| [**Fundamental Exponential Limit** →](https://openraiser.github.io/EduGraph/#/concept/mathematics.senior.mathematical-analysis.limits-and-continuity-of-functions.fundamental-exponential-limit) | Senior-high calculus prerequisites with offline LaTeX formula rendering in exercises and solutions. |
| [**Curvature (University)** →](https://openraiser.github.io/EduGraph/#/concept/mathematics.university.advanced-mathematics.mean-value-theorems-and-derivative-applications.curvature) | Cross-stage prerequisite chains reaching university advanced mathematics syllabi. |
| [**Interactive Student Simulator** →](https://openraiser.github.io/EduGraph/student-demo.html) | Switch presets or create custom student profiles, inspect 18-subject graphs, ask arbitrary questions for live out-of-scope gating, and optionally chat with an OpenAI-compatible model. |
| [**Open Dataset Download** →](https://openraiser.github.io/EduGraph/#/about) | Complete JSONL release archive with SHA-256 checksum. |

---

## Dataset Coverage & Scale

Covering **18 subjects** across **4 learning stages** (Primary, Junior High, Senior High, University; see [Data Card](DATA_CARD.md) for schema and provenance):

| Knowledge & Relations | Count | Teaching Resources | Count |
|:---|---:|:---|---:|
| Concepts | **9,242** | KeyPoints | **20,215** |
| Topics | **1,717** | Exercises | **11,099** |
| PREREQUISITE | **6,674** | Textbooks | **1,161** |
| REFINES | **10,644** | Independent catalog views | **1,217** |
| COVERS | **13,956** | Catalog chapter nodes | **11,738** |
| TEACHES | **23,411** | Chapter-to-Concept mappings | **3,198** |

---

## Quick Start

Requires **Node.js ≥ 20.11** and `tar`, with **zero external npm dependencies**:

```bash
git clone https://github.com/OpenRaiser/EduGraph.git
cd EduGraph
npm run build
npm run lint
npm test
npm run dev
```

Open:
- Explorer: `http://127.0.0.1:4173/EduGraph/`
- Student Simulator: `http://127.0.0.1:4173/EduGraph/student-demo.html`

### Optional: Real LLM Student Replies

To enable live natural-language student replies in local `npm run dev`, configure an OpenAI-compatible endpoint (see [.env.example](.env.example)):

```bash
OPENAI_BASE_URL=https://api.openai.com/v1 OPENAI_API_KEY=your_key OPENAI_MODEL=gpt-4o-mini npm run dev
```

*(On static GitHub Pages deployments, you can also click **连接大模型** inside the Student Simulator to enter a personal OpenAI-compatible API key — kept strictly in current tab memory, never uploaded or persisted.)*

---

## Programmatic Usage

After running `npm run build`, import `web/model.mjs` and `web/student-engine.mjs` directly in Node.js to retrieve concepts, assemble agent context, or gate out-of-scope questions:

```javascript
import { readFile } from 'node:fs/promises';
import { createModel, findNodes } from './web/model.mjs';
import { buildAdjacency, compareNodeToStudent } from './web/student-engine.mjs';

const read = async file => JSON.parse(await readFile(new URL(`./dist/${file}`, import.meta.url), 'utf8'));
const model = createModel(await read('data/graph.json'), await read('data/search.json'));
const adj = buildAdjacency(model);

const [current] = findNodes(model, '一元一次方程', { subject: 'mathematics', stage: 'junior' });
const [questionTarget] = findNodes(model, '二元一次方程组', { subject: 'mathematics', stage: 'junior' });
const shard = await read(`data/resources/${current.subject}/${current.stage}.json`);

console.log({
  concept: current.name,
  learningPath: model.graph.learningPath([current.key], []),
  outOfScopeCheck: compareNodeToStudent({ model, adj, curKey: current.key, targetKey: questionTarget.key }),
  keypoints: shard.concepts[current.id].keypoints.length,
});
```

Always persist durable string `concept.key` identifiers; numeric `concept.id` indices are build-local.

---

## Repository Structure

```text
EduGraph/
├── data/                  # Versioned open release archive (.tar.gz + sha256) & source textbook catalogs
├── docs/                  # Source attribution & README visual assets
├── scripts/               # Zero-dep build, mechanical lint, static dev/proxy server, deployment checks
├── student-agent/         # 8-student / 2,880-question Student Agent benchmark & verifier
├── tests/                 # 60 Node.js unit/integration tests + Playwright smoke checks
└── web/                   # Browser ES modules: Explorer, DAG layout, covers, offline LaTeX, Student Simulator
```

---

## Student Agent Benchmark

[student-agent/](student-agent/README.md) publishes 8 simulated student profiles (Grade 5 to Grade 12 across Chinese, Mathematics, and English), 2,880 evaluation questions, and per-question boundary-adherence and style-conformity evidence. Run `node student-agent/scripts/verify.mjs` to independently reproduce all checksums and aggregate statistics.

---

## License & Attribution

- **Code**: [Apache 2.0](LICENSE)
- **Structured Education Data**: [CC BY-SA 4.0](LICENSE-DATA) (see [Data Card](DATA_CARD.md) and [Sources](docs/SOURCES.md))
- **Textbook Content & Cover Previews**: Copyright belongs to the respective publishers and rights holders (see [NOTICE](web/assets/covers/NOTICE.txt))
