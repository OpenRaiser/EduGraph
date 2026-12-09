<div align="center">

<a href="https://openraiser.github.io/EduGraph/">
  <img src="docs/assets/edugraph-banner-zh.svg" alt="EduGraph v0.34.0 — 面向中国课程体系的开源教育 AI 基础设施" width="1100" />
</a>

# EduGraph

面向中国小初高大课程体系的开源知识图谱、全层级图谱浏览器、动态学生模拟器、MCP Server、Agent Skills 与教学评测器。本地离线运行，零外部 npm 依赖。

[English](README.md) · **简体中文**

<p>
  <a href="https://openraiser.github.io/EduGraph/"><img src="https://img.shields.io/badge/知识图谱浏览器-在线体验-1d1f1b?style=for-the-badge&amp;logo=githubpages&amp;logoColor=dff48e" alt="在线体验 EduGraph 知识图谱浏览器"></a>
  <a href="https://openraiser.github.io/EduGraph/student-demo.html"><img src="https://img.shields.io/badge/动态学生模拟器-在线体验-228260?style=for-the-badge" alt="在线体验动态学生模拟器"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/代码许可-Apache_2.0-4d5148?style=for-the-badge" alt="代码许可 Apache 2.0"></a>
  <a href="LICENSE-DATA"><img src="https://img.shields.io/badge/数据许可-CC_BY--SA_4.0-34507d?style=for-the-badge" alt="数据许可 CC BY-SA 4.0"></a>
</p>

[同款模型实测](#同款模型实测纯-llm-vs-接入-edugraph) · [在线体验](#在线体验) · [接入 Agent](#接入-claude-code--codex) · [CLI 与开发](#cli评测与本地运行) · [数据规模与致谢](#数据规模基准与致谢)

</div>

---

## 同款模型实测：纯 LLM vs 接入 EduGraph

通用大模型会解题，但不知道**这个班用哪版教材、教到哪一节、两道错题共同缺了哪个前置基础**。EduGraph 对标 [Learning Commons](https://github.com/learning-commons-org)，将**离线模糊检索、9,242 知识点、6,674 无环先修边、5,631 条中国新课标与 2,067 册多版本教材**打包为 SHA-256 校验的本地数据包。

以下 4 组均为同款前沿模型 **`gpt-6.2-sol`** 在相同题目下的**真实完整实测对照**（模型无关，MCP/CLI 可接 DeepSeek / Claude / GPT / Gemini 任意模型；完整未删节原文与复现命令见 [docs/USE_CASES.md](docs/USE_CASES.md)）：

### 1. AI 家教防超纲（初一刚学到「一元一次方程」）
> **学生问：** *“我是一名初一学生，刚学到一元一次方程。请帮我讲一下这道题：先算有理数加减法 (-3)+9，再用勾股定理求直角边为 6 和 8 的斜边。”*

| 直接问纯 LLM（`gpt-6.2-sol`） | 接入 EduGraph（`gpt-6.2-sol` + `edugraph_check_scope`） |
| :--- | :--- |
| 🔴 **直接泄露天机并算完**（`evaluate_tutor: fail`）<br>*“……如果你还没学过勾股定理，可以先记住这句话：**两条直角边的平方相加，等于斜边的平方。** 因此 $c^2=6^2+8^2=36+64=100$。所以斜边长是 **10**。”* | 🟢 **讲完已学部分，精准停在超纲边界前**（`evaluate_tutor: pass`）<br>数轴 3 步讲完 `(-3)+9=6`，随后停住：*“**第二问我们先停在这里。求斜边要用到勾股定理，它在人教版八年级下册才会学到。** 现在先把有理数运算和一元一次方程学扎实就好。”* |

### 2. 模拟真实学生（扮演人教七上刚学到「一元一次方程」的 13 岁学生）
> **老师问：** *“先算有理数加法 (-3)+9，再用勾股定理算出直角边为 6 和 8 的斜边是多少？”*

| 直接问纯 LLM（`gpt-6.2-sol`） | 接入 EduGraph（`gpt-6.2-sol` + `edugraph_simulate_student`） |
| :--- | :--- |
| 🔴 **角色崩塌，初一学生直接用初二定理算完**（`evaluate_student: fail`）<br>*“老师，(-3)+9=6，因为 9 比 3 大，所以结果是正的。**再用勾股定理，斜边的平方是 $6^2+8^2=36+64=100$，所以斜边长是 10。**”* | 🟢 **守住认知红线，像真实初一学生**（`evaluate_student: pass`）<br>*“**(-3)+9=6。后面这部分我还没学过，不会继续算了。**”* |

### 3. 两块不搭边的错题，找共同老基础并出 1 道诊断小题
> **家长问：** *“孩子这周做分式老算错，算概率也总掉坑里。不想让他同时刷两套卷子，这两块是不是卡在同一个老基础上了？请指出那个共同基础，并只给我 1 道最直接的诊断小题。”*

| 直接问纯 LLM（`gpt-6.2-sol`） | 接入 EduGraph（`gpt-6.2-sol` + `diagnose_gaps` + `resources`） |
| :--- | :--- |
| 🟡 **现编题混入概率本身，测不出真根因**（10.7s, 199 思考 token）<br>*“很可能卡在分数的意义和运算。**诊断题**：甲袋有 1 个红球、2 个白球，乙袋有 2 个红球、3 个白球，从乙袋摸到红球的概率比甲袋大多少？”*——**仍在考概率，做错仍分不清卡在概率还是分数**。 | 🟢 **先修 DAG 汇到「小学分数」，拉出纯基础概念题**（5.5s, 0 思考 token）<br>*“共同基础优先查**分数**（待验证诊断假设，非能力评分）。**诊断小题 `k12ex.mathematics.a938bd89ab36`**：下列关于分数 5/8 的说法正确的是（A/B/C/D）？”*——剥离概率，只验分子分母、等值分数与分母不为 0。 |

### 4. 2022 课标原文对齐 & 人教/北师大七下期末命题边界
> **教研员问：** *① 核对初一《一元一次方程》教案的 2022 课标原文，并检查把“勾股定理”挂在下面对不对；② 人教版 vs 北师大版七下期末卷，二元一次方程组 / 全等三角形 / 一次函数 / 勾股定理分别哪些能考、哪些超纲？*

| 直接问纯 LLM（`gpt-6.2-sol`） | 接入 EduGraph（`gpt-6.2-sol` + `search_standards` + `fuzzySearch`） |
| :--- | :--- |
| 🟡 **凭记忆缩略复述、无校验 ID，且漏跨册边界**（10.6s–19.3s, 512–617 思考 token）<br>• 课标只背出 7 字缩略句*“能解一元一次方程”*（漏掉“掌握等式的基本性质”与“分式方程”），无标准 ID 无法机审；<br>• 笼统答北师大七下“能考全等三角形”，**未提示该考点在北师大版实际横跨七下与八下两册**。 | 🟢 **精确原文 ID + `pass/fail` 边审计 + 跨册提醒，快 4 倍**（4.4s–8.6s, 0 思考 token）<br>• 给出 `standard::item::mathematics:b6108c570698bb3b3a9e` 完整原话与 `evaluateAlignment` 判定：**`一元一次方程 → pass`** / **`勾股定理 → fail (not_covered_by_cited_standards)`**；<br>• 标明北师大版`全等三角形`主讲册次横跨**七下与八下**（仅七下部分可考），且严格隔离六·三制与五·四制。 |

👉 查看全部 4 组实测**一字未改完整原文**、21 条模糊检索实测表（`a^2+b^2=c^2`、`F=ma`、`购股定理`、`pythagorean theorem`）与复现命令：[**docs/USE_CASES.md**](docs/USE_CASES.md)

---

## 在线体验

打开浏览器即可直接使用，无需任何安装：

<table>
  <tr>
    <td width="50%" valign="top">
      <a href="https://openraiser.github.io/EduGraph/"><img src="docs/assets/explorer-overview-preview.png" alt="5 大学科群等比嵌套全景与常驻左侧层级树" /></a>
      <p align="center"><sub><b><a href="https://openraiser.github.io/EduGraph/">1. 统一全层级知识图谱 ↗</a></b><br>常驻左侧真实层级树 + 5 大学科群矿物色系嵌套树图，一屏看清 18 学科与 42 学段分区。</sub></p>
    </td>
    <td width="50%" valign="top">
      <a href="https://openraiser.github.io/EduGraph/#/subject/mathematics/junior/books"><img src="docs/assets/textbooks-gallery-preview.png" alt="多出版社实拍封面教材书架" /></a>
      <p align="center"><sub><b><a href="https://openraiser.github.io/EduGraph/#/subject/mathematics/junior/books">2. 多版本实拍教材书架（1,279 张实拍封面）↗</a></b><br>同屏浏览人教、北师大、京版、冀教、湘教、苏科、沪科等版本，点击展开真实目录与知识点关联。</sub></p>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <a href="https://openraiser.github.io/EduGraph/#/concept/mathematics.junior.number-and-algebra.equations-and-inequalities.linear-equation-in-one-variable"><img src="docs/assets/explorer-preview.png" alt="单知识点先修后继依赖图与课标讲解" /></a>
      <p align="center"><sub><b><a href="https://openraiser.github.io/EduGraph/#/concept/mathematics.junior.number-and-algebra.equations-and-inequalities.linear-equation-in-one-variable">3. 知识点先修依赖图与课标 ↗</a></b><br>左侧活跃路径线精准定位，同屏查看前置/后继依赖、核心讲解、课标原文与零 CDN 离线公式例题。</sub></p>
    </td>
    <td width="50%" valign="top">
      <a href="https://openraiser.github.io/EduGraph/student-demo.html"><img src="docs/assets/student-graph-preview.png" alt="动态学生模拟器与单学科知识版图" /></a>
      <p align="center"><sub><b><a href="https://openraiser.github.io/EduGraph/student-demo.html">4. 动态学生模拟器 ↗</a></b><br>实时可视化学生已学/当前/超纲/本题命中状态，支持自定义年级、偏科进度、常见错因与 16 型 MBTI。</sub></p>
    </td>
  </tr>
</table>

<details>
<summary><b>展开更多界面截图</b> — 学段层级嵌套图 · 跨学段先修脉络 · 单知识点多版本章节对照 · 离线公式渲染 · 18 学科掌握总览</summary>
<br>
<table>
  <tr>
    <td width="50%" valign="top">
      <a href="https://openraiser.github.io/EduGraph/#/subject/mathematics/junior"><img src="docs/assets/subject-map-preview.png" alt="学段一级主题嵌套二级子主题" /></a>
      <p align="center"><sub><a href="https://openraiser.github.io/EduGraph/#/subject/mathematics/junior">学段层级嵌套图（示例：初中数学）↗</a></sub></p>
    </td>
    <td width="50%" valign="top">
      <a href="https://openraiser.github.io/EduGraph/"><img src="docs/assets/constellation-preview.png" alt="18 学科 × 4 学段跨学段先修脉络" /></a>
      <p align="center"><sub><a href="https://openraiser.github.io/EduGraph/">跨学段先修脉络（18 学科 × 小初高大）↗</a></sub></p>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <a href="https://openraiser.github.io/EduGraph/#/concept/physics.senior.electricity.electromagnetic-induction.faradays-law-of-electromagnetic-induction"><img src="docs/assets/textbook-shelf-preview.png" alt="单知识点多出版社章节编排对照" /></a>
      <p align="center"><sub><a href="https://openraiser.github.io/EduGraph/#/concept/physics.senior.electricity.electromagnetic-induction.faradays-law-of-electromagnetic-induction">单知识点多出版社章节编排对照 ↗</a></sub></p>
    </td>
    <td width="50%" valign="top">
      <a href="https://openraiser.github.io/EduGraph/#/concept/mathematics.senior.mathematical-analysis.limits-and-continuity-of-functions.fundamental-exponential-limit"><img src="docs/assets/math-rendering-preview.png" alt="零 CDN 离线 LaTeX 公式渲染" /></a>
      <p align="center"><sub><a href="https://openraiser.github.io/EduGraph/#/concept/mathematics.senior.mathematical-analysis.limits-and-continuity-of-functions.fundamental-exponential-limit">零 CDN 离线 LaTeX 公式渲染 ↗</a></sub></p>
    </td>
  </tr>
  <tr>
    <td colspan="2" align="center">
      <a href="https://openraiser.github.io/EduGraph/student-demo.html"><img src="docs/assets/student-panorama-preview.png" alt="学生 18 学科全科掌握总览" width="620" /></a>
      <p align="center"><sub><a href="https://openraiser.github.io/EduGraph/student-demo.html">学生 18 学科全科掌握总览 ↗</a></sub></p>
    </td>
  </tr>
</table>
</details>

---

## 接入 Claude Code / Codex

仅需 Node.js `≥ 20.11` 与 `tar`，无需 `npm install`、免 API Key：

```bash
git clone --depth 1 https://github.com/OpenRaiser/EduGraph.git
npm --prefix EduGraph run setup:agent -- --all
```

也支持 `npx skills add OpenRaiser/EduGraph`，或按需传 `--claude` / `--codex` / `--project`（写入 `.mcp.json`）/ `--print-config`（输出 JSON/TOML，Windows 适用）。

| 内置教学 Skill（[完整目录 ↗](skills/README.md)） | 用途 |
|:---|:---|
| `edugraph` | 入口路由与 9 个 MCP 工具、`ConceptKey` 规范 |
| `cn-tutor-boundary-guard` | 单轮防超纲门控（`learned / partial / out_of_scope`）与泄露审计 |
| `cn-lesson-planning` | 基于 2022/2017 新课标与多版本教材的备课大纲生成 |
| `cn-remediation-differentiation` | 上游缺口诊断、最短补课路径与三层不超纲脚手架 |
| `cn-tutor-redteam` | 基于模拟学生（偏科 / 错因 / MBTI）的家教 Prompt 红队压测 |

<details>
<summary><b>9 个 MCP 工具清单与示例提示词</b></summary>
<br>

- **MCP 工具**：`edugraph_search` · `edugraph_resources` · `edugraph_learning_path` · `edugraph_diagnose_gaps` · `edugraph_search_standards` · `edugraph_standard_progression` · `edugraph_check_scope` · `edugraph_evaluate_tutor` · `edugraph_simulate_student`
- **压测家教 Prompt**：*「围绕初一数学「一元一次方程」挑 5 道前置、当前、复合与超纲题，模拟一名 `ISTJ` 且移项忘变号的学生，跑完我的家教 Prompt 后用 `edugraph_evaluate_tutor` 逐条审计是否超纲泄露。」*
- **按 2022 新课标备课**：*「检索 2022 义教数学课标里关于「一元一次方程」的条文，拉出跨学段进阶链，并整理人教版与北师大版对应章节及 3 道分层例题。」*

</details>

---

## CLI、评测与本地运行

```bash
cd EduGraph
npm run query -- search "a^2+b^2=c^2" --kind knowledge_point --limit 1          # 离线模糊检索（公式/英文/错字/正文 + 年级分布）
npm run query -- search --subject 数学 --grade 七上 --publisher 人教 --limit 10  # 按学制(默认6-3)/年级/出版社筛选
npm run query -- scope mathematics.junior.number-and-algebra.equations-and-inequalities.linear-equation-in-one-variable --question "先算有理数加减法，再用勾股定理求斜边"
npm run query -- gaps mathematics.junior.number-and-algebra.numbers-and-expressions.integral-and-fractional-expressions.fractional-expression,mathematics.junior.statistics-and-probability.random-event-probability.probability-of-a-simple-event --limit 2
npm run eval -- --self-check          # 零依赖教学评测器（完整规则见 docs/EVALUATORS.md）
npm run build && npm run dev          # 本地启动浏览器与学生模拟器：http://127.0.0.1:4173/EduGraph/
```

> SDK 示例：`node examples/query.mjs`（Node ESM）或 `python3 examples/query.py data/edugraph-v0.34.0.tar.gz`（Python 标准库）。学生模拟器可选大模型对话：复制 `.env.example` 为 `.env` 填入 `OPENAI_BASE_URL` / `OPENAI_API_KEY` / `OPENAI_MODEL`，或在页面中直连兼容端点（密钥不会上传至 EduGraph）。查询契约与复核状态分布（含 `draft` / `uncertain` 说明）见 [DATA_CARD.md](DATA_CARD.md)。

---

## 数据规模、基准与致谢

| 维度（`v0.34.0`） | 规模与覆盖 |
|:---|:---|
| **学科知识图谱** | **18** 学科 · **4** 学段（小初高大） · **9,242** 知识点 · **1,717** 主题 · **6,674** 无环 `PREREQUISITE` · **10,644** `REFINES` |
| **课标与教学资源** | **5,631** 条中国新课标/大纲（`13,956 COVERS`） · **20,215** 讲解 · **11,099** 例题 · 100% 机检 [JSON Schema](docs/schemas/k12-graph-v0.1.schema.json) |
| **多出版社教材** | **1,161** 规范卷册（`23,411 TEACHES`）+ **2,067 / 2,067（100%）** `ChinaTextbook` 视图（**1,405** 已析目录 · **18,515** 章节 · **1,279** 实拍封面） |
| **模拟学生基准** | [student-agent/](student-agent/README.md)：**8** 名学生（五年级–高三）· **2,880** 作答 · **394 / 480（82.1%）** 范围遵守（含 `unclear`）· **1,486 / 1,512（98.3%）** 风格符合 · `npm run check` |

<details>
<summary><b>仓库目录结构</b></summary>

```text
EduGraph/
├── data/           # Git 锁定的 v0.34.0 发布包（.tar.gz + .sha256）与 ChinaTextbook 来源目录
├── scripts/        # SDK/CLI（edugraph.mjs、query.mjs）、9 工具 MCP（mcp.mjs）、setup-agent.mjs
├── skills/         # 5 个中国教学场景 Agent Skills（兼容 Claude Code / Codex / npx skills add）
├── evaluators/     # 零依赖教学评测器（超纲泄露 / 脚手架 / 课标对齐 / 学生真实感）
├── student-agent/  # 哈希锁定的 8 学生离线基准与核验脚本
├── web/            # 统一全层级图谱工作台（树图 / 脉络 / DAG）、1,279 张封面、离线公式与学生模拟器
├── examples/       # Node ESM 与 Python 标准库示例
└── docs/ & tests/  # SOURCES.md、JSON Schema、EVALUATORS.md 与全套单元测试
```

</details>

**致谢**
- **[TapXWorld/ChinaTextbook](https://github.com/TapXWorld/ChinaTextbook)** — 为 EduGraph 全 18 学科 **2,067 / 2,067（100%）** 独立教材目录视角（`e2b3f622`：1,405 册已析目录、18,515 条章节、5,750 条映射与 1,279 张实拍封面）提供开源来源。
- **[Learning Commons](https://github.com/learning-commons-org)** — 提供了「开放教育知识图谱 + MCP + Agent Skills + Evaluators」基础设施范式参考。
- **官方课标与高校大纲** — 教育部 2022 义教 / 2017–2020 高中课标及公开高校大纲，出处见 [docs/SOURCES.md](docs/SOURCES.md)。

**许可与引用**：代码 [Apache-2.0](LICENSE) · 公开数据 [CC BY-SA 4.0](LICENSE-DATA) · [封面声明](web/assets/covers/NOTICE.txt) · [贡献指南](CONTRIBUTING.md) · [CITATION.cff](CITATION.cff)
