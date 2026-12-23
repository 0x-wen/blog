---
title: s03｜Permission 三道权限闸门与工程防线
description: >-
  为什么 s02 之后必须立刻做 s03：在 TOOL_HANDLERS 前插入代码级权限管线 check_permission()，用三道闸门守住安全边界，并严格遵守拒绝回传 tool_result 的协议铁律。
date: '2026-12-23T11:15:00.000Z'
categories:
  - AI
tags: []
permalink: 2026/12/23/ai/s03-permission
demoUrl: /blog/demos/s03-permission.html?embed=1
demoTitle: s03｜Permission 三道权限闸门交互式演示
draft: false
---

> **一句话总结**：安全边界必须由**代码兜底**，绝不能靠提示词祈祷 LLM 听话——在 `TOOL_HANDLERS` 前插入 `check_permission()` 三道闸门，日常安全操作零打扰，高危操作精准拦截或交由人工拍板。

---

## 核心内核拆解（4 个关键设计要点）

1. **为什么必须加 `check_permission()`？**：文件工具可以靠 `safe_path()` 限制目录，但万能的 `bash` 工具不受路径白名单约束。权限判断必须发生在工具执行之前的 Harness 层。
2. **三道闸门的分工（硬拒绝优先，日常零打扰）**：
   - **闸门 1 · 硬拒绝（DENY_LIST）**：如 `rm -rf /`、`sudo`、`mkfs`，命中直接 `return False` 拦死，绝不询问用户。
   - **闸门 2 · 规则匹配**：检测越界路径读写或破坏性命令（用词边界正则匹配 `rm` / `del`，避免误杀 `cat model.py`），命中后移交闸门 3。
   - **闸门 3 · 人工审批（`[y/N]`）**：打印工具名、完整参数与命中原因，等待真人拍板；前两道未命中的日常读写直接放行。
3. **拦截后仍必须回传 `tool_result`**：拒绝执行时绝不能直接 `continue` 跳过，否则会留下孤儿 `tool_use.id` 触发 `400 Bad Request`；必须塞入 `"Permission denied."` 作为 `tool_result` 交回模型。
4. **生产环境的真实加固**：`DENY_LIST` 子串匹配只是教学模型（双空格或脚本间接调用即可绕过）；路径校验需先对根目录 `resolve()`（防 macOS `/var → /private/var` 软链误判），生产环境还需叠加 OS 容器/沙箱、最小权限账号与白名单机制。

---

## 交互式数据流动画（结合上面 4 条逻辑单步点击消化）
