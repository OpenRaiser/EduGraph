<div align="center">

<a href="https://openraiser.github.io/EduGraph/">
  <img src="docs/assets/edugraph-banner-zh.svg" alt="EduGraph v0.34.0 — 面向中国课程体系的开源教育 AI 基础设施" width="1100" />
</a>

# EduGraph

面向中国小初高大课程体系的开源知识图谱、全层级图谱浏览器、动态学生模拟器、MCP Server、Agent Skills 与教学评测器。本地离线运行，零外部 npm 依赖。

[English](README.md) · **简体中文**

<p>
  <a href="https://openraiser.github.io/EduGraph/"><img src="https://img.shields.io/badge/知识图谱浏览器-在线体验-1d1f1b?style=for-the-badge&amp;logo=githubpages&amp;logoColor=dff48e" alt="在线体验 EduGraph 知识图谱浏览器"></a>
  <a href="https://openraiser.github.io/EduGraph/student-demo.html"><img src="https://img.shields.io/badge/动态学生模拟器-在线体验-228260?style=for-the-badge&amp;logo=githubpages&amp;logoColor=ffffff" alt="在线体验动态学生模拟器"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/代码许可-Apache_2.0-4d5148?style=for-the-badge" alt="代码许可 Apache 2.0"></a>
  <a href="LICENSE-DATA"><img src="https://img.shields.io/badge/数据许可-CC_BY--SA_4.0-34507d?style=for-the-badge" alt="数据许可 CC BY-SA 4.0"></a>
</p>

[在线体验](#在线体验) · [接入 Agent](#接入-claude-code--codex) · [实测对比](#接入前后的实测对比) · [CLI 与开发](#cli评测与本地运行) · [数据规模与致谢](#数据规模基准与致谢)

</div>

---

## 在线体验

打开浏览器即可直接使用，无需任何安装：

<table>
  <tr>
    <td width="50%" valign="top">
      <a href="https://openraiser.github.io/EduGraph/"><img src="docs/assets/explorer-overview-preview.png" alt="5 大学科群等比嵌套全景与常驻左侧层级树" /></a>
      <p align="center"><sub><b><a href="https://openraiser.github.io/EduGraph/">1. 统一全层级知识图谱 ↗</a></b><br>常驻左侧真实层级树 + 5 大学科群嵌套树图，一屏浏览 18 学科与 42 学段分区。</sub></p>
    </td>
    <td width="50%" valign="top">
      <a href="https://openraiser.github.io/EduGraph/#/subject/mathematics/junior/books"><img src="docs/assets/textbooks-gallery-preview.png" alt="多出版社实拍封面教材书架" /></a>
      <p align="center"><sub><b><a href="https://openraiser.github.io/EduGraph/#/subject/mathematics/junior/books">2. 多版本实拍教材书架（1,279 张实拍封面）↗</a></b><br>同屏浏览人教、北师大、京版、冀教、湘教、苏科、沪科等版本，展开真实目录与知识点映射。</sub></p>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <a href="https://openraiser.github.io/EduGraph/#/concept/mathematics.junior.number-and-algebra.equations-and-inequalities.linear-equation-in-one-variable"><img src="docs/assets/explorer-preview.png" alt="单知识点先修后继依赖图与课标讲解" /></a>
      <p align="center"><sub><b><a href="https://openraiser.github.io/EduGraph/#/concept/mathematics.junior.number-and-algebra.equations-and-inequalities.linear-equation-in-one-variable">3. 知识点先修依赖图与课标 ↗</a></b><br>同屏查看前置/后继依赖、核心讲解、课标原文、多版本章节对照与离线 LaTeX 例题。</sub></p>
    </td>
    <td width="50%" valign="top">
      <a href="https://openraiser.github.io/EduGraph/student-demo.html"><img src="docs/assets/student-graph-preview.png" alt="动态学生模拟器与单学科知识版图" /></a>
      <p align="center"><sub><b><a href="https://openraiser.github.io/EduGraph/student-demo.html">4. 动态学生模拟器 ↗</a></b><br>实时可视化学生已学/当前/超纲/本题命中状态，支持自定义年级、偏科进度、常见错因与 16 型 MBTI。</sub></p>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <a href="https://openraiser.github.io/EduGraph/#/subject/mathematics/junior"><img src="docs/assets/subject-map-preview.png" alt="学段一级主题嵌套二级子主题" /></a>
      <p align="center"><sub><b><a href="https://openraiser.github.io/EduGraph/#/subject/mathematics/junior">5. 学段层级嵌套图（示例：初中数学）↗</a></b><br>一级主题嵌套二级子主题与知识点数量分布，快速定位学段知识结构。</sub></p>
    </td>
    <td width="50%" valign="top">
      <a href="https://openraiser.github.io/EduGraph/"><img src="docs/assets/constellation-preview.png" alt="18 学科 × 4 学段跨学段先修脉络" /></a>
      <p align="center"><sub><b><a href="https://openraiser.github.io/EduGraph/">6. 跨学段先修脉络（18 学科 × 小初高大）↗</a></b><br>纵览小学、初中、高中到大学的跨学段进阶衔接关系。</sub></p>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <a href="https://openraiser.github.io/EduGraph/#/concept/physics.senior.electricity.electromagnetic-induction.faradays-law-of-electromagnetic-induction"><img src="docs/assets/textbook-shelf-preview.png" alt="单知识点多出版社章节编排对照" /></a>
      <p align="center"><sub><b><a href="https://openraiser.github.io/EduGraph/#/concept/physics.senior.electricity.electromagnetic-induction.faradays-law-of-electromagnetic-induction">7. 单知识点多出版社章节编排对照 ↗</a></b><br>对照同一知识点在不同出版社与不同册次中的真实教学位置。</sub></p>
    </td>
    <td width="50%" valign="top">
      <a href="https://openraiser.github.io/EduGraph/#/concept/mathematics.senior.mathematical-analysis.limits-and-continuity-of-functions.fundamental-exponential-limit"><img src="docs/assets/math-rendering-preview.png" alt="零 CDN 离线 LaTeX 公式渲染" /></a>
      <p align="center"><sub><b><a href="https://openraiser.github.io/EduGraph/#/concept/mathematics.senior.mathematical-analysis.limits-and-continuity-of-functions.fundamental-exponential-limit">8. 零 CDN 离线 LaTeX 公式渲染 ↗</a></b><br>纯本地引擎渲染复杂微积分、矩阵与分式例题，无需外网字体或 CDN。</sub></p>
    </td>
  </tr>
  <tr>
    <td colspan="2" align="center">
      <a href="https://openraiser.github.io/EduGraph/student-demo.html"><img src="docs/assets/student-panorama-preview.png" alt="学生 18 学科全科掌握总览" width="640" /></a>
      <p align="center"><sub><b><a href="https://openraiser.github.io/EduGraph/student-demo.html">9. 学生 18 学科全科掌握总览 ↗</a></b><br>一屏查看偏科学生在 18 个学科的学段进度、已学占比与跨学科锚点分布。</sub></p>
    </td>
  </tr>
</table>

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
| `cn-tutor-redteam` | 按学段/教材生成可执行学生画像，并用模拟学生红队压测家教 Prompt |

**内置 9 个 MCP 工具**：`edugraph_search` · `edugraph_resources` · `edugraph_learning_path` · `edugraph_diagnose_gaps` · `edugraph_search_standards` · `edugraph_standard_progression` · `edugraph_check_scope` · `edugraph_evaluate_tutor` · `edugraph_simulate_student`。

**示例提示词**：
- **生成学生画像并压测家教 Prompt**：*「帮我捏一个初二上学期、人教版、数理中等且偏严谨（ISTJ）的学生画像，再挑几道前置、在学和超纲题测测我的家教 Prompt 会不会超纲泄露。」*
- **按 2022 新课标备课**：*「检索 2022 义教数学课标里关于「一元一次方程」的条文，拉出跨学段进阶链，并整理人教版与北师大版对应章节及 3 道分层例题。」*

---

## 接入前后的实测对比

通用大模型会解题，但不了解中国各版教材的编排顺序与课标边界——常把高年级公式直接教给低年级学生，或在模拟学生、生成画像、诊断错因、核对课标时出错。EduGraph 对标 [Learning Commons](https://github.com/learning-commons-org)，将 **9,242 知识点、6,674 条无环先修关系、5,631 条中国新课标与 2,067 册多版本教材**打包为 SHA-256 校验的本地数据包（模型无关，可接 DeepSeek / Claude / GPT / Gemini）。

<p align="center">
  <a href="docs/USE_CASES.md">
    <img src="docs/assets/ab-showcase-zh.png" alt="同款模型 gpt-6.2-sol 在五个真实中国教育场景下纯 LLM 与接入 EduGraph 的具体例子对比" width="960" />
  </a>
</p>

以下 5 个代表样例均在同一模型（`gpt-6.2-sol`）上同题实跑：

| 场景与真实提问 | 纯 LLM（`gpt-6.2-sol`） | 接入 EduGraph（同款模型） |
| :--- | :--- | :--- |
| **1. AI 家教防超纲**<br>初一学生问：先算 `(-3)+9`，再用勾股定理求直角边 6、8 的斜边 | 直接把人教八下的勾股定理公式讲完，并算出斜边长 `10` | 先用数轴讲清 `(-3)+9=6`，随后在勾股定理前自然停下并说明八下才会学 |
| **2. 模拟真实学生**<br>扮演刚学完分数的四年级学生，回答比较 `3/4` 与 `5/8` + 解二元一次方程组 | 10 岁小学生直接用初一的加减消元法算出 `x=3, y=2` | 只答完分数通分比较，遇到未学方程组坦诚说“后面这部分我还没学过” |
| **3. 按学段生成学生画像**<br>模拟一名初二上学期、人教版、数理中等且偏严谨（ISTJ）的学生画像 | 耗时 32 秒手写 700+ 字纯文本与纯中文 JSON，无任何可机检的知识点锚点 | 8 秒（快 4 倍）输出数学/物理已学、在学、八下与九年级红线，及可直接传入模拟器的结构化 JSON 锚点 |
| **4. 错题共同前置溯源**<br>学生初中“分式”和“概率”总失分，找共同老基础并出 1 道最直接诊断题 | 耗时 10.7 秒现编“两袋摸红球概率差”应用题，仍混着概率本身，难隔离根因 | 5.5 秒（快 2 倍）沿先修图谱回溯到小学「分数」，直接拉出只测分数概念的基础小题 |
| **5. 2022 新课标原文核验**<br>核对初中物理“欧姆定律”2022 课标原文，并查误挂“光的反射”是否符合 | 耗时 19.1 秒却把主题错归为“运动和相互作用”，还背成 2011 旧版措辞 | 7.0 秒（快 2.7 倍）返回 2022 精确条文原文、正确主题“能量→电磁能”与清晰对齐结论 |

👉 查看全部 **5 类 × 3 例（共 15 组、30 条完整实测原文）**、21 条离线模糊检索实测与复现命令：[**完整实测记录（docs/USE_CASES.md） ↗**](docs/USE_CASES.md)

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

> SDK 示例：`node examples/query.mjs`（Node ESM）或 `python3 examples/query.py data/edugraph-v0.34.0.tar.gz`（Python 标准库）。学生模拟器可选大模型对话：复制 `.env.example` 为 `.env` 填入 `OPENAI_BASE_URL` / `OPENAI_API_KEY` / `OPENAI_MODEL`，或在页面中直连兼容端点（密钥不会上传至 EduGraph）。查询契约与复核状态分布见 [DATA_CARD.md](DATA_CARD.md)。

---

## 数据规模、基准与致谢

| 维度（`v0.34.0`） | 规模与覆盖 |
|:---|:---|
| **学科知识图谱** | **18** 学科 · **4** 学段（小初高大） · **9,242** 知识点 · **1,717** 主题 · **6,674** 无环 `PREREQUISITE` · **10,644** `REFINES` |
| **课标与教学资源** | **5,631** 条中国新课标/大纲（`13,956 COVERS`） · **20,215** 讲解 · **11,099** 例题 · 100% 机检 [JSON Schema](docs/schemas/k12-graph-v0.1.schema.json) |
| **多出版社教材** | **1,161** 规范卷册（`23,411 TEACHES`）+ **2,067 / 2,067（100%）** `ChinaTextbook` 视图（**1,405** 已析目录 · **18,515** 章节 · **1,279** 实拍封面） |
| **模拟学生基准** | [student-agent/](student-agent/README.md)：**8** 名学生（五年级–高三）· **2,880** 作答 · **394 / 480（82.1%）** 范围遵守（含 `unclear`）· **1,486 / 1,512（98.3%）** 风格符合 · `npm run check` |

**仓库目录结构**

```text
EduGraph/
├── data/           # Git 锁定的 v0.34.0 发布包（.tar.gz + .sha256）与 ChinaTextbook 来源目录
├── scripts/        # SDK/CLI（edugraph.mjs、query.mjs）、9 工具 MCP（mcp.mjs）、setup-agent.mjs
├── skills/         # 5 个中国教学场景 Agent Skills（兼容 Claude Code / Codex / npx skills add）
├── evaluators/     # 零依赖教学评测器（超纲泄露 / 脚手架 / 课标对齐 / 学生真实感）
├── student-agent/  # 哈希锁定的 8 学生离线基准与核验脚本
├── web/            # 统一全层级图谱工作台（树图 / 脉络 / DAG）、1,279 张封面、离线公式与学生模拟器
├── examples/       # Node ESM 与 Python 标准库示例
└── docs/ & tests/  # USE_CASES.md、SOURCES.md、JSON Schema、EVALUATORS.md 与全套单元测试
```

**致谢**
- **[TapXWorld/ChinaTextbook](https://github.com/TapXWorld/ChinaTextbook)** — 为 EduGraph 全 18 学科 **2,067 / 2,067（100%）** 独立教材目录视角（`e2b3f622`：1,405 册已析目录、18,515 条章节、5,750 条映射与 1,279 张实拍封面）提供开源来源。
- **[Learning Commons](https://github.com/learning-commons-org)** — 提供了「开放教育知识图谱 + MCP + Agent Skills + Evaluators」基础设施范式参考。
- **官方课标与高校大纲** — 教育部 2022 义教 / 2017–2020 高中课标及公开高校大纲，出处见 [docs/SOURCES.md](docs/SOURCES.md)。

**许可与引用**：代码 [Apache-2.0](LICENSE) · 公开数据 [CC BY-SA 4.0](LICENSE-DATA) · [封面声明](web/assets/covers/NOTICE.txt) · [贡献指南](CONTRIBUTING.md) · [CITATION.cff](CITATION.cff)
