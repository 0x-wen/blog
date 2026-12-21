---
title: K-003｜Anthropic《Building Effective Agents》图解与架构选型
description: >-
  深入拆解 Anthropic 生产级 Agent 设计指南：增强型 LLM、五大 Workflow 编排模式（Chaining/Routing/并行/主从/评估闭环）、ACI 工具防呆设计与 10 个实战选型案例。
date: '2026-12-20T14:15:00.000Z'
categories:
  - AI
tags: []
permalink: 2026/12/20/ai/building-effective-agents-k003
draft: false
---

> **WEEK**：1 ｜ **段位**：见习 ｜ **状态**：已过关（9.5/10 · 连击3 ×1.5）
> **原文**：https://www.anthropic.com/research/building-effective-agents

## 一、 完整学习内容（图解 + 原文案例 + 五问框架）

> **核心铁律**：生产环境里最成功的实现，用的都不是复杂炫技的框架，而是**简单、可组合的基础模式**；能用几行原生 API 写清楚的，绝不盲目套框架黑盒。

### 0. 基础积木：Augmented LLM（增强型大模型）

一切系统的最小单元：给纯 LLM 装上 **检索（Retrieval）、工具（Tools）、记忆（Memory）** 三件套。

```mermaid
flowchart LR
    In(["输入 Input"]) --> LLM["LLM 大脑"]
    LLM <--> R["检索 Retrieval\n(查文档/向量库)"]
    LLM <--> T["工具 Tools\n(调API/跑代码/读写文件)"]
    LLM <--> M["记忆 Memory\n(状态/历史摘要)"]
    LLM --> Out(["输出 Output"])
```

- **核心变化**：现代模型能**主动**生成搜索词、选择工具、决定保留什么记忆（例如通过 **MCP** 协议接入外部工具）。

---

### 1. Workflow（工作流）vs Agent（智能体）的本质区别

- **Workflow**：控制权在**程序员的代码**里——按预设代码路径调用 LLM 和工具（确定性、可预测、好调试）。
- **Agent**：控制权在 **LLM 自己**手里——模型根据环境反馈动态决定下一步调什么工具、什么时候停。

---

### 2. 五大 Workflow 模式（附原文图解 + 真实案例）

#### 模式 1：Prompt Chaining（链式流水线 + Gate 校验）

```mermaid
flowchart LR
    In(["输入"]) --> L1["LLM 1"]
    L1 --> Gate{"代码校验 Gate\n(Pass/Fail)"}
    Gate -- "通过" --> L2["LLM 2"]
    Gate -- "不通过" --> Stop(["拦截 / 重试"])
    L2 --> L3["LLM 3"]
    L3 --> Out(["最终输出"])
```

- **设计目的**：牺牲一点延迟，把大任务拆成固定步骤，**让每次 LLM 调用只干一件简单的事**，大幅提高准确率；步骤间插入**确定性代码校验（Gate）**防止跑偏。
- **原文案例**：先写文章大纲 → 程序校验格式/章节要求（Gate）→ 再按大纲扩写全文；或生成营销文案 → 校验 → 翻译。

#### 模式 2：Routing（路由分发）

```mermaid
flowchart LR
    In(["用户输入"]) --> Router["LLM 分类路由 Router"]
    Router -- "类型 A" --> P1["专属 Prompt / 模型 1"]
    Router -- "类型 B" --> P2["专属 Prompt / 模型 2"]
    Router -- "类型 C" --> P3["专属 Prompt / 模型 3"]
    P1 & P2 & P3 --> Out(["输出"])
```

- **设计目的**：关注点分离。优化 A 场景规则不会破坏 B 场景表现。
- **原文案例**：客服分流（普通咨询 / 退款 / 技术支持）；大小模型成本路由（简单问题走快/便宜模型，难题走强模型）。

#### 模式 3：Parallelization（并行化：分片 Sectioning + 投票 Voting）

```mermaid
flowchart LR
    In(["输入"]) --> A1["LLM 1"]
    In --> A2["LLM 2"]
    In --> A3["LLM 3"]
    A1 & A2 & A3 --> Agg["代码聚合器 Aggregator"]
    Agg --> Out(["最终结果"])
```

- **Sectioning（分片并行）**：实例 1 专门回答用户，实例 2 **同时**专门做合规/安全审查（比单实例兼顾效果更好）。
- **Voting（投票交叉验证）**：多个不同视角 Prompt 并发扫同一段代码漏洞，达到阈值报警。

#### 模式 4：Orchestrator-Workers（主从动态编排）—— **多 Agent 核心范式**

```mermaid
flowchart LR
    In(["复杂任务"]) --> Orch["Orchestrator 主控 LLM\n(动态拆解子任务)"]
    Orch --> W1["Worker LLM 1"]
    Orch --> W2["Worker LLM 2"]
    Orch --> W3["Worker LLM 3"]
    W1 & W2 & W3 --> Synth["Synthesizer 汇总生成"]
    Synth --> Out(["最终交付"])
```

- **与 Parallelization 的区别**：Parallelization 子任务数量是**提前写死**的；Orchestrator-Workers 是主控**运行时动态决定**（比如提前不知道要改几个文件）。
- **原文案例**：跨多文件代码修改；多源信息动态检索分析。

#### 模式 5：Evaluator-Optimizer（生成-评估迭代闭环）

```mermaid
flowchart LR
    In(["任务"]) --> Gen["Generator 生成器\n(产出初稿)"]
    Gen -- "提交结果" --> Eval["Evaluator 评估器\n(按标准挑刺打分)"]
    Eval -- "不通过 + 修改意见" --> Gen
    Eval -- "通过" --> Out(["定稿输出"])
```

- **适用信号**：有明确“好坏标准”，且人类给反馈能明显改好。
- **原文案例**：文学翻译打磨；多轮复杂搜索补齐资料。

---

### 3. Autonomous Agent（全自主智能体）与运行闭环

```mermaid
flowchart LR
    User(["人类指令"]) --> LLM["LLM 规划与决策"]
    LLM -- "Action (调用工具)" --> Env["外部环境 / 沙箱"]
    Env -- "Feedback (真实执行结果)" --> LLM
    LLM -- "完成或达到最大步数" --> Stop(["停止并交付"])
```

- **核心要素（Ground Truth）**：每步必须拿到真实环境反馈（工具返回、单测结果、报错日志），不能脑补。
- **原文案例**：Coding Agent 解 SWE-bench GitHub Issue（读 Issue → 搜代码 → 改代码 → 跑单测 → 根据报错继续修 → 全绿后交人类 Review）。

---

### 4. Appendix 2：ACI 工具防呆设计（Poka-yoke）

1. **减少格式负担**：别让模型写 `git diff`（容易算错行号），也别把大段代码塞进 `JSON` 字符串（转义 `\n` 和 `\"` 容易炸）；优先用 Markdown 代码块或 Search/Replace。
2. **防呆参数设计**：SWE-bench 切目录后**相对路径**老出错 → 改成**强制只接受绝对路径**，调用准确率拉满。
3. **清晰 Docstring**：写清楚工具适用边界、示例和禁忌，像给初级程序员写 API 文档。
4. **沙箱压测迭代**：观察模型常犯的参数错误，直接改工具定义而不是堆警告 Prompt。

---

### 本课五问框架总览

| 维度 | 核心答案 |
| :--- | :--- |
| **Why** | 盲目上复杂多 Agent 框架会导致不可控、难调试、成本飙升。 |
| **Gain** | 用最简单可组合的 Workflow / Agent 模式换取高稳定性、可审计与低成本。 |
| **Alternatives** | 单次增强 LLM → Chaining → Routing → Parallelization → Orchestrator-Workers → Evaluator-Optimizer → Autonomous Agent，逐级按需升级。 |
| **Cons** | 每增加一层编排都会增加延迟、Token 成本与级联出错风险；循环必须设 `max_iterations` 上限。 |
| **Transfer** | 所有 AI 生产应用（客服、Coding、内容工厂、数据管道）都可以用这 5 种积木自由组合。 |

---

## 二、 通关实战测验（10 个真实场景架构选型）

> **可选项参考**：`单次增强LLM` / `Prompt Chaining` / `Routing` / `Parallelization-Sectioning` / `Parallelization-Voting` / `Orchestrator-Workers` / `Evaluator-Optimizer` / `Autonomous Agent` / `ACI工具防呆优化` / `组合架构`
> 每题请写出 **① 选型** + **② 1~2 句理由**。

### 场景 1（电商客服入口）
用户发来的消息五花八门，可能是“查物流进度”、“申请退货退款”、“投诉商品质量”或“闲聊”。如果全塞进一个大 Prompt，退款规则总和物流查询打架。你选什么模式？为什么？

> 你的作答：
>
> Routing模式：拆分不同的agent 针对性喂处理不同业务数据，这样回复也会更加精确，工程实现上需要先判断输入源在分发

> 🟢 **教练点评 · 正确**
> - 准确命中 **`Routing`（路由分发）**，思路清晰。

---

### 场景 2（周报自动生成器）
输入本周 Git 提交记录，固定分三步走：先提取工作项 → 代码检查是否漏掉核心模块（漏了就补抓）→ 再润色成管理层可读的周报。你选什么模式？为什么？

> 你的作答：Prompt Chaining: 典型的流水线场景，加入核心检查后在润色输出

> 🟢 **教练点评 · 正确**
> - 准确命中 **`Prompt Chaining` + Gate 代码校验**。

---

### 场景 3（高危代码上线安检）
上线前要审查一段涉及支付资金流转的关键代码，你极其担心单个模型看漏安全漏洞。你选什么模式？为什么？

> 你的作答：并行化，多个agent针对一个输入进行分析，输出之后综合判断

> 🟢 **教练点评 · 正确（术语微调）**
> - 方向完全正确！精确细分叫 **`Parallelization-Voting`（投票交叉验证）**：针对同一个输入并发多视角审查，防单点漏判。

---

### 场景 4（跨多个未知文件的需求开发）
用户提了一个模糊需求“把登录模块从 Session 改成 JWT，并顺便更新所有受影响的 API 测试”。你提前不知道到底要改哪几个文件。你选什么模式？为什么？

> 你的作答：主从动态编排，主agent知道目标改什么，多个从agent去完成任务 有的开发 有的测试

> 🟢 **教练点评 · 正确**
> - 准确命中 **`Orchestrator-Workers`（主从动态编排）**，抓住了运行时动态拆任务的本质。

---

### 场景 5（中英技术书籍高质量精译）
把英文技术书翻译成中文，要求既保留原意又要符合中文技术圈地道表达，且已经有一份明确的《翻译风格与术语评分标准》。你选什么模式？为什么？

> 你的作答：Evaluator-Optimizer，有标准就按标准做，不合格就打回改到合格为止

> 🟢 **教练点评 · 正确**
> - 准确命中 **`Evaluator-Optimizer`（生成-评估闭环）**。

---

### 场景 6（智能体老是写错代码/传错路径）
你写了一个改代码的 Agent，发现它每次调用 `edit_file` 传相对路径老报错，而且让它输出 `git diff` 经常算错行号导致补丁打不上。应该升级模型还是优先做什么？为什么？

> 你的作答：不用升级模型，相对路径更改为绝对路径试试， 直接让其更改后在看 不要使用diff增加复杂度，改完在用diff查看即可

> 🟢 **教练点评 · 满分亮点**
> - 完全命中原文 Appendix 2 的核心：**`ACI 工具防呆优化`（Poka-yoke）**！先修工具接口，而不是盲目换更贵的模型。

---

### 场景 7（长视频口播稿合规+提炼）
用户上传一篇 5000 字长文章，你需要同时做两件互不依赖的事：A）提炼 3 条核心观点；B）严格检查全文有没有违禁词和广告法红线。你选什么模式？为什么？

> 你的作答：并行化，一段输入 多个agent分别校验或输出

> 🟢 **教练点评 · 正确（术语微调）**
> - 方向完全正确！精确细分叫 **`Parallelization-Sectioning`（分片并行）**：两个互不依赖的关注点（提炼 + 合规）并发执行。

---

### 场景 8（开源项目修真实 Bug）
给你一个陌生开源仓库的 GitHub Issue 链接，你不知道原因在哪、不知道要改几行、也不知道要跑哪些测试，只能先看报错、搜代码、改完跑单测、根据新报错再改，直到全绿。你选什么模式？为什么？

> 你的作答：全自主智能体模式，自行规划任务直到达到目标 或者 达到上限

> 🟢 **教练点评 · 正确**
> - 准确命中 **`Autonomous Agent`（全自主智能体）**，而且主动带上了 **`max_iterations` 上限** 这个生产护栏！

---

### 场景 9（内部制度问答助手）
公司有 50 份固定 PDF 制度文档，员工只问类似“病假怎么请、年假有几天”的问题，不需要写代码也不需要多步推理。你选什么方案？为什么？

> 你的作答：单词增强，需求足够简单

> 🟢 **教练点评 · 正确**
> - 准确命中 **`单次增强 LLM`（配 RAG 检索）**，克制复杂度、不过度设计。

---

### 场景 10（自媒体爆款流水线）
你想做一个全自动内容工厂：先根据输入热点“分类判断属于科普类还是踩坑类”→ 分别套用不同风格的“大纲-初稿-合规检查”链条 → 最后让“毒舌主编”按 5 条标准打分，低于 80 分就打回重写（最多 2 次）。这是什么思路？为什么？

> 你的作答：Evaluator-Optimizer，生成与评估的多步骤任务，分类属于评估，分类后走不同风格 在 打分 也属于评估，并且低于标准最多2次限制防止token无效消耗

> 🟡 **教练点评 · 小扣分（-0.5）**
> - 抓住了 `max_iterations=2` 防止烧 Token 这个关键工程点，很棒！
> - **核心概念纠正**：这里不是单一的 Evaluator-Optimizer，而是 **`组合架构`**：
>   1. **分类科普/踩坑** → **`Routing`**（路由分发到不同分支，不是打回重写的评估）
>   2. **大纲 → 初稿 → 合规** → **`Prompt Chaining`**（线性流水线）
>   3. **毒舌主编打分低于 80 分打回重写（最多 2 次）** → **`Evaluator-Optimizer`**

---

## 三、 批改总结（2026-12-20）

> 🔵 **总分：9.5 / 10 分（Boss 战高分通关 🎉 · 连击 3 触发 ×1.5 加成 → +14 XP）** · 已沉淀卡片 `K-003`

| 维度 | 得分 | 简评 |
| :--- | :--- | :--- |
| **Why（克制复杂度）** | `2 / 2` | 清楚何时用简单方案、何时升级编排 |
| **Gain（收益与边界）** | `2 / 2` | 能区分单次增强、并行、主从各自收益 |
| **Alternatives（模式选型与组合）** | `1.5 / 2` | 前 9 题全中；第 10 题区分好 `Routing` + `Chaining` + `Evaluator` 即满分 |
| **Cons（风险/防呆/成本）** | `2 / 2` | ACI 防呆与 `max_iterations` 护栏意识极强 |
| **Transfer（工程迁移）** | `2 / 2` | 10 个真实场景全部能落地判断 |

> **自媒体选题切片**：《别再瞎搭多 Agent 框架了！一张图看懂工业界真正稳定的 5 种 AI 编排模式（附 10 个实战选型案例）》


---

## 四、 实战编码落地：零框架原生 Python 并行 + Gate 校验 Demo

光看架构图还不够，下面用 **约 200 行零第三方依赖的原生 Python**，把 K-001 ~ K-003 最核心的三个生产模式串成一个可直接运行的 Pipeline：

1. **Parallelization-Sectioning（分片并行）**：使用 `ThreadPoolExecutor(max_workers=2)` 并发执行「干货提炼 (`digest`)」与「合规审查 (`compliance`)」，两个 Worker 各自拥有干净独立的上下文（Context Isolation），互不干扰。
2. **Prompt Chaining + Gate（确定性代码校验）**：绝不轻信模型口头承诺的“我一定返回 JSON”，通过 `parse_and_validate()` 在代码层卡死 JSON 解析与必填字段校验；一旦拦截失败，把具体报错 `feedback` 注入下一轮提示词修正。
3. **生产护栏（Guardrails）**：强制 `temperature=0.0` 保证结构化输出稳定性，配合 `max_retries=2` 上限防止异常情况下死循环烧 Token；内置 `--mock` 离线模拟模式（刻意让 `digest` 第 1 次返回非 JSON 文本，直观演示 Gate 拦截与自动重试恢复过程）。

### 运行方式

```bash
# 1. 离线模拟模式（无需 API Key，直接观察并行执行 + Gate 拦截重试全流程）
python3 week1_pipeline_demo.py --mock

# 2. 真实 API 模式（兼容 OpenAI / DeepSeek / 通义千问等 OpenAI 协议接口）
export OPENAI_API_KEY="sk-..."
export OPENAI_BASE_URL="https://api.deepseek.com/v1"
export OPENAI_MODEL="deepseek-chat"
python3 week1_pipeline_demo.py
```

### 完整实现代码（`week1_pipeline_demo.py`）

```python
#!/usr/bin/env python3
"""
DOJO Week 1 实战产物：无框架原生 Python 编排 Demo
演示 K-001 ~ K-003 三个核心模式：
1. Parallelization-Sectioning（分片并行）：同时跑「干货提炼」与「合规审查」
2. Prompt Chaining + Gate（确定性代码校验）：校验 JSON 结构与必填字段
3. Guardrails（护栏）：Temperature=0 + max_retries 上限防止死循环烧 Token
"""

from __future__ import annotations

import argparse
import concurrent.futures
import json
import os
import sys
import time
import urllib.error
import urllib.request
from pathlib import Path
from typing import Any

SAMPLE_ARTICLE = """
最近很多人都在焦虑 AI 会不会取代程序员，甚至花几千块买了各种“全网最强 100 门 AI 课”。
其实对有编码基础的人来说，最有效的方法根本不是刷完 100 门导论课，
而是先理解 LLM 的上下文窗口（Context Window）和 Tool Calling，
再直接用原生 API 写一个带校验的小工具。
记住：能用简单 Workflow 解决的问题，绝不要盲目上复杂的多 Agent 框架。
"""


def call_llm(system_prompt: str, user_prompt: str, temperature: float = 0.0) -> str:
    """原生 HTTP 调用 OpenAI 兼容接口（零第三方依赖）。"""
    api_key = os.environ.get("OPENAI_API_KEY")
    if not api_key:
        raise RuntimeError("未检测到 OPENAI_API_KEY，请先 export 或使用 --mock 模式运行。")

    base_url = os.environ.get("OPENAI_BASE_URL", "https://api.openai.com/v1").rstrip("/")
    model = os.environ.get("OPENAI_MODEL", "gpt-4o-mini")
    url = f"{base_url}/chat/completions"

    payload = {
        "model": model,
        "temperature": temperature,
        "messages": [
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": user_prompt},
        ],
    }
    req = urllib.request.Request(
        url,
        data=json.dumps(payload).encode("utf-8"),
        headers={
            "Content-Type": "application/json",
            "Authorization": f"Bearer {api_key}",
        },
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=45) as resp:
            data = json.loads(resp.read().decode("utf-8"))
            return data["choices"][0]["message"]["content"]
    except urllib.error.HTTPError as e:
        detail = e.read().decode("utf-8", errors="ignore")
        raise RuntimeError(f"API HTTP {e.code}: {detail}") from e


def mock_llm(task_name: str, attempt: int) -> str:
    """模拟 LLM 输出：刻意让 digest 第 1 次吐出非法格式，用于演示 Gate 拦截与重试。"""
    time.sleep(0.4)
    if task_name == "digest":
        if attempt == 1:
            return "这里是一段模型没听话返回的纯文本，不是 JSON！"
        return json.dumps(
            {
                "one_liner": "程序员学 AI 应跳过导论囤积症，直接用简单 Workflow 写出可验证的小工具。",
                "key_points": [
                    "先理解 Context Window 与 Tool Calling，再动手做项目",
                    "能用简单确定性 Workflow 解决，不盲目上复杂多 Agent 框架",
                ],
                "content_seed": "为什么我砍掉了 100 门 AI 课，只用 100 行原生 Python 跑通第一个工作流？",
            },
            ensure_ascii=False,
        )
    if task_name == "compliance":
        return json.dumps(
            {
                "risk_level": "low",
                "flagged_words": ["全网最强"],
                "suggestion": "引用他人课程口号时建议加引号或改为“夸张营销词”，避免平台限流。",
            },
            ensure_ascii=False,
        )
    raise ValueError(f"未知任务: {task_name}")


def parse_and_validate(raw: str, required_keys: list[str]) -> tuple[bool, dict[str, Any] | str]:
    """确定性代码校验（Gate）：不信模型口头承诺，用代码卡死 JSON 与必填字段。"""
    text = raw.strip()
    if text.startswith("```"):
        lines = text.splitlines()
        text = "\n".join(lines[1:-1]).strip()
    try:
        obj = json.loads(text)
    except json.JSONDecodeError as e:
        return False, f"JSON 解析失败: {e}"
    if not isinstance(obj, dict):
        return False, "顶层必须是 JSON 对象"
    missing = [k for k in required_keys if k not in obj]
    if missing:
        return False, f"缺少必填字段: {missing}"
    return True, obj


def run_worker_with_gate(
    task_name: str,
    system_prompt: str,
    user_prompt: str,
    required_keys: list[str],
    mock: bool,
    max_retries: int = 2,
) -> dict[str, Any]:
    """执行单个 Worker，并在输出后挂上 Gate 校验与 max_retries 上限。"""
    feedback = ""
    for attempt in range(1, max_retries + 2):
        print(f"  [{task_name}] 第 {attempt} 次调用开始...")
        if mock:
            raw = mock_llm(task_name, attempt)
        else:
            prompt = (
                user_prompt
                if not feedback
                else f"{user_prompt}\n\n上次输出未通过校验，原因：{feedback}\n请严格只输出合法 JSON。"
            )
            raw = call_llm(system_prompt, prompt, temperature=0.0)

        ok, result = parse_and_validate(raw, required_keys)
        if ok:
            print(f"  [{task_name}] ✅ Gate 校验通过（第 {attempt} 次）")
            return result  # type: ignore[return-value]

        feedback = str(result)
        print(f"  [{task_name}] ❌ Gate 拦截：{feedback}")

    raise RuntimeError(f"[{task_name}] 超过最大重试次数（max_retries={max_retries}），中止流程。")


def main() -> int:
    parser = argparse.ArgumentParser(description="DOJO Week 1 原生 Python 并行 + Gate 校验 Demo")
    parser.add_argument("--mock", action="store_true", help="离线模拟模式（无需 API Key）")
    parser.add_argument("--input", type=str, help="可选：指定本地 Markdown/TXT 文件路径")
    args = parser.parse_args()

    article = Path(args.input).read_text(encoding="utf-8") if args.input else SAMPLE_ARTICLE.strip()
    mode_label = "MOCK 离线模拟" if args.mock else "LIVE 真实 API"
    print(f"=== 启动 Week 1 Pipeline（{mode_label}）===")
    t0 = time.perf_counter()

    # Parallelization-Sectioning：两个独立关注点并发执行，各自拥有干净的 Context（上下文隔离）
    with concurrent.futures.ThreadPoolExecutor(max_workers=2) as pool:
        f_digest = pool.submit(
            run_worker_with_gate,
            "digest",
            "你是冷静的技术内容编辑。只输出合法 JSON，包含 one_liner, key_points(数组), content_seed 三个字段。",
            f"请提炼以下文章的核心观点并给出 1 个自媒体选题：\n\n{article}",
            ["one_liner", "key_points", "content_seed"],
            args.mock,
        )
        f_comp = pool.submit(
            run_worker_with_gate,
            "compliance",
            "你是严格的国内内容平台合规审查员。只输出合法 JSON，包含 risk_level(low/medium/high), flagged_words(数组), suggestion 三个字段。",
            f"请审查以下文章是否存在绝对化营销词或合规风险：\n\n{article}",
            ["risk_level", "flagged_words", "suggestion"],
            args.mock,
        )
        digest_res = f_digest.result()
        comp_res = f_comp.result()

    elapsed = time.perf_counter() - t0
    report = {
        "mode": "mock" if args.mock else "live",
        "elapsed_sec": round(elapsed, 2),
        "digest": digest_res,
        "compliance": comp_res,
    }

    out_path = Path("labs/output/report.json")
    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")

    print(f"\n=== 汇总完成（耗时 {elapsed:.2f}s）→ {out_path} ===")
    print(json.dumps(report, ensure_ascii=False, indent=2))
    return 0


if __name__ == "__main__":
    sys.exit(main())
```
