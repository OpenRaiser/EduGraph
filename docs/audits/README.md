# EduGraph 2026 新课标教材与中考考情覆盖审计（`v0.34.0` → `v0.35.0`）

本目录沉淀基于 2024–2026 义务教育新课标教材公开目录元信息与 2026 省市中考脱敏考点统计完成的只读覆盖审计与下一版本演进路线图。**所有文件仅包含公开课标/目录结构、脱敏聚合统计与原创教学设计建议，不含任何教材/教辅正文、图片或真题原文。**

## 报告索引

| 报告 | 覆盖范围 | 核心结论 |
| :--- | :--- | :--- |
| [2026-zhongkao-mathematics-coverage.md](./2026-zhongkao-mathematics-coverage.md) | 53 套中考数学（1,320 题）× `mathematics/junior`（143 概念、144 练习） | 建议 `v0.35.0` 新增/拆分 26 个高频技能节点（P0 17 个 + P1 9 个）、新增 18 条并调整 1 条 `PREREQUISITE` 边，按考情分层扩充练习并引入多知识点权重标注 |
| [2026-zhongkao-chinese-coverage.md](./2026-zhongkao-chinese-coverage.md) | 54 套中考语文（474 题）× `chinese/junior`（142 概念、188 练习） | 57.81% 样本题属跨课通用能力，建议新增 20 个操作能力节点（文言断句/翻译/实词推断、审题立意、多材料整合等），补齐主观/多知识点练习，并修复写作课目误继承文体节点的问题 |
| [v0.35.0-mathematics-roadmap.md](./v0.35.0-mathematics-roadmap.md) | 人教版数学 G1–G9 上册（76 单元、192 课目）× `mathematics/{primary,junior}` | 核对 16 个新课标综合与实践主题，识别百分数/分式方程/直线与圆的位置关系等 12 个新增节点、Top 15 `KeyPoints` 升级清单、12 条无环跨年级先修边与 6 条待复核逆学段边 |
| [v0.35.0-chinese-roadmap.md](./v0.35.0-chinese-roadmap.md) | 统编版语文 G1–G9 上册（67 单元、389 课目）× `chinese/{primary,junior}` | 梳理 2024–2026 新修订版（含 2026 秋四/五/六/九上）单元结构变化，提出四级整本书阅读进阶、Top 15 `KeyPoints` 升级清单、11 条无环跨年级先修边与 14 条待复核逆学段边 |

## 已在 `v0.34.0` 构建期同步落地的无版权风险改进

在不改动受 SHA-256 校验保护的 `edugraph-v0.34.0.tar.gz` 与 `student-agent/data-manifest.json` 前提下，已同步完成：

1. **官方 ISBN-13 补全与目录勘误**：为 `catalog-supplements/smartedu-textbooks.json` 中人教版数学 G1–G9 上册与统编版语文 G1–G9 上册共 18 册补全经原书封底复核的官方 ISBN-13（SmartEdu 补录 ISBN 覆盖率 138/310 → 156/310），并修正九年级上册语文原书目录缺字（`写作 学写小说` → `写作 学写小小说`）。
2. **章节-知识点对齐引擎升级**：升级 `scripts/alignment-primary.mjs`、`scripts/alignment-cases.mjs` 与 `scripts/alignment-language.mjs`，显著提升 2024–2026 新课标数学/语文教材章节的精确对齐率，消除综合实践/新增篇目/写作课目的错误继承与 `neighbour` 噪声，并严格遵守综合实践/活动课不越权置为 `auto_matched` 的守卫规则。
