---
title: rlt-实践
description: >-
  Rust 默认使用动态链接到系统的 GLIBC，当编译环境中的 GLIBC 版本（如 Ubuntu 23.10 使用 GLIBC 2.38）高于目标系统的
  GLIBC 版本（如 CentOS 7 使用 GLIBC 2.17）时，就会触发版本不兼容错误。 Rust 虽然支持交叉编译…
date: '2025-04-16T10:05:45.000Z'
categories:
  - Foundations
tags: []
permalink: 2025/04/16/basics/rlt-practice
legacySource: source/_posts/0-base/rlt-实践.md
draft: false
---

## rust编译问题

Rust 默认使用动态链接到系统的 GLIBC，当编译环境中的 GLIBC 版本（如 Ubuntu 23.10 使用 GLIBC 2.38）高于目标系统的 GLIBC 版本（如 CentOS 7 使用 GLIBC 2.17）时，就会触发版本不兼容错误。
Rust 虽然支持交叉编译，但默认生成的二进制文件仍依赖系统动态库，真正的跨平台需要特殊处理。

```shell
# 查看rust 支持的所有目标平台
rustup target list
# 安装 Ubuntu 对应的目标（例如 x86_64-unknown-linux-gnu）
rustup target add x86_64-unknown-linux-gnu
# 使用 musl 静态链接（兼容性更强）
rustup target add x86_64-unknown-linux-musl

# 安装 Homebrew 的交叉编译工具
brew install FiloSottile/musl-cross/musl-cross

# 静态链接所有库（避免依赖 glibc 版本）
cargo build --release --target=x86_64-unknown-linux-musl
# 检查二进制文件是否静态链接
file ./target/x86_64-unknown-linux-musl/release/your_binary
# 输出应包含 "statically linked"
```
