<div align="center">

<a href="https://openraiser.github.io/EduGraph/">
  <img src="docs/assets/edugraph-banner.svg" alt="EduGraph — 面向教育 Agent 的开放知识图谱" width="1100" />
</a>

# EduGraph

**面向教育 Agent 的开放知识图谱、交互浏览器与动态学生模拟平台**

[English](README.md) · **简体中文**

任选一个中小学或大学知识点，立刻看清它的前置基础、哪些出版社教材在哪个章节讲它、对应哪些课标与例题，以及一个受真实图谱约束的模拟学生在面对提问时会如何思考与止步。

<p>
  <a href="https://openraiser.github.io/EduGraph/"><img src="https://img.shields.io/badge/图谱浏览器-在线体验-1d1f1b?style=for-the-badge&amp;logo=githubpages&amp;logoColor=dff48e" alt="在线体验 EduGraph 图谱浏览器"></a>
  <a href="https://openraiser.github.io/EduGraph/student-demo.html"><img src="https://img.shields.io/badge/学生模拟器-在线体验-228260?style=for-the-badge" alt="在线体验动态学生模拟器"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/代码许可-Apache_2.0-4d5148?style=for-the-badge" alt="代码许可 Apache 2.0"></a>
  <a href="LICENSE-DATA"><img src="https://img.shields.io/badge/数据许可-CC_BY--SA_4.0-34507d?style=for-the-badge" alt="数据许可 CC BY-SA 4.0"></a>
</p>

[图谱浏览器](https://openraiser.github.io/EduGraph/) · [动态学生模拟器](https://openraiser.github.io/EduGraph/student-demo.html) · [Data Card](DATA_CARD.md) · [JSON Schema](docs/schemas/k12-graph-v0.1.schema.json) · [Student Agent 评测集](student-agent/README.md) · [贡献指南](CONTRIBUTING.md) · [引用信息](CITATION.cff)

</div>

---

## 60 秒快速上手

**环境要求**：Node.js `≥ 20.11` 与 `tar` —— **无需 `npm install`、零外部 npm 依赖、无需 API Key 即可完整体验。**

### 1. 一键在线体验
- 打开 [**知识图谱浏览器**](https://openraiser.github.io/EduGraph/)：浏览全部 18 学科知识图谱（也可直接点开示范知识点 [**小学数学 · 分数**](https://openraiser.github.io/EduGraph/#/concept/mathematics.primary.number-and-algebra.number-and-operations.decimals-and-fractions.fractions)，一眼查看先修/后继图谱、讲解、例题、课标与 20 册多版本教材编排）。
- 打开 [**动态学生模拟器**](https://openraiser.github.io/EduGraph/student-demo.html)：切换或自定义学生画像，查看 18 学科知识掌握图谱与全学科总览，任意提问实时检验超纲边界。

### 2. 一行命令直接查数据（无需构建网页）

**免克隆查询**（查看 `v0.33.0` 小学数学教材册数 → 预期输出：`113`）：

```bash
node --input-type=module -e "const m = await (await fetch('https://openraiser.github.io/EduGraph/data/manifest.json')).json(); console.log(m.counts.textbook_partitions['mathematics/primary'])"
```

**本地 CLI 与编程示例**（自动校验 Git 锁定的 `v0.33.0` 发布包 SHA-256，无需先构建站点）：

```bash
git clone --depth 1 https://github.com/OpenRaiser/EduGraph.git
cd EduGraph

# 零依赖查询 CLI（支持 search / lookup / prereqs / path / resources / gaps / stats）
npm run query -- search 分数 --subject mathematics --stage primary --limit 3
npm run query -- path mathematics.junior.number-and-algebra.numbers-and-expressions.integral-and-fractional-expressions.fractional-expression
npm run query -- resources mathematics.primary.number-and-algebra.number-and-operations.decimals-and-fractions.fractions

# 已通过自动化测试的 Node ESM 与 Python 标准库示例
node examples/query.mjs
python3 examples/query.py data/edugraph-v0.33.0.tar.gz
```

每条 CLI 命令与 `openRelease()` 查询结果均包含 `version`、`schema_version` 与不可变发布包 `archive_sha256`（JS 句柄对象本身提供 `version`、`schemaVersion` 与 `archiveSha256` 属性）。知识点与关系类查询返回稳定 `ConceptKey`、`review_status` 及多跳历史别名/拆分重定向解析；`evidence_type` 标注于各条先修/路径/资源结果项以及 `gaps` 排序响应整体；在 `resources` 中，`review_meta` 见于 `keypoints`/`exercises`/`textbooks`/`source_catalogs`，正交标志 `uncertain` 见于 `textbooks` 与 `source_catalogs`。

### 3. 本地启动网页浏览器

```bash
npm run build && npm run dev
```

浏览器访问 `http://127.0.0.1:4173/EduGraph/`（图谱浏览器）或 `http://127.0.0.1:4173/EduGraph/student-demo.html`（学生模拟器）。修改 `web/` 后重新执行 `npm run build` 即可刷新。

> **学生模拟器可选大模型对话模式**：
> - **本地代理**：复制 `.env.example` 为 `.env`（`npm run dev` 会自动加载，也支持 `node --env-file=.env scripts/serve.mjs`），填入 `OPENAI_BASE_URL`、`OPENAI_API_KEY`、`OPENAI_MODEL`。
> - **浏览器直连**：在学生模拟器面板中填入任意 OpenAI 兼容端点与密钥。**隐私说明**：EduGraph 不保存也不收集你的密钥；浏览器直连模式会由你的浏览器直接将密钥、当前问题及近期对话发往你所填写的模型服务商端点，请仅填写你信任且允许浏览器请求的接口。

---

## 界面预览

### 知识图谱浏览器

暖纸编辑风双栏工作台，支持左进右出 Sugiyama 分层先修依赖图、拖拽平滑绕障、主题层级、讲解、例题、课标与按先修依赖排序的学习路径。

<p align="center">
  <a href="https://openraiser.github.io/EduGraph/"><img src="docs/assets/explorer-preview.png" alt="EduGraph 知识图谱浏览器界面预览" width="1100" /></a>
</p>

### 多版本教材书架与离线公式排版

<table>
  <tr>
    <td width="50%" valign="top">
      <a href="https://openraiser.github.io/EduGraph/#/concept/mathematics.primary.number-and-algebra.number-and-operations.decimals-and-fractions.fractions"><img src="docs/assets/textbook-shelf-preview.png" alt="多出版社教材书架与章节封面预览" /></a>
      <p align="center"><sub><b>教材书架与原书章节标题</b> — 顶部一键切换出版社对比编排，展示已核验的原书章节名与页码、真实书封及几何单元封面。</sub></p>
    </td>
    <td width="50%" valign="top">
      <a href="https://openraiser.github.io/EduGraph/#/concept/mathematics.senior.mathematical-analysis.limits-and-continuity-of-functions.fundamental-exponential-limit"><img src="docs/assets/math-rendering-preview.png" alt="离线 LaTeX 公式渲染与学习路径条预览" /></a>
      <p align="center"><sub><b>离线原生公式排版</b> — 零 CDN 依赖的递归下降 LaTeX 引擎，覆盖分数、根号、极限、矩阵、分段大括号与化学反应条件箭头。</sub></p>
    </td>
  </tr>
</table>

### 学生学科知识图谱与 18 学科总览

<table>
  <tr>
    <td width="50%" valign="top">
      <a href="https://openraiser.github.io/EduGraph/student-demo.html"><img src="docs/assets/student-graph-preview.png" alt="学生单学科交互知识图谱与本题命中高亮" /></a>
      <p align="center"><sub><b>学生学科图谱</b> — 按个人进度实时着色前置已学、当前进度与后继超纲，并高亮本题命中路径，点击节点可直接提问、调进度或教会。</sub></p>
    </td>
    <td width="50%" valign="top">
      <a href="https://openraiser.github.io/EduGraph/student-demo.html"><img src="docs/assets/student-panorama-preview.png" alt="学生 18 学科掌握总览卡片视图" /></a>
      <p align="center"><sub><b>全学科总览</b> — 一屏直观对比全部 18 科的四学段掌握进度（支持自定义跨科偏科学生画像），点击卡片即刻钻取学科图谱。</sub></p>
    </td>
  </tr>
</table>

---

## 推荐在线探索入口

| 入口 | 体验内容 |
|:---|:---|
| [**小学数学 · 分数** →](https://openraiser.github.io/EduGraph/#/concept/mathematics.primary.number-and-algebra.number-and-operations.decimals-and-fractions.fractions) | 查看先修/后继知识图谱、讲解、例题、课标与 20 册多版本教材章节编排。 |
| [**小数与分数的互化** →](https://openraiser.github.io/EduGraph/#/concept/mathematics.primary.number-and-algebra.number-and-operations.decimals-and-fractions.decimal-fraction-conversion) | 探索双向先修关系并打开按先修依赖排序的学习路径。 |
| [**第二重要极限** →](https://openraiser.github.io/EduGraph/#/concept/mathematics.senior.mathematical-analysis.limits-and-continuity-of-functions.fundamental-exponential-limit) | 查看高中微积分前置依赖以及例题与解析中的离线公式排版。 |
| [**曲率（大学高数）** →](https://openraiser.github.io/EduGraph/#/concept/mathematics.university.advanced-mathematics.mean-value-theorems-and-derivative-applications.curvature) | 探索跨学段先修关系与大学高等数学教学大纲。 |
| [**动态学生模拟器** →](https://openraiser.github.io/EduGraph/student-demo.html) | 切换预设或新建自定义学生画像，浏览 18 学科图谱与总览，任意提问判超纲并按需开启大模型对话。 |
| [**公开数据包下载** →](https://openraiser.github.io/EduGraph/#/about) | 下载不可变 `v0.33.0` 完整 JSONL 公开包与锁定 SHA-256（`311543a18c38…`）。 |

---

## 数据规模与覆盖范围（`v0.33.0`）

覆盖 **18 个学科**、**小学 / 初中 / 高中 / 大学 4 个学段**（完整字段溯源、复核状态分布与已知勘误见 [DATA_CARD.md](DATA_CARD.md)，机器可读契约见 [docs/schemas/k12-graph-v0.1.schema.json](docs/schemas/k12-graph-v0.1.schema.json)）：

| 知识与关系 | 数量 | 教学资源 | 数量 |
|:---|---:|:---|---:|
| Concepts · 知识点 | **9,242** | KeyPoints · 讲解要点 | **20,215** |
| Topics · 主题 | **1,717** | Exercises · 习题 | **11,099** |
| PREREQUISITE · 先修关系 | **6,674** | Textbooks · 教材册次 | **1,161** |
| REFINES · 分类层级 | **10,644** | Independent catalog views | **1,217** |
| COVERS · 课程关联 | **13,956** | Catalog chapter nodes | **11,738** |
| TEACHES · 教材关联 | **23,411** | Chapter-to-Concept mappings | **3,198** |

---

## 仓库目录结构

```text
EduGraph/
├── data/                # Git 锁定的不可变公开包（edugraph-v0.33.0.tar.gz + .sha256）与独立目录视角
├── docs/                # 数据来源归属（SOURCES.md）、JSON Schema（schemas/）与 README 预览图
├── examples/            # 已测试的 Node ESM（query.mjs）与 Python 标准库（query.py）查询示例
├── scripts/             # 构建脚本、openRelease 接口、查询 CLI、本地预览、静态检查与发布校验
├── web/                 # 零依赖图谱浏览器、离线 LaTeX 引擎、学生模拟器与纯 JS 核心算法
├── student-agent/       # 可复现的 8 学生离线评测集（2,880 条作答、504 组风格评价与核验脚本）
├── tests/               # 完整自动化测试套件（图谱、Schema、CLI/Python、公式、书封、目录、学生模拟）
├── DATA_CARD.md         # 数据契约、复核状态分布与版本勘误
├── CITATION.cff         # 版本锁定的学术与工程引用文件
└── CONTRIBUTING.md      # 贡献校验命令、数据问题反馈方式与仓库边界规范
```

---

## Student Agent 评测集与质量验证

[student-agent/](student-agent/README.md) 公开了基于哈希锁定的 **8 名模拟学生**（小学五年级至高三，语/数/英 3 科）离线评测集：
- 包含 **2,880 条学科作答**（`2,878` 个去重题面，含 **480 道超纲范围判定题**）与 **504 组风格评价**（`1,512` 条评价项，含 24 组三轮连续对话）。
- 公开基线结果：**17 / 24** 个学生—学科组合落入设定正确率区间，总体范围遵守率 **82.1%**（`394 / 480`），表达风格符合率 **98.3%**（`1,486 / 1,512`）。
- 贡献者校验命令：`npm run check` 一键执行完整构建、规则检查、全部自动化测试与 Student Agent 哈希证据核验。可选浏览器冒烟脚本见 [tests/browser-smoke.cjs](tests/browser-smoke.cjs)（需外部提供 Playwright/Chromium 与 `npm run dev`）。

---

## 许可协议与引用

- **代码许可**：[Apache License 2.0](LICENSE)
- **结构化公开数据许可**：[Creative Commons Attribution-ShareAlike 4.0 International](LICENSE-DATA)
- **来源归属与教材封面声明**：[docs/SOURCES.md](docs/SOURCES.md) · [web/assets/covers/NOTICE.txt](web/assets/covers/NOTICE.txt)
- **引用元数据**：[CITATION.cff](CITATION.cff)
