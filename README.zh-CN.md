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

[为什么需要](#为什么需要-edugraph) · [在线体验](#在线体验) · [接入 Agent](#接入-claude-code--codex) · [CLI 与开发](#cli评测与本地运行) · [数据规模与致谢](#数据规模基准与致谢)

</div>

---

## 为什么需要 EduGraph

通用大模型不区分学段进度，讲题时经常把初一学生当高一学生教。作为面向中国课程体系、对标 [Learning Commons](https://github.com/learning-commons-org) 的开源教育 AI 基础设施，EduGraph 将中国 2022 义教课标、2017/2020 高中课标、高考考纲与大学大纲，以及 **9,242** 个知识点、**6,674** 条无环先修关系、**2,067** 册多出版社教材打包为 SHA-256 校验的离线数据包，让 AI 家教与编程 Agent 真正守住学段边界。

**真实样例 — 初一学生当前学到「一元一次方程」，提问：** *「先算有理数加减法，再用勾股定理求斜边」*

| 直接问通用大模型 | 接入 EduGraph（`edugraph_check_scope`） |
|:---|:---|
| 直接套 $a^2+b^2=c^2$ 解完，向初一学生泄露初二下册超纲定理。 | 返回 `gate: "partial"` → **`allow`**：`有理数`（人教七上 第 1/47 节 · 已学） · **`stop_before`**：`勾股定理`（人教八下 第 6/30 节 · 超纲）。 |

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
npm run query -- scope mathematics.junior.number-and-algebra.equations-and-inequalities.linear-equation-in-one-variable --question "先算有理数加减法，再用勾股定理求斜边"
npm run query -- standards "一元一次方程" --family 2022-compulsory --subject mathematics --limit 2
npm run eval -- --self-check          # 零依赖教学评测器（完整规则见 docs/EVALUATORS.md）
node examples/query.mjs               # Node ESM SDK（Python 标准库：python3 examples/query.py data/edugraph-v0.34.0.tar.gz）
npm run build && npm run dev          # 本地启动浏览器与学生模拟器：http://127.0.0.1:4173/EduGraph/
```

> 学生模拟器可选大模型对话：复制 `.env.example` 为 `.env` 填入 `OPENAI_BASE_URL` / `OPENAI_API_KEY` / `OPENAI_MODEL`，或在页面中直连兼容端点（密钥不会上传至 EduGraph）。查询契约与复核状态分布见 [DATA_CARD.md](DATA_CARD.md)。

---

## 数据规模、基准与致谢

| 维度（`v0.34.0`） | 规模与覆盖 |
|:---|:---|
| **学科知识图谱** | **18** 学科 · **4** 学段（小初高大） · **9,242** 知识点 · **1,717** 主题 · **6,674** 无环 `PREREQUISITE` · **10,644** `REFINES` |
| **课标与教学资源** | **5,631** 条中国新课标/大纲（`13,956 COVERS`） · **20,215** 讲解 · **11,099** 例题 · 100% 机检 [JSON Schema](docs/schemas/k12-graph-v0.1.schema.json) |
| **多出版社教材** | **1,161** 规范卷册（`23,411 TEACHES`）+ **2,067 / 2,067（100%）** `ChinaTextbook` 视图（**1,405** 已析目录 · **18,515** 章节 · **1,279** 实拍封面） |
| **模拟学生基准** | [student-agent/](student-agent/README.md)：**8** 名学生（五年级–高三）· **2,880** 作答（含 480 超纲测试）· **82.1%** 范围遵守 · **98.3%** 风格符合 · `npm run check` |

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
