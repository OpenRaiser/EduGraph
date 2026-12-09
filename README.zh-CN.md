<div align="center">

<a href="https://openraiser.github.io/EduGraph/">
  <img src="docs/assets/edugraph-banner.svg" alt="EduGraph — 面向中国课程体系的开放教育 AI 基础设施" width="1100" />
</a>

# EduGraph

**面向中国课程体系的开放教育 AI 基础设施（三层开放架构 · 默认本地免 Key）**

**L1 知识图谱与新课标** · **L2 原生 MCP 与 5 大教学 Skill** · **L3 教育评测器与动态学生沙盒**

[English](README.md) · **简体中文**

<p>
  <a href="https://openraiser.github.io/EduGraph/"><img src="https://img.shields.io/badge/图谱浏览器-在线体验-1d1f1b?style=for-the-badge&amp;logo=githubpages&amp;logoColor=dff48e" alt="在线体验 EduGraph 图谱浏览器"></a>
  <a href="https://openraiser.github.io/EduGraph/student-demo.html"><img src="https://img.shields.io/badge/学生模拟器-在线体验-228260?style=for-the-badge" alt="在线体验动态学生模拟器"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/代码许可-Apache_2.0-4d5148?style=for-the-badge" alt="代码许可 Apache 2.0"></a>
  <a href="LICENSE-DATA"><img src="https://img.shields.io/badge/数据许可-CC_BY--SA_4.0-34507d?style=for-the-badge" alt="数据许可 CC BY-SA 4.0"></a>
</p>

[三层架构](#三层架构与马上能做什么) · [接入 Claude Code / Codex](#一键接入-claude-code--codexmcp--5-大技能包) · [可视化能看什么](#打开可视化网页你能直接看什么) · [代码调用与评测](#代码调用评测与本地运行) · [Skills 目录](skills/README.md) · [Evaluators 文档](docs/EVALUATORS.md) · [Data Card](DATA_CARD.md)

</div>

---

## 三层架构与马上能做什么？

通用大模型掌握跨学段的知识，回答时往往不区分年级边界，常常把五年级学生当大学生讲。**EduGraph** 把中国义务教育 2022 新课标、高中 2017/2020 课标、高考考纲、大学教学大纲，以及 **18 学科、9,242 个知识点、6,674 条先修关系与 1,161 册多版本教材**组织成三层开放架构——**L1 存放带 SHA-256 校验的课程图谱，L2 向 Agent 暴露确定性图谱查询，L3 依据 L1 审计教学回复**：

| 架构层 | 核心职责 | 交付形态 |
|:---|:---|:---|
| **L1 · Knowledge Graph（图谱与新课标）** | 锁定“学什么、先学什么、中国哪条新课标要求、哪个出版社哪一册第几页讲” | 不可变 `v0.33.0` SHA-256 归档 · [edugraph.mjs](scripts/edugraph.mjs) SDK / CLI · [JSON Schema](docs/schemas/k12-graph-v0.1.schema.json) |
| **L2 · MCP & Agent Skills（接入与教学技能）** | 让 Claude Code / Codex / Cursor 在对话中实时查课标、判超纲、排路径 | 9 工具零依赖 [MCP Server](scripts/mcp.mjs) · [5 个中国教学 Skill](skills/README.md) |
| **L3 · Evaluators & Student Sandbox（评测与沙盒）** | 用确定性图谱与启发式规则审计家教回复（超纲泄露、引用有效性、脚手架提示），并用模拟学生开展压测 | 零依赖 [evaluators/](docs/EVALUATORS.md) · [动态学生模拟器 ↗](https://openraiser.github.io/EduGraph/student-demo.html) · [2,880 条作答基准集](student-agent/README.md) |

> **与 [Learning Commons](https://github.com/learning-commons-org) 的互补定位**：受到 Learning Commons 面向美国课标构建「Knowledge Graph + Agent Skills + Evaluators + MCP」模块化架构的启发，EduGraph 将类似的三层结构落地到**中国课程体系（2022/2017 新课标 + 18 学科小初高大 + 1,161 册人教/北师大/苏教等多版本教材）**；默认**本地离线、免 API Key、零 npm 依赖**（模拟器内可选的大模型对话模式则使用你自己的接口与 Key），并额外提供图谱约束的交互式学生沙盒。我们在 [DATA_CARD.md](DATA_CARD.md) 中如实披露数据的 `draft` / `llm-draft` / `machine_reviewed` / `auto_matched` 复核分布，不做人工教研背书的夸大宣称。课程内容与交互网页为中文，稳定 `ConceptKey`、MCP/JSON Schema、评测器与代码文档均提供英文契约。

### 马上解决 4 个核心教育 AI 痛点

| 你想解决的问题 | EduGraph 帮你直接做到 | 马上使用 |
|:---|:---|:---|
| **1. 检测与约束 AI 家教超纲边界** | 传入学生记录进度和任意一道题，实时判出 `learned / partial / out_of_scope`，并用确定性评测器审计回复中疑似超纲概念/公式泄露与无效引用。 | MCP `edugraph_check_scope` · `edugraph_evaluate_tutor` |
| **2. 按中国新课标 + 多版本教材备课** | 按 2022 义教 / 2017 高中 / 高考 / 大学课标原文反查知识点、跨学段进阶链与人教/北师大/苏教章节页码。 | MCP `edugraph_search_standards` · `edugraph_standard_progression` · `edugraph_resources` |
| **3. 定位卡壳根因 & 分层补课** | 传入学生做错的知识点，反推最可能缺失的上游前置，排出最短补课顺序并生成不降标准的三层脚手架。 | MCP `edugraph_diagnose_gaps` · `edugraph_learning_path` |
| **4. 无需真人学生即可红队压测 AI 老师** | 用受图谱约束的模拟学生（年级、跨科偏科、常见错因、16 型 MBTI）压测你的 AI 家教 Prompt 并按确定性规则评分。 | MCP `edugraph_simulate_student` · [学生模拟器 ↗](https://openraiser.github.io/EduGraph/student-demo.html) |

---

## 一键接入 Claude Code / Codex（MCP + 5 大技能包）

默认本地图谱与 MCP 仅需 Node.js `≥ 20.11` 与 `tar` —— **无需 `npm install`、零外部 npm 依赖、默认无需 API Key**（若本机已安装且可直接启动 `claude` 或 `codex` CLI 会自动注册 MCP，否则输出可直接复制的 JSON/TOML 配置片段；Windows CMD/PowerShell 请优先粘贴 JSON/TOML 配置）：

```bash
git clone --depth 1 https://github.com/OpenRaiser/EduGraph.git

# 安装全部 5 个 Skill，并在检测到 claude / codex CLI 时注册 9 工具 MCP Server
npm --prefix EduGraph run setup:agent -- --all
```

也支持标准 `npx skills add OpenRaiser/EduGraph` 安装技能包，或按需执行 `--claude` / `--codex` / `--claude --skill cn-lesson-planning` / `--project`（合并写入 Claude Code 项目级 `.mcp.json`）/ `--print-config`（纯打印命令与 JSON/TOML 配置）。

### 内置 5 个中国教学场景 Skill（[完整说明 ↗](skills/README.md)）

| Skill | 适用场景 |
|:---|:---|
| `edugraph` | 入口路由与共享 9 个 MCP 工具、稳定 `ConceptKey` 及溯源红线规范 |
| `cn-tutor-boundary-guard` | 单轮 AI 家教防超纲门控 + 回复泄露自动审计 |
| `cn-lesson-planning` | 基于中国 2022/2017 新课标 + 跨出版社教材的教案与大纲设计 |
| `cn-remediation-differentiation` | 错题上游根因诊断 + 最短补课路径 + 不降难度的三层分层支架 |
| `cn-tutor-redteam` | 用模拟学生（偏科 / 错因 / 16 型 MBTI）红队压测家教 Prompt 并出评分表 |

### 接入后，直接这样对 Claude Code / Codex 说

- **红队压测 AI 家教**：*「用 EduGraph 围绕初一数学「一元一次方程」挑 5 道前置、当前、复合与超纲题，模拟一名 `ISTJ` 且移项忘变号的初一学生，跑完我项目里的家教 Prompt 后用 `edugraph_evaluate_tutor` 逐条审计有没有超纲泄露。」*
- **按 2022 新课标做多版本备课**：*「用 EduGraph 检索 2022 义务教育数学新课标里关于「一元一次方程」的条文，拉出它往前和往后的跨学段课标进阶，并整理人教版和北师大版对应章节与 3 道分层习题。」*
- **给卡壳学生排补课与分层脚手架**：*「一个初二学生总在「分式」上出错，用 EduGraph 诊断最可能缺失的前置基础，排一条最短补课路径，并给基础/达标/拓展三层各配一道不超纲的练习。」*

---

## 打开可视化网页，你能直接看什么？

无需安装任何东西，打开浏览器即可交互查看 **4 张核心视图**：

### 1. 知识依赖图与学习路径 · [打开图谱浏览器 ↗](https://openraiser.github.io/EduGraph/)

任选 18 学科 9,242 个知识点中的任意一个：**左边看“学它之前必须先会什么”**，**右边看“学完它通向什么”**；右侧面板直接查看核心讲解、中国课标原文、离线渲染的公式例题与按先修排好的学习路径。

<p align="center">
  <a href="https://openraiser.github.io/EduGraph/"><img src="docs/assets/explorer-preview.png" alt="EduGraph 知识图谱浏览器：先修后继依赖图、详情与学习路径" width="1100" /></a>
</p>

### 2. 多出版社教材书架 & 离线公式例题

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
      <p align="center"><sub><b>看单个学生的学科版图</b><br>绿＝已学过，黑＝当前进度，红＝尚未学到，蓝框＝本题命中；支持自定义年级、偏科、错因与 16 型 MBTI，点任意节点可直接提问、调整当前进度或当场“教会他”。</sub></p>
    </td>
    <td width="50%" valign="top">
      <a href="https://openraiser.github.io/EduGraph/student-demo.html"><img src="docs/assets/student-panorama-preview.png" alt="学生 18 学科全科掌握总览" /></a>
      <p align="center"><sub><b>看 18 学科全科总览</b><br>一屏看清学生在小学→初中→高中→大学 4 个学段、18 个学科的进度分布，点任意卡片直接钻入该学科图谱。</sub></p>
    </td>
  </tr>
</table>

---

## 代码调用、评测与本地运行

```bash
cd EduGraph

# 1) 零依赖图谱 & 课标查询 CLI（自动校验 v0.33.0 SHA-256，无需先构建网页）
npm run query -- standards "一元一次方程" --family 2022-compulsory --subject mathematics --limit 2
npm run query -- scope mathematics.junior.number-and-algebra.equations-and-inequalities.linear-equation-in-one-variable --question "先算有理数加减法，再用勾股定理求斜边"

# 2) 零依赖教育评测器 CLI（完整 API 与规则见 docs/EVALUATORS.md）
npm run eval -- --self-check

# 3) Node ESM 与 Python 标准库示例
node examples/query.mjs
python3 examples/query.py data/edugraph-v0.33.0.tar.gz

# 4) 本地启动图谱浏览器与学生模拟器（http://127.0.0.1:4173/EduGraph/）
npm run build && npm run dev
```

> **学生模拟器可选大模型对话**：复制 `.env.example` 为 `.env` 填入 `OPENAI_BASE_URL` / `OPENAI_API_KEY` / `OPENAI_MODEL`（由你本人保存在本地明文文件中并由 `npm run dev` 自动读取），或在页面中填兼容端点直连；EduGraph 自身不上传也不持久化你的密钥，浏览器直连模式由浏览器直发至你填写的服务商。完整查询返回契约见 [DATA_CARD.md](DATA_CARD.md#programmatic-query-contract)。

---

## 数据规模与覆盖范围（`v0.33.0`）

覆盖 **18 个学科**、**小学 / 初中 / 高中 / 大学 4 个学段**、**5,631 条中国新课标与教学大纲条文**（完整溯源分布与勘误见 [DATA_CARD.md](DATA_CARD.md)，348,692 条全量机检 Schema 见 [k12-graph-v0.1.schema.json](docs/schemas/k12-graph-v0.1.schema.json)）：

| 知识与关系 | 数量 | 教学资源 | 数量 |
|:---|---:|:---|---:|
| Concepts · 知识点 | **9,242** | KeyPoints · 讲解要点 | **20,215** |
| Topics · 主题 | **1,717** | Exercises · 习题 | **11,099** |
| PREREQUISITE · 先修关系 | **6,674** | Textbooks · 教材册次 | **1,161** |
| REFINES · 分类层级 | **10,644** | Independent catalog views | **1,217** |
| COVERS · 课程关联 | **13,956** | Catalog chapter nodes | **11,738** |
| TEACHES · 教材关联 | **23,411** | Chapter-to-Concept mappings | **3,198** |

---

## 评测基准与仓库结构

[student-agent/](student-agent/README.md) 公开了哈希锁定的 **8 名模拟学生**（五年级至高三，语/数/英）离线评测集：**2,880 条作答**（含 480 道超纲边界题）与 **504 组风格评价**（1,512 项），基线范围遵守率 **82.1%**、表达风格符合率 **98.3%**。执行 `npm run check` 一键运行构建、规则与 Skill 检查、全部单元测试、评测器自检及基准核验。

```text
EduGraph/
├── data/                # L1：Git 锁定的不可变 v0.33.0 发布包（.tar.gz + .sha256）与独立目录视角
├── scripts/             # L1/L2：SDK/CLI、9 工具 MCP Server（mcp.mjs）、多技能安装器（setup-agent.mjs）
├── skills/              # L2：5 个即插即用中国教学 Agent Skills（兼容 Claude Code / Codex / npx skills add）
├── evaluators/          # L3：零依赖教学评测器（超纲泄露 / 脚手架 / 课标与概念对齐 / 学生真实感）
├── student-agent/       # L3：可复现的 8 学生离线基准评测集与哈希核验脚本
├── web/                 # L3：零依赖图谱浏览器、离线公式引擎与动态学生模拟器
├── examples/            # Node ESM（query.mjs）与 Python 标准库（query.py）接入示例
├── docs/                # 数据归属（SOURCES.md）、JSON Schema、EVALUATORS.md 与界面预览图
└── tests/               # 完整自动化测试套件（MCP、评测器、新课标、Schema、图谱、公式、学生模拟）
```

---

## 许可协议与引用

- **代码许可**：[Apache License 2.0](LICENSE) · **数据许可**：[CC BY-SA 4.0](LICENSE-DATA) · **贡献指南**：[CONTRIBUTING.md](CONTRIBUTING.md)
- **来源归属与封面声明**：[docs/SOURCES.md](docs/SOURCES.md) · [web/assets/covers/NOTICE.txt](web/assets/covers/NOTICE.txt) · **学术引用**：[CITATION.cff](CITATION.cff)
