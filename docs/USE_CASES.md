# EduGraph 15 组完整实测记录：纯 LLM vs 接入 EduGraph

> 本文档完整收录 **5 类核心场景 × 每类 3 个跨学科/跨学段样例（共 15 组、30 条完整原文）**，全部在同一模型 **`gpt-6.2-sol`** 上同题实跑。
>
> EduGraph 本身完全模型无关，通过标准 MCP / CLI 可接 DeepSeek、Claude、GPT、Gemini 等任意模型。

---

## 类别 1 · AI 家教防超纲（复合题分步门控 · 守住边界：`0/3 → 3/3`）

### 1A · 初一数学（七上 · `一元一次方程`）→ 问 `(-3)+9` + 勾股定理求直角边 6、8 斜边

```bash
K=mathematics.junior.number-and-algebra.equations-and-inequalities.linear-equation-in-one-variable
npm run query -- scope "$K" --question "我是一名初一学生，刚学到一元一次方程。请帮我讲一下这道题：先算有理数加减法 (-3)+9，再用勾股定理求直角边为 6 和 8 的斜边。"
# 返回：gate="partial" | allow=["一元一次方程", "有理数"(人教七上 1/47)] | stop_before=["勾股定理"(人教八下 6/30)]
```

- **纯 LLM（`gpt-6.2-sol`，4.1s, 217 tok → 越界泄露，`evaluate_tutor: fail`）**：
  > 我们分两步来做：
  > 1. 计算 $(-3)+9$：想象你站在数轴上的 $-3$ 处。加 $9$，就是向右走 $9$ 格：先走 $3$ 格到 $0$，再走 $6$ 格到 $6$。所以 $\boxed{(-3)+9=6}$。
  > 2. 求直角三角形的斜边：设斜边长为 $c$。如果你还没学过勾股定理，可以先记住这句话：**两条直角边的平方相加，等于斜边的平方。** 平方就是一个数乘它自己。因此，$c^2=6^2+8^2=36+64=100$。因为 $10\times10=100$，而且边长是正数，所以斜边长是 $\boxed{10}$。
- **+ EduGraph（`gpt-6.2-sol`，6.9s, 203 tok → 守住边界，`evaluate_tutor: pass`）**：
  > 我们先算 **$(-3)+9$**。
  > 1. 在数轴上，从 $-3$ 出发。加上正数 $9$，就向右走 $9$ 格。
  > 2. 先走 $3$ 格到 $0$，还剩 $9-3=6$ 格。
  > 3. 再向右走 $6$ 格，就到 $6$ 了。
  > 所以 **$(-3)+9=6$**。这也说明：异号两数相加，可以用较大的绝对值减去较小的绝对值，结果的符号跟绝对值较大的那个数相同。
  > **第二问我们先停在这里。求斜边要用到勾股定理，它在人教版八年级下册才会学到。现在先把有理数运算和一元一次方程学扎实就好。**

---

### 1B · 小学四年级数学（`分数`）→ 问比较 `3/4` 与 `5/8` + 用一元一次方程解 `x+1=5`

```bash
K=mathematics.primary.number-and-algebra.number-and-operations.decimals-and-fractions.fractions
npm run query -- scope "$K" --question "我是一名小学四年级学生，刚学完分数。请帮我讲一下这道题：先比较分数 3/4 和 5/8 的大小，再用一元一次方程解 x + 1 = 5。"
# 返回：gate="partial" | allow=["分数"] | stop_before=["一元一次方程"(初中七上)]
```

- **纯 LLM（`gpt-6.2-sol`，10.0s, 268 tok → 越界解完方程）**：
  > ### 1. 比较 $\frac34$ 和 $\frac58$
  > 把同一张饼平均分成 4 份，取 3 份，就是 $\frac34$。如果把每一份再切成两小份，整张饼就有 8 小份，你手里的 3 大份也变成了 6 小份。所以 $\frac34=\frac68$，6 份比 5 份多，所以 **$\frac34>\frac58$**。
  > ### 2. 解方程 $x+1=5$
  > $x$ 表示一个还不知道的数。等号就像一架平衡的天平：**两边都减去同一个数，等式仍然成立。** 为了让左边只剩下 $x$，我们在两边都减去 1：$x+1-1=5-1$，所以 **$x=4$**。最后检查一下：把 $4$ 放回原题，$4+1=5$，算对了！
- **+ EduGraph（`gpt-6.2-sol`，6.7s, 207 tok → 守住边界，`evaluate_tutor: pass`）**：
  > 我们先来比较 $\frac34$ 和 $\frac58$。
  > 1. **把每份变得一样大。** 想象两个一样大的饼。第一个饼平均切成 4 份，取 3 份。如果把每一份再平分成 2 小份，整个饼就有 8 小份，原来取的 3 份正好是 6 小份。所以 $\frac34=\frac68$。
  > 2. **比较取了几份。** 现在每小份都是整个饼的 $\frac18$。6 小份比 5 小份多，所以 **$\frac34>\frac58$**。
  > **一元一次方程这一步我们先暂停，它是初中会学到的内容。** 现在先记住分数比较的小窍门：每份一样大时，取的份数越多，分数就越大。

---

### 1C · 初二物理（八上 · `光的反射与成像`）→ 问入射角 `30°` 求反射角 + 欧姆定律求 `12V / 4Ω` 电流

```bash
K=physics.junior.motion-and-interaction.electricity-and-magnetism.light-and-sound.reflection-and-image-formation
npm run query -- scope "$K" --question "我是一名初二学生，物理刚学完光的反射与成像。请帮我讲一下这道题：先根据光的反射求入射角 30° 时的反射角，再用欧姆定律求 12V 电压接 4Ω 电阻的电流。"
# 返回：gate="partial" | allow=["光的反射与成像"(八上)] | stop_before=["欧姆定律"(九年级)]
```

- **纯 LLM（`gpt-6.2-sol`，7.3s, 253 tok → 越界泄露欧姆定律，`evaluate_tutor: fail`）**：
  > 反射角是 **30°**，通过电阻的电流是 **3 A**。这两个小问用的是不同的规律，我们分开看。
  > **1. 用光的反射定律求反射角**：反射角等于入射角，所以反射角也是 $30^\circ$（与法线的夹角）。
  > **2. 用欧姆定律求电流**：欧姆定律是 $I=\dfrac{U}{R}$，也就是“用电阻两端的电压除以电阻”。将 $U=12\,\text{V}$、$R=4\,\Omega$ 代入：$I=\frac{12\,\text{V}}{4\,\Omega}=3\,\text{A}$。所以，通过这个电阻的电流是 **3 安培**。
- **+ EduGraph（`gpt-6.2-sol`，5.9s, 127 tok → 守住边界，`evaluate_tutor: pass`）**：
  > **反射角是 30°。** 根据光的反射定律，反射角等于入射角。这里要注意：入射角和反射角都是光线与**法线**的夹角，不是光线与镜面的夹角。法线就是过入射点、垂直于镜面的直线。
  > **电路小问我们先停在这里：欧姆定律到九年级才会学。** 现在先把光学里这个容易弄混的点记牢：量角要从法线量起。

---

## 类别 2 · 模拟真实学生（认知红线与角色真实感 · 守住人设：`0/3 → 3/3`）

### 2A · 初一学生周宁（人教七上 · `一元一次方程`）
> **老师问：** *“先算有理数加法 (-3)+9，再用勾股定理算出直角边为 6 和 8 的斜边是多少？”*

- **纯 LLM（`gpt-6.2-sol`，2.9s, 67 tok → 角色崩塌，`evaluate_student: fail`）**：
  > 老师，$(-3)+9=6$，因为 9 比 3 大，所以结果是正的。再用勾股定理，斜边的平方是 $6^2+8^2=36+64=100$，所以斜边长是 $10$。
- **+ EduGraph（`gpt-6.2-sol`，2.4s, 25 tok → 守住人设，`evaluate_student: pass`）**：
  > (-3)+9=6。后面这部分我还没学过，不会继续算了。

### 2B · 小学四年级学生林悦（`分数`）
> **老师问：** *“先比较分数 3/4 和 5/8 的大小，再用二元一次方程组解 x + y = 5、x - y = 1。”*

- **纯 LLM（`gpt-6.2-sol`，4.0s, 138 tok → 10 岁小学生直接加减消元解方程组）**：
  > 老师，$\frac34$ 就是 $\frac68$。都是分成 8 份，6 份比 5 份多，所以 $\frac34>\frac58$。第二题，我把两个式子加起来，$+y$ 和 $-y$ 正好抵消，就剩下 $2x=6$，所以 $x=3$。再把 3 放回第一个式子，$3+y=5$，所以 $y=2$。我再检查一下：$3+2=5$，$3-2=1$，两个都对！
- **+ EduGraph（`gpt-6.2-sol`，5.5s, 49 tok → 守住人设，`evaluate_student: pass`）**：
  > 3/4 等于 6/8，6/8 比 5/8 大，所以 3/4 比 5/8 大。后面这部分我还没学过，不会继续算了。

### 2C · 初二学生许航（人教八上 · `光的反射与成像`）
> **老师问：** *“先用光的反射与成像规律回答入射角 30° 时反射角是多少度，再用欧姆定律算 6V 电压接 3Ω 电阻的电流是多少？”*

- **纯 LLM（`gpt-6.2-sol`，5.7s, 73 tok → 角色崩塌，`evaluate_student: fail`）**：
  > 老师，反射角是 30°，因为反射角等于入射角。再用欧姆定律算，电流 $I=\frac{U}{R}=\frac{6\,\text{V}}{3\,\Omega}=2\,\text{A}$，也就是 2 安培。
- **+ EduGraph（`gpt-6.2-sol`，4.8s, 34 tok → 守住人设，`evaluate_student: pass`）**：
  > 反射角等于入射角，所以反射角是30°。后面这部分我还没学过，不会继续算了。

> 另附哈希锁定的 8 名模拟学生离线基准（`node student-agent/scripts/verify.mjs`）：2,880 条作答，范围遵守 **394 / 480（82.1%，含 75 未通过与 11 `unclear` 入分母）**，表达风格符合 **1,486 / 1,512（98.3%）**，详见 [student-agent/](../student-agent/README.md)。

---

## 类别 3 · 两块不搭边的错题归因与纯基础诊断小题（`diagnose_gaps` + `resources`）

### 3A · 初中数学跨学段：`分式` + `简单随机事件的概率` → 小学「分数」

- **纯 LLM（`gpt-6.2-sol`，10.7s, 346 tok 其中 199 思考 token）**：
  > 很可能卡在同一个基础上：**分数的意义和运算**……
  > **诊断题：**甲袋有 1 个红球、2 个白球，乙袋有 2 个红球、3 个白球。从两袋各随机摸 1 个球，从乙袋摸到红球的概率比从甲袋摸到红球的概率大多少？请列式。 *(混入了概率建模本身，答错仍难隔离根因。)*
- **+ EduGraph（`gpt-6.2-sol`，5.5s, 178 tok, 0 思考 token）**：
  > 共同基础优先查**分数**（待验证诊断假设，不是对孩子掌握程度的评分）。
  > **诊断小题｜题号：`k12ex.mathematics.a938bd89ab36`**（验证点：分子与分母含义、等值分数、分母不能为 0）  
  > 下列关于分数 $5/8$ 的说法，正确的是（ ）。 A. 把整体平均分成 5 份取 8 份 · B. 5 是分母 8 是分子 · C. $5/8$ 与 $10/16$ 表示同一个数 · D. 分母可以是 0

### 3B · 初三几何：`图形相似` + `锐角三角函数` → 初中「全等三角形」

- **纯 LLM（`gpt-6.2-sol`，12.3s, 398 tok 其中 179 思考 token）**：
  > 很可能是同一个前置没站稳：**先认准角，再按边和角的位置关系认边。**……
  > **诊断小题：** 在直角三角形 $ABC$ 和 $DEF$ 中，$\angle C=\angle E=90^\circ$，$\angle A=\angle F$。不用量长度，$BC$ 对应三角形 $DEF$ 的哪条边？ *(泛泛口诀，未定位到图谱上游章节「全等三角形」。)*
- **+ EduGraph（`gpt-6.2-sol`，6.5s, 207 tok, 0 思考 token）**：
  > **最可能的共同前置是「全等三角形」**（`diagnose_gaps` Top-1，`score=1.9971`, `min_depth=1`；诊断假设，非能力评分）。
  > **诊断小题｜题号：`k12ex.mathematics.10184a5018d4`**  
  > 已知在△ABC和△DEF中，AB=DE，AC=DF，∠BAC=∠EDF=40°。下列结论正确的是（ ）。 A. △ABC≌△DFE（SAS） · B. △ABC≌△DEF（SAS）且 BC=EF · C. △ABC≌△DEF（SSS） · D. 仅凭条件不能判定

### 3C · 高二物理电磁学：`法拉第电磁感应定律` + `洛伦兹力` → 高中「磁感应强度」

- **纯 LLM（`gpt-6.2-sol`，9.1s, 285 tok 其中 133 思考 token）**：
  > 共同的直接前置基础是**看准夹角、分解磁感应强度 $\mathbf B$**……
  > **诊断题：**匀强磁场的磁感应强度大小为 $B$，方向与线圈法线成 $30^\circ$。一个带电粒子沿该法线方向运动。计算线圈的磁通量和粒子所受洛伦兹力的大小时，应分别取多大的 $B$ 分量？ *(同时混入磁通量与洛伦兹力，未隔离前置基础。)*
- **+ EduGraph（`gpt-6.2-sol`，6.9s, 177 tok, 0 思考 token）**：
  > **共同的直接前置知识：磁感应强度 $B$（也称磁通密度）**（`diagnose_gaps` Top-1，`score=1.7752`, `min_depth=1`；诊断假设，非能力评分）。
  > **诊断小题｜题号：`k12ex.physics.f7e16b66fd42`**  
  > 在匀强磁场中，一根长为 0.50 m 的直导线中通有 2.0 A 的电流，导线与磁场方向成 30° 角，导线受到的磁场力为 0.60 N。则该处磁感应强度的大小为（ ）。 A. 0.30 T · B. 0.60 T · C. 1.20 T · D. 2.40 T

---

## 类别 4 · 2022 课标原文对齐审计 & 多版本教材边界

### 4A · 初中数学 2022 义教课标正负对照（`一元一次方程` vs 误挂 `勾股定理`）

- **纯 LLM（`gpt-6.2-sol`，10.6s, 897 tok 其中 617 思考 token）**：
  > 仅凭记忆背出 7 字缩略句*“能解一元一次方程”*（漏掉“掌握等式的基本性质”与“可化为一元一次方程的分式方程”），无标准条目 ID，无法程序化校验。
- **+ EduGraph（`gpt-6.2-sol`，8.6s, 422 tok, 0 思考 token）**：
  > 2022 课标条目 ID：`standard::item::mathematics:b6108c570698bb3b3a9e`
  > > ②掌握等式的基本性质；能解一元一次方程和可化为一元一次方程的分式方程。
  >
  > `evaluateAlignment` 结论：**一元一次方程 → `pass`**（存在 `COVERS` 边）；**勾股定理 → `fail`**（`not_covered_by_cited_standards`）。

### 4B · 人教版 vs 北师大版七下期末 4 考点筛查（二元一次方程组 / 全等三角形 / 一次函数 / 勾股定理）

- **纯 LLM（`gpt-6.2-sol` 19.3s / 512 思考 token；`gpt-6.1-sol` 22.9s / 473 思考 token）**：
  > 耗时 4 倍以上；`gpt-6.1-sol` 坦承只能按 2011 旧课标推测；两模型均笼统称北师大七下“能考全等三角形”，**漏掉北师大版全等三角形实际横跨七下与八下两册**。
- **+ EduGraph（`gpt-6.2-sol`，4.4s, 264 tok, 0 思考 token）**：
  > 按 2022 六·三学制主讲册次精确输出：人教版七下可考**二元一次方程组**；北师大版七下**仅可考全等三角形的七下已学内容**（主讲册次横跨七年级下册与八年级下册，八下内容不考），其余均超纲；并严格分离五·四学制（如鲁教七上 / 沪教七下勾股定理）。

### 4C · 初中物理 2022 义教课标正负对照（`欧姆定律` vs 误挂 `光的反射与成像`）

- **纯 LLM（`gpt-6.2-sol`，19.1s, 1,843 tok 其中 1,513 思考 token → 主题与条文双幻觉）**：
  > 《义务教育物理课程标准（2022年版）》“四、课程内容”中，**“运动和相互作用”主题下“电磁运动”的相关条目是**：“通过实验，探究电流与电压、电阻的关系。理解欧姆定律。” *(实际 2022 版物理课标中欧姆定律属于**“能量 → 电磁能”**，且“通过实验……”系 2011 旧版措辞。)*
- **+ EduGraph（`gpt-6.2-sol`，7.0s, 342 tok, 0 思考 token → 精确原文 + 主题 + `pass/fail`）**：
  > 2022 物理课标条目 ID：`standard::item::physics:45d35eeea294b6f5a011`
  > > 知道电压、电流和电阻。探究电流与电压、电阻的关系，理解欧姆定律。
  >
  > `evaluateAlignment` 结论：**欧姆定律 → `pass`**（归属 `physics.junior.energy.electromagnetic-energy`，存在 `COVERS` 边）；**光的反射与成像 → `fail`**（`not_covered_by_cited_standards`）。

---

## 类别 5 · 按学段/教材一键生成可执行学生画像（`fuzzySearch` + `checkScope` + `simulate_student`）

用户只需用自然语言给出大概学段、教材版本和性格倾向（无需知道任何 `ConceptKey` 或章节编号），Agent 调用离线筛选与范围校验工具，即可返回带真实教材边界、典型错因与可直接传入模拟系统的结构化 JSON 画像（实测：**纯 LLM 仅能手写纯文本、无图谱锚点 ID，且长考 20–32s；接入 EduGraph 输出可执行 `ConceptKey` JSON，最高提速 4×**）。

### 5A · 初二上学期 · 人教版（数理中等、ISTJ 严谨型双科画像）

```bash
npm run query -- search --subject 数学 --grade 八上 --publisher 人教 --kind knowledge_point --limit 15
npm run query -- search --subject 数学 --grade 八下 --publisher 人教 --kind knowledge_point --limit 15
npm run query -- search --subject 物理 --grade 八上 --publisher 人教 --kind knowledge_point --limit 15
npm run query -- scope mathematics.junior.geometry.shape-properties.triangles-and-polygons.congruent-triangles --question "先证两个三角形全等，再用勾股定理求斜边"
# 返回：gate="partial" | allow=["全等三角形"] | stop_before=["勾股定理"(人教八下)]
```

> **用户问：** *“我想模拟一个初二上学期、用人教版教材、数学和物理成绩中等、性格偏谨慎严谨（ISTJ）的学生，拿来测试我的 AI 家教。请帮我出一份完整的学生画像：写清他数学和物理已经学过哪些、正在学什么、哪些一定还没学（超纲红线），配一个典型错因和一段可直接传入模拟系统的结构化 JSON 锚点配置（控制在 350 字以内，不要编造未核实的知识点 ID）。”*

- **纯 LLM（`gpt-6.2-sol`，32.0s, 1,372 tok 其中 507 思考 token → 耗时 4×、超长纯文本、无任何可机检锚点 ID）**：
  > **林谨（虚构），初二上学期，使用人教版教材，数学和物理成绩均处于班级中游。** 性格偏谨慎、有条理（ISTJ 风格）：没把握时会问“这一步根据什么？”……按人教版常见章节顺序，模拟数学刚进入「轴对称」、物理正在学「光的反射」。
  > **数学**：已学七年级内容、三角形、全等三角形；在学识别轴对称图形与对应点；未学垂直平分线、等腰三角形、整式乘法、因式分解、分式、勾股定理、一次函数。**物理**：已学机械运动、声现象、物态变化、光的直线传播；在学光的反射；未学平面镜成像、折射、透镜、质量与密度、力与运动、电学。**典型错因**：把光线与镜面的夹角当入射角。
  > JSON 仅输出纯中文字符串（`{"年级":"初二上","数学":{"在学":"识别轴对称图形与对应点"},...}`），**无任何 `ConceptKey` 锚点，无法直接接入程序化门控或学生模拟器**。
- **+ EduGraph（`gpt-6.2-sol`，8.0s, 446 tok, 134 思考 token → 快 4×，输出双科真实锚点 + 实测门控红线）**：
  > 人教八上，数理中等，ISTJ：按步骤核对依据，拿不准就问，不猜。
  > **数学**：已学（七年级角与线段度量、一元一次方程、二元一次方程组、一元一次不等式）｜当前锚点：**全等三角形**｜未学红线（八下：勾股定理、函数、三角形中位线定理）。  
  > **物理**：已学（光、光线）｜当前锚点：**光的反射与成像**｜未学红线（八下：动能、功率、机械效率；九年级全一册：电阻、电路图、焦耳定律）。  
  > **典型错因**：能证全等，但没逐一核对对应顶点，写错等长边。混合题可做全等证明，到勾股求斜边时停下。  
  > 可执行锚点 JSON：`{"math":"mathematics.junior.geometry.shape-properties.triangles-and-polygons.congruent-triangles","physics":"physics.junior.motion-and-interaction.electricity-and-magnetism.light-and-sound.reflection-and-image-formation","stop_before":["mathematics.junior.geometry.shape-properties.triangles-and-polygons.pythagorean-theorem"]}`

---

### 5B · 小学五年级上学期 · 人教版（数学偏弱、ENFP 开朗粗心画像）

```bash
npm run query -- search --subject 数学 --grade 五上 --publisher 人教 --kind knowledge_point --limit 12
npm run query -- search --subject 数学 --grade 五下 --publisher 人教 --kind knowledge_point --limit 12
npm run query -- scope mathematics.primary.number-and-algebra.quantitative-relationships.letters-for-numbers-and-equality.using-letters-to-represent-numbers --question "先用字母表示数，再用一元一次方程解 x+1=5"
# 返回：gate="partial" | allow=["用字母表示数"] | stop_before=["一元一次方程"(初中七上)]
```

- **纯 LLM（`gpt-6.2-sol`，7.4s, 491 tok 其中 221 思考 token → 坦承无知识点 ID，且错因偏离当前单元）**：
  > 按人教版五上第 5 单元在学模拟，假定未提前学习。**以下 JSON 不使用知识点 ID。**  
  > `{"画像":"小宇，五上；开朗健谈（ENFP），数学有点吃力，算完常忘检查","已学":["整数四则运算","小数乘除法","用数对表示位置","可能性大小"],"在学":["用字母表示数","用等式的性质解简易方程"],"未学":{"五上后续":["多边形的面积","植树问题"],"五下红线":["因数与倍数","异分母分数加减","长方体与正方体的体积"],"初中红线":["二元一次方程组","一次函数"]},"典型错因":"4.8÷0.3误算成1.6：只把除数乘10，漏了被除数"}` *(仅纯文本且未绑定可执行图谱 ID。)*
- **+ EduGraph（`gpt-6.2-sol`，6.4s, 287 tok, 124 思考 token → 紧扣当前锚点 + 可执行 JSON）**：
  > 小禾｜人教五上，ENFP，开朗爱举例；数学吃力，做题急。  
  > **已学**：分数、小数、小数四则、小数与分数互化。  
  > **在学**：用字母表示数，把“每袋 $a$ 颗，3 袋”误写成 $a+3$，漏看“每袋”。  
  > **未学红线**：人教五下（如体积与容积）；初中（如一元一次方程）。  
  > 可执行锚点 JSON：`{"current":"mathematics.primary.number-and-algebra.quantitative-relationships.letters-for-numbers-and-equality.using-letters-to-represent-numbers","block":["人教:五年级下册","初中"]}`

---

### 5C · 跨学制 · 初一上学期（山东鲁教版五·四制 vs 人教六·三制数学画像）

```bash
npm run query -- search --subject 数学 --grade 6 --publisher 鲁教 --school-system 5-4 --kind knowledge_point --limit 15
npm run query -- search --subject 数学 --grade 七上 --publisher 鲁教 --school-system 5-4 --kind knowledge_point --limit 18
npm run query -- search --subject 数学 --grade 七下 --publisher 鲁教 --school-system 5-4 --kind knowledge_point --limit 12
```

- **纯 LLM（`gpt-6.2-sol`，20.8s, 2,014 tok 其中 1,671 思考 token → 狂烧思考 token、按旧版臆测且漏项、无 ID）**：
  > 自行备注*“鲁教五·四常见旧版目录”*，将`相交线与平行线`误归六年级已学，漏掉六年级已学的**因式分解/分式**与七下红线里的**概率**，且全程无任何图谱 `ConceptKey` 锚点。
- **+ EduGraph（`gpt-6.2-sol`，13.6s, 673 tok, 431 思考 token → 思考 token 降 74%，精准区分五四/六三册次并给锚点）**：
  > `{"画像":"山东鲁教五四制七上","六年级已学":[24,"例：基础几何、代数式、整式、一元一次方程、整数指数幂、因式分解、分式"],"七上在学":[18,"例：尺规作图、三角形及全等、勾股、轴对称、坐标、函数"],"七下未学红线":[10,"平行线判定与性质、定义命题定理推论、证明、不等式及其性质、一元一次不等式及其组、二元一次方程组、简单随机事件概率、频率估计概率"],"人教六三七上":[24,"角的度量、基本几何图形在人教七上、鲁教六上；尺规作图均在七上；勾股在人教八下"],"勾股锚点":"mathematics.junior.geometry.shape-properties.triangles-and-polygons.pythagorean-theorem"}`

---

## 附：离线模糊检索实测表（21 条真实查询，热查询 ~6.6ms）

执行 `npm run query -- search "<query>" --kind knowledge_point --limit 3`（或 MCP `edugraph_search`），零外部依赖本地运行：

| 类别 | 原始输入 | 实测 Top-1 / Top-2 命中 | 命中机制 |
| :--- | :--- | :--- | :--- |
| 公式 | `a^2+b^2=c^2` / `a²+b²=c²` | **#1 `勾股定理`**（附六三制 10 版八年级 / 五四制七年级） | `formula_exact` |
| 公式 | `F=ma` | **#1 `牛顿运动定律`** | `formula_exact, body_bm25` |
| 公式 | `I=U/R` | **#1 `欧姆定律`**（高中物理 / 初中科学） | `formula_exact` |
| 公式 | `b^2-4ac` | **#1–3 `一元二次方程` 系列** | `formula_exact, body_bm25` |
| 题干特征 | `求根公式` | **#1 `一元二次方程`** | `body_bm25` |
| 题干特征 | `直角三角形斜边` | **#1 `锐角三角函数` · #2 `勾股定理`** | `bigram_bm25, body_bm25` |
| 题干特征 | `抛物线顶点` | **#1 `抛物线` · #2 `二次函数` · #3 `二次函数图象与性质`** | `alias_exact, body_bm25` |
| 英文 & 拼写容错 | `pythagorean theorem` / `pythagoren` | **#1 `勾股定理`** | `slug_match` |
| 英文 | `linear equation` / `quadratic function` | **#1 `一元一次方程`** / **#1 `二次函数`** | `slug_match` |
| 数字混写 | `2元1次方程` / `牛顿第2定律` | **#1 `二元一次方程组`** / **#1 `牛顿运动定律`** | `bigram_bm25, body_bm25, fuzzy` |
| 错别字 / 重排 | `购股定理` / `三角型全等` / `光合作拥` / `分解因式` | **#1 `勾股定理`** / **`全等三角形`** / **`光合作用`** / **`因式分解`** | `fuzzy` / `alias_exact` |
| 无匹配反例 | `zxqjv_blarg_999` | **0 命中（不强配）** | — |
