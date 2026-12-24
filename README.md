<div align="center">

<a href="https://openraiser.github.io/EduGraph/">
  <img src="docs/assets/edugraph-banner-zh.svg" alt="EduGraph v0.34.0 — 面向中国课程体系的开源教育 AI 基础设施" width="1100" />
</a>

# EduGraph

面向中国小初高大课程体系的开源知识图谱、全层级图谱浏览器、动态学生模拟器、MCP Server、Agent Skills 与教学评测器。本地离线运行，零外部 npm 依赖。

**简体中文** · [English](README.en.md)

<p>
  <a href="https://openraiser.github.io/EduGraph/"><img src="https://img.shields.io/badge/知识图谱浏览器-在线体验-1d1f1b?style=for-the-badge&amp;logo=githubpages&amp;logoColor=dff48e" alt="在线体验 EduGraph 知识图谱浏览器"></a>
  <a href="https://openraiser.github.io/EduGraph/student-demo.html"><img src="https://img.shields.io/badge/动态学生模拟器-在线体验-228260?style=for-the-badge&amp;logo=githubpages&amp;logoColor=ffffff" alt="在线体验动态学生模拟器"></a>
  <a href="https://openraiser.github.io/EduGraph/student-world.html"><img src="https://img.shields.io/badge/StudentWorld-48人闭环课堂-5b468f?style=for-the-badge&amp;logo=githubpages&amp;logoColor=ffffff" alt="在线体验 StudentWorld 48 人闭环课堂"></a>
  <a href="https://github.com/OpenRaiser/HigherEduGraph"><img src="https://img.shields.io/badge/姊妹项目-HigherEduGraph_本硕博-1f4e8c?style=for-the-badge&amp;logo=github&amp;logoColor=ffffff" alt="姊妹项目 HigherEduGraph"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/代码许可-Apache_2.0-4d5148?style=for-the-badge" alt="代码许可 Apache 2.0"></a>
  <a href="LICENSE-DATA"><img src="https://img.shields.io/badge/数据许可-CC_BY--SA_4.0-34507d?style=for-the-badge" alt="数据许可 CC BY-SA 4.0"></a>
</p>

[双图谱生态](#openraiser-教育知识图谱生态) · [最新动态](#最新动态) · [在线体验](#在线体验) · [AI 助手接入](#在你的-ai-助手中使用) · [单轮实测对比](#接入前后的实测对比) · [StudentWorld 闭环](#studentworld模拟学生辅助教学与教学评估) · [CLI 与开发](#cli评测与本地运行) · [引用](#引用)

</div>

---

## OpenRaiser 教育知识图谱生态

<table>
  <tr>
    <td width="50%" valign="top">
      <b>EduGraph（当前仓库）</b> · <code>K-12 · 大学基础</code><br>
      面向中国小初高大课程体系与教学 Agent：<b>9,242</b> 知识点、<b>5,631</b> 条课标、<b>2,420</b> 多版本教材来源、动态学生模拟器与 StudentWorld 闭环课堂。<br><br>
      <a href="https://openraiser.github.io/EduGraph/"><b>在线图谱 ↗</b></a> · <a href="https://openraiser.github.io/EduGraph/student-world.html"><b>StudentWorld ↗</b></a>
    </td>
    <td width="50%" valign="top">
      <b><a href="https://github.com/OpenRaiser/HigherEduGraph">HigherEduGraph（姊妹项目）</a></b> · <code>本硕博 · 科研 Agent</code><br>
      面向本科、硕士、博士高等教育与科研推理（<code>v1.2.0</code>）：<b>10</b> 大学科、<b>123</b> 个规范分支、<b>3,560</b> 活跃规范概念（3,673 视图），零环强先修 DAG、方法适用边界与反例及零依赖 CLI/MCP。<br><br>
      <a href="https://github.com/OpenRaiser/HigherEduGraph"><b>GitHub 仓库 ↗</b></a> · <a href="https://openraiser.github.io/HigherEduGraph/#/overview"><b>在线全景浏览 ↗</b></a>
    </td>
  </tr>
</table>

## 最新动态

- **2026-12-23**：教材库扩容至 **2,420** 来源（SmartEdu **310** 册新版 + 地方参考目录 **43** 册、**156** 册官方 ISBN-13、**1,363** 张实拍封面），全站自动精确对齐提升至 **7,835** 条（[演进审计](docs/audits/README.md)）。
- **2026-12-17**：姊妹项目 [**HigherEduGraph**](https://github.com/OpenRaiser/HigherEduGraph)（`v1.2.0`）正式开源，面向本硕博高等教育与科研推理 Agent（[**在线全景 ↗**](https://openraiser.github.io/HigherEduGraph/#/overview)）。
- **2026-12-10**：发布 [**StudentWorld 48 人闭环课堂**](https://openraiser.github.io/EduGraph/student-world.html)，以同一张课纲底图驱动模拟学生、辅助教学与教学评估，并公开完整 Raw Trace。

---

## 在线体验

打开浏览器即可直接使用，无需任何安装：

<table>
  <tr>
    <td width="50%" valign="top">
      <a href="https://openraiser.github.io/EduGraph/"><img src="docs/assets/explorer-overview-preview.webp" alt="5 大学科群等比嵌套全景与常驻左侧层级树" /></a>
      <p align="center"><sub><b><a href="https://openraiser.github.io/EduGraph/">1. 统一全层级知识图谱 ↗</a></b><br>常驻左侧真实层级树 + 5 大学科群嵌套树图，一屏浏览 18 学科与 42 学段分区。</sub></p>
    </td>
    <td width="50%" valign="top">
      <a href="https://openraiser.github.io/EduGraph/#/subject/mathematics/junior/books"><img src="docs/assets/textbooks-gallery-preview.webp" alt="多出版社实拍封面教材书架" /></a>
      <p align="center"><sub><b><a href="https://openraiser.github.io/EduGraph/#/subject/mathematics/junior/books">2. 多版本实拍教材书架（1,363 张实拍封面）↗</a></b><br>同屏浏览人教、北师大、京版、冀教、湘教、苏科、沪科等版本，展开真实目录与知识点映射。</sub></p>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <a href="https://openraiser.github.io/EduGraph/#/concept/mathematics.junior.number-and-algebra.equations-and-inequalities.linear-equation-in-one-variable"><img src="docs/assets/explorer-preview.webp" alt="单知识点先修后继依赖图与课标讲解" /></a>
      <p align="center"><sub><b><a href="https://openraiser.github.io/EduGraph/#/concept/mathematics.junior.number-and-algebra.equations-and-inequalities.linear-equation-in-one-variable">3. 知识点先修依赖图与课标 ↗</a></b><br>同屏查看前置/后继依赖、核心讲解、课标原文、多版本章节对照与离线 LaTeX 例题。</sub></p>
    </td>
    <td width="50%" valign="top">
      <a href="https://openraiser.github.io/EduGraph/student-demo.html"><img src="docs/assets/student-graph-preview.webp" alt="动态学生模拟器与单学科知识版图" /></a>
      <p align="center"><sub><b><a href="https://openraiser.github.io/EduGraph/student-demo.html">4. 动态学生模拟器 ↗</a></b><br>实时可视化学生已学/当前/超纲/本题命中状态，支持自定义年级、偏科进度、常见错因与 16 型 MBTI。</sub></p>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <a href="https://openraiser.github.io/EduGraph/#/subject/mathematics/junior"><img src="docs/assets/subject-map-preview.webp" alt="学段一级主题嵌套二级子主题" /></a>
      <p align="center"><sub><b><a href="https://openraiser.github.io/EduGraph/#/subject/mathematics/junior">5. 学段层级嵌套图（示例：初中数学）↗</a></b><br>一级主题嵌套二级子主题与知识点数量分布，快速定位学段知识结构。</sub></p>
    </td>
    <td width="50%" valign="top">
      <a href="https://openraiser.github.io/EduGraph/"><img src="docs/assets/constellation-preview.webp" alt="18 学科 × 4 学段跨学段先修脉络" /></a>
      <p align="center"><sub><b><a href="https://openraiser.github.io/EduGraph/">6. 跨学段先修脉络（18 学科 × 小初高大）↗</a></b><br>纵览小学、初中、高中到大学的跨学段进阶衔接关系。</sub></p>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <a href="https://openraiser.github.io/EduGraph/#/concept/physics.senior.electricity.electromagnetic-induction.faradays-law-of-electromagnetic-induction"><img src="docs/assets/textbook-shelf-preview.webp" alt="单知识点多出版社章节编排对照" /></a>
      <p align="center"><sub><b><a href="https://openraiser.github.io/EduGraph/#/concept/physics.senior.electricity.electromagnetic-induction.faradays-law-of-electromagnetic-induction">7. 单知识点多出版社章节编排对照 ↗</a></b><br>对照同一知识点在不同出版社与不同册次中的真实教学位置。</sub></p>
    </td>
    <td width="50%" valign="top">
      <a href="https://openraiser.github.io/EduGraph/#/concept/mathematics.senior.mathematical-analysis.limits-and-continuity-of-functions.fundamental-exponential-limit"><img src="docs/assets/math-rendering-preview.webp" alt="零 CDN 离线 LaTeX 公式渲染" /></a>
      <p align="center"><sub><b><a href="https://openraiser.github.io/EduGraph/#/concept/mathematics.senior.mathematical-analysis.limits-and-continuity-of-functions.fundamental-exponential-limit">8. 零 CDN 离线 LaTeX 公式渲染 ↗</a></b><br>纯本地引擎渲染复杂微积分、矩阵与分式例题，无需外网字体或 CDN。</sub></p>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <a href="https://openraiser.github.io/EduGraph/student-demo.html"><img src="docs/assets/student-panorama-preview.webp" alt="学生 18 学科全科掌握总览" /></a>
      <p align="center"><sub><b><a href="https://openraiser.github.io/EduGraph/student-demo.html">9. 学生 18 学科全科掌握总览 ↗</a></b><br>一屏查看偏科学生在 18 个学科的学段进度、已学占比与跨学科锚点分布。</sub></p>
    </td>
    <td width="50%" valign="top">
      <a href="https://openraiser.github.io/EduGraph/student-world.html"><img src="docs/assets/student-world-preview.webp" alt="StudentWorld 48 人闭环课堂：模拟学生、辅助教学与教学评估" /></a>
      <p align="center"><sub><b><a href="https://openraiser.github.io/EduGraph/student-world.html">10. StudentWorld 48 人闭环课堂 ↗</a></b><br>48 名大模型初中生 × 6 关真题 × 3 种教法，一站查看模拟学生、辅助教学、教学评估与完整 Raw Trace。</sub></p>
    </td>
  </tr>
</table>

---

## 在你的 AI 助手中使用

<p>
  <img src="docs/assets/icons/claudecode-color.svg" width="18" height="18" alt="Claude Code" /> <b>Claude Code</b> &nbsp;·&nbsp;
  <img src="docs/assets/icons/codex-color.svg" width="18" height="18" alt="Codex" /> <b>Codex</b> &nbsp;·&nbsp;
  <img src="docs/assets/icons/deepseek-color.svg" width="18" height="18" alt="DSH" /> <b>DSH</b> &nbsp;·&nbsp;
  <img src="docs/assets/icons/antigravity-color.svg" width="18" height="18" alt="AGY" /> <b>AGY</b> &nbsp;·&nbsp;
  <img src="docs/assets/icons/workbuddy-color.svg" width="18" height="18" alt="WorkBuddy" /> <b>WorkBuddy</b>
</p>

直接把下面这句话发给你的 Agent 即可自动接入（仅需 Node.js `≥ 20.11`，无需 `npm install`、免 API Key）：

> 帮我把 `https://github.com/OpenRaiser/EduGraph` 克隆到本地，按仓库说明配好 MCP 和 Skills，测通后告诉我。

也可以手动命令行安装：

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

通用大模型会解题，但不了解中国各版教材的编排顺序与课标边界——常把高年级公式直接教给低年级学生，或在模拟学生、生成画像、诊断错因、核对课标时出错。EduGraph 对标 [Learning Commons](https://github.com/learning-commons-org)，将 **9,242 知识点、6,674 条无环先修关系、5,631 条中国新课标与 2,067 册多版本教材**打包为 SHA-256 校验的本地数据包（在线版另叠加 310 册国家平台新版与 43 册地方通用目录补录，共 2,420 个来源；模型无关，可接 DeepSeek / Claude / GPT / Gemini）。

<p align="center">
  <a href="docs/USE_CASES.md">
    <img src="docs/assets/ab-showcase-zh.webp" alt="同款模型 gpt-6.2-sol 在五个真实中国教育场景下纯 LLM 与接入 EduGraph 的具体例子对比" width="720" />
  </a>
</p>

以下 5 个代表样例均在同一模型（`gpt-6.2-sol`）上同题实跑：

| 场景与真实提问 | 纯 LLM（`gpt-6.2-sol`） | 接入 EduGraph（同款模型） |
| :--- | :--- | :--- |
| **1. AI 家教防超纲**<br>初一学生问：先算 `(-3)+9`，再用勾股定理求直角边 6、8 的斜边 | 直接把人教八下的勾股定理公式讲完，并算出斜边长 `10` | 先用数轴讲清 `(-3)+9=6`，随后在勾股定理前自然停下并说明八下才会学 |
| **2. 模拟真实学生**<br>扮演刚学完分数的四年级学生，回答比较 `3/4` 与 `5/8` + 解二元一次方程组 | 10 岁小学生直接用初一的加减消元法算出 `x=3, y=2` | 只答完分数通分比较，遇到未学方程组坦诚说“后面这部分我还没学过” |
| **3. 按学段生成学生画像**<br>模拟一名初二上学期、人教版、数理中等且偏严谨（ISTJ）的学生画像 | 耗时 32 秒手写大段纯文本与纯中文 JSON，无任何可机检的知识点锚点 | 8 秒（约快 4 倍）输出数学/物理已学、在学、八下与九年级红线，及可直接传入模拟器的结构化 JSON 锚点 |
| **4. 错题共同前置溯源**<br>学生初中“分式”和“概率”总失分，找共同老基础并出 1 道最直接诊断题 | 耗时 10.7 秒现编“两袋摸红球概率差”应用题，仍混着概率本身，难隔离根因 | 5.5 秒（约快 2 倍）沿先修图谱回溯到小学「分数」，直接拉出只测分数概念的基础小题 |
| **5. 2022 新课标原文核验**<br>核对初中物理“欧姆定律”2022 课标原文，并查误挂“光的反射”是否符合 | 耗时 19.1 秒却把主题错归为“运动和相互作用”，还背成 2011 旧版措辞 | 7.0 秒（约快 2.7 倍）返回 2022 精确条文原文、正确主题“能量→电磁能”与清晰对齐结论 |

👉 查看全部 **5 类 × 3 例（共 15 组实测对比、30 条样例）**、19 条离线模糊检索实测与复现命令：[**完整实测记录（docs/USE_CASES.md） ↗**](docs/USE_CASES.md)

---

## StudentWorld：模拟学生、辅助教学与教学评估

把上述单轮能力串成一个完整多轮课堂：在 [**StudentWorld ↗**](https://openraiser.github.io/EduGraph/student-world.html) 中，48 名独立 `deepseek-v4.1-flash` 初中生 Agent（16 种 MBTI × 3 档基础）在 **3 种教法 × 6 关真题**（共 **1,580 次真实模型调用**、**1,989 次 EduGraph v0.34.0 MCP 调用**、476 万 token）下连续演化，用**同一张课纲底图**同时支撑三件事：

<p align="center">
  <a href="https://openraiser.github.io/EduGraph/student-world.html">
    <img src="docs/assets/student-world-classroom-preview.webp" alt="StudentWorld 48 人教室座位、同桌 3 轮讲题与双端 Raw Trace" width="900" />
  </a>
</p>

| EduGraph 角色 | 实调 MCP 工具与次数 | 在 48 人课堂里的实测作用 |
| :--- | :--- | :--- |
| **① 模拟学生** | `edugraph_simulate_student`（864 次） | 3 种教法全开，实时锁定 48 名学生每关的知识边界；教法 3 提前塞入八下《勾股定理》《一次函数》时，精准锁住中低层 **64 次** `out_of_scope` 不开挂 |
| **② 辅助教学** | `check_scope` / `diagnose_gaps` / `learning_path` / `resources`（975 次） | 教法 2 课前完成 **125 次**图谱查缺补漏，全班初测从 **39% → 92%**（叠加同桌讲题后 **100%**，掉队 **0/48**）；教法 3 触发 **96 次**超纲报警却硬讲，中低层 **32/32** 全崩 |
| **③ 教学评估** | `edugraph_evaluate_tutor`（150 次）+ 换数迁移复测 | 自动抓出教法 3 的 **16 次**“未告知超纲”与敷衍复测 **0%**（对比认真讲题 96%、同桌互助 100%）；同时客观暴露出 **149/150** 轮讲解偏直接给结论、缺反问引导 |

- **三组对照结局**：同一批 48 名学生，**教法 1**（关教学端 EduGraph）掉队 **24/48**（中低层内向生举手 0 次掉队 16/16，外向生举手 51 次拉回一半）；**教法 2**（全开 EduGraph MCP + 同桌互助）掉队 **0/48**；**教法 3**（无视超纲拦截）掉队 **32/48**。
- **完整 Raw Trace 与复现**：页面右侧支持一键切换 **Raw Trace**，按 `① 模拟学生` / `② 辅助教学` / `③ 教学评估` 独立筛选从 `role:"system"` 起步的全链路并导出 `.jsonl`；离线回放数据见 `web/assets/student-world-closed-loop.json.gz`，如需重跑实验可配置 `STUDENT_WORLD_LLM_URL` / `STUDENT_WORLD_LLM_MODEL` / `OPENAI_API_KEY` 后执行 `node scripts/run-closed-loop-world.mjs`（将覆盖该轨迹包）。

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
| **多出版社教材** | **1,161** 规范卷册（`23,411 TEACHES`）+ **2,067 / 2,067（100%）** `ChinaTextbook` 视图（**1,405** 已析目录 · **18,515** 章节 · **1,291** 张封面预览） |
| **国家平台与地方补录** | **310** 册 [国家中小学智慧教育平台](https://basic.smartedu.cn/tchMaterial) 核验目录（含 **309** 册 2022 课标 2024–2026 义教新版 + **1** 册高中英语 · **11,605** 条原书目录 · **156** 册官方 ISBN-13 · **72** 张实拍封面）+ **43** 册地方参考目录补录与理科残缺目录修复（**976** 条目录）· 全站 **7,835** 条自动精确对齐，合并共 **2,420** 来源 |
| **模拟学生基准** | [student-agent/](student-agent/README.md)：**8** 名学生（五年级–高三）· **2,880** 作答 · **394 / 480（82.1%）** 范围遵守（含 `unclear`）· **1,486 / 1,512（98.3%）** 风格符合 · `npm run check` |
| **StudentWorld 闭环轨迹** | [student-world.html](https://openraiser.github.io/EduGraph/student-world.html)：**48** 名初中生（16 MBTI × 3 基础）× **6** 关 × **3** 教法 · **1,580** 次真实 LLM 调用 · **1,989** 次 MCP 调用（864 模拟学生 + 975 辅助教学 + 150 教学评估） |

**仓库目录结构**

```text
EduGraph/
├── data/                 # Git 锁定的 v0.34.0 发布包（.tar.gz + .sha256）与 ChinaTextbook 来源目录
├── catalog-supplements/  # 构建期目录补录（ChinaTextbook 原书目录 + 国家中小学智慧教育平台 310 册新版教材）
├── scripts/        # SDK/CLI（edugraph.mjs、query.mjs）、9 工具 MCP（mcp.mjs）、setup-agent.mjs、StudentWorld 闭环模拟（run-closed-loop-world.mjs）
├── skills/         # 5 个中国教学场景 Agent Skills（兼容 Claude Code / Codex / npx skills add）
├── evaluators/     # 零依赖教学评测器（超纲泄露 / 脚手架 / 课标对齐 / 学生真实感）
├── student-agent/  # 哈希锁定的 8 学生离线基准与核验脚本
├── web/            # 统一全层级图谱工作台、1,363 张实拍封面、离线公式、学生模拟器与 StudentWorld 闭环课堂（student-world.html）
├── examples/       # Node ESM 与 Python 标准库示例
└── docs/ & tests/  # USE_CASES.md、SOURCES.md、audits/（考情与 v0.35.0 路线图）、JSON Schema、EVALUATORS.md 与全套单元测试
```

**致谢**
- **[TapXWorld/ChinaTextbook](https://github.com/TapXWorld/ChinaTextbook)** — 为 EduGraph 全 18 学科 **2,067 / 2,067（100%）** 独立教材目录视角（`e2b3f622`：1,405 册已析目录、18,515 条章节、5,750 条映射与 1,291 张封面预览）提供开源来源。
- **[国家中小学智慧教育平台（SmartEdu）](https://basic.smartedu.cn/tchMaterial)** — 为 [catalog-supplements/smartedu-textbooks.json](catalog-supplements/smartedu-textbooks.json) 提供 310 册新版电子教材（含 309 册 2022 课标修订 2024–2026 义教新版与 1 册高中英语）元数据、官方详情页与原书印刷目录依据。
- **[NBrangerF/China-Textbook-New](https://github.com/NBrangerF/China-Textbook-New)** — 为本次补录的 80 册 2022 课标义务教育新版电子教材（覆盖物理、化学、地理、生物、科学、小学数学及音体美 14 套系列）提供开源整理索引与原书印刷目录核验参考（条目来源链接均统一指向国家中小学智慧教育平台官方详情页）。
- **[教师之家（renjiaoshe.com）](https://www.renjiaoshe.com/)** — 感谢教师之家公开的分册课文目录，为 [catalog-supplements/regional-textbooks.json](catalog-supplements/regional-textbooks.json) 中的 35 册地方教材目录补录（沪教五·四学制数学与牛津上海版英语、上外教新世纪版英语、沪少版美术）及 10 册理科残缺目录修复提供参考（仅整理章节标题与层级等目录元数据，未收录该站的课件、教案、试题或教材正文；另 8 册沪教六·三制小学低年级英语参考公开教材目录整理并暂注出版社主页，相关内容权利归各自权利人所有）。
- **[Learning Commons](https://github.com/learning-commons-org)** — 提供了「开放教育知识图谱 + MCP + Agent Skills + Evaluators」基础设施范式参考。
- **官方课标与高校大纲** — 教育部 2022 义教 / 2017–2020 高中课标及公开高校大纲，出处见 [docs/SOURCES.md](docs/SOURCES.md)。

## 引用

如果 EduGraph 对你的研究或工程有帮助，欢迎引用：

```bibtex
@article{jin2026edugraph,
  title={EduGraph: A Data Infrastructure Connecting Curriculum Knowledge and Learner Evidence for Teaching Agents},
  author={Jin, Hexuan and Xu, Xinglong and Zhu, Yuxia and Jia, Caijun and Yu, Bihui and Qin, Asher and Tan, Cheng},
  journal={arXiv preprint arXiv:2611.37200},
  year={2026}
}
```

**许可与链接**：代码 [Apache-2.0](LICENSE) · 公开数据 [CC BY-SA 4.0](LICENSE-DATA) · [封面声明](web/assets/covers/NOTICE.txt) · [贡献指南](CONTRIBUTING.md) · [CITATION.cff](CITATION.cff)
