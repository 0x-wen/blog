---
title: wasmvm
description: ''
date: '2025-06-24T11:45:08.000Z'
categories:
  - Alt Chains
tags: []
permalink: 2025/06/24/alt-chains/wasmvm-intro
legacySource: source/_posts/3-cosmos/wasmvm.md
draft: false
---

## 1. 解决go编译文件引用动态依赖的问题
```shell
# 1.先查询编译出来的二进制文件能否找到 libwasmvm.x86_64.so 文件
ldd /home/user1/deploy/bin/gaiad  # 查看项目依赖

    linux-vdso.so.1 (0x00007ffda93af000)
    libwasmvm.x86_64.so => not found    # 提示未找到
    libc.so.6 => /lib/x86_64-linux-gnu/libc.so.6 (0x00007fbadbeb0000)
    /lib64/ld-linux-x86-64.so.2 (0x00007fbadc0e5000)

# 2.在编译机器上查找这个依赖文件
find / -name "libwasmvm.x86_64.so" 2>/dev/null  
可能会得到多个，但是找到go/pkg下的这个
/var/lib/jenkins/go/pkg/mod/github.com/!cosm!wasm/wasmvm@v1.3.0/internal/api/libwasmvm.x86_64.so
/System/Volumes/Data/Users/jw/go/pkg/mod/github.com/!cosm!wasm/wasmvm@v1.3.0/internal/api/libwasmvm.x86_64.so

- 将 libwasmvm.x86_64.so 上传至bin目录下
- 设置软连接   sudo ln -s /home/user1/deploy/bin/libwasmvm.x86_64.so /usr/lib/
sudo ln -s /home/user1/qa/bin/libwasmvm.x86_64.so /usr/lib/ 
- 确保目标部署机器 项目依赖完整
libwasmvm.x86_64.so => /lib/libwasmvm.x86_64.so (0x00007f7e9a000000)
```
