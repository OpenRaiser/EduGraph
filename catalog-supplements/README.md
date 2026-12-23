# 教材目录补录

本目录在不改动受 SHA-256 校验保护的 `v0.34.0` 原始发布包前提下，提供三类构建期教材目录补录：

1. **`china-textbook.json`**：取自 [ChinaTextbook 固定版本](https://github.com/TapXWorld/ChinaTextbook/tree/e2b3f62213c77bb8c33c5be355f97625ea1b8b61)，为已有来源补录原书章节标题、页码与证据。
2. **`smartedu-textbooks.json`**：取自国家中小学智慧教育平台（[SmartEdu](https://basic.smartedu.cn/tchMaterial)，`tch_material` 快照 `493379552`），新增 **310** 册已核验原书目录（含 309 册依据 2022 年版义务教育课标修订的 2024–2026 版新教材与 1 册高中英语教材），在原书版权页有载时保留 `curriculum_standard_year`、`edition_year`、`printing_year`、`school_system`、`isbn` 与平台官方详情页来源。
3. **`regional-textbooks.json`**：针对 `ChinaTextbook` 与国家平台 `tch_material` 未覆盖的地方通用教材（沪教版小学 1–2 年级英语五·四/六·三两套、沪教五·四制小学数学三至五下、上海五·四制牛津/新世纪英语过渡版、沪少版五·四制美术六七年级）及 10 册已有理科残缺/乱码目录，参考 [教师之家（renjiaoshe.com）](https://www.renjiaoshe.com/) 单册课文目录（35 册）与公开课程目录（8 册沪教六·三制低年级英语暂注出版社主页），整理补录与修复共 **43** 册参考目录（**976** 条章节，统一标记 `toc_verification: "reference"` 与原书 PDF 核验区分；强制校验单册链接、学段/年级/学制一致性、去重、无 HTML 实体与资源下载噪声，未取得版权页依据的版次、课标年份、ISBN 与印刷页码显式留空）。

旧数据包、校验值和原有知识点关联保持原样。

## 构建与核对

1. 在仓库根目录运行 `npm run check`，构建书架与学生档案共用的资源，检查来源文件、标识、目录层级与发布包。
2. 运行 `node scripts/export-volumes.mjs volumes.json`。先查看 `stats` 中的缺目录、无标题、局部缺标题及仅有参考标题数量，再逐册查看 `groups[].editions[].directories`。仅有章节行不代表已取得原书标题。
3. 在 `dist/data/manifest.json` 中比较 `sourceViews.releaseCounts` 与 `sourceViews.counts`。前者保留 v0.34.0 的原始统计，后者统计加入补录后的来源目录。多个来源可以指向同一卷册。同一册的原有章节明细、另列的原书单元目录和历史版本分别保留。

## 数据约定

- `china-textbook.json` 的 `books` 为补录的原书目录。按锁定版本、原文件、来源标识和卷册标识核对。分卷 PDF 的链接指向第一分片，证据页按合并后的 PDF 计数。目录项按原书顺序排列，层级由 `level` 指定。构建时按层级路径生成新标识，后续更新需核实顺序变化对已保存章节的影响。
- `restored_titles` 为同一章节标识上缺失的短标题。按原记录的层级、顺序、印刷页和原书证据核对。已有标题不覆盖。只补部分标题时，`chapter_count` 记录原始目录条数，用于检查结构变化。
- `pdf_pages` 或 `pdf_page` 是证据在 PDF 中的页序，从 1 开始。`page_start` 是原书印刷起始页。原书只标节起页、使用 S1 等特殊页码或识别结果不可靠时，对应章的整数起页留空。
- 以章、单元或主要课次为基本范围，部分书补录到节。两册科学活动手册采用正文单元标题，标为 `section-headings`。音乐教材若只列课次，括号内用首支曲目区分。沪教版九年级下册音乐文件受损，保留恢复的目录页码，并用[同版目录](https://www.renjiaoshe.com/yinyue/hujiaoban/)核对标题。
- 沪教版英语八年级上册原有两条无标题、无页码且无知识点关联的来源记录。按 `prior_chapter_ids` 保留可选的原始记录，另外展示原书目录。原书参考目录和已有章节明细不按序号相互继承进度。
- 新章节均带 `uncertain: true`。没有同版原书的记录保留原始顺序，不能凭封面、相近年级、另一版目录或知识点名称推断课名。选择章节不增加知识点关联。

## 章节与知识点

构建时，所有教材均写入资源分片的 `directories` 数组。每份目录使用 `book`、`origin`、`chapters`。章节下统一保存 `label` 和 `teaches`，原始标识保持不变。客户端读取旧格式的适配对象只在内存中生成。卷册目录可由 `node scripts/export-volumes.mjs volumes.json` 一次性导出。

- `recovered_titles` 按已有章节标识补齐能够对应的标题，不添加新教材或新章节。
- `evidence` 中有基于已有目录或原页的依据和本地检索的题名候选。多语言检索使用 `Xenova/paraphrase-multilingual-MiniLM-L12-v2`，固定版本 `2c4055b12046f11709e9df2c122e59ffbdc2f900`，按学科、学段检索。已保留实际使用的候选，常规构建无需下载模型。检索结果不会自动设为主讲知识点。
- `scripts/chapter-alignment.mjs` 统一生成关联。新关联通过 `method`、`review_status`、`confidence` 和 `reason` 说明依据。规则分数不等同于实测准确率。`related` 仅作查找入口，不统计为教学内容匹配，也不用于推断进度。
- `manifest.chapterAlignment` 统计构建输入，含多份印本中的重复章节。导出的 `stats` 按书架合并重复印本，统计原有关联、自动匹配、内容候选、仅供检索和未关联五类。原有关联可含原数据中的不确定记录。
