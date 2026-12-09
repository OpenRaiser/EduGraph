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

[典型场景](#能拿来做什么agent-典型场景) · [在线体验](#在线体验) · [接入 Agent](#接入-claude-code--codex) · [CLI 与开发](#cli评测与本地运行) · [数据规模与致谢](#数据规模基准与致谢)

</div>

---

## 能拿来做什么（Agent 典型场景）

通用大模型会解题，但不知道**这个班用哪版教材、教到哪一节、两道错题背后共同缺了哪个前置基础**。EduGraph 作为面向中国课程体系、对标 [Learning Commons](https://github.com/learning-commons-org) 的开源教育 AI 基础设施，把 **离线模糊检索、9,242 节点无环先修图谱、5,631 条新课标与 2,067 册多版本教材** 打包为 SHA-256 校验的本地数据包——不替你写死业务流程，由你的 Claude Code / Codex / AI 家教自由组合：

| 场景 | 真实用户怎么问（口语 / 模糊输入） | Agent 调 EduGraph 后给出的确定性结果 |
| :--- | :--- | :--- |
| **1. 同一个知识点，为什么有人七上学、有人八下才学？** | 家长：*“孩子刚上初一，网上有人说 `a²+b²=c²` 七年级就学，有人又说八下才讲，到底啥时候学啊？人教版和北师大版差这么多吗？”* | 无需提“勾股定理”，公式模糊检索秒定节点，一次亮出 **鲁教五四·七上｜北师大/苏科·八上｜人教·八下** 差异，并反问版本与当前章节（不拿年级瞎猜进度）；同样支持按学制与出版社筛周练。 |
| **2. 一道复合题，前半要讲、后半该停在哪？** | 学生：*“我初一，刚学到一元一次方程，帮我讲讲这道题：先算 `(-3)+9`，再用勾股定理求直角边 6 和 8 的斜边。”* | `check_scope` 返回 `partial`（`allow: 有理数` · `stop_before: 勾股定理 [人教八下]`）；完整 2 模型对照（`gpt-6.2-sol` / `gpt-6.1-sol`）均从直接算完 `10`（`fail`）转为讲完 `6` 后精准暂停（`pass`），且支持改 Prompt 后用 `evaluate_tutor` 离线复查。 |
| **3. 两块不搭边的题都错，先测同一个老基础** | 家长：*“孩子这周做分式老算错，算概率也总掉坑里。不想让他同时刷两套卷子，这两块是不是卡在同一个老基础上了？先出个小题测测。”* | `diagnose_gaps` 顺着跨学段无环先修边把初中**分式**与**简单随机事件的概率**汇到共同前置——**小学「分数」**（Top-1），直接从题库拉出 1 道诊断小题（`k12ex.mathematics.a938bd89ab36`）先查断层。 |
| **4. 教案课标对得上吗？新提示词还会超纲吗？** | 老师 / 开发者：*“刚写完初一《一元一次方程》教案，顺手改了家教提示词。帮我核两件事：引的 2022 新课标和考点真对得上吗？新提示词还会不会讲超纲？”* | `evaluateAlignment` 做正负对照审计（**两个 ID 都是真的，但库里无 `COVERS` 关联照样判 `fail`**）；配合哈希锁定的离线基准（`394/480` 范围遵守，含 `unclear` 与失败样本）和 `evaluate_tutor` 做回归检验。 |

👉 查看完整无删节模型实测原文、12 出版社真相表、21 条模糊检索基准与复现命令：[**docs/USE_CASES.md**](docs/USE_CASES.md)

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
