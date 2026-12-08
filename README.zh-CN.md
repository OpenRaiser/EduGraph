<div align="center">

<a href="https://openraiser.github.io/EduGraph/">
  <img src="docs/assets/edugraph-banner.svg" alt="EduGraph — 面向教育 Agent 的开放知识图谱" width="1100" />
</a>

# EduGraph

**面向教育 Agent 的开放知识图谱、交互浏览器与动态学生模拟平台**

[English](README.md) · **简体中文**

以稳定持久的 `Concept` 标识，将课程标准、先修依赖图、多版本教材目录、知识讲解与习题连接在同一张开放图谱中，并提供零依赖静态图谱浏览器、多学科学生知识图谱可视化与可复现的 Student Agent 评测集。

<p>
  <a href="https://openraiser.github.io/EduGraph/"><img src="https://img.shields.io/badge/图谱浏览器-在线体验-1d1f1b?style=for-the-badge&amp;logo=githubpages&amp;logoColor=dff48e" alt="在线体验 EduGraph 图谱浏览器"></a>
  <a href="https://openraiser.github.io/EduGraph/student-demo.html"><img src="https://img.shields.io/badge/学生模拟器-在线体验-228260?style=for-the-badge" alt="在线体验动态学生模拟器"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/代码许可-Apache_2.0-4d5148?style=for-the-badge" alt="代码许可 Apache 2.0"></a>
  <a href="LICENSE-DATA"><img src="https://img.shields.io/badge/数据许可-CC_BY--SA_4.0-34507d?style=for-the-badge" alt="数据许可 CC BY-SA 4.0"></a>
</p>

[图谱浏览器](https://openraiser.github.io/EduGraph/) · [动态学生模拟器](https://openraiser.github.io/EduGraph/student-demo.html) · [Student Agent 评测集](student-agent/README.md) · [Data Card](DATA_CARD.md) · [来源与归属](docs/SOURCES.md)

</div>

---

## 核心特性

- **跨学段课程知识图谱**：覆盖 **18 个学科**、**小学 / 初中 / 高中 / 大学 4 个学段**，收录 `9,242` 个知识点、`1,717` 个主题、`6,674` 条先修依赖与 `13,956` 条课标/教学大纲关联。
- **多出版社教材书架与章节封面**：关联 `1,161` 册教材与 `1,217` 份独立目录视角，支持按出版社一键跳转对比编排顺序，同时结合真实教材封面预览与确定性几何单元封面。
- **离线原生 LaTeX 公式渲染**：内置零外部依赖的递归下降公式排版引擎，完整支持定界符与裸写 LaTeX（分数、组合数、根号、极限、矩阵/行列式/增广矩阵、分段大括号、化学反应条件箭头与上下标），断网或无 CDN 环境下依然清晰渲染。
- **交互式学生模拟与全学科图谱可视化**：
  - 为每个模拟学生实时绘制 **18 个学科的知识掌握图谱**（黑曜石当前进度、翠绿前置已学、砖红后继超纲、靛蓝本题命中高亮）与 **全学科四学段总览卡片**；
  - 支持任意提问实时判定已学/部分学过/超纲、点击图上节点直接提问/设进度/教会，支持 **自定义新建/编辑学生画像**（内置 3 套参考示例模板与跨科偏科进度配置）；
  - 可选接入本地或浏览器端个人 OpenAI 兼容大模型 API，让模拟学生严格按图谱认知边界当场用自然语言作答。
- **零外部 npm 依赖**：纯 Node.js（`≥ 20.11`）与原生浏览器 ES Module 构建，一键产出带 SHA-256 校验的静态站点数据包。

---

## 界面预览

### 知识图谱浏览器

双栏暖纸编辑排版，支持左进右出先修依赖有向图、主题归属层级、讲解、例题、课标与按先修依赖排列的学习路径。

<p align="center">
  <a href="https://openraiser.github.io/EduGraph/"><img src="docs/assets/explorer-preview.png" alt="EduGraph 知识图谱浏览器界面预览" width="1100" /></a>
</p>

### 多版本教材编排与离线公式排版

<table>
  <tr>
    <td width="50%" valign="top">
      <a href="https://openraiser.github.io/EduGraph/#/concept/mathematics.primary.number-and-algebra.number-and-operations.decimals-and-fractions.fractions"><img src="docs/assets/textbook-shelf-preview.png" alt="多出版社教材书架与章节封面预览" /></a>
      <p align="center"><sub><b>教材书架与章节封面</b> — 顶部一键切换出版社对比编排，搭配真实书封与单元几何封面。</sub></p>
    </td>
    <td width="50%" valign="top">
      <a href="https://openraiser.github.io/EduGraph/#/concept/mathematics.senior.mathematical-analysis.limits-and-continuity-of-functions.fundamental-exponential-limit"><img src="docs/assets/math-rendering-preview.png" alt="离线 LaTeX 公式渲染与学习路径条预览" /></a>
      <p align="center"><sub><b>离线公式渲染与学习路径</b> — 支持分数、极限、矩阵、大括号与化学条件箭头，零 CDN 依赖。</sub></p>
    </td>
  </tr>
</table>

### 学生学科知识图谱与 18 学科总览

<table>
  <tr>
    <td width="50%" valign="top">
      <a href="https://openraiser.github.io/EduGraph/student-demo.html"><img src="docs/assets/student-graph-preview.png" alt="学生单学科交互知识图谱与本题命中高亮" /></a>
      <p align="center"><sub><b>学生学科图谱</b> — 按个人进度实时着色前置已学与后继超纲，并标注本题命中路径，点击节点可直接交互。</sub></p>
    </td>
    <td width="50%" valign="top">
      <a href="https://openraiser.github.io/EduGraph/student-demo.html"><img src="docs/assets/student-panorama-preview.png" alt="学生 18 学科掌握总览卡片视图" /></a>
      <p align="center"><sub><b>全学科总览</b> — 一屏直观对比全部 18 个学科的四学段进度（如小学数学 + 初中英语跨科偏科），点击卡片即刻钻取图谱。</sub></p>
    </td>
  </tr>
</table>

---

## 在线体验入口

| 入口 | 体验内容 |
|:---|:---|
| [**分数** →](https://openraiser.github.io/EduGraph/#/concept/mathematics.primary.number-and-algebra.number-and-operations.decimals-and-fractions.fractions) | 查看先修/后继知识图谱、讲解、例题、课标与 20 册多版本教材章节编排。 |
| [**小数与分数的互化** →](https://openraiser.github.io/EduGraph/#/concept/mathematics.primary.number-and-algebra.number-and-operations.decimals-and-fractions.decimal-fraction-conversion) | 探索双向先修关系并打开按依赖排序的学习路径。 |
| [**第二重要极限** →](https://openraiser.github.io/EduGraph/#/concept/mathematics.senior.mathematical-analysis.limits-and-continuity-of-functions.fundamental-exponential-limit) | 查看高中微积分前置依赖以及例题与解析中的离线公式排版。 |
| [**曲率（大学高数）** →](https://openraiser.github.io/EduGraph/#/concept/mathematics.university.advanced-mathematics.mean-value-theorems-and-derivative-applications.curvature) | 探索跨学段先修关系与大学高等数学教学大纲。 |
| [**动态学生模拟器** →](https://openraiser.github.io/EduGraph/student-demo.html) | 切换预设或新建自定义学生画像，浏览 18 学科图谱与总览，任意提问判超纲并可选接入大模型实时对话。 |
| [**公开数据包下载** →](https://openraiser.github.io/EduGraph/#/about) | 下载完整 JSONL 公开数据包与 SHA-256 校验文件。 |

---

## 覆盖范围与数据规模

覆盖 **18 个学科**、**小学 / 初中 / 高中 / 大学 4 个学段**（完整字段定义与数据来源见 [Data Card](DATA_CARD.md)）：

| 知识与关系 | 数量 | 教学资源 | 数量 |
|:---|---:|:---|---:|
| Concepts · 知识点 | **9,242** | KeyPoints · 讲解要点 | **20,215** |
| Topics · 主题 | **1,717** | Exercises · 习题 | **11,099** |
| PREREQUISITE · 先修关系 | **6,674** | Textbooks · 教材册次 | **1,161** |
| REFINES · 分类层级 | **10,644** | Independent catalog views | **1,217** |
| COVERS · 课程关联 | **13,956** | Catalog chapter nodes | **11,738** |
| TEACHES · 教材关联 | **23,411** | Chapter-to-Concept mappings | **3,198** |

---

## 快速开始

环境要求：**Node.js ≥ 20.11** 与 `tar`，**零外部 npm 依赖**：

```bash
git clone https://github.com/OpenRaiser/EduGraph.git
cd EduGraph
npm run build
npm run lint
npm test
npm run dev
```

启动后访问：
- 知识图谱浏览器：`http://127.0.0.1:4173/EduGraph/`
- 动态学生模拟器：`http://127.0.0.1:4173/EduGraph/student-demo.html`

### 可选：接入真实大模型让学生当场作答

本地运行 `npm run dev` 时，可参考 [.env.example](.env.example) 通过环境变量接入任意 OpenAI 兼容接口：

```bash
OPENAI_BASE_URL=https://api.openai.com/v1 OPENAI_API_KEY=your_key OPENAI_MODEL=gpt-4o-mini npm run dev
```

*（在 GitHub Pages 纯静态部署下，也可直接点击学生模拟页右上角 **「连接大模型」** 填入个人 OpenAI 兼容 API Key；密钥仅存于当前标签页内存，不上传也不落盘。）*

---

## 代码接入最小示例

执行 `npm run build` 后，可直接复用 `web/model.mjs` 与 `web/student-engine.mjs` 为教育 Agent 检索知识点、组装教学上下文或执行超纲判定：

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

持久化引用请始终使用稳定的字符串键 `concept.key`；数字 `concept.id` 仅作当前构建内的资源索引。

---

## 仓库结构

```text
EduGraph/
├── data/                  # 版本化公开数据包 (.tar.gz + sha256) 与多版本教材目录数据
├── docs/                  # 数据来源归属说明与 README 预览图
├── scripts/               # 零依赖构建脚本、静态校验 lint、本地开发与代理服务、部署验证
├── student-agent/         # 8 名模拟学生 / 2,880 题 Student Agent 公开评测集与复核脚本
├── tests/                 # 60 项 Node.js 单测/集成测试与 Playwright 浏览器烟测
└── web/                   # 前端 ES 模块：图谱浏览器、布局引擎、封面生成、离线公式渲染、学生模拟
```

---

## EduGraph Student Agent 评测集

[student-agent/](student-agent/README.md) 公开了 8 名模拟学生（小学五年级至高中三年级，覆盖语数英 3 科）的中文档案、2,880 条测评题及逐题范围遵守率与表达风格评测证据。运行 `node student-agent/scripts/verify.mjs` 即可独立复核全部校验和与汇总指标。

---

## 许可与版权归属

- **代码许可**：[Apache 2.0](LICENSE)
- **结构化教育数据**：[CC BY-SA 4.0](LICENSE-DATA)（详见 [Data Card](DATA_CARD.md) 与 [来源与归属](docs/SOURCES.md)）
- **教材内容与封面预览**：版权归相应出版社与权利人所有（详见 [NOTICE](web/assets/covers/NOTICE.txt)）
