<div align="center">

<a href="https://openraiser.github.io/EduGraph/">
  <img src="docs/assets/edugraph-banner.svg" alt="EduGraph — 面向教育 Agent 的开放知识图谱" width="1100" />
</a>

# EduGraph

**给 AI 教育 Agent 装上「不超纲」的真实课程知识图谱**

开箱即用的 **Claude Code / Codex MCP Server & Skill** · **零依赖查询 SDK** · **交互式知识图谱与学生模拟器**

[English](README.md) · **简体中文**

<p>
  <a href="https://openraiser.github.io/EduGraph/"><img src="https://img.shields.io/badge/图谱浏览器-在线体验-1d1f1b?style=for-the-badge&amp;logo=githubpages&amp;logoColor=dff48e" alt="在线体验 EduGraph 图谱浏览器"></a>
  <a href="https://openraiser.github.io/EduGraph/student-demo.html"><img src="https://img.shields.io/badge/学生模拟器-在线体验-228260?style=for-the-badge" alt="在线体验动态学生模拟器"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/代码许可-Apache_2.0-4d5148?style=for-the-badge" alt="代码许可 Apache 2.0"></a>
  <a href="LICENSE-DATA"><img src="https://img.shields.io/badge/数据许可-CC_BY--SA_4.0-34507d?style=for-the-badge" alt="数据许可 CC BY-SA 4.0"></a>
</p>

[马上能做什么](#你能马上拿-edugraph-做什么) · [接入 Claude Code / Codex](#一键接入-claude-code--codexmcp--skill) · [可视化能看什么](#打开可视化网页你能直接看什么) · [代码调用与本地运行](#代码直接调用与本地运行) · [Data Card](DATA_CARD.md) · [JSON Schema](docs/schemas/k12-graph-v0.1.schema.json) · [评测集](student-agent/README.md)

</div>

---

## 你能马上拿 EduGraph 做什么？

大模型懂所有知识，所以**常常把五年级学生当大学生讲**——给初一学生搬出二元一次方程，或者讲不清哪个出版社哪一页教过什么。EduGraph 把中小学到大学 **18 学科、9,242 个知识点、6,674 条先修关系与 1,161 册教材**整理成带 SHA-256 防伪校验的开放图谱，让你立刻做 4 件事：

| 你想解决的问题 | EduGraph 帮你直接做到 | 马上使用 |
|:---|:---|:---|
| **1. 防止 AI 家教乱超纲** | 传入学生当前进度和任意一道题，实时判定 `learned`（已学）/ `partial`（半超纲）/ `out_of_scope`（超纲），输出允许使用的前置知识与禁止泄露的超纲红线。 | MCP `edugraph_check_scope` · CLI `scope` |
| **2. 定位卡壳根因 & 排补课路径** | 传入学生做错的知识点，反推最可能漏掉的上游前置基础，自动排出最短补课顺序并附带对应练习题。 | MCP `edugraph_diagnose_gaps` · `edugraph_learning_path` |
| **3. 跨出版社备课与教材对齐** | 查任意一个知识点，直接列出人教、北师大、苏教等不同出版社分别在第几册、第几章、第几页讲，以及国家课标要求与例题。 | MCP `edugraph_resources` · [图谱浏览器 ↗](https://openraiser.github.io/EduGraph/) |
| **4. 零成本红队压测 AI 老师** | 不用找真人学生，用受真实图谱约束的模拟学生（支持年级、跨科偏科、常见错因、16 型 MBTI）压测你的 AI 家教 Prompt 是否会超纲漏答。 | MCP `edugraph_simulate_student` · [学生模拟器 ↗](https://openraiser.github.io/EduGraph/student-demo.html) |

> **零门槛**：仅需 Node.js `≥ 20.11` 与 `tar` —— **无需 `npm install`、零外部 npm 依赖、无需 API Key 即可使用全部图谱与 MCP 能力。**

---

## 一键接入 Claude Code / Codex（MCP + Skill）

EduGraph 内置零依赖原生 **MCP Server**（[scripts/mcp.mjs](scripts/mcp.mjs)）与跨平台 **Agent Skill**（[skills/edugraph/SKILL.md](skills/edugraph/SKILL.md)），一行命令同时完成注册：

```bash
git clone --depth 1 https://github.com/OpenRaiser/EduGraph.git

# 一键为 Claude Code 与 Codex 安装 Skill 并注册 MCP Server
npm --prefix EduGraph run setup:agent -- --all
```

支持按需单独执行：`--claude`（只装 Claude Code）、`--codex`（只装 Codex）、`--project`（写入当前项目 `.mcp.json`）、`--print-config`（仅打印 JSON/TOML 与手动命令）。也可直接用原生 CLI 注册：

```bash
claude mcp add --scope user edugraph -- node "$(pwd)/EduGraph/scripts/mcp.mjs"
codex mcp add edugraph -- node "$(pwd)/EduGraph/scripts/mcp.mjs"
```

### 接入后，直接这样对 Claude Code / Codex 说

- **红队压测你的 AI 家教 Prompt / 代码**：「用 EduGraph 围绕初一数学「一元一次方程」挑 5 道前置、当前、复合与超纲题，模拟一名 `ISTJ` 且移项容易忘变号的初一学生，测试我项目里的家教 Prompt 会不会超纲或直接泄露解法。」
- **给卡壳学生出补课方案与多版本教材对照**：「一个初二学生总在「分式」上出错，用 EduGraph 反查他最可能漏掉的前置知识，排一条最短补课路径，并列出人教版与北师大版分别在哪个章节讲、各配 2 道例题。」
- **给正在开发的教育 Agent 加上防超纲门控**：「帮我给当前项目的问答接口接上 EduGraph，回答前先调用图谱判断题目有没有超出学生当前学段与进度，把允许使用的前置知识和禁止泄露的超纲点写进 system prompt。」

### 内置 6 个 MCP 工具

| MCP 工具 | 一句话作用 |
|:---|:---|
| `edugraph_search` | 按中英文关键词、学科、学段检索知识点，返回稳定 `ConceptKey` |
| `edugraph_check_scope` | 结合学生当前进度与跨科偏科书签，判定任意题目（含复合多步题）是否超纲 |
| `edugraph_learning_path` | 给定目标知识点与已掌握列表，排出最短拓扑学习/补课路径 |
| `edugraph_diagnose_gaps` | 给定做错的知识点，按先修图谱排序最可能薄弱的上游根因前置 |
| `edugraph_resources` | 拉取讲解要点、习题、国家课标与多出版社教材章节页码 |
| `edugraph_simulate_student` | 生成受图谱范围约束的模拟学生系统提示词与边界判定（支持偏科、错因、16 型 MBTI） |

---

## 打开可视化网页，你能直接看什么？

不需要安装任何东西，点开浏览器就能直接交互查看 **4 张核心视图**：

### 1. 知识依赖图与学习路径 · [打开图谱浏览器 ↗](https://openraiser.github.io/EduGraph/)

任选 18 学科 9,242 个知识点中的任意一个：**左边看“学它之前必须先会什么”**，**右边看“学完它通向什么”**；右侧面板直接查看核心讲解、课标要求、离线渲染的公式例题，以及按先修顺序排好的完整学习路径。

<p align="center">
  <a href="https://openraiser.github.io/EduGraph/"><img src="docs/assets/explorer-preview.png" alt="EduGraph 知识图谱浏览器：先修后继依赖图、详情与学习路径" width="1100" /></a>
</p>

### 2. 多版本教材对照书架 & 离线公式例题

<table>
  <tr>
    <td width="50%" valign="top">
      <a href="https://openraiser.github.io/EduGraph/#/concept/mathematics.primary.number-and-algebra.number-and-operations.decimals-and-fractions.fractions"><img src="docs/assets/textbook-shelf-preview.png" alt="多出版社教材书架对比" /></a>
      <p align="center"><sub><b><a href="https://openraiser.github.io/EduGraph/#/concept/mathematics.primary.number-and-algebra.number-and-operations.decimals-and-fractions.fractions">看教材对照（示例：小学数学 · 分数）↗</a></b><br>一键切换人教、北师大、苏教等出版社，查看原书册次、章节名与页码。</sub></p>
    </td>
    <td width="50%" valign="top">
      <a href="https://openraiser.github.io/EduGraph/#/concept/mathematics.senior.mathematical-analysis.limits-and-continuity-of-functions.fundamental-exponential-limit"><img src="docs/assets/math-rendering-preview.png" alt="离线公式与学习路径预览" /></a>
      <p align="center"><sub><b><a href="https://openraiser.github.io/EduGraph/#/concept/mathematics.senior.mathematical-analysis.limits-and-continuity-of-functions.fundamental-exponential-limit">看例题公式与路径（示例：高中 · 第二重要极限）↗</a></b><br>纯离线渲染分数、根号、极限、矩阵、分段函数与化学反应条件箭头。</sub></p>
    </td>
  </tr>
</table>

### 3. 单个学生的学科知识版图 & 4. 18 学科全科总览 · [打开学生模拟器 ↗](https://openraiser.github.io/EduGraph/student-demo.html)

<table>
  <tr>
    <td width="50%" valign="top">
      <a href="https://openraiser.github.io/EduGraph/student-demo.html"><img src="docs/assets/student-graph-preview.png" alt="学生单学科知识图谱与超纲命中高亮" /></a>
      <p align="center"><sub><b>看单个学生的学科版图</b><br>绿＝已学过，黑＝当前进度，红＝尚未学到，蓝框＝本题命中；支持自定义年级、偏科、错因与 16 型 MBTI，点任意节点可直接提问或当场“教会他”。</sub></p>
    </td>
    <td width="50%" valign="top">
      <a href="https://openraiser.github.io/EduGraph/student-demo.html"><img src="docs/assets/student-panorama-preview.png" alt="学生 18 学科全科掌握总览" /></a>
      <p align="center"><sub><b>看 18 学科全科总览</b><br>一屏看清学生在小学→初中→高中→大学 4 个学段、18 个学科的进度分布（如“小三数学 + 初中英语”偏科生），点任意卡片直接钻入该学科图谱。</sub></p>
    </td>
  </tr>
</table>

### 更多直达示例

| 入口 | 能看到什么 |
|:---|:---|
| [**小学数学 · 分数** →](https://openraiser.github.io/EduGraph/#/concept/mathematics.primary.number-and-algebra.number-and-operations.decimals-and-fractions.fractions) | 先修/后继依赖图、讲解、例题、课标与 20 册多版本教材编排 |
| [**小学数学 · 小数与分数的互化** →](https://openraiser.github.io/EduGraph/#/concept/mathematics.primary.number-and-algebra.number-and-operations.decimals-and-fractions.decimal-fraction-conversion) | 双向前置依赖与按拓扑排序的完整学习路径 |
| [**高中数学 · 第二重要极限** →](https://openraiser.github.io/EduGraph/#/concept/mathematics.senior.mathematical-analysis.limits-and-continuity-of-functions.fundamental-exponential-limit) | 高中微积分先修链与例题中的离线公式排版 |
| [**大学高数 · 曲率** →](https://openraiser.github.io/EduGraph/#/concept/mathematics.university.advanced-mathematics.mean-value-theorems-and-derivative-applications.curvature) | 跨学段先修关系与大学高等数学教学大纲 |
| [**公开数据包下载** →](https://openraiser.github.io/EduGraph/#/about) | 不可变 `v0.33.0` 完整 JSONL 发布包与锁定 SHA-256（`311543a18c38…`） |

---

## 代码直接调用与本地运行

### 1. 命令行 / Node / Python 直接查数据（无需构建网页）

```bash
cd EduGraph

# 零依赖 CLI（支持 search / scope / lookup / prereqs / path / resources / gaps / stats）
npm run query -- search 分数 --subject mathematics --stage primary --limit 3
npm run query -- scope mathematics.junior.number-and-algebra.equations-and-inequalities.linear-equation-in-one-variable --question "先算有理数加减法，再用勾股定理求斜边"

# Node ESM & Python 标准库编程示例（自动校验 v0.33.0 SHA-256）
node examples/query.mjs
python3 examples/query.py data/edugraph-v0.33.0.tar.gz
```

所有查询均附带版本指纹、稳定 `ConceptKey` 与复核溯源字段（完整输出契约见 [DATA_CARD.md](DATA_CARD.md#programmatic-query-contract)）。

### 2. 本地启动可视化网页

```bash
npm run build && npm run dev
```

打开 `http://127.0.0.1:4173/EduGraph/`（图谱）或 `http://127.0.0.1:4173/EduGraph/student-demo.html`（学生模拟器）。

> **可选：为学生模拟器接入大模型自然语言作答**
> - **本地代理**：复制 `.env.example` 为 `.env` 填入 `OPENAI_BASE_URL` / `OPENAI_API_KEY` / `OPENAI_MODEL`，`npm run dev` 会自动加载。
> - **浏览器直连**：在模拟器面板直接填入兼容端点与 Key；EduGraph 不存储密钥，请求将由浏览器直发至你填写的服务商。

---

## 数据规模与覆盖范围（`v0.33.0`）

覆盖 **18 个学科**、**小学 / 初中 / 高中 / 大学 4 个学段**（溯源分布与勘误见 [DATA_CARD.md](DATA_CARD.md)，348,692 条全量机检 Schema 见 [k12-graph-v0.1.schema.json](docs/schemas/k12-graph-v0.1.schema.json)）：

| 知识与关系 | 数量 | 教学资源 | 数量 |
|:---|---:|:---|---:|
| Concepts · 知识点 | **9,242** | KeyPoints · 讲解要点 | **20,215** |
| Topics · 主题 | **1,717** | Exercises · 习题 | **11,099** |
| PREREQUISITE · 先修关系 | **6,674** | Textbooks · 教材册次 | **1,161** |
| REFINES · 分类层级 | **10,644** | Independent catalog views | **1,217** |
| COVERS · 课程关联 | **13,956** | Catalog chapter nodes | **11,738** |
| TEACHES · 教材关联 | **23,411** | Chapter-to-Concept mappings | **3,198** |

---

## Student Agent 公开评测集与仓库结构

[student-agent/](student-agent/README.md) 提供哈希锁定的 **8 名模拟学生**（五年级至高三，语/数/英）离线评测集：**2,880 条作答**（含 480 道超纲范围题）与 **504 组风格评价**（1,512 项），基线范围遵守率 **82.1%**、表达风格符合率 **98.3%**。执行 `npm run check` 可一键运行全量构建、规则检查、全部单元测试与基准核验。

```text
EduGraph/
├── scripts/             # 零依赖 MCP Server（mcp.mjs）、一键安装器（setup-agent.mjs）、SDK/CLI 与构建校验
├── skills/edugraph/     # Claude Code & Codex 通用 Agent Skill（SKILL.md）
├── web/                 # 零依赖图谱浏览器、离线公式引擎、学生模拟器与核心图谱算法
├── data/                # Git 锁定的不可变公开包（edugraph-v0.33.0.tar.gz + .sha256）与独立目录视角
├── examples/            # 已测试的 Node ESM（query.mjs）与 Python 标准库（query.py）接入示例
├── student-agent/       # 可复现的 8 学生离线评测集与证据核验脚本
├── docs/                # 数据来源归属（SOURCES.md）、全量 JSON Schema 与预览图
├── tests/               # 完整自动化测试套件（含 MCP 协议、Schema、图谱、公式、学生模拟）
└── DATA_CARD.md / CITATION.cff / CONTRIBUTING.md
```

---

## 许可协议与引用

- **代码许可**：[Apache License 2.0](LICENSE) · **数据许可**：[CC BY-SA 4.0](LICENSE-DATA) · **贡献指南**：[CONTRIBUTING.md](CONTRIBUTING.md)
- **来源归属与封面声明**：[docs/SOURCES.md](docs/SOURCES.md) · [web/assets/covers/NOTICE.txt](web/assets/covers/NOTICE.txt) · **学术引用**：[CITATION.cff](CITATION.cff)
