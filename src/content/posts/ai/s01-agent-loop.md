---
title: s01｜Agent Loop 交互式动画与 20 行原生 Python 实战
description: >-
  通过可交互数据流动画直观理解 Agent Loop 的 messages 演变与 tool_use_id 协议配对，附零依赖 20 行 Python 动手实现与防死循环验收。
date: '2026-12-23T09:05:00.000Z'
categories:
  - AI
tags: []
permalink: 2026/12/23/ai/s01-agent-loop
draft: false
---

> **一句话总结**：Agent 的核心根本不是什么神秘黑盒，而是一个 **`while / for` 循环**：不断把模型返回的 `tool_use` 交给本地函数执行，再把结果作为 `tool_result` 塞回 `messages` 喂给模型，直到模型不再调用工具或触达 `max_turns` 上限。

---

## 一、 交互式数据流动画（可点击单步演示）

<div style="margin: 1.5rem 0; border-radius: 12px; border: 1px solid var(--border); overflow: hidden; background: var(--bg-elevated);">
  <div style="display: flex; align-items: center; justify-content: space-between; padding: 0.6rem 1rem; border-bottom: 1px solid var(--border); background: var(--bg-subtle); font-size: 12px;">
    <span style="color: var(--ink-secondary); font-weight: 600;">⚡ 交互演示：Agent Loop 每轮 messages 演变</span>
    <a href="/blog/demos/s01-agent-loop.html" target="_blank" rel="noreferrer" style="color: var(--accent); text-decoration: none; font-weight: 500;">新窗口全屏打开 ↗</a>
  </div>
  <iframe
    src="/blog/demos/s01-agent-loop.html"
    title="s01 Agent Loop 数据流动画与完整教程"
    loading="lazy"
    style="width: 100%; height: 760px; border: 0; display: block; background: #f6f8fc;"
  ></iframe>
</div>

---

## 二、 核心内核拆解（4 个必须吃透的工程细节）

1. **`messages` 才是唯一状态机**：LLM 本身是无状态的，每一轮都要把完整的 `user → assistant(tool_use) → user(tool_result) → assistant` 历史传给模型。
2. **`tool_use_id` 必须严格配对**：模型在 `assistant` 消息里发出的每个 `tool_use.id`，在紧随其后的 `user` 消息的 `tool_result` 里必须用 `tool_use_id` 一一对应返回，否则真实 API 会直接报 `400 Bad Request`。
3. **工具报错要“返回字符串”而不是“抛异常崩溃”**：`run_tool()` 遇到文件不存在或参数错误时，应该 `return "Error: ..."` 把错误原因喂回给模型，让模型有机会自我纠错（而不是直接让整个 Python 进程崩溃）。
4. **必须设置 `max_turns` 硬熔断**：一旦模型陷入重复调用同一个不存在文件的死循环，`max_turns` 可以在循环层强行刹车，防止一夜烧光额度。

---

## 三、 20 行原生 Python 实战代码（零 API 费用 / 零依赖）

本地运行方式：

```bash
python3 s01_mini_loop.py
```

完整代码（含内置 `MockLLM` 协议校验 + 正常两轮调用与死循环熔断双验收）：

```python
"""s01 最小动手练习｜从零手敲 20 行原生 Agent Loop（零 API 费用 / 零依赖）"""

from __future__ import annotations

import json
from typing import Any


# ── 现成零件 1：模拟本地工具（出错时 return 错误字符串，不 raise 崩溃） ──
FAKE_FILES = {
    "notes.txt": "项目截止日期：2027-02-19",
    "todo.txt": "1. 跑通 s01\n2. 学会 Tool Calling",
}


def run_tool(name: str, tool_input: dict[str, Any]) -> str:
    """执行工具；注意出错时 return 错误字符串，不 raise 崩溃！"""
    if name == "read_file":
        filename = tool_input.get("filename", "")
        if filename not in FAKE_FILES:
            return f"Error: 文件不存在 -> {filename}（可用文件: {list(FAKE_FILES.keys())}）"
        return FAKE_FILES[filename]
    return f"Error: 未知工具 -> {name}"


# ── 现成零件 2：模拟 LLM（按脚本返回标准 Anthropic 格式的 content blocks） ──
class MockLLM:
    def __init__(self, mode: str = "normal") -> None:
        self.step = 0
        self.mode = mode

    def create(self, messages: list[dict[str, Any]]) -> list[dict[str, Any]]:
        self.step += 1

        # 死循环场景：模拟犯蠢的模型，一直重复调用工具不肯停
        if self.mode == "infinite":
            return [
                {
                    "type": "tool_use",
                    "id": f"toolu_loop_{self.step}",
                    "name": "read_file",
                    "input": {"filename": "missing.txt"},
                }
            ]

        # 正常场景：第 1 轮要读文件 → 拿到 tool_result 后，第 2 轮总结收尾
        if self.step == 1:
            return [
                {"type": "text", "text": "我先读取 notes.txt 查一下截止日期。"},
                {
                    "type": "tool_use",
                    "id": "toolu_01",
                    "name": "read_file",
                    "input": {"filename": "notes.txt"},
                },
            ]

        # 协议校验：模拟真实 LLM API 检查 tool_use_id 是否能在上一条 assistant 里找到
        last_msg = messages[-1]
        if last_msg["role"] == "user" and isinstance(last_msg["content"], list):
            prev_msg = messages[-2] if len(messages) >= 2 else {}
            prev_ids = {
                b["id"]
                for b in prev_msg.get("content", [])
                if isinstance(b, dict) and b.get("type") == "tool_use"
            }
            for item in last_msg["content"]:
                if item.get("tool_use_id") not in prev_ids:
                    raise RuntimeError(
                        f"400 Bad Request: tool_use_id={item.get('tool_use_id')} "
                        "在上一条 assistant 消息中找不到对应的 tool_use！"
                    )
            return [{"type": "text", "text": f"查到了！工具返回内容是：{last_msg['content'][0]['content']}"}]

        raise RuntimeError(f"意外的消息格式：{last_msg}")


# ── ⭐ 核心实战区：20 行原生 Agent Loop ──
def agent_loop(
    llm: MockLLM,
    messages: list[dict[str, Any]],
    max_turns: int = 5,
) -> dict[str, Any]:
    """
    返回值约定：
      - 模型正常结束（没有 tool_use）：return {"stopped": "done", "turns": 当前轮次}
      - 撞到 max_turns 还没停：     return {"stopped": "max_turns", "turns": max_turns}
    """
    for turn in range(1, max_turns + 1):
        response_blocks = llm.create(messages)
        messages.append({"role": "assistant", "content": response_blocks})

        tool_calls = [block for block in response_blocks if block.get("type") == "tool_use"]
        if not tool_calls:
            return {"stopped": "done", "turns": turn}

        results = []
        for block in tool_calls:
            output = run_tool(block["name"], block["input"])
            results.append(
                {
                    "type": "tool_result",
                    "tool_use_id": block["id"],
                    "content": output,
                }
            )

        messages.append({"role": "user", "content": results})

    return {"stopped": "max_turns", "turns": max_turns}


# ── 自动验收 ──
def _run_tests() -> None:
    print("=== 场景 1：正常两轮工具调用 ===")
    msgs1 = [{"role": "user", "content": "帮我查 notes.txt 里的截止日期"}]
    res1 = agent_loop(MockLLM(mode="normal"), msgs1, max_turns=5)
    print(json.dumps(msgs1, ensure_ascii=False, indent=2))
    print("结果 1:", res1)
    assert res1 == {"stopped": "done", "turns": 2}
    assert len(msgs1) == 4

    print("\n=== 场景 2：模型犯蠢死循环（必须靠 max_turns 刹住） ===")
    msgs2 = [{"role": "user", "content": "帮我读 missing.txt"}]
    res2 = agent_loop(MockLLM(mode="infinite"), msgs2, max_turns=3)
    print("结果 2:", res2)
    assert res2 == {"stopped": "max_turns", "turns": 3}

    print("\n🎉 ALL PASS！你已经亲手敲通原生 Agent Loop 内核 + 协议配对 + 防死循环上限！")


if __name__ == "__main__":
    _run_tests()
```
