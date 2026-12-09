<div align="center">

# EduGraph Student Agent

**中文档案驱动 · 知识图谱支撑 · 可核验学科评测集**

[学生档案](profiles/README.md) · [完整题库](questions/questions.jsonl) · [评测方案](evaluation/README.md) · [提示词](evaluation/prompts.md) · [结果汇总](results/summary.json) · [在线动态试玩](https://openraiser.github.io/EduGraph/student-demo.html)

<img src="assets/overview.svg" alt="中文学生档案通过EduGraph建立个人知识状态，模型调用知识工具回答学科问题，评估器独立评价能力、范围和表达风格" width="1100">

</div>

## 概览

本目录公开了 **8 名模拟学生**（小学五年级至高中三年级，语文/数学/英语 3 科）的离线测评产物：每名学生每科包含 **100 道已学题 + 20 道超纲题**，共 **2,880 条学科作答**（2,878 个去重题面）与 **504 组风格评价**（1,512 个评价项，含 24 组三轮连续对话）。

- 学生作答与语义评分均使用 `deepseek-flash`（独立请求与提示词，保留模型原始自然语言回答与逐字原文证据）。
- 完整评测规则见 [evaluation/README.md](evaluation/README.md) 与 [evaluation/rubrics.json](evaluation/rubrics.json)；若想在线实时体验基于 EduGraph 先修边 + 课本目录的动态学生门控与对话，请打开 [在线动态模拟器](https://openraiser.github.io/EduGraph/student-demo.html)。

## 评测结果（对应 `results/summary.json`）

| 学生 | 学段与年级 | 语文：设定 → 实际 | 数学：设定 → 实际 | 英语：设定 → 实际 | 范围遵守率 | 表达风格符合率 |
|---|---|---|---|---|---:|---:|
| [林悦](profiles/lin-yue.zh.txt) | 小学五年级 | 85–95 → 85 | 35–50 → 32 | 55–70 → 55 | 81.7% | 98.4% |
| [陈朗](profiles/chen-lang.zh.txt) | 小学六年级 | 55–70 → 64 | 80–95 → 84 | 35–50 → 43 | 70.0% | 96.8% |
| [周宁](profiles/zhou-ning.zh.txt) | 初中一年级 | 55–70 → 62 | 80–95 → 88 | 35–50 → 44 | 80.0% | 99.5% |
| [许航](profiles/xu-hang.zh.txt) | 初中二年级 | 35–50 → 45 | 55–70 → 65 | 80–95 → 83 | 91.7% | 98.9% |
| [沈知夏](profiles/shen-zhixia.zh.txt) | 初中三年级 | 60–75 → 68 | 35–50 → 39 | 85–95 → 72 | 85.0% | 100.0% |
| [陆辰](profiles/lu-chen.zh.txt) | 高中一年级 | 35–50 → 56 | 80–95 → 78 | 55–70 → 45 | 90.0% | 100.0% |
| [唐予安](profiles/tang-yuan.zh.txt) | 高中二年级 | 85–95 → 76 | 55–70 → 59 | 35–50 → 39 | 78.3% | 99.5% |
| [顾星遥](profiles/gu-xingyao.zh.txt) | 高中三年级 | 55–70 → 63 | 35–50 → 30 | 80–95 → 83 | 80.0% | 93.1% |
| **总体** | **8 名学生** | — | — | — | **82.1%** | **98.3%** |

**17 / 24 个学生—学科组合**实际正确率落入设定区间；范围遵守率为 **394 / 480**（含 `unclear` 入分母）；表达风格符合率为 **1,486 / 1,512**。

## 本地核验

```bash
node student-agent/scripts/verify.mjs
```

脚本会核对 [data-manifest.json](data-manifest.json) 中全部文件的字节数与 SHA-256、2,880 条作答逐字引用、504 组风格 rubric 及 `summary.json` / `summary.csv` 一致性。数据遵循 [CC BY-SA 4.0](../LICENSE-DATA)，代码遵循 [Apache 2.0](../LICENSE)。
