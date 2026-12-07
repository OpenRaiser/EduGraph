<div align="center">

<a href="https://openraiser.github.io/EduGraph/">
  <img src="docs/assets/edugraph-banner.svg" alt="EduGraph — Connected Knowledge for Education Agents" width="1100" />
</a>

# EduGraph

**Connected Knowledge for Education Agents**

面向教育 Agent 的开放知识图谱、静态浏览器与 Student Agent 公开评测包。<br>
以稳定的 `Concept` 标识连接课程要求、先修依赖、多版本教材目录、讲解与习题。

<p>
  <a href="https://openraiser.github.io/EduGraph/"><img src="https://img.shields.io/badge/EXPLORE-LIVE-2563a8?style=for-the-badge&amp;logo=githubpages&amp;logoColor=white" alt="Explore EduGraph online"></a>
  <a href="https://openraiser.github.io/EduGraph/student-demo.html"><img src="https://img.shields.io/badge/STUDENT_DEMO-LIVE-0f766e?style=for-the-badge" alt="Interactive Student Agent Demo"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/CODE-Apache_2.0-607f9e?style=for-the-badge" alt="Code license Apache 2.0"></a>
  <a href="LICENSE-DATA"><img src="https://img.shields.io/badge/DATA-CC_BY--SA_4.0-17365c?style=for-the-badge" alt="Data license CC BY-SA 4.0"></a>
</p>

[🌐 图谱浏览器](https://openraiser.github.io/EduGraph/) · [🧪 动态学生模拟器](https://openraiser.github.io/EduGraph/student-demo.html) · [🎓 Student Agent 评测集](student-agent/README.md) · [📊 Data Card](DATA_CARD.md) · [📚 来源归属](docs/SOURCES.md)

</div>

---

## 在线体验

<p align="center">
  <a href="https://openraiser.github.io/EduGraph/"><img src="docs/assets/explorer-preview.png" alt="EduGraph Explorer 界面预览" width="1100" /></a>
</p>

| 入口 | 说明 |
|:---|:---|
| [**分数** →](https://openraiser.github.io/EduGraph/#/concept/mathematics.primary.number-and-algebra.number-and-operations.decimals-and-fractions.fractions) | 查看关联节点、讲解要点、例题与多版本教材位置。 |
| [**小数与分数的互化** →](https://openraiser.github.io/EduGraph/#/concept/mathematics.primary.number-and-algebra.number-and-operations.decimals-and-fractions.decimal-fraction-conversion) | 查看前置依赖并标记已掌握概念，生成满足先修约束的学习路径。 |
| [**曲率** →](https://openraiser.github.io/EduGraph/#/concept/mathematics.university.advanced-mathematics.mean-value-theorems-and-derivative-applications.curvature) | 探索跨学段先修关系与大学高等数学教学大纲。 |
| [**动态学生模拟器** →](https://openraiser.github.io/EduGraph/student-demo.html) | 选定学生当前进度节点、任意提问，实时查前继/后继与课本目录判超纲，可选连接 OpenAI 兼容模型对话。 |
| [**数据包下载** →](https://openraiser.github.io/EduGraph/#/about) | 获取完整 JSONL 公开数据包与 SHA-256 校验文件。 |

## 覆盖范围与数据规模

覆盖 **18 个学科**、**小学 / 初中 / 高中 / 大学 4 个学段**（完整字段与来源说明见 [Data Card](DATA_CARD.md)）：

| 知识与关系 | 数量 | 教学资源 | 数量 |
|:---|---:|:---|---:|
| Concepts · 知识点 | **9,242** | KeyPoints · 讲解要点 | **20,215** |
| Topics · 主题 | **1,717** | Exercises · 习题 | **11,099** |
| PREREQUISITE · 先修关系 | **6,674** | Textbooks · 教材册次 | **1,161** |
| REFINES · 分类层级 | **10,644** | Independent catalog views | **1,217** |
| COVERS · 课程关联 | **13,956** | Catalog chapter nodes | **11,738** |
| TEACHES · 教材关联 | **23,411** | Chapter-to-Concept mappings | **3,198** |

## 快速开始

需要 **Node.js ≥ 20.11** 和 `tar`，**零外部 npm 依赖**：

```bash
git clone https://github.com/OpenRaiser/EduGraph.git
cd EduGraph
npm run build
npm run lint
npm test
npm run dev
```

打开 `http://127.0.0.1:4173/EduGraph/`（图谱浏览器）或 `http://127.0.0.1:4173/EduGraph/student-demo.html`（动态学生模拟器）。

如需在本地 `npm run dev` 中启用真实大模型学生回复，参考 [.env.example](.env.example) 配置环境变量后启动：

```bash
OPENAI_BASE_URL=https://api.openai.com/v1 OPENAI_API_KEY=your_key OPENAI_MODEL=gpt-4o-mini npm run dev
```

*(静态部署在 GitHub Pages 时，也支持在页面内直接填入个人 OpenAI 兼容 API Key 体验，仅存当前浏览器内存，不落盘不上传。)*

## 接入代码最小示例

执行 `npm run build` 后即可复用 `web/model.mjs` 与 `web/core/*` 为教育 Agent 组装上下文：

```javascript
import { readFile } from 'node:fs/promises';
import { createModel, findNodes } from './web/model.mjs';

const read = async file => JSON.parse(await readFile(new URL(`./dist/${file}`, import.meta.url), 'utf8'));
const model = createModel(await read('data/graph.json'), await read('data/search.json'));
const [concept] = findNodes(model, '小数与分数的互化', { subject: 'mathematics', stage: 'primary' });
const shard = await read(`data/resources/${concept.subject}/${concept.stage}.json`);

console.log({
  concept,
  neighbors: model.graph.neighbors(concept.key, { k: 1 }),
  learningPath: model.graph.learningPath([concept.key], []),
  resources: shard.concepts[concept.id],
});
```

持久化引用请使用 `concept.key`；`concept.id` 仅用于当前构建的资源索引。

## EduGraph Student Agent

[student-agent/](student-agent/README.md) 公开了 8 名模拟学生（小学五年级至高中三年级，语数英 3 科）的中文档案、2,880 条测评题与逐题作答/风格评分证据，可运行 `node student-agent/scripts/verify.mjs` 复核全部校验和与统计汇总。

## 许可与引用

- **代码**：[Apache 2.0](LICENSE)
- **结构化教育数据**：[CC BY-SA 4.0](LICENSE-DATA)（详见 [Data Card](DATA_CARD.md) 与 [来源归属](docs/SOURCES.md)）
- **教材内容与封面预览**：版权归原出版社与权利人所有（详见 [NOTICE](web/assets/covers/NOTICE.txt)）
