# 2026 年中考数学考情与 EduGraph 图谱覆盖评测报告

**评测版本**　EduGraph v0.34.0  
**评测范围**　53 套中考数学试卷、1,320 道试题、143 个知识点、144 道图谱练习题  
**分析方式**　只读统计、知识点语义映射、前置依赖路径审计。未修改任何数据文件。

---

## 一、核心结论

| 评测指标 | 结果 |
|---|---:|
| 原始考点标签种类 | 1,584 |
| 考点标签累计出现频次 | 2,331 |
| Top 30 考点累计频次 | 300 |
| Top 30 占全部标签频次 | 12.87% |
| Top 30 映射到的不同 ConceptKey 数量，含近似映射 | 26 |
| 上述节点现有练习题，去重后 | 27 道 |
| 图谱内部 `PREREQUISITE` 边 | 122 条 |
| 建议 v0.35.0 新增或拆分知识点 | 26 个 |
| 建议新增前置依赖边 | 18 条 |
| 建议调整原有前置依赖边 | 1 条 |

**最值得优先解决的三个问题**

1. **函数解析式求解的粒度不足。** 一次函数和二次函数待定系数法分别出现 17 次、28 次，共用一个只有 1 道练习题的通用节点。全量标签中，包含待定系数法的考点累计达到 54 次。
2. **几何证明类知识点过于集中。** 相似三角形判定与性质的常见同义标签归并后累计 41 次，目前主要由“图形相似”节点承载，仅有 2 道练习题。
3. **练习库缺乏考情差异化配置。** 143 个知识点中，142 个各有 1 道练习题，只有“图形相似”拥有 2 道。现有题量无法支撑高频知识点的分层训练和稳定掌握度评测。

---

## 二、Top 30 高频考点与 ConceptKey 热力映射

### 2.1 统计口径

- 按 `kp_tag_frequencies` 原始频次降序排列，同频保持文件原顺序。
- 每百题频次计算为考点频次除以 1,320 后乘以 100。由于一道题可包含多个考点，该指标允许重复计数。
- 练习题数量按 `exercises.jsonl` 中的 `kp_keys` 精确匹配并按练习题唯一键去重。
- 下表所有 ConceptKey 均省略统一前缀 **`mathematics.junior.`**，其余部分为现有数据中的实际键名。
- 每个考点选取一个主映射节点。方法与对象交叉时优先使用方法节点。

**映射等级**

| 标记 | 含义 |
|---|---|
| 精 | 现有节点与考点核心语义直接对应 |
| 法 | 已有通用方法节点，缺少特定应用对象的独立节点 |
| 粗 | 现有上位节点或复合节点可以承载，缺少独立细分技能 |
| 邻 | 缺少对应知识点，只能使用语义邻近节点进行参考映射 |

### 2.2 Top 30 映射明细

| 排名 | 原始考点 | 频次 | 每百题 | ConceptKey（省略统一前缀） | 练习题 | 映射 |
|---:|---|---:|---:|---|---:|:---:|
| 1 | 二次函数→待定系数法求解析式 | **28** | 2.12 | `number-and-algebra.functions.algebraic-methods-for-functions.method-of-undetermined-coefficients` | 1 | 法 |
| 2 | 一次函数→待定系数法求解析式 | **17** | 1.29 | `number-and-algebra.functions.algebraic-methods-for-functions.method-of-undetermined-coefficients` | 1 | 法 |
| 3 | 一元一次不等式组的解法 | **16** | 1.21 | `number-and-algebra.equations-and-inequalities.system-of-one-variable-linear-inequalities` | 1 | 粗 |
| 4 | 几何变换→旋转的性质 | **14** | 1.06 | `geometry.shape-transformations.translation-and-rotation.rotation-and-basic-properties` | 1 | 精 |
| 5 | 概率→简单随机事件的概率计算 | **14** | 1.06 | `statistics-and-probability.random-event-probability.probability-of-a-simple-event` | 1 | 精 |
| 6 | 数与式→有理数→科学记数法 | **12** | 0.91 | `number-and-algebra.numbers-and-expressions.rational-and-real-numbers.scientific-notation` | 1 | 精 |
| 7 | 统计→用样本估计总体 | **11** | 0.83 | `statistics-and-probability.sampling-and-data-analysis.statistical-inference.data-based-judgment-and-prediction` | 1 | 邻 |
| 8 | 勾股定理的应用 | **11** | 0.83 | `geometry.shape-properties.triangles-and-polygons.pythagorean-theorem` | 1 | 粗 |
| 9 | 相似三角形的判定与性质 | **10** | 0.76 | `geometry.shape-transformations.similarity-and-homothety.similar-figures` | 2 | 粗 |
| 10 | 二元一次方程组的应用→根据实际问题列方程组 | **10** | 0.76 | `number-and-algebra.equations-and-inequalities.system-of-two-variable-linear-equations` | 1 | 粗 |
| 11 | 三角形中位线定理 | **10** | 0.76 | `geometry.shape-properties.triangles-and-polygons.triangle-midsegment-theorem` | 1 | 精 |
| 12 | 代数式求值→整体代入法 | **10** | 0.76 | `number-and-algebra.numbers-and-expressions.algebraic-and-polynomial-operations.algebraic-expression` | 1 | 粗 |
| 13 | 概率→古典概型 | 9 | 0.68 | `statistics-and-probability.random-event-probability.probability-of-a-simple-event` | 1 | 邻 |
| 14 | 几何体→三视图→主视图 | 9 | 0.68 | `geometry.shape-transformations.projection-and-views.three-view-drawing` | 1 | 粗 |
| 15 | 实数运算→零指数幂与负整数指数幂 | 9 | 0.68 | `number-and-algebra.numbers-and-expressions.algebraic-and-polynomial-operations.powers-with-integer-exponents` | 1 | 粗 |
| 16 | 一元一次不等式的解法 | 8 | 0.61 | `number-and-algebra.equations-and-inequalities.linear-inequality-in-one-variable` | 1 | 粗 |
| 17 | 二元一次方程组的应用 | 8 | 0.61 | `number-and-algebra.equations-and-inequalities.system-of-two-variable-linear-equations` | 1 | 粗 |
| 18 | 代数→因式分解→平方差公式 | 8 | 0.61 | `number-and-algebra.numbers-and-expressions.algebraic-and-polynomial-operations.factorization` | 1 | 粗 |
| 19 | 尺规作图→角平分线的作法 | 8 | 0.61 | `geometry.shape-properties.straightedge-and-compass-construction` | 1 | 粗 |
| 20 | 一元二次方程根的判别式 | 8 | 0.61 | `number-and-algebra.equations-and-inequalities.quadratic-equation` | 1 | 粗 |
| 21 | 统计与概率→数据的分析→中位数 | 7 | 0.53 | `statistics-and-probability.sampling-and-data-analysis.central-tendency.median` | 1 | 精 |
| 22 | 反比例函数→图象上点的坐标特征 | 7 | 0.53 | `number-and-algebra.functions.inverse-proportional-functions.inverse-proportional-graph-and-properties` | 1 | 粗 |
| 23 | 圆→圆周角定理 | 7 | 0.53 | `geometry.shape-properties.circle-properties.perpendicular-chord-inscribed-angle-tangent` | 1 | 粗 |
| 24 | 数与代数→有理数→科学记数法 | 7 | 0.53 | `number-and-algebra.numbers-and-expressions.rational-and-real-numbers.scientific-notation` | 1 | 精 |
| 25 | 实数运算→特殊角三角函数值 | 7 | 0.53 | `geometry.shape-transformations.similarity-and-homothety.trigonometric-functions-of-acute-angles` | 1 | 粗 |
| 26 | 分式的化简求值 | 7 | 0.53 | `number-and-algebra.numbers-and-expressions.integral-and-fractional-expressions.fractional-expression` | 1 | 粗 |
| 27 | 实数运算→算术平方根 | 7 | 0.53 | `number-and-algebra.numbers-and-expressions.square-principal-and-cube-roots` | 1 | 粗 |
| 28 | 实数运算→绝对值 | 7 | 0.53 | `number-and-algebra.numbers-and-expressions.opposite-numbers-and-absolute-values.absolute-value` | 1 | 精 |
| 29 | 几何证明→全等三角形的判定与性质 | 7 | 0.53 | `geometry.shape-properties.triangles-and-polygons.congruent-triangles` | 1 | 粗 |
| 30 | 平行线的性质→两直线平行，同位角相等 | 7 | 0.53 | `geometry.shape-properties.lines-and-angles.parallel-lines-criteria-and-properties` | 1 | 粗 |

> 第 9 名对应的完整有效键为 `mathematics.junior.geometry.shape-transformations.similarity-and-homothety.similar-figures`。
>
> 第 31 名“数与式→科学记数法”同样出现 7 次，按照原始排序规则未列入 Top 30，已纳入后续同义标签归并。

### 2.3 映射覆盖质量

| 映射类型 | 标签数 | 累计频次 | 占 Top 30 频次 |
|---|---:|---:|---:|
| 精确对应 | 7 | 71 | 23.67% |
| 通用方法共用 | 2 | 45 | 15.00% |
| 上位或复合节点承载 | 19 | 164 | 54.67% |
| 仅有邻近节点 | 2 | 20 | 6.67% |
| **合计** | **30** | **300** | **100%** |

按照上述偏严格的技能粒度评测标准，**76.33% 的 Top 30 考点频次仍存在独立技能表达不足的问题**。这一比例属于人工语义映射评估，不能直接解释为图谱知识缺失率。

尤其需要注意两处邻近映射。

- **用样本估计总体**已有总体与样本、样本均值估计、样本方差估计等节点。泛化的总体估计及基于样本频率的总体数量估计仍缺少对应节点。
- **古典概型**已有简单随机事件概率、列表法、树状图法。有限等可能样本空间及其概率计算原理缺少独立表达。

### 2.4 领域热力与练习供给

| 领域 | Top 30 标签数 | 真题标签频次 | 热度占比 | 主映射节点数 | 对应练习题 |
|---|---:|---:|---:|---:|---:|
| 数与代数 | 16 | 169 | 56.33% | 13 | 13 |
| 图形与几何 | 10 | 90 | 30.00% | 10 | 11 |
| 统计与概率 | 4 | 41 | 13.67% | 3 | 3 |
| **合计** | **30** | **300** | **100%** | **26** | **27** |

**数与代数应作为下一版本练习扩充的第一优先领域。** 统计与概率虽然累计频次相对较低，但存在明显的独立知识点缺口。

---

## 三、考点归并与图谱粒度诊断

### 3.1 原始标签分散造成的热度低估

1,584 个原始考点标签中，有 **1,291 个仅出现一次，占 81.50%**。直接使用原始标签排名容易低估跨分类路径出现的相同技能。

以下使用全量标签进行保守归并。对于名称明确的考点，去除分类路径并合并常见文字变体。涉及待定系数法时保留函数类型。

| 归并考点 | 代表性原始频次 | 归并后频次 | 当前主节点练习题 | 诊断 |
|---|---:|---:|---:|---|
| 相似三角形判定与性质 | 10 | **41** | 2 | 缺少专门的相似三角形技能节点 |
| 二次函数待定系数法 | 28 | **30** | 1 | 与其他函数共用方法节点 |
| 全等三角形判定与性质 | 7 | **27** | 1 | 判定和性质混合 |
| 科学记数法 | 12 | **26** | 1 | 节点明确，练习明显不足 |
| 用样本估计总体 | 11 | **23** | 1，邻近映射 | 缺少通用估计与比例估计 |
| 一次函数待定系数法 | 17 | **19** | 1 | 与二次函数共用方法节点 |
| 一元一次不等式组的解法 | 16 | **19** | 1 | 概念与求解技能混合 |
| 简单随机事件的概率计算 | 14 | **19** | 1 | 需要扩充训练 |
| 特殊角三角函数值 | 7 | **19** | 1 | 缺少独立求值技能 |
| 旋转的性质 | 14 | **18** | 1 | 节点明确，练习不足 |
| 中位数 | 7 | **17** | 1 | 节点明确，练习不足 |
| 合并同类项 | 6 | **15** | 1，整式节点 | 缺少独立运算技能 |
| 整体代入法 | 10 | **12** | 1 | 代数式节点过粗 |
| 主视图 | 9 | **12** | 1 | 可先增加视图方向属性 |
| 圆周角定理 | 7 | **12** | 1 | 多个圆定理共用节点 |

归并后频次是标签出现次数的加总。脱敏元数据不提供完整逐题标签集合，因此无法进一步计算跨标签去重后的题目数量。

### 3.2 高频考点集中到同一粗节点的情况

| 当前节点 | 集中的考点 | Top 30 累计频次 | 练习题 | 建议 |
|---|---|---:|---:|---|
| 待定系数法 | 二次函数、一次函数求解析式 | **45** | 1 | 按函数对象拆分应用技能 |
| 简单随机事件的概率 | 简单概率计算、古典概型 | **23** | 1 | 增加古典概型节点 |
| 科学记数法 | 两条分类路径下的同义标签 | **19** | 1 | 归并别名、扩充练习 |
| 二元一次方程组 | 列方程组、实际应用 | **18** | 1 | 拆分建模技能 |
| 图形相似 | 相似三角形判定与性质 | 10 | 2 | 拆分判定、性质 |
| 代数式 | 整体代入法 | 10 | 1 | 新增独立求值方法 |
| 圆的复合定理节点 | 圆周角定理及其他圆定理 | 7 | 1 | 拆分可独立评测的定理 |

其中，科学记数法属于标签规范化问题。建议直接维护同义映射，避免重复创建语义相同的知识点。

### 3.3 教材关联情况对覆盖诊断的影响

| 指标 | 数量 | 比例 |
|---|---:|---:|
| 已关联上册课目的试题 | 779 | 59.02% |
| 未关联上册课目的试题 | 541 | 40.98% |
| 未关联中属于 `OUT_OF_SCOPE` | 538 | 99.45% |
| 未关联中属于 `NO_MATCH` | 3 | 0.55% |

53 节教材课目的 `exam_count` 累计为 1,029，`primary_count` 累计为 779，存在同题关联多个课目的情况。

主关联热度最高的课目如下。

| 教材课目 | 总关联次数 | 主关联题数 |
|---|---:|---:|
| 二次函数的图象和性质 | 82 | 74 |
| 圆的有关性质 | 71 | 53 |
| 反比例函数的图象和性质 | 47 | 42 |
| 三角形全等的判定 | 59 | 41 |
| 有理数的乘方 | 41 | 41 |

部分高频考点在上册范围外高度集中。

| 考点 | 总频次 | 未关联上册频次 |
|---|---:|---:|
| 一元一次不等式组的解法 | 16 | 15 |
| 简单随机事件的概率计算 | 14 | 14 |
| 用样本估计总体 | 11 | 11 |
| 根据实际问题列二元一次方程组 | 10 | 10 |
| 古典概型 | 9 | 9 |
| 主视图 | 9 | 9 |
| 中位数 | 7 | 7 |

**评测建议**：分别维护教材课目覆盖率、知识点语义覆盖率和练习题覆盖率。541 道上册未关联试题中的绝大部分由教材范围限制产生，不能据此判断整个初中数学图谱缺失相应知识。

---

## 四、v0.35.0 知识点新增与拆分建议

### 4.1 节点设计原则

- 保留现有 ConceptKey，保障历史练习和学习记录可追溯。
- 对可独立教学、独立诊断、具有稳定考情需求的技能建立新节点。
- 对同义表述使用别名归并。
- 对仅代表观察方向、一般应用情境的差异，优先使用属性或练习标签。
- 新节点统一采用现有初中数学知识点使用的 `grade_band = "7-9"`。

以下建议键均已在现有知识点和边端点集合中核对，**26 个候选键无重名，父主题均已存在**。

完整 ConceptKey 由 `mathematics.junior.`、父主题、英文句点和建议键后缀依次拼接。

### 4.2 P0 优先新增节点，共 17 个

| 编号 | 建议节点 | 父主题（省略统一前缀） | 建议 key 后缀 | grade_band |
|---|---|---|---|---|
| N01 | 二次函数待定系数法 | `number-and-algebra.functions.algebraic-methods-for-functions` | `quadratic-function-by-undetermined-coefficients` | 7-9 |
| N02 | 一次函数待定系数法 | `number-and-algebra.functions.algebraic-methods-for-functions` | `linear-function-by-undetermined-coefficients` | 7-9 |
| N03 | 反比例函数待定系数法 | `number-and-algebra.functions.algebraic-methods-for-functions` | `inverse-proportional-function-by-undetermined-coefficients` | 7-9 |
| N04 | 相似三角形的判定 | `geometry.shape-transformations.similarity-and-homothety` | `similar-triangle-criteria` | 7-9 |
| N05 | 相似三角形的性质 | `geometry.shape-transformations.similarity-and-homothety` | `similar-triangle-properties` | 7-9 |
| N06 | 二元一次方程组建模 | `number-and-algebra.equations-and-inequalities` | `modeling-with-two-variable-linear-systems` | 7-9 |
| N07 | 一元一次不等式组求解 | `number-and-algebra.equations-and-inequalities` | `solving-one-variable-linear-inequality-systems` | 7-9 |
| N08 | 数轴表示不等式解集 | `number-and-algebra.equations-and-inequalities` | `representing-inequality-solutions-on-number-line` | 7-9 |
| N09 | 分式方程 | `number-and-algebra.equations-and-inequalities` | `fractional-equation` | 7-9 |
| N10 | 一元二次方程根的判别式 | `number-and-algebra.equations-and-inequalities` | `quadratic-discriminant` | 7-9 |
| N11 | 用样本估计总体 | `statistics-and-probability.sampling-and-data-analysis.statistical-inference` | `sample-based-population-estimation` | 7-9 |
| N12 | 样本比例估计总体数量 | `statistics-and-probability.sampling-and-data-analysis.statistical-inference` | `estimating-population-counts-from-sample-proportions` | 7-9 |
| N13 | 频率 | `statistics-and-probability.sampling-and-data-analysis.data-collection` | `relative-frequency` | 7-9 |
| N14 | 古典概型 | `statistics-and-probability.random-event-probability` | `classical-probability` | 7-9 |
| N15 | 分式有意义的条件 | `number-and-algebra.numbers-and-expressions.integral-and-fractional-expressions` | `fractional-expression-domain` | 7-9 |
| N16 | 分式化简与求值 | `number-and-algebra.numbers-and-expressions.integral-and-fractional-expressions` | `simplifying-and-evaluating-fractional-expressions` | 7-9 |
| N17 | 因式分解在分式化简中的应用 | `number-and-algebra.numbers-and-expressions.integral-and-fractional-expressions` | `simplifying-fractional-expressions-by-factoring` | 7-9 |

**P0 的额外考情依据**

- 待定系数法全量标签累计 54 次，其中二次函数 30 次、一次函数 19 次、反比例函数 5 次。
- 包含分式方程的标签累计 28 次，目前 143 个知识点中缺少独立分式方程节点。
- 包含判别式的标签累计 23 次，其中明确涉及一元二次方程的有 22 次。
- 当前 `frequency` 节点的中文名称是“频数”，需要独立表达“频率”这一相对量。

### 4.3 P1 粒度优化节点，共 9 个

| 编号 | 建议节点 | 父主题（省略统一前缀） | 建议 key 后缀 | grade_band |
|---|---|---|---|---|
| N18 | 全等三角形的判定 | `geometry.shape-properties.triangles-and-polygons` | `triangle-congruence-criteria` | 7-9 |
| N19 | 全等三角形的性质 | `geometry.shape-properties.triangles-and-polygons` | `congruent-triangle-properties` | 7-9 |
| N20 | 圆周角定理 | `geometry.shape-properties.circle-properties` | `inscribed-angle-theorem` | 7-9 |
| N21 | 算术平方根 | `number-and-algebra.numbers-and-expressions.square-principal-and-cube-roots` | `principal-square-root` | 7-9 |
| N22 | 整体代入法 | `number-and-algebra.numbers-and-expressions.algebraic-and-polynomial-operations` | `whole-expression-substitution` | 7-9 |
| N23 | 平方差公式因式分解 | `number-and-algebra.numbers-and-expressions.algebraic-and-polynomial-operations` | `difference-of-squares-factorization` | 7-9 |
| N24 | 合并同类项 | `number-and-algebra.numbers-and-expressions.algebraic-and-polynomial-operations` | `combining-like-terms` | 7-9 |
| N25 | 特殊角三角函数值 | `geometry.shape-transformations.similarity-and-homothety` | `special-angle-trigonometric-values` | 7-9 |
| N26 | 角平分线尺规作图 | `geometry.shape-properties.straightedge-and-compass-construction` | `angle-bisector-construction` | 7-9 |

### 4.4 建议暂缓拆分的知识点

| 知识点 | 建议处理方式 |
|---|---|
| 科学记数法 | 统一分类路径和别名，扩充练习 |
| 主视图、俯视图、左视图 | 在三视图节点下增加观察方向属性 |
| 中位数、众数、平均数 | 保留现有独立节点，扩充组合训练 |
| 旋转的性质 | 保留现有节点，增加几何综合练习 |
| 勾股定理的一般应用 | 通过应用层级、难度和综合标签表达 |

---

## 五、跨知识点共现与 PREREQUISITE 边审计

### 5.1 图谱基线

实际读取 `edges.jsonl` 共 473 条边。

| 边类型 | 数量 |
|---|---:|
| `REFINES` | 172 |
| `PREREQUISITE` 总数 | 301 |
| 其中初中数学内部前置边 | 122 |
| 其中通向高中数学 | 171 |
| 其中通向大学数学 | 6 |
| 其中通向其他学科 | 2 |

本次前置关系审计限定在 **143 个初中数学知识点内部的 122 条前置边**，以 `from → to` 表示前置知识指向后续知识。

现有初中数学内部前置图未检测到有向环。

### 5.2 共现数据总体分布

| 单个原始知识点对共现次数 | 知识点对数量 | 累计共现频次 |
|---:|---:|---:|
| 4 | 2 | 8 |
| 3 | 8 | 24 |
| 2 | 34 | 68 |
| 1 | 76 | 76 |
| **合计** | **120** | **176** |

共现对涉及 162 个不同的原始考点标签。最高单对共现次数只有 4 次，统计证据相对稀疏，应以数学概念依赖关系作为是否建边的主要判断依据。

### 5.3 全部 120 对的路径核对结果

对每个考点对做人工语义映射，检查两个方向的直接前置边及传递路径。涉及列表法或树状图法的组合标签分别核对对应方法节点。

| 图谱关系状态 | 全部 120 对 | 其中共现 ≥2 次的 44 对 |
|---|---:|---:|
| 已有直接前置边 | 5 | 4 |
| 已有间接前置路径 | 5 | 1 |
| 两端映射到同一个粗节点 | 10 | 4 |
| 双向均无前置路径 | 84 | 35 |
| 至少一端无法可靠映射 | 16 | 0 |
| **合计** | **120** | **44** |

双向无路径的 84 对中包含大量并列技能、综合应用和共同基础知识关系。**不能将这 84 对直接计为缺失前置边。**

上述分类依赖人工语义映射，特别是单次共现中的复合标签存在一定解释空间。

### 5.4 高频共现对逐项审计

以下对语义相同的部分原始共现对进行合并展示。

| 共现考点 | 共现频次 | 现有图谱状态 | 审计意见 |
|---|---:|---|---|
| 全等三角形 × 旋转性质 | 4＋2＝**6** | 双向无路径 | 综合考查，保持无硬依赖 |
| 相似三角形 × 全等三角形 | 3＋2＝**5** | 已有全等三角形→图形相似 | 保留现有关系，待细分后复核适用范围 |
| 中位数 × 众数 | 3＋2＝**5** | 双向无路径 | 并列统计量，无需连边 |
| 算术平方根 × 绝对值 | **4** | 双向无路径 | 混合运算，保持独立 |
| 两步概率计算 × 简单事件概率 | 2＋2＝**4** | 已有概率→列表法、树状图法 | 已覆盖主要方法依赖 |
| 中位数 × 平均数 | **3** | 双向无路径 | 并列统计量 |
| 特殊角三角函数值 × 绝对值化简 | **3** | 双向无路径 | 综合计算 |
| 算术平方根 × 零指数幂 | **3** | 双向无路径 | 并列运算 |
| 绝对值 × 零指数幂 | **3** | 双向无路径 | 并列运算 |
| 一次函数应用与最值 × 二元一次方程组应用 | **3** | 双向无直接依赖 | 共同参与建模 |
| 二次函数图象平移 × 待定系数法 | **3** | 双向无路径 | 两种相关技能可独立掌握 |
| 平均数 × 方差 | **2** | 已存在两跳路径 | 无需增加重复边 |
| 根与系数的关系 × 根的判别式 | **2** | 同属一元二次方程节点 | 需要拆分，避免互设前置 |
| 分式有意义条件 × 分式化简求值 | **2** | 同属分式节点 | **拆分后建立前置边** |
| 分式混合运算 × 因式分解应用 | **2** | 双向无路径 | **仅对依赖因式分解的化简方法建边** |
| 样本估计总体 × 频数与频率关系 | **2** | 无精确依赖路径 | **补充频率与比例估计节点** |
| 不等式组求解 × 数轴表示解集 | **2** | 数轴与不等式组无路径 | **新增数轴表示技能节点** |
| 不等式求解 × 数轴表示解集 | **2** | 数轴与不等式无路径 | 同上 |
| 圆周角定理的不同推论 | **2** | 同属复合圆定理节点 | 分离圆周角定理，推论共享基础 |
| 平行四边形判定 × 平行四边形性质 | **2** | 同属特殊四边形节点 | 分离判定和性质，避免互设依赖 |

### 5.5 已经覆盖的关键前置关系

以下路径经过 `edges.jsonl` 实际核对。

| 已有前置路径 | 评测结论 |
|---|---|
| 一元一次不等式 → 一元一次不等式组 | 已覆盖核心求解基础 |
| 全等三角形 → 图形相似 | 已存在直接边 |
| 比例线段 → 图形相似 | 已覆盖比例关系基础 |
| 图形相似 → 锐角三角函数 | 已覆盖相似关系基础 |
| 简单随机事件的概率 → 列表法 | 已存在直接边 |
| 简单随机事件的概率 → 树状图法 | 已存在直接边 |
| 平均数 → 离差平方和 → 方差 | 已有完整计算依赖链 |
| 二次函数 → 二次函数图象与性质 → 二次函数最值 | 已覆盖 |
| 反比例函数 → 反比例函数图象与性质 | 已覆盖 |
| 二元一次方程组 → 一次函数与二元一次方程的关系 | 已覆盖 |
| 一次函数图象与性质 → 一次函数与二元一次方程的关系 | 已覆盖 |

其中“平均数与方差”的共现尤其说明了传递路径检查的重要性。现有图谱已经通过离差平方和连接两个节点，可以保留这一更有教学解释力的路径。

---

## 六、v0.35.0 前置边演化建议

### 6.1 现有节点之间建议补充的两条边

两条候选边均已核查，当前图谱中没有直接边，也没有同方向间接路径。

| 前置节点 `from` | 后续节点 `to` | 数学依据 |
|---|---|---|
| `geometry.shape-properties.lines-and-angles.corresponding-alternate-co-interior-angles` | `geometry.shape-properties.lines-and-angles.parallel-lines-criteria-and-properties` | 理解同位角、内错角、同旁内角，是准确理解相关平行线判定与性质的基础 |
| `geometry.shape-properties.circle-properties.circle-basics-and-relative-positions` | `geometry.shape-properties.circle-properties.perpendicular-chord-inscribed-angle-tangent` | 弦、弧、圆心及相关基本概念支撑圆定理的表述与应用 |

这两条建议来自对共现涉及知识点的基础概念回溯。第二条适用于原复合节点继续保留为可学习节点的情况。

### 6.2 新节点建立后建议新增的 16 条边

下表使用第四节的节点编号，多个来源分别形成独立的 `PREREQUISITE` 边。

| 前置知识 | 后续知识 | 边数 | 依据 |
|---|---|---:|---|
| 通用待定系数法、二次函数 | N01 二次函数待定系数法 | 2 | 需要理解函数形式与系数确定方法 |
| 通用待定系数法、一次函数 | N02 一次函数待定系数法 | 2 | 需要理解一次函数形式与待定系数方法 |
| 通用待定系数法、反比例函数 | N03 反比例函数待定系数法 | 2 | 需要理解反比例函数形式与参数确定 |
| 数轴、一元一次不等式 | N08 数轴表示不等式解集 | 2 | 需要同时理解数轴和不等式解集 |
| 分式 | N15 分式有意义的条件 | 1 | 分式定义是讨论取值限制的基础 |
| N15 分式有意义的条件 | N16 分式化简与求值 | 1 | 化简与求值需要保持原式的取值限制 |
| 因式分解 | N17 因式分解在分式化简中的应用 | 1 | 该专项方法直接使用因式分解 |
| 频数 | N13 频率 | 1 | 频率由频数及总次数确定 |
| 总体与样本 | N11 用样本估计总体 | 1 | 理解估计对象与样本来源 |
| 总体与样本、N13 频率 | N12 样本比例估计总体数量 | 2 | 理解总体、样本及样本比例 |
| 圆的基本概念与位置关系 | N20 圆周角定理 | 1 | 理解弧、圆周角及圆心角等基础概念 |
| **合计** | | **16** | |

### 6.3 建议调整的一条现有前置边

当前图谱存在以下直接关系。

```text
一次函数 → 通用待定系数法
```

如果新增三个函数类型的待定系数法应用节点并保留上述关系，将产生两条不必要的传递依赖。

```text
一次函数 → 通用待定系数法 → 二次函数待定系数法
一次函数 → 通用待定系数法 → 反比例函数待定系数法
```

建议在通用待定系数法节点明确承担一般数学方法语义后，将原前置关系调整为以下结构。

```text
通用待定系数法 ─┬→ 二次函数待定系数法 ← 二次函数
                ├→ 一次函数待定系数法 ← 一次函数
                └→ 反比例函数待定系数法 ← 反比例函数
```

这样可以分别表达通用数学方法和特定函数概念对专项技能的支撑。

### 6.4 明确不建议新增的硬依赖

| 候选关系 | 不建议原因 |
|---|---|
| 绝对值 → 算术平方根 | 两者可以独立学习，混合运算造成共现 |
| 中位数 → 众数 | 并列的集中趋势指标 |
| 平均数 → 中位数 | 计算规则相互独立 |
| 旋转性质 → 全等三角形判定 | 旋转可用于全等证明，但并非掌握全等判定的必要条件 |
| 全等三角形判定 → 旋转性质 | 旋转的基本性质可以独立建立 |
| 图象平移 → 待定系数法 | 分属图象变换与代数求解技能 |
| 一次函数 → 二元一次方程组 | 方程组可通过消元法独立求解 |
| 根的判别式 → 根与系数的关系 | 两种工具有共同基础，具有独立用途 |
| 因式分解 → 分式 | 认识分式不要求先掌握因式分解 |
| 数轴 → 一元一次不等式组 | 数轴表示是可选求解与展示方法 |

建议将这类共现信息保存在独立的考情统计层，用于综合题训练、跨知识点推荐和组卷，避免污染学习路径的硬约束。

### 6.5 演化方案的只读模拟验证

已在内存中对候选节点和前置边进行结构验证。

| 验证项 | 当前版本 | 建议方案模拟结果 |
|---|---:|---:|
| 初中数学知识点数量 | 143 | 169 |
| 初中数学内部前置边 | 122 | 139 |
| 新增键冲突 | — | 0 |
| 新增节点父主题缺失 | — | 0 |
| 前置图有向环 | 0 | 0 |
| 新增边存在其他同向传递路径 | — | 0 |

模拟采用新增 18 条边、调整移除 1 条旧边的方案。验证范围限于初中数学内部前置图，尚需在实际版本演化时补齐新节点的层级边、练习映射和全图校验。

---

## 七、练习库演化与评测建议

当前练习库呈现非常明显的均匀分布。

| 每节点练习题数量 | 节点数 | 占比 |
|---|---:|---:|
| 0 道 | 0 | 0% |
| 1 道 | 142 | 99.30% |
| 2 道 | 1 | 0.70% |
| 3 道及以上 | 0 | 0% |

全部 144 道练习题均为单知识点关联，且对应权重为 1。现有练习库尚未表达中考数学常见的跨知识点综合考查结构。

### 建议分层扩充目标

| 优先级 | 考点方向 | 建议每个独立技能练习量 |
|---|---|---:|
| P0 | 待定系数法、相似三角形、全等三角形 | 12–20 道 |
| P0 | 不等式组、方程组建模、判别式、分式运算 | 10–15 道 |
| P0 | 样本估计、古典概型、简单概率计算 | 10–15 道 |
| P1 | 科学记数法、旋转、圆周角、特殊角三角函数值 | 8–12 道 |
| P1 | 整体代入、合并同类项、角平分线作图 | 6–10 道 |

上述题量是下一版本的建议目标，需根据题目质量、难度覆盖和评测成本调整。

建议优先建立三类综合练习组合。

1. **几何证明组合**：旋转、全等、相似、圆周角、勾股定理。
2. **代数与函数组合**：函数解析式、方程组、函数图象、最值。
3. **统计推断组合**：频数与频率、统计图表、集中趋势、总体估计。

综合练习可使用多 `kp_keys` 和归一化 `kp_weights`，同时保留主考点和辅助考点的区别。

---

## 八、最终版本建议

| 演化方向 | v0.35.0 建议 |
|---|---|
| 知识点规模 | 143 → 169 |
| P0 新增节点 | 17 个 |
| P1 新增节点 | 9 个 |
| 初中数学内部前置边 | 122 → 139 |
| 前置关系调整 | 新增 18 条，调整 1 条 |
| 考点标准化 | 优先处理相似、全等、科学记数法、待定系数法等同义路径 |
| 练习扩充 | 按考情热度与技能粒度重新配置 |
| 教材覆盖评测 | 分离上册课目覆盖与完整学段知识覆盖 |
| 共现关系使用 | 独立用于综合训练与推荐，严格控制前置边生成 |

**综合判断：EduGraph 初中数学 v0.34.0 已具备较好的主干概念覆盖，下一版本的最高收益来自高频技能细分、统计与方程类缺口补齐，以及练习供给结构调整。**

建议优先落实待定系数法分型、相似三角形判定与性质拆分、分式方程补齐、样本估计与古典概型建模四项工作，再开展更大规模的练习扩充与知识追踪评测。
