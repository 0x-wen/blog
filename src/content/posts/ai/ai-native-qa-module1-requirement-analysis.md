---
title: AI-Native 测试平台模块一实战：资深 PM Agent + 双门禁 + 可验证证据链
description: >-
  把需求分析拆成「上传体检 → 资深 PM 结构化预审 → 门禁 1 防 AI 翻车 → 门禁 2 防垃圾需求 → 原文可定位证据与版本化修订闭环」，用确定性规则收敛大模型概率性。
date: '2026-12-22T01:50:00.000Z'
categories:
  - AI
tags: []
permalink: 2026/12/22/ai/ai-native-qa-module1-requirement-analysis
draft: false
---

> **一句话总结**：直接把 PRD 丢给大模型提建议，只能得到一份“看着像回事、产品却没法直接改”的聊天记录。我们把需求分析拆成了 **「上传体检 → 资深 PM 结构化预审 → 门禁 1 防 AI 翻车 → 门禁 2 防垃圾需求 → 原文可定位证据与版本化修订闭环」**，用确定性规则把大模型的概率性收敛成工程可信赖的结论。

---

## 一、背景：为什么要重构需求分析这一环？

做 AI-Native 自动化测试平台时，最容易踩的坑是：**源头需求含糊、矛盾、缺异常，却直接让 AI 去生成接口设计或测试用例。** 源头一偏，下游的每一步都在精准地放大错误。

而把一份 PRD 直接扔进通用聊天框让 AI “帮我看看有什么问题”，通常有 4 个致命问题：

1. **不知道 AI 漏读没漏读、编没编造**：长文档截断或幻觉引用，人工根本没法信。
2. **一锅粥挑刺**：把 3 处前后矛盾捆在一段话里，产品不知道先改哪条、也不知道对应原文哪一行。
3. **只有评价，没有落盘证据与改写方案**：既无法证明“你说缺的内容真的缺”，也无法一键把建议写回文档并留版本。
4. **分数不讲逻辑**：解决一个低优小问题加 7 分，解决一个高优致命问题反而只加 5 分，评审会越改越迷糊。

因此，模块一的核心设计目标非常明确：

- **可重复**：评分公式、门禁阈值、Skill 评分卡外置到 YAML 与数据库，每次分析记录 `skillId / skillVersion / promptHash`。
- **可观测**：每条问题都绑定原文段落与引用、明确给出“为什么失败 / 实际值 vs 门槛值”，并全程落入 SQLite 关系表可追溯。
- **可回滚**：文档每次在线编辑、采纳 AI 建议、回滚历史均生成新的不可变版本快照（`document_versions`），绝不覆盖旧版。

---

## 二、当前进展与边界声明

截至检查点 `ba16b7e`（文档基线 `1a85593`），模块一的真实落地边界如下：

| 能力域 | 当前状态 | 说明 |
| :--- | :---: | :--- |
| 上传体检、格式归一化、SHA-256 去重、文档版本管理 | ✅ 已落地 | 仅保留 `.md / .html / .pdf / .json`（≤ 25MB），独立 `document_versions` 表 |
| 第 1 轮资深 PM Agent 预审 + `core-prd-readiness` 评分卡 | ✅ 已落地 | 支持 `api`（OpenAI 兼容）与本地 `cli`（`agy` / `codex`），`promptHash` 留痕 |
| 门禁 1（防 AI 翻车）+ 门禁 2（防垃圾需求，方案 B 权重计分） | ✅ 已落地 | 全程 0 Token 纯代码判定，支持紧急需求审计放行 |
| 全局禁自动重试 + 手动重试限次 + 超时强杀进程组 | ✅ 已落地 | 默认手动重试上限 `3` 次、单次超时 `300s`、支持主动取消 |
| PlateJS v53 文档批注预览、4 级智能定位、3 模式修订对比 | ✅ 已落地 | 支持精简上下 10 行视图、省略号折叠、跨加粗/表格节点高亮、一键回滚 |
| 实时重算（标已解决/忽略）与导出报告（`.md / .json / 复制`） | ✅ 已落地 | 初始门禁 2 与交互重算共用同一套 `computeWeightedSeverityScore` |
| 第 2 轮并发 3 角色深审（`Dev / QA / PM-Critic`） | 🚧 规划中 | 架构与 YAML 角色已定稿，待模块一第 1 轮黄金集校准后接入 |
| PDF 原文只读荧光批注 / 上传后不强制立即触发 AI 分析 | 🚧 规划中 | PDF 预留 `react-pdf-highlighter-extended`；不自动分析记为 P2 待办 |

> 下文所有流程图、数据结构与规则均严格对应**已落地的第 1 轮实现**，并标注好与规划中第 2 轮的衔接点。

---

## 三、端到端实现流程图

```mermaid
flowchart TB
    Start(["产品上传文档<br/>.md / .html / .pdf / .json (≤25MB)"]) --> Pre["1. 文件体检与归一化 (纯代码)<br/>SHA-256 去重(409) · 文本抽取 · 版本落库"]
    Pre --> Reserve["2. 预占尝试次数<br/>禁自动重试 · 手动重试 ≤ max_manual_retries(默认3)"]
    Reserve --> AI["[AI 介入点] 3. 资深 PM Agent 预审<br/>System Prompt + 评分卡 Skill + Few-shot 锚点"]
    AI -->|"超时(300s) / 取消"| Kill["[降级/中断] POSIX 进程组强杀<br/>写入明确失败原因 / 取消回滚计数"]
    AI --> JSON{"[护栏] 合法 JSON 解析?"}
    JSON -->|"失败"| Fail1["ANALYSIS_FAILED<br/>记录 LOCK1_JSON_PARSE_ERROR"]
    JSON -->|"成功"| L1{"[护栏] 门禁 1：防 AI 翻车 (0 Token)<br/>Schema / 非空 / 引用命中率≥95%<br/>有效章节覆盖≥60% / TBD 自动补录"}
    L1 -->|"任一硬项未过"| Fail2["ANALYSIS_FAILED<br/>输出未命中引用与漏读章节清单<br/>(仅限人工手动重试)"]
    L1 -->|"通过"| L2{"[护栏] 门禁 2：防垃圾需求 (0 Token)<br/>方案 B 加权分≥80 / P0 扣分=0<br/>主流程闭合 / P0 预期≥80% / P0 OQ≤3"}
    L2 -->|"未达标"| Block["ROUND1_BLOCKED<br/>退回 Top 3~5 必补整改清单<br/>(阻断第 2 轮省 3x Token)"]
    Block -->|"紧急需求"| Override["[人工介入] 管理员强制放行<br/>必填原因 · 审计留痕 · 可撤销"]
    L2 -->|"全部通过"| Ready["READY_FOR_ROUND2<br/>准入第 2 轮并发评审"]
    Override --> Ready
    Block --> Review["4. 文档批注与修订工作台<br/>4级定位 · 3模式预览 · 标已解决实时重算 · 版本v(n+1)"]
    Ready --> Review
```

### 流程图解读（三类关键节点）

- **AI 介入点**（仅 1 处）：只有第 3 步调用资深 PM Agent 阅读文档并输出结构化 JSON，不把判断权和算分权交给大模型自由发挥。
- **护栏检查点**（3 处，全部纯代码 0 Token）：JSON 合法性校验 → **门禁 1（检查 AI 有没有干错）** → **门禁 2（检查需求本身够不够格）**。关键理念是：**绝不能把“AI 抽疯/截断”误判为“产品写得烂”，也绝不能让“半成品需求”白烧下一轮多角色并发 Token。**
- **降级与人工介入点**：超时或用户取消时通过 POSIX 进程组强杀子进程，杜绝僵尸进程；门禁 1 失败一律停下并写明原因，不静默重试；门禁 2 打回时允许紧急需求填写原因后审计留痕强制放行（且随时可撤销）。

---

## 四、分步实现逻辑拆解

### 4.1 上传体检、格式收敛与文档版本化

早期支持过多小众格式会带来大量不稳定转换，因此当前收敛为 **4 类主格式**（`packages/demand-core/src/parser/document.ts` & `upload-dialog.tsx`）：

- `.md / .markdown`：直读 UTF-8 归一化文本
- `.html / .htm`：转 Markdown
- `.pdf`：提取正文文本（若为纯图片扫描件或提取为空，直接报错 `UNREADABLE_CONTENT`）
- `.json`：API 契约等 JSON 结构归一化转写为可读 Markdown

**去重与版本规则**：

1. **短编号标识**：每个文档分配短编号 `doc_code`（如 `DOC-0001` ~ `DOC-0005`），避免 URL 和界面充斥超长中文文件名。
2. **SHA-256 内容去重**：同内容文件重复上传（即使改名）返回 `409 DUPLICATE_DOCUMENT`，不重复建档。
3. **同名外部改版冲突**：同名但内容不同时触发 `409 SAME_FILENAME_CONFLICT`，由用户二选一——追加为该文档的 `v(n+1)` 新版本，或作为独立新需求入库。
4. **不可变版本快照（`document_versions`）**：`source_type` 区分 `upload` / `web_edit` / `ai_apply` / `rollback`。无论在线修改、采纳 AI 改写还是回滚，一律**追加新版本，永不覆盖历史**。

---

### 4.2 资深 PM Agent 怎么做到“像真专家而不是只会说套话”？

只写一句“你是有 10 年经验的资深产品经理”毫无约束力。我们用 **4 块可审计的配置拼出专业度**（`packages/demand-core/src/round1/prompt.ts` + `config/skills/core-prd-readiness.yaml`）：

1. **5 维量化评分卡（满分 100，YAML 外置可查阅）**

| 维度 ID | 维度名称 | 权重 | 核心检查点 | 典型扣分规则 |
| :--- | :--- | :---: | :--- | :--- |
| `goal_and_scope` | 业务目标与范围边界 | 15 | 背景/目标用户/核心目标；明确 Non-Goals | 缺目标 `-8 (P1)`；缺边界 `-7 (P2)` |
| `main_flow_closure` | 核心主流程闭合度 | 25 | 每条 P0 具备 `触发 → 主操作 → 结果状态` | 主流程未闭合 `-15 (P0)`；缺状态流转 `-10 (P1)` |
| `exception_and_boundary` | 异常与边界完备度 | 20 | 失败、超时、无权限、空数据、重复提交与回滚 | 缺关键异常 `-8 (P1)`；缺回滚保持 `-6 (P1)` |
| `rule_determinism` | 规则与业务口径确定性 | 25 | 计算/权限/状态变更明确，无模糊词或前后矛盾 | P0 规则未决/矛盾 `-12 (P0)`；P1 占位 `-5 (P1)` |
| `verifiable_outcome` | 可判定预期结果 | 15 | P0 功能说清“做成什么样算成功” | P0 无可判定结果 `-10 (P0)` |

2. **好/烂需求 Few-shot 校准锚点**：在 Prompt 中注入正反例参考分数区间（好需求 `82~95` 放行，烂需求 `25~50` 打回），压低模型打分漂移。
3. **8 条硬禁令（核心摘录）**：
   - 严禁替文档编造业务规则（手续费、超时、权限等），未写清一律放进 `openQuestions`。
   - **一问题一卡**：严禁把 3 处矛盾塞进 1 条扣分记录。
   - **矛盾必给双证据**：`issueType === "conflict"` 时，`evidences[]` 必须至少附「证据 A + 证据 B」两处逐字引用，让产品一眼对比。
   - **必写事故影响与完整改写**：每条扣分必须含 `impact`（不补会出什么真实线上事故）、`editMode`、`targetAnchor` 和含上下文衔接的完整 `exampleRewrite`。
4. **「缺内容」锚点三分类（`anchorType`）**——这是实战中专门收紧的关键规则：

以前模型遇到“缺失败提示”就偷懒把 `sourceQuote` 填成 `"MISSING"`，结果界面根本没法定位到上下文。现在 Schema 与 Prompt 强制分 3 类（向后兼容旧报告）：

| `anchorType` | 适用场景 | `sourceQuote` / `targetAnchor` 规则 | `editMode` | 前端视觉表现 |
| :--- | :--- | :--- | :--- | :--- |
| **`quote`** | 直接问题原句（模糊、冲突、写错） | 必须逐字复制问题原句 | `replace` | 红色高亮标出问题原句 |
| **`context`** | **局部缺项**（某功能漏写超时/幂等/权限/失败流） | **禁止填 `MISSING`！** 必须逐字引用相邻主流程句或小节标题 | `insert_after` | **浅蓝虚线底边**，提示“此处漏写分支，原句本身无错” |
| **`global_missing`** | **全局缺章**（整篇文档完全无 Non-Goals/验收标准/回滚方案） | 才允许填 `MISSING`，并必填 `insertAfterSection`（或 `文档末尾`） | `append_section` | 显示“全局缺失章节”，支持一键跳转建议章节 |

每次运行还会计算 `promptHash = sha256({ skillId, skillVersion, systemPrompt, constitution }).slice(0, 12)` 写入报告表，后续对比 Prompt 改版效果时有据可查。

---

### 4.3 门禁 1（`lock1_ai_quality`）：防 AI 翻车检查（纯代码，0 Token）

代码实现位于 `packages/demand-core/src/round1/locks.ts` 的 `evaluateLock1()`。它的唯一职责是**回答“AI 自己这次干得靠不靠谱”**：

| 检查项 | 默认规则 / 阈值 | 判定等级 | 失败/提醒处理 |
| :--- | :--- | :---: | :--- |
| **Schema 强校验** | 必须通过 `Round1PmOutputSchema`（Zod） | 硬拦 | `LOCK1_SCHEMA_INVALID`，立即停止 |
| **有效功能点非空** | `requirements.length >= 1` | 硬拦 | `LOCK1_EMPTY_REQUIREMENTS`（防空白页或纯图 PDF） |
| **原文引用真实性** | 剔除 `MISSING` 后逐字/归一化回原文检索，命中率 **`≥ 95%`** | 硬拦 | `LOCK1_QUOTE_MATCH_LOW`，列出全部未命中引用清单 |
| **有效章节覆盖率** | 过滤噪音块后，未覆盖章节比例 **`≤ 40%`**（即至少覆盖 60% 防真截断） | 硬拦（未过）<br>提醒（1%~40%） | 超阈值报 `LOCK1_UNREFERENCED_TOO_HIGH`；未超则仅发 `LOCK1_COVERAGE_NOTICE` 并明列未提及章节 |
| **TBD/待定漏抓兜底** | 扫描正文 `TBD / TODO / 待定 / 暂定 / 待确认` | 自动补录 | AI 漏抓的自动追加为 `OQ-AUTO-xxx (P1, origin=tbd_backfill)` |
| **质量结构警告** | 矛盾证据 `< 2` 处、`context` 缺锚点、`global_missing` 缺插入章节 | 温和提醒 | 输出 `warnings[]` 提示人工核查，不阻塞主流程 |

**为什么要做“智能有效章节覆盖”，而不是按“代码行/段落”算漏读率？**  
早期按自然段硬算漏读率时，目录、变更记录、短标题、“本期暂缓”小节会制造大量假阳性，让用户觉得“一点不智能”。现在的升级逻辑（`computeSmartSectionCoverage`）做了 3 件事：

1. **噪音过滤**：自动忽略少于 20 字的短块、目录/变更记录/修订历史/术语表/附录，以及 `<80` 字的“本期暂缓/后续版本”声明。
2. **双路匹配**：某章节只要被任意 `requirement` / `openQuestion` / `deduction` 的 `sourceSection` 命中，或被其 `sourceQuote` 内容重叠命中，即视为已覆盖。
3. **父章节继承（Rollup）**：只要任一子章节已覆盖，其祖先父章节自动视为已覆盖，并**直接把未提及章节清单返回前端**，让产品 1 秒扫完到底有没有漏读核心规则。

---

### 4.4 门禁 2（`lock2_demand_readiness`）：防垃圾需求 + 方案 B 权重计分

门禁 2 实现在 `evaluateLock2()`，**回答“这份需求够不够格进入下一轮多角色评审会”**。

#### 为什么放弃“直接用扣分减 100”，改用方案 B 单条权重归一化？

旧方案直接按维度扣分或用 LLM 自报分时，出现过严重反直觉的倒挂现象：**解决一个 P2 问题加的分，有时比解决一个 P1 甚至 P0 还多；甚至 P0 解决完还没处理 P1/P2，总分却显示 100 分。**

因此我们在 `packages/demand-core/src/domain/scoring.ts` 中抽出了**唯一真值函数 `computeWeightedSeverityScore()`**（初始门禁 2 与前端每次点击「已解决 / 误判忽略」的实时重算共用同一份代码）：

- **单条固定权重（可配）**：默认 **`P0 = 6 : P1 = 3 : P2 = 1`**（永远满足 `1 个 P0 = 2 个 P1 = 6 个 P2`，绝不倒挂）。
- **归一化公式**：

```text
Score = round( (已解决条目权重和 / 全部条目权重和) × 100 )
```

- **算例演示**：假设某文档共检出 `2 个 P0 + 4 个 P1 + 4 个 P2`，总权重 = `2×6 + 4×3 + 4×1 = 28`：
  - 每解决 **1 个 P0**：`+6/28 ≈ +21.43` 分
  - 每解决 **1 个 P1**：`+3/28 ≈ +10.71` 分
  - 每解决 **1 个 P2**：`+1/28 ≈ +3.57` 分
  - 只有**全部问题清零**，分数才会真正到达 `100` 分。

#### 门禁 2 的 5 条准入条件（全部可配置）

| 条件 | 默认门槛 | 配置键（`review-pipeline.yaml`） | 未过后果 |
| :--- | :---: | :--- | :--- |
| **P0 致命问题清零** | **`0` 个** | `require_zero_open_p0_deductions: true` | `LOCK2_OPEN_P0_DEDUCTIONS` 硬拦 |
| **加权比例就绪度总分** | **`≥ 80` 分** | `min_readiness_score: 80` | `LOCK2_SCORE_TOO_LOW` |
| **核心主流程闭合** | **必须闭合** | `require_main_flow_closed: true` | `LOCK2_MAIN_FLOW_UNCLOSED` |
| **P0 预期结果覆盖率** | **`≥ 80%`** | `min_p0_outcome_coverage: 0.80` | `LOCK2_P0_OUTCOME_LOW` |
| **未决 P0 待拍板项** | **`≤ 3` 个** | `max_open_p0_questions: 3` | `LOCK2_TOO_MANY_P0_OQ` |

#### 紧急需求逃生门（审计留痕）

真实业务里偶尔会有“明知文档未 100% 达标，但紧急上线必须先开评审会”的场景。平台支持调用 `POST /api/specs/:specId/force-enter-review`：
- 必须填写原因与操作人，写入 `force_override_*` 字段与审计快照，保留原本的 `previousConclusion` 与 `previousScore`；
- 支持随时通过 `POST /api/specs/:specId/revoke-override` 撤销恢复原始门禁判定。

---

### 4.5 重试、超时与进程管控红线

在 `config/review-pipeline.yaml` 与 `runner.ts` 中写死了三条运行铁律：

1. **严禁任何自动重试（`auto_retry_enabled: false`）**：无论是 LLM 调用失败、JSON 解析失败、还是门禁 1 拦截，一律立即停下并给出 `code / rule / actual / threshold / message / suggestion`。
2. **仅允许人工手动重试且限次（`max_manual_retries: 3`，可配）**：通过 `reserveAttempt()` 原子计数，达上限直接返回 `RETRY_LIMIT_EXCEEDED`；若为用户主动点击「停止分析」取消，则通过 `rollbackAttempt()` 退回本次计数，不冤枉扣次数。
3. **超时强杀整个进程组（`llm_timeout_seconds: 300`，可配）**：调本地 CLI 时若超时或被取消，终止整个 POSIX 进程组，并由单测验证不残留孙子进程 / 僵尸进程。

---

## 五、状态流转与文档批注闭环（前端体验方案）

```mermaid
stateDiagram-v2
    [*] --> precheck: 上传文件
    precheck --> llm: 体检通过 & 预占次数
    llm --> cancelled: 用户点击停止 (回滚计数)
    llm --> ANALYSIS_FAILED: 超时 / 调用异常 / JSON损坏
    llm --> lock1: 返回合法 JSON
    lock1 --> ANALYSIS_FAILED: 门禁 1 未过 (禁自动重试)
    lock1 --> lock2: 门禁 1 通过
    lock2 --> ROUND1_BLOCKED: 门禁 2 未过
    lock2 --> READY_FOR_ROUND2: 门禁 2 通过
    ROUND1_BLOCKED --> READY_FOR_ROUND2: 人工修完重算达标 / 强制放行(留痕)
    READY_FOR_ROUND2 --> ROUND1_BLOCKED: 撤销强制放行 / 新问题重开
    ANALYSIS_FAILED --> llm: 人工手动重试 (≤3次)
```

> 状态图解读：第 1 轮结论严格只有 **3 种终态**：`ANALYSIS_FAILED`（AI/平台侧问题）、`ROUND1_BLOCKED`（需求本身未达标）、`READY_FOR_ROUND2`（准入通过）。**绝不混用状态文案**，让产品和研发一眼知道该“重试引擎”还是“补写需求”。

为了替代“飞书文档人工画框批注”，前端（`apps/web/src/features/qa/`）做了 4 个关键工程设计：

1. **4 级智能定位（`text-locate.ts` → `locateQuoteSmart`）**
   - 先用 `stripMarkdownSyntax()` 剥离 `<br/>`、`[链接](url)`、`**`/`__`/`` ` `` 等排版符。
   - 按精确度降级尝试：**`exact` 原文精确命中 → `normalized` 归一化命中 → `fuzzy_clause` 关键词子句命中 → `section_fallback` 仅定位所属章节 → `none` 未命中**。
   - 配合 **PlateJS v53** 基于 `NodeApi.texts` 的**块级跨节点归一化高亮**，彻底解决 `**异步**`、表格内 `**策略制定**` 被富文本拆成多个 Slate 节点后高亮失效的问题。
2. **精简上下文视图 + 省略号折叠**
   - 详情页默认只渲染命中处**上下 10 行**（保护小型 GFM 表格与 `mermaid` 代码块不被腰斩）；如果章节命中但关键词在 10 行之外，则自动分两段渲染并用 `⋯⋯ 已省略第 X–Y 行 ⋯⋯` 桥接，点击全屏再看全文。
3. **3 种修订模式严格区分 + 忽略不划线**
   - **`replace`（替换）**：红框划线原句 + 绿框新内容；
   - **`insert_after`（补充）**：灰框原文**不划线** + 独立绿框补充内容；
   - **`append_section`（文末追加）**：前文不变无划线 + 下方独立绿框展示追加内容；
   - **忽略建议（`dismissed`）**：保持原框不变、**不加删除线**；仅真实修改文档保存 `v(n+1)` 后，才展示绿色高亮与带「一键回滚」的对比横幅。
   - 点击「采纳并编辑」保存新版本时，默认勾选 **`保存后同时标记此问题为「已解决」`**，自动触发后端实时重算分数。
4. **导出与导航收口**
   - 右上角统一为 `导出报告` 菜单（下载 `.md` / `.json` / 复制全文），标签页改为 `报告全文预览`；
   - 「上一个 / 下一个」总数随当前模块（`未通过项` vs `AI 拆解功能底稿`）动态切换。

---

## 六、数据存储与 REST API 契约

### 6.1 SQLite 5 张核心表（`node:sqlite`，WAL 模式 + 外键约束）

```mermaid
erDiagram
    uploads ||--o{ document_versions : "拥有不可变版本"
    uploads ||--o{ analysis_reports : "多次分析留痕"
    analysis_reports ||--o{ report_findings : "拆分子问题与依据"
    uploads {
        text sha256 PK
        text spec_id UK
        text file_name
        text format
        int char_count
    }
    document_versions {
        text id PK
        text spec_id FK
        int version_number
        text source_type "upload|web_edit|ai_apply|rollback"
        text content_sha256
    }
    analysis_reports {
        text id PK
        text spec_id FK
        int attempt
        int doc_version
        text conclusion
        text skill_id
        text prompt_hash
    }
    report_findings {
        text id PK
        text report_id FK
        text kind "deduction|requirement|open_question|lock_failure|tbd_backfill"
        text severity "P0|P1|P2"
        text status "open|resolved|confirmed|dismissed"
        bool quote_verified
    }
    pipeline_config_overrides {
        int id PK
        text config_json
        text updated_at
    }
```

### 6.2 已落地 HTTP 接口清单（`packages/demand-core/src/round1/server/routes.ts`）

| 方法与路径 | 用途 |
| :--- | :--- |
| `GET /api/health` · `GET /api/db-status` · `GET /api/skill` | 健康检查、数据库表行数快照、当前评分卡 Skill 公开查阅 |
| `GET /api/specs` · `GET /api/status` | 文档列表（含最近一次结论与原因）与实时任务状态 |
| `PATCH /api/config` | 动态调整门禁阈值/重试上限/超时（写入 `pipeline_config_overrides`） |
| `POST /api/upload` | 上传并体检文档（SHA-256 去重 / 同名冲突二选一） |
| `POST /api/specs/:specId/retry` | 手动重试第 1 轮分析（严格校验 `max_manual_retries`） |
| `POST /api/specs/:specId/cancel` | 主动停止分析并强杀子进程组（回滚本次次数） |
| `GET /api/specs/:specId/reports` · `GET /api/reports/:reportId` | 查询某文档历次分析批次与单份报告详情 |
| `GET /api/specs/:specId/report.json` | 导出当前报告原始 JSON |
| `PATCH /api/findings/:findingId` | 标记 `resolved / dismissed / open` 并实时重算方案 B 分数与结论 |
| `POST /api/specs/:specId/force-enter-review` · `revoke-override` | 紧急需求强制放行进入评审（审计留痕）与撤销 |
| `GET /api/specs/:specId/source` | 获取当前版本原文 Markdown |
| `GET/POST /api/specs/:specId/versions` · `GET .../versions/:ver` · `POST .../rollback` | 版本历史、保存新版本（在线编辑/采纳建议）、一键回滚追加新版 |

---

## 七、关键取舍与 AI-Native 护栏自检

### 四问设计取舍表

| 决策点 | 为什么这么做 | 解决什么痛点 | 方案思路 | 代价与备选方案 |
| :--- | :--- | :--- | :--- | :--- |
| **拆出门禁 1 + 门禁 2** | 不把 AI 失误和需求质量混为一谈 | 减少误判与无效并发 Token 消耗 | 0 Token 纯代码先验 AI 质量，再判需求就绪度 | 多一层校验规则维护；备选「1 个 Agent 一把梭」无法防幻觉与截断 |
| **方案 B 单条权重计分** | 保证每修一条问题必提分、高优权重恒大于低优 | 消除 P2 提分反超 P1/P0 的倒挂 | `P0=6:P1=3:P2=1` 归一化并共用唯一真值函数 | 对极少条目文档单条波动较大；备选「维度减分」易出现封底/倒挂 |
| **禁止自动重试** | 掩盖失败会浪费额度并隐藏真实故障 | 方便快速定位超长/坏格式/网络故障 | 失败即停给明确原因，仅手动重试 ≤ 3 次 | 偶发网络抖动需人工点一次；备选「指数退避自动重试」成本不可控 |
| **PlateJS v53 + 独立版本表** | 手写正则解析复杂表格易卡死且无法回滚 | 解决长 PRD 渲染与批注编辑体验差 | 成熟富文本内核 + `document_versions` 快照 | 前端包体积变大；备选 `Tiptap`（批注多为收费扩展）/`BlockNote`（MD 往返定制弱） |
| **`anchorType` 三分类** | 局部缺项应能定位到上下文而非丢前 24 行 | 解决「缺内容无法高亮」误导体验 | Prompt + Schema + 前端浅蓝虚线分层 | 需兼容旧报告默认值；备选「统一填 `MISSING`」产品无法直观核对 |

### AI-Native 护栏自检表

| AI 迁移点 | 替代传统哪一环 | 护栏如何收敛不确定性 | `AI_LEVEL` | 是否可回滚 |
| :--- | :--- | :--- | :---: | :---: |
| 资深 PM 结构化预审 | 人工逐段通读 PRD 拆功能与挑刺 | 量化评分卡 Skill + Few-shot + Zod Schema + 门禁 1 引用命中率 ≥ 95% + 智能章节覆盖检查 + TBD 补录 | L2（默认） | 是（每次运行独立 `analysis_reports` 批次） |
| AI 改写建议落地 | 产品手动抄改、整理对比说明 | `anchorType` 精准定位 + 3 模式 Diff 预览 + 人工确认后写入新版本 `document_versions` | L1→L2 | 是（一键回滚追加新版） |

---

## 八、当前验证基线与下一步演进

- **自动化校验基线**：`scripts/check.sh` 5 级快闸门全绿——防作弊检查、`tsc --noEmit`、`build`、`vitest` **`6/6` 测试文件 / `34/34` 用例全绿**（含超时强杀进程组验证）、核心契约存在性校验。
- **真实数据验证规模**：本地验收库当前已沉淀 `5` 份真实需求文档（`DOC-0001` ~ `DOC-0005`）、`9` 个文档版本、`7` 份分析报告与 `273` 条拆分问题记录。
- **接下来 4 个关键演进点**：
  1. **P4 黄金评测集回测**：引入 3~5 份脱敏历史 PRD 与 `must_find / must_not_find` 标尺，实测召回率、精确率与连跑 3 次稳定性，校准门禁 1/2 默认阈值。
  2. **P2 上传交互优化**：上传文档后改为**不强制立即触发 AI 分析**，避免上传即消耗 Token，与「按需分析 / 紧急强制放行」流程对齐。
  3. **第 2 轮并发 3 角色深审**：打通 `Dev / QA / PM-Critic` 并发扇出 + 闸门 B 去重归并 + 简单/复杂建议分级批准改。
  4. **PDF 原文荧光批注与模块二联动**：接入 `react-pdf-highlighter-extended` 复用现有 API，并将锁定基线移交模块二自动生成与执行 UI 测试。

---

> **核心源码索引**：`AGENTS.md` · `PROGRESS.md` · `config/review-pipeline.yaml` · `config/skills/core-prd-readiness.yaml` · `packages/demand-core/src/round1/locks.ts` · `packages/demand-core/src/domain/scoring.ts`
