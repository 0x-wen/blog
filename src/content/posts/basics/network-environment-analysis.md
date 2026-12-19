---
title: 节点网络环境分析
description: >-
  爬虫服务 -> 请求出块节点，在网络波动的情况下，会导致待消费的消息，持有的存储在redis的队列中
  由于内部服务逻辑错误，并未持续消费未处理的消息，导致redis队列中消息输出持续扩大，产生占用内存飙升等功能 解决方案： 1. go爬虫服务
  优化代码逻辑，预计未消费的队列，网络…
date: '2025-06-30T03:25:34.000Z'
updated: '2025-12-15T10:00:13.000Z'
categories:
  - Foundations
tags: []
permalink: 2025/06/30/basics/network-environment-analysis
legacySource: 'recovered:2025/06/30/basics/network-environment-analysis/index.html'
draft: false
---

## 背景

爬虫服务 -> 请求出块节点，在网络波动的情况下，会导致待消费的消息，持有的存储在redis的队列中  
由于内部服务逻辑错误，并未持续消费未处理的消息，导致redis队列中消息输出持续扩大，产生占用内存飙升等功能

解决方案：

1.  go爬虫服务 优化代码逻辑，预计未消费的队列，网络波动等环境导致的请求不可达，需要持续消费队列中消息
2.  验证在网络波动的场景下，redis中的队列数据，确实在不可达的消息有日志记录，并且会再次消费其数据并且保证队列中数据一直消费正常

## 全面解析 tc + netem：Linux 网络环境模拟终极指南

工具: tc + netem (内核网络模拟模块)

tc (Traffic Control) 是 Linux 内核自带的流量控制系统，配合 netem (Network Emulator) 模块可实现精准的网络环境模拟。

```plaintext
graph TB
    A[流量入口] --> B[Ingress QDisc]
    B --> C[Classifiers]
    C --> D[Filters]
    D --> E[Netem QDisc]
    E --> F[网络扰动效果]
    F --> G[流量出口]
    
    subgraph tc控制层
        H[tc命令] --> I[规则配置]
        I --> J[内核网络栈]
    end
    
    J --> E
```

操作示例:

```bash
# 添加200ms延迟±50ms抖动 + 30%丢包率
tc qdisc add dev eth0 root netem delay 200ms 50ms loss 30%

# 增加乱序策略（15%乱序率）
tc qdisc change dev eth0 root netem delay 200ms reorder 15%

# 清除规则
tc qdisc del dev eth0 root
```
