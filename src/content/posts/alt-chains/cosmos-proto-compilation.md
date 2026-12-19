---
title: cosmos-proto编译文件
description: >-
  观察项目makefile文件，提供了proto-gen指令用于生成protobuf文件 proto-builder 在项目根目录下找到
  cosmos-sdk/.github/workflows/proto-docker.yml 找到dockerfile文件,并安装这些依赖项 直接…
date: '2024-12-27T20:09:32.000Z'
categories:
  - Alt Chains
tags:
  - blockchain
permalink: 2024/12/27/alt-chains/cosmos-proto-compilation
legacySource: source/_posts/3-cosmos/02-cosmos-proto编译文件.md
draft: false
---

## cosmos-sdk 编译proto文件
观察项目makefile文件，提供了proto-gen指令用于生成protobuf文件

```shell
protoCosmosVer=0.14.0
protoCosmosName=ghcr.io/cosmos/proto-builder:$(protoCosmosVer)
protoCosmosImage=$(DOCKER) run --network host --rm -v $(CURDIR):/workspace --workdir /workspace $(protoCosmosName)

proto-gen:
	@echo "Generating Protobuf files"
	$(protoCosmosImage) sh ./scripts/protocgen.sh
	@go mod tidy
```

## 先找到这个protoCosmosImage的版本信息
[proto-builder](https://github.com/cosmos/cosmos-sdk/pkgs/container/proto-builder/119928846?tag=0.14.0)

在项目根目录下找到 cosmos-sdk/.github/workflows/proto-docker.yml
```yaml
name: Build & Push SDK Proto Builder
on:
  push:
    branches:
      - main
    paths:
      - "contrib/devtools/Dockerfile"
env:
  REGISTRY: ghcr.io
  IMAGE_NAME: cosmos/proto-builder
```
找到dockerfile文件,并安装这些依赖项
```shell
ENV GOLANG_PROTOBUF_VERSION=1.28.1 \
  GRPC_GATEWAY_VERSION=1.16.0 \
  GRPC_GATEWAY_PROTOC_GEN_OPENAPIV2_VERSION=2.20.0

RUN go install github.com/cosmos/cosmos-proto/cmd/protoc-gen-go-pulsar@latest && \
  go install google.golang.org/protobuf/cmd/protoc-gen-go@v${GOLANG_PROTOBUF_VERSION} && \
  go install github.com/grpc-ecosystem/grpc-gateway/protoc-gen-grpc-gateway@v${GRPC_GATEWAY_VERSION} && \
  go install github.com/grpc-ecosystem/grpc-gateway/v2/protoc-gen-openapiv2@v${GRPC_GATEWAY_PROTOC_GEN_OPENAPIV2_VERSION} && \
  go install cosmossdk.io/orm/cmd/protoc-gen-go-cosmos-orm@v1.0.0-beta.3 && \
  go install google.golang.org/grpc/cmd/protoc-gen-go-grpc@latest

# install all gogo protobuf binaries
RUN git clone https://github.com/cosmos/gogoproto.git; \
  cd gogoproto; \
  go mod download; \
  make install
```

## 安装完成后即可使用本机编译go的proto文件啦
直接执行 ./scripts/protocgen.sh 即可生成proto文件


## 更改 protocgen.sh 文件，让其满足Python文件的生成
添加如下内容, 需要先安装Python虚拟环境 并 pip install grpcio-tools
```shell
echo "Generating Python proto code"
file_path="python_proto_out"
mkdir -p $file_path
proto_dirs=$(find ./proto -name '*.proto' -print0 | xargs -0 -n1 dirname | sort | uniq)
for dir in $proto_dirs; do
  for file in $(find "${dir}" -maxdepth 1 -name '*.proto'); do
    if grep go_package $file &>/dev/null; then
      echo "Generating Python proto code for $file"
      python3 -m grpc_tools.protoc -I ./proto -I ./proto2 --python_out=$file_path --grpc_python_out=$file_path $file
    fi
  done
done
```

- 需要解决的问题，项目中会依赖很多其他proto文件，需要单独指定proto2文件夹，用于存放第三方proto文件
- 示例: 
  ```shell
  import "gogoproto/gogo.proto";
  ```
  需要将 gogoproto/gogo.proto 文件复制到proto2文件夹中

## 手动下载后放入proto2文件夹
  如何确定依赖文件的版本和代码路径
  ```shell
   go list -m all | grep gogoproto 
   github.com/cosmos/gogoproto v1.4.10
  ```
  找到仓库cosmos/gogoproto 并下载 gogoproto/gogo.proto 文件


```shell
# 查看proto文件存在如何依赖
import "gogoproto/gogo.proto";
import "ibc/core/channel/v1/channel.proto"; 
import "dymensionxyz/dymension/common/status.proto";

# 查找ibc 版本
$ go list -m all | grep ibc 
github.com/cosmos/ibc-apps/middleware/packet-forward-middleware/v7 v7.1.3
github.com/cosmos/ibc-go/v7 v7.5.1

# 查找文件本地路径
go list -m -f '{{.Dir}}' github.com/cosmos/ibc-go/v7

/Users/xxx/go/pkg/mod/github.com/cosmos/ibc-go/v7@v7.5.1

# 提示解决错误
Generating Python proto code
Generating Python proto code for ./proto/dymensionxyz/dymension/common/rollapp_packet.proto
cosmos/upgrade/v1beta1/upgrade.proto: File not found.  -> github.com/!xxx!network/cosmos-sdk@v0.47.14-0.20241223125953-f121ef799aa9 这个在本地路径进中，因为项目go.mod中有replace
cosmos_proto/cosmos.proto: File not found.     ->  https://github.com/cosmos/cosmos-proto
google/api/annotations.proto: File not found.  ->  https://github.com/gogo/googleapis

# 解决这两个文件找不到的问题
go list -m -f '{{.Dir}}' github.com/regen-network/cosmos-proto 
go list -m -f '{{.Dir}}' github.com/cosmos/cosmos-sdk
go list -m all | grep github.com/gogo/googleapis 
go list -m -f '{{.Dir}}' github.com/gogo/googleapis 

```

### 解决cosmos-sdk的项目依赖
- 找到项目中对应的proto项目与文件
- 将对应的依赖文件放置在项目上层proto_depend文件夹中

```shell
echo "Generating cosmos-sdk Python proto code"
mkdir -p python_proto_out
proto_dirs=$(find ../cosmos-sdk/proto -name '*.proto' -print0 | xargs -0 -n1 dirname | sort | uniq)
for dir in $proto_dirs; do
  for file in $(find "${dir}" -maxdepth 1 -name '*.proto'); do
    if grep go_package $file &>/dev/null; then
      echo "Generating Python proto code for $file"
      python3 -m grpc_tools.protoc -I ../cosmos-sdk/proto -I ../proto-depend --python_out=python_proto_out --grpc_python_out=python_proto_out $file
    fi
  done
done
```

## 解决rust相关proto文件生成
```shell
cargo install protoc-gen-prost
cargo install protoc-gen-tonic   # （支持 gRPC）


echo "Generating Rust proto code"
mkdir -p rust_proto_out
proto_dirs=$(find ./proto -name '*.proto' -print0 | xargs -0 -n1 dirname | sort | uniq)
for dir in $proto_dirs; do
  for file in $(find "${dir}" -maxdepth 1 -name '*.proto'); do
    if grep go_package $file &>/dev/null; then
      echo "Generating Rust proto code for $file"
      protoc --proto_path=./proto --proto_path=../proto-depend \
        --proto_path=../proto-depend \
        --plugin=protoc-gen-prost=$(which protoc-gen-prost) \
        --plugin=protoc-gen-tonic=$(which protoc-gen-tonic) \
        --prost_out=rust_proto_out \
        --tonic_out=rust_proto_out \
        $file
    fi
  done
done
```
