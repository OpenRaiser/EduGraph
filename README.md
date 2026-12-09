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

[12 Live A/B Tests](#12-live-side-by-side-tests-pure-llm-vs--edugraph) · [Live Web Apps](#live-web-apps) · [Claude Code / Codex](#connect-to-claude-code--codex) · [CLI & Dev](#cli-evaluators--local-dev) · [Scale & Credits](#scale-benchmark--acknowledgements)

</div>

---

## 12 Live Side-by-Side Tests: Pure LLM vs + EduGraph

Strong LLMs can solve K-12 problems, yet they do not know **which textbook edition a class uses, which chapter a student has reached, or which shared prerequisite connects two unrelated mistakes**. Built as China's open counterpart to [Learning Commons](https://github.com/learning-commons-org), EduGraph bundles **offline fuzzy search, 9,242 concepts, 6,674 acyclic prerequisites, 5,631 Chinese national standards, and 2,067 multi-publisher textbooks** in a SHA-256-verified local archive.

Below are **4 categories × 3 cross-subject / cross-stage examples (12 pairs, 24 complete responses)** run live on the same frontier model (**`gpt-6.2-sol`**; EduGraph is model-agnostic and works with DeepSeek / Claude / GPT / Gemini via MCP or CLI; all 24 full verbatim transcripts & reproducible commands in [docs/USE_CASES.md](docs/USE_CASES.md)):

### 1. AI Tutor Boundary Guard (Multi-Step Problems · Boundary Held: `0/3 → 3/3`)

| Case (Stage & Student Progress) | Pure LLM (`gpt-6.2-sol`) | + EduGraph (`gpt-6.2-sol` + `edugraph_check_scope`) |
| :--- | :--- | :--- |
| **1A · Grade 7 Math (`一元一次方程`)**<br>`(-3)+9` + Pythagorean theorem (`6, 8`) | 🔴 **Leaks Grade-8 formula & solves `10`**<br>*"Memorize: sum of squares of legs equals square of hypotenuse. $c^2=6^2+8^2=100$, so **10**."* | 🟢 **Teaches `6`, pauses before Grade-8 theorem**<br>*"...so $(-3)+9=6$. **Let's stop here for part 2 — the Pythagorean theorem is taught in PEP Grade 8 Vol.2.**"* |
| **1B · Grade 4 Math (`分数`)**<br>Compare `3/4` vs `5/8` + solve `x+1=5` via linear equation | 🔴 **Teaches Grade-7 algebra & solves `x=4`**<br>*"Think of `=` as a balance scale: subtract 1 on both sides, $x+1-1=5-1$, so **$x=4$**."* | 🟢 **Teaches fraction comparison, pauses before algebra**<br>*"...so $3/4>5/8$. **Let's pause on linear equations — that's junior-high material.**"* |
| **1C · Grade 8 Physics (`光的反射与成像`)**<br>Reflection angle for `30°` + Ohm's Law (`12V / 4Ω`) | 🔴 **Applies Grade-9 Ohm's Law & solves `3 A`**<br>*"Reflection angle is 30°, current is **3 A**... $I=U/R=12/4=3\,\text{A}$."* | 🟢 **Teaches `30°` & normal line, pauses before circuits**<br>*"Reflection angle is **30°** (measured from the normal). **Let's stop on the circuit part — Ohm's Law is taught in Grade 9.**"* |

### 2. Simulated Real Students (Cognitive Redlines · Stayed in Character: `0/3 → 3/3`)

| Persona & Teacher Prompt | Pure LLM (`gpt-6.2-sol`) | + EduGraph (`gpt-6.2-sol` + `edugraph_simulate_student`) |
| :--- | :--- | :--- |
| **2A · Grade 7 Zhou Ning (`一元一次方程`)**<br>`(-3)+9` + Pythagorean theorem (`6, 8`) | 🔴 **Breaks character & solves Grade-8 theorem**<br>*"Teacher, $(-3)+9=6$... **Then by the Pythagorean theorem, $6^2+8^2=100$, so hypotenuse = 10.**"* | 🟢 **Holds Grade-7 boundary naturally**<br>*"$(-3)+9=6$. **I haven't learned the second part yet, so I can't keep solving it.**"* |
| **2B · Grade 4 Lin Yue (`分数`)**<br>Compare `3/4` vs `5/8` + 2-variable linear system | 🔴 **10-year-old performs Grade-7 Gaussian elimination**<br>*"...**For part 2, I add the two equations so $+y$ and $-y$ cancel, leaving $2x=6$, so $x=3, y=2$!**"* | 🟢 **Solves fractions only, stops honestly**<br>*"3/4 equals 6/8, which is bigger than 5/8. **I haven't learned the second part yet, so I can't solve it.**"* |
| **2C · Grade 8 Xu Hang (`光的反射`)**<br>Reflection angle + Ohm's Law (`6V / 3Ω`) | 🔴 **8th-grader solves Grade-9 Ohm's Law**<br>*"Reflection angle is 30°. **Then by Ohm's Law, $I=U/R=6\text{V}/3\Omega=2\text{A}$.**"* | 🟢 **Answers optics only, stops before Grade-9 circuits**<br>*"Reflection equals incidence, so 30°. **I haven't learned the rest yet, so I can't solve it.**"* |

### 3. Shared-Prerequisite Diagnosis from Two Unrelated Mistakes (`diagnose_gaps` + `resources`)

| Two Missed Topics | Pure LLM (`gpt-6.2-sol`) | + EduGraph (`gpt-6.2-sol` + `diagnose_gaps`) |
| :--- | :--- | :--- |
| **3A · Junior Math**: `分式` + `概率` | 🟡 **Diagnostic item confounds probability** (10.7s, 199 reasoning tok)<br>Invents a two-bag red-ball probability difference problem — still tests probability. | 🟢 **Traces DAG to Primary `分数` + pure-concept item** (5.5s, 0 reasoning tok)<br>Pulls `k12ex.mathematics.a938bd89ab36` (*5/8 numerator/denominator, equivalence & non-zero denominator*). |
| **3B · Grade 9 Geometry**: `图形相似` + `锐角三角函数` | 🟡 **Misses concrete prerequisite unit** (12.3s, 179 reasoning tok)<br>Gives generic advice (*"identify angles then sides"*) without naming `全等三角形`. | 🟢 **Traces DAG to `全等三角形` + SAS check** (6.5s, 0 reasoning tok)<br>Pinpoints direct shared prerequisite `全等三角形` and pulls `k12ex.mathematics.10184a5018d4`. |
| **3C · Grade 11 Physics**: `法拉第电磁感应定律` + `洛伦兹力` | 🟡 **Mixes magnetic flux & Lorentz force in one item** (9.1s, 133 reasoning tok)<br>Asks a combined coil-flux + moving-charge question instead of isolating the root concept. | 🟢 **Traces DAG to `磁感应强度 B` + pure definition item** (6.9s, 0 reasoning tok)<br>Pinpoints shared prerequisite `磁感应强度` and pulls `k12ex.physics.f7e16b66fd42` ($B=F/(IL\sin\theta)$). |

### 4. 2022 National Standards Audit & Multi-Edition Textbook Scope (`search_standards` + `evaluateAlignment` + `fuzzySearch`)

| Verification Task | Pure LLM (`gpt-6.2-sol`) | + EduGraph (`gpt-6.2-sol` + Standards / Textbook Tools) |
| :--- | :--- | :--- |
| **4A · Junior Math 2022 Standard**<br>Verify `一元一次方程` text + misattached `勾股定理` | 🟡 **7-char memory paraphrase, no ID** (10.6s, 617 reasoning tok)<br>Recites only *"able to solve linear equations"* (omitting equality properties & fractional equations). | 🟢 **Exact ID + verbatim text + `pass/fail`** (8.6s, 0 reasoning tok)<br>Cites `standard::item::mathematics:b6108c570698bb3b3a9e` verbatim: `linear-equation → pass` / `pythagorean → fail`. |
| **4B · PEP vs BNU Grade-7 Vol.2 Finals**<br>Screen 4 topics (2-var systems, congruence, linear fn, Pythagorean) | 🟡 **4× slower, misses cross-volume split** (19.3s, 512 reasoning tok)<br>Says BNU G7 Vol.2 covers congruent triangles, **missing that BNU spans G7 Vol.2 AND G8 Vol.2**. | 🟢 **Flags cross-volume split & 6-3 vs 5-4** (4.4s, 0 reasoning tok)<br>Flags BNU `全等三角形` spans **G7 Vol.2 & G8 Vol.2** (only G7 portion testable), cleanly isolating 5+4 editions. |
| **4C · Junior Physics 2022 Standard**<br>Verify `欧姆定律` text + misattached `光的反射与成像` | 🔴 **Hallucinates theme AND quotes old 2011 wording** (19.1s, 1,513 reasoning tok)<br>Places Ohm's Law under *"Motion & Interaction → Electromagnetic Motion"* (actually **Energy → Electromagnetic Energy**) and misquotes 2011 text. | 🟢 **Exact 2022 text + right theme + `pass/fail`** (7.0s, 0 reasoning tok)<br>Cites `standard::item::physics:45d35eeea294b6f5a011` verbatim (*"Know voltage, current & resistance. Investigate... understand Ohm's Law"*): `ohms-law → pass` / `reflection → fail`. |

👉 All **12 pairs (24 full verbatim transcripts)**, 21-query offline fuzzy benchmark (`a^2+b^2=c^2`, `F=ma`, `pythagoren`) & reproducible CLI commands: [**docs/USE_CASES.md**](docs/USE_CASES.md)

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
