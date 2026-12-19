---
title: docker
description: "\U0001F511 解决方案：添加用户到 Docker 用户组 检查docker服务状态 \U0001F9EA 验证修复："
date: '2025-06-24T11:11:15.000Z'
categories:
  - Foundations
tags: []
permalink: 2025/06/24/basics/docker-basics
legacySource: source/_posts/0-base/docker.md
draft: false
---

## 1.权限问题
```shell
permission denied while trying to connect to the Docker daemon socket at unix:///var/run/docker.sock: Get "http://%2Fvar%2Frun%2Fdocker.sock/v1.47/containers/json?all=1": dial unix /var/run/docker.sock: connect: permission denied
```

🔑 解决方案：添加用户到 Docker 用户组
```shell
# 1. 创建docker用户组（如果不存在）
sudo groupadd docker

# 2. 将当前用户添加到docker组
sudo usermod -aG docker $USER

# 3. 应用组权限变更（需重新登录或使用以下命令）
newgrp docker

# 4. 验证权限（应显示用户名）
stat -c "%U %G" /var/run/docker.sock
```

检查docker服务状态
```shell
# 检查服务状态
sudo systemctl status docker

# 重启 Docker 服务
sudo systemctl restart docker
```

🧪 验证修复：
```shell
# 检查docker命令权限
docker run --rm hello-world

# 检查用户组
groups | grep docker
# 应显示类似：youruser docker 包含你的用户名
```
