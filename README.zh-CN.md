<div align="center">

<a href="https://openraiser.github.io/EduGraph/">
  <img src="docs/assets/edugraph-banner-zh.svg" alt="EduGraph v0.34.0 — 面向中国课程体系的开源教育 AI 基础设施" width="1100" />
</a>

# EduGraph

面向中国小初高大课程体系的开源知识图谱、全学科交互浏览器、动态学生模拟器、MCP Server、Agent Skills 与教学评测工具。本地离线运行，零外部 npm 依赖。

[English](README.md) · **简体中文**

<p>
  <a href="https://openraiser.github.io/EduGraph/"><img src="https://img.shields.io/badge/学科知识浏览器-在线体验-1d1f1b?style=for-the-badge&amp;logo=githubpages&amp;logoColor=dff48e" alt="在线体验 EduGraph 学科知识浏览器"></a>
  <a href="https://openraiser.github.io/EduGraph/student-demo.html"><img src="https://img.shields.io/badge/动态学生模拟器-在线体验-228260?style=for-the-badge" alt="在线体验动态学生模拟器"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/代码许可-Apache_2.0-4d5148?style=for-the-badge" alt="代码许可 Apache 2.0"></a>
  <a href="LICENSE-DATA"><img src="https://img.shields.io/badge/数据许可-CC_BY--SA_4.0-34507d?style=for-the-badge" alt="数据许可 CC BY-SA 4.0"></a>
</p>

[学科浏览器与学生模拟器](#在线交互体验) · [核心能力](#能做什么) · [接入 Claude Code / Codex](#接入-claude-code--codex) · [CLI 与评测](#代码调用评测与本地运行) · [数据规模](#数据规模与覆盖范围v0340) · [致谢](#致谢)

</div>

---

## 在线交互体验

无需安装任何软件，打开浏览器即可直接体验：

### 1. 学科知识图谱浏览器（统一全层级图谱工作台）· [打开图谱浏览器 ↗](https://openraiser.github.io/EduGraph/)

全视口统一工作台：**常驻左侧真实层级大纲树**（`全部 18 学科 › 5 大学科群 › 18 学科 › 4 学段 › 一级主题 › 二级子主题 › 知识点`）+ **顶部全局缩放与检索栏**全程双向联动——默认以 **5 大矿物色系嵌套树图** 一屏呈现课程包含结构（可一键切换 **跨学段先修脉络**），逐层下钻到 **一级主题 ⊃ 二级子主题 ⊃ 核心知识点**、**多版本实拍封面教材书架（2,067 册 / 1,279 张实拍封面）**，以及 **单知识点先修 DAG、多出版社章节对照、课标原文与零 CDN 离线公式例题**。

<p align="center">
  <a href="https://openraiser.github.io/EduGraph/"><img src="docs/assets/explorer-overview-preview.png" alt="EduGraph 统一全层级知识全景：左侧常驻层级树与右侧 5 大学科群矿物色系嵌套树图" width="1100" /></a>
</p>

<table>
  <tr>
    <td width="50%" valign="top">
      <a href="https://openraiser.github.io/EduGraph/#/subject/mathematics/junior"><img src="docs/assets/subject-map-preview.png" alt="学段一级主题嵌套二级子主题与核心知识点胶囊" /></a>
      <p align="center"><sub><b><a href="https://openraiser.github.io/EduGraph/#/subject/mathematics/junior">学段层级嵌套图（示例：初中数学）↗</a></b><br>左侧树同步展开各级主题，主画布以「一级主题 ⊃ 二级子主题 ⊃ 核心知识点」嵌套呈现，右上角一键切换至多版本教材书架。</sub></p>
    </td>
    <td width="50%" valign="top">
      <a href="https://openraiser.github.io/EduGraph/#/subject/mathematics/junior"><img src="docs/assets/textbooks-gallery-preview.png" alt="多出版社实拍封面教材书架：人教、北师大、京版、冀教、湘教、沪科等多版本" /></a>
      <p align="center"><sub><b><a href="https://openraiser.github.io/EduGraph/#/subject/mathematics/junior">多版本实拍封面教材书架（2,067 册 · 1,279 张实拍封面）↗</a></b><br>同屏浏览人教、北师大、京版、冀教、湘教、苏科、沪科等版本并展开真实 PDF 目录，亦可在单知识点下<a href="https://openraiser.github.io/EduGraph/#/concept/physics.senior.electricity.electromagnetic-induction.faradays-law-of-electromagnetic-induction">对比各版章节编排 ↗</a>。</sub></p>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <a href="https://openraiser.github.io/EduGraph/#/concept/mathematics.junior.number-and-algebra.equations-and-inequalities.linear-equation-in-one-variable"><img src="docs/assets/explorer-preview.png" alt="同一层级外壳内的单知识点先修后继依赖图与详情" /></a>
      <p align="center"><sub><b><a href="https://openraiser.github.io/EduGraph/#/concept/mathematics.junior.number-and-algebra.equations-and-inequalities.linear-equation-in-one-variable">知识点先修依赖图（示例：一元一次方程）↗</a></b><br>左侧活跃路径线精准定位当前节点，极简画布联动展示前置、后继、讲解、课标与<a href="https://openraiser.github.io/EduGraph/#/concept/mathematics.senior.mathematical-analysis.limits-and-continuity-of-functions.fundamental-exponential-limit">离线公式例题 ↗</a>。</sub></p>
    </td>
    <td width="50%" valign="top">
      <a href="https://openraiser.github.io/EduGraph/"><img src="docs/assets/constellation-preview.png" alt="18 学科 × 小初高大 4 学段跨学段先修脉络矩阵" /></a>
      <p align="center"><sub><b><a href="https://openraiser.github.io/EduGraph/">跨学段先修脉络（一键切换）↗</a></b><br>按 5 大学科群展示小学 → 初中 → 高中 → 大学 4 学段知识点规模与真实跨学段/跨学科先修连线，悬停高亮单学科成长轨迹。</sub></p>
    </td>
  </tr>
</table>

### 2. 动态学生模拟器与 18 学科掌握全景 · [打开学生模拟器 ↗](https://openraiser.github.io/EduGraph/student-demo.html)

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

## 能做什么

通用大模型不区分学段进度，讲题时经常把五年级当高中生教。EduGraph 将中国 2022 义教课标、2017/2020 高中课标、高考考纲、大学大纲，以及 **9,242** 个知识点、**6,674** 条先修关系、**1,161** 册规范教材与 **2,067** 册 ChinaTextbook 全量教材目录打包为带 SHA-256 校验的本地数据集，并通过 9 工具 MCP、5 个 Agent Skills 和确定性评测器直接接入编程 Agent。

| 能力 | 说明 | 入口 |
|:---|:---|:---|
| **全层级可视化知识图谱** | 左侧真实层级树联动 5 大学科群嵌套树图、跨学段先修星图、知识点先修 DAG、1,279 张实拍教材封面与零 CDN 离线公式 | [在线图谱浏览器 ↗](https://openraiser.github.io/EduGraph/) · `npm run dev` |
| **中国课标与教材查询** | 检索 5,631 条官方课标/考纲，追踪跨学段前置与后继进阶链，定位人教/北师大/苏教/沪科等章节页码 | MCP `edugraph_search_standards` · `edugraph_standard_progression` · `edugraph_resources` |
| **防超纲门控与回复审计** | 按学生进度判定题目属于 `learned / partial / out_of_scope`，检查家教回复是否泄露未学概念/公式或编造 ID | MCP `edugraph_check_scope` · `edugraph_evaluate_tutor` · `npm run eval` |
| **缺口诊断与最短补课路径** | 根据错题反推最可能缺失的上游前置知识点，按先修拓扑排出补课顺序 | MCP `edugraph_diagnose_gaps` · `edugraph_learning_path` |
| **动态模拟学生压测** | 构造受图谱约束的模拟学生（偏科进度、常见错因、16 型 MBTI），离线红队测试 AI 家教 Prompt | MCP `edugraph_simulate_student` · [学生模拟器 ↗](https://openraiser.github.io/EduGraph/student-demo.html) |

> 课标条文与交互网页为中文，`ConceptKey`、MCP/JSON Schema 与 CLI/Python 接口均提供英文契约。数据的复核状态分布（`draft` / `llm-draft` / `machine_reviewed` / `auto_matched`）在 [DATA_CARD.md](DATA_CARD.md) 中如实公开。

---

## 接入 Claude Code / Codex

仅需 Node.js `≥ 20.11` 与 `tar`，无需 `npm install`，默认离线运行、免 API Key：

```bash
git clone --depth 1 https://github.com/OpenRaiser/EduGraph.git

# 安装 5 个 Skill 并在本机有 claude / codex CLI 时自动注册 9 工具 MCP（否则输出可直接粘贴的 JSON/TOML）
npm --prefix EduGraph run setup:agent -- --all
```

也支持 `npx skills add OpenRaiser/EduGraph`，或按需传 `--claude` / `--codex` / `--claude --skill cn-lesson-planning` / `--project`（合并写入 `.mcp.json`）/ `--print-config`（输出可直接复制的命令和 JSON/TOML 片段；Windows CMD/PowerShell 请优先粘贴 JSON/TOML）。

### 内置 5 个教学 Skill（[完整说明 ↗](skills/README.md)）

| Skill | 作用 |
|:---|:---|
| `edugraph` | 入口路由与 9 个 MCP 工具、`ConceptKey` 及溯源规则 |
| `cn-tutor-boundary-guard` | 单轮防超纲门控与家教回复泄露审计 |
| `cn-lesson-planning` | 基于 2022/2017 新课标与多版本教材的备课与大纲设计 |
| `cn-remediation-differentiation` | 上游缺口诊断、最短补课路径与不降标准的三层脚手架 |
| `cn-tutor-redteam` | 基于模拟学生（偏科 / 错因 / MBTI）的家教红队测试与评分 |

### 接入后可直接这样问

- **压测家教 Prompt**：*「用 EduGraph 围绕初一数学「一元一次方程」挑 5 道前置、当前、复合与超纲题，模拟一名 `ISTJ` 且移项忘变号的初一学生，跑完我项目里的家教 Prompt 后用 `edugraph_evaluate_tutor` 逐条审计有没有超纲泄露。」*
- **按 2022 课标备课**：*「用 EduGraph 检索 2022 义务教育数学课标里关于「一元一次方程」的条文，拉出前后跨学段进阶链，并整理人教版和北师大版对应章节与 3 道分层习题。」*
- **诊断缺口与分层补课**：*「一个初二学生总在「分式」上出错，用 EduGraph 诊断最可能缺失的前置基础，排一条最短补课路径，并给基础/达标/拓展三层各配一道不超纲练习。」*

---

## 代码调用、评测与本地运行

```bash
cd EduGraph

# 1) 零依赖图谱 & 课标查询 CLI（自动校验 v0.34.0 SHA-256，无需先构建网页）
npm run query -- standards "一元一次方程" --family 2022-compulsory --subject mathematics --limit 2
npm run query -- scope mathematics.junior.number-and-algebra.equations-and-inequalities.linear-equation-in-one-variable --question "先算有理数加减法，再用勾股定理求斜边"

# 2) 零依赖教育评测器 CLI（完整 API 与规则见 docs/EVALUATORS.md）
npm run eval -- --self-check

# 3) Node ESM 与 Python 标准库示例
node examples/query.mjs
python3 examples/query.py data/edugraph-v0.34.0.tar.gz

# 4) 本地启动图谱浏览器与学生模拟器（http://127.0.0.1:4173/EduGraph/）
npm run build && npm run dev
```

> **学生模拟器可选大模型对话**：复制 `.env.example` 为 `.env` 填入 `OPENAI_BASE_URL` / `OPENAI_API_KEY` / `OPENAI_MODEL`（由你本人保存在本地明文文件中并由 `npm run dev` 自动读取），或在页面中填兼容端点直连；EduGraph 自身不上传也不持久化你的密钥，浏览器直连模式由浏览器直发至你填写的服务商。完整查询返回契约见 [DATA_CARD.md](DATA_CARD.md#programmatic-query-contract)。

---

## 数据规模与覆盖范围（`v0.34.0`）

覆盖 **18 个学科**、**小学 / 初中 / 高中 / 大学 4 个学段**、**5,631 条中国新课标与教学大纲条文**，并实现 `TapXWorld/ChinaTextbook@e2b3f622` 全部 **2,067 / 2,067（100%）** 教材卷册覆盖与 **1,279 张**实拍封面预览（完整溯源分布见 [DATA_CARD.md](DATA_CARD.md)，全量机检 Schema 见 [k12-graph-v0.1.schema.json](docs/schemas/k12-graph-v0.1.schema.json)）：

| 知识与关系 | 数量 | 教学资源 | 数量 |
|:---|---:|:---|---:|
| Concepts · 知识点 | **9,242** | KeyPoints · 讲解要点 | **20,215** |
| Topics · 主题 | **1,717** | Exercises · 习题 | **11,099** |
| PREREQUISITE · 先修关系 | **6,674** | Textbooks · 教材册次 | **1,161** |
| REFINES · 分类层级 | **10,644** | Independent catalog views（1,405 册已析目录） | **2,067** |
| COVERS · 课程关联 | **13,956** | Catalog chapter nodes | **18,515** |
| TEACHES · 教材关联 | **23,411** | Chapter-to-Concept mappings | **5,750** |

---

## 评测基准与仓库结构

[student-agent/](student-agent/README.md) 公开了哈希锁定的 **8 名模拟学生**（五年级至高三，语/数/英）离线评测集：**2,880 条作答**（含 480 道超纲边界题）与 **504 组风格评价**（1,512 项），基线范围遵守率 **82.1%**、表达风格符合率 **98.3%**。执行 `npm run check` 一键运行构建、规则与 Skill 检查、全部单元测试、评测器自检及基准核验。

```text
EduGraph/
├── data/                # Git 锁定的 v0.34.0 发布包（.tar.gz + .sha256）与独立教材目录视角
├── scripts/             # SDK/CLI（edugraph.mjs、query.mjs）、9 工具 MCP Server（mcp.mjs）、安装器（setup-agent.mjs）
├── skills/              # 5 个中国教学场景 Agent Skills（兼容 Claude Code / Codex / npx skills add）
├── evaluators/          # 零依赖教学评测器（超纲泄露 / 脚手架 / 课标与概念对齐 / 学生真实感）
├── student-agent/       # 8 学生离线基准评测集与哈希核验脚本
├── web/                 # 零依赖统一全层级图谱工作台（嵌套树图/跨学段星图/DAG）、1,279 张封面、离线公式与学生模拟器
├── examples/            # Node ESM（query.mjs）与 Python 标准库（query.py）示例
├── docs/                # 来源归属（SOURCES.md）、JSON Schema、EVALUATORS.md 与截图
└── tests/               # 单元测试套件（MCP、评测器、新课标、Schema、图谱、公式、学生模拟）
```

---

## 致谢

- **[TapXWorld/ChinaTextbook](https://github.com/TapXWorld/ChinaTextbook)** — 开源中国教材整理项目，为 EduGraph 覆盖全部 18 个学科与小初高大四学段的 **2,067 / 2,067（100%）** 独立教材目录视角（`data/source-views-v0.34.0`，锁定至提交 `e2b3f622`；其中 1,405 册已提取结构化目录，含 18,515 条章节、5,750 条 `TEACHES` 映射与 1,279 张实拍封面预览）提供了开源教材来源基础。
- **[Learning Commons](https://github.com/learning-commons-org)** — 为开源教育 AI 基础设施提供了「知识图谱 + Agent Skills + MCP + Evaluators」模块化架构参考。
- **官方课标与高校大纲来源** — 教育部 2022 义教 / 2017–2020 高中课程标准及公开高校教学大纲，完整出处见 [docs/SOURCES.md](docs/SOURCES.md)。

## 许可协议与引用

- **代码许可**：[Apache License 2.0](LICENSE) · **数据许可**：[CC BY-SA 4.0](LICENSE-DATA) · **贡献指南**：[CONTRIBUTING.md](CONTRIBUTING.md)
- **来源归属与封面声明**：[docs/SOURCES.md](docs/SOURCES.md) · [web/assets/covers/NOTICE.txt](web/assets/covers/NOTICE.txt) · **学术引用**：[CITATION.cff](CITATION.cff)
