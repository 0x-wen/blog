---
title: s01｜Agent Loop 交互式动画与核心原理
description: >-
  通过可交互数据流动画直观理解 Agent Loop 的 messages 演变、tool_use_id 协议配对、错误返回机制与 max_turns 熔断上限。
date: '2026-12-23T09:05:00.000Z'
categories:
  - AI
tags: []
permalink: 2026/12/23/ai/s01-agent-loop
demoUrl: /blog/demos/s01-agent-loop.html?embed=1
demoTitle: Agent Loop 交互式数据流演示
draft: false
---

> **一句话总结**：Agent 的核心根本不是什么神秘黑盒，而是一个 **`while / for` 循环**：不断把模型返回的 `tool_use` 交给本地函数执行，再把结果作为 `tool_result` 塞回 `messages` 喂给模型，直到模型不再调用工具或触达 `max_turns` 上限。

---

## 核心内核拆解（4 个必须吃透的工程细节）

1. **`messages` 才是唯一状态机**：LLM 本身是无状态的，每一轮都要把完整的 `user → assistant(tool_use) → user(tool_result) → assistant` 历史传给模型。
2. **`tool_use_id` 必须严格配对**：模型在 `assistant` 消息里发出的每个 `tool_use.id`，在紧随其后的 `user` 消息的 `tool_result` 里必须用 `tool_use_id` 一一对应返回，否则真实 API 会直接报 `400 Bad Request`。
3. **工具报错要“返回字符串”而不是“抛异常崩溃”**：工具执行遇到文件不存在或参数错误时，应该把错误字符串直接作为 `tool_result` 喂回给模型，让模型有机会自我纠错，而不是让整个程序崩溃。
4. **必须设置 `max_turns` 硬熔断**：一旦模型陷入重复调用同一个不存在文件的死循环，`max_turns` 可以在循环层强行刹车，防止一夜烧光额度。

---

## 交互式数据流动画（结合上面 4 条逻辑单步点击消化）
