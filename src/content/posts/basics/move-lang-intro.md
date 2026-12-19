---
title: move入门
description: >-
  - move中文社区 - 黑客松 - Install 文档已经很齐全了，直接开整 - 01-hello-world 建议查看并熟悉 1. fork这个仓库
  letsmove 2. 复制 mover/001 并重命名为自己github名称,例子: 3. 查看task1的任务列表 t…
date: '2024-07-01T18:07:56.000Z'
categories:
  - Foundations
tags:
  - blockchain
permalink: 2024/07/01/basics/move-lang-intro
legacySource: source/_posts/0-base/move入门.md
draft: false
---

## move基础课
- [move中文社区](https://t.me/move_cn)
- [黑客松](https://home.suiautochess.com/)

## Task1

### 环境安装
- [Install](https://move-book.com/before-we-begin/install-sui.html) 文档已经很齐全了，直接开整
- [01-hello-world](https://move-book.com/your-first-move/hello-world.html) 建议查看并熟悉


### 任务概览
1. fork这个仓库 [letsmove](https://github.com/move-cn/letsmove)
2. `复制` mover/001 并重命名为自己github名称,例子: 

![image-20240701211452289](/images/static/image-20240701211452289.png)

3. 查看task1的任务列表 [task1的任务明细](https://github.com/move-cn/letsmove/blob/main/task/01.hello_move.md) , [交作业的参考文章](https://github.com/move-cn/letsmove/blob/main/tutorial/bootcamp/01_hello/readme.md) 
3. 在项目`letsmove/mover/0x-wen` 目录下更新readme.md
3. `在readme.md 中需要填写sui地址，建议使用sui插件钱包中地址，或者okx中sui地址`
3. 在`letsmove/mover/0x-wen`路径下创建 images文件夹，并上传两个图片，分别为钱包截图和浏览器搜索截图
7. 完成后提交本地代码，同步远程最新代码后，全部操作完成后提交PR

### 操作步骤

1. 完成Sui CLI安装, 根据官方文档安装

   ```shell
   # 安装完成后先生成一个地址
   # 查看，首次则一直回车,如果提示加密方式就选择 0 
   sui client addresses  
   # 创建  {ed25519 | secp256k1 | secp256r1} 不同的加密方式
   sui client new-address ed25519  
   ```

   

2. 完成获取测试网络SUI学习，主要是领取测试网代币

   ```shell
   curl --location --request POST 'https://faucet.testnet.sui.io/gas' \
   --header 'Content-Type: application/json' \
   --data-raw '{
       "FixedAmountRequest": {
           "recipient": "替换成本地地址" 
       }
   }'	
   ```

   

3. Hello Move 合约必须包含自己github id 输出内容是 github id

   ```shell
   # 切换到项目路径：letsmove/mover/0x-wen/code 
   # 创建一个项目
   sui move new hello
   
   # 项目结构
   $ tree hello
   hello
   ├── Move.toml
   ├── sources
   │   └── hello.move
   └── tests
       └── hello_tests.move
   ```

   ```rust
   // 更改hello.move 代码
   module hello::hello {
       use std::ascii::{String, string};
       use sui::object::{Self,UID};
       use sui::transfer::transfer;
       use sui::tx_context::{TxContext, sender};
   
       public struct Hello has key{
           id:UID,
           say: String
       }
   
       fun init(ctx: &mut TxContext) {
           let hello_move = Hello {
               id:object::new(ctx),
               say: string(b"0x-wen"),  // 替换github
           };
           transfer(hello_move, sender(ctx));
       }
   }
   ```

   

4. 执行部署命令

   ```shell
   $ sui move build 
   $ sui client publish  # 部署合约
   ```

   

5. 提交Hello Move合约发布package id

   ```shell
   Published Objects:                                                                         
                                                                                           
   	PackageID: 0xdecabd09762d6a7ed908127b170ce358f80b2d6b1932cbf0845b8731d1802033           
   	Version: 1                                                                                  
   	Digest: DaUN8sMqky89FvzZvsrJVdVYmGabwkw4KdnkyF1bdXvF                                       
   	Modules: hello 
   ```

   

6. 拿着PackageID 去`测试网浏览器【注意切换网络】` 搜索一下并截图

7. 提交安装好浏览器钱包的截图到 images 目录下



## create-dapp

> 创建一个可以和合约交互的前端应用

### 通过手脚架生成项目结构

```shell
# 路径: 0x-wen/code/
npm create @mysten/dapp

# 选择 e2e-counter

# 创建一个名称为 hello_dapp
```

### 更改相关配置后部署

```shell
# 更新默认生成的toml文件
vim 0x-wen/code/hello_dapp/move/counter/Move.toml

# 将依赖分支更改为测试分支
rev = "framework/testnet" 

# 执行部署
cd 0x-wen/code/hello_dapp/move/counter
sui client publish
```

### 替换部署成功后的package-id

```typescript
// 0x-wen/code/hello_dapp/src/constants.ts

export const TESTNET_COUNTER_PACKAGE_ID = "0x54fae9c956cc1a2ef3f1436e1fa008a7230d7f79070c58bfc070c5d893315483";   // 替换部署成功后的package
```

### 下载依赖并本地启动

```shell
# 路径：0x-wen/code/hello_dapp
npm install 

# 本地启动
npm run dev

# 先在sui-wallet中切换到测试网络，在打开本地页面选择连接wallet，然后使用页面完成交互和发送交易
```



## 新建项目

```shell
sui move new my_project
```

### 编译项目

Move 是一种编译语言，需要将源文件编译为 Move Bytecode，它仅包含有关模块、其成员和类型的必要信息，不包括注释和一些标识符(例如常量)。

Move Compiler 会创建一个文件夹，其中放置所有获取和编译的依赖项以及当前包模块的字节码。
生成的文件应该被添加到.gitignore

```shell
sui move build 
```

### 运行测试

```shell
sui move test
sui move test test_hello # 指定运行某个或多个测试
```

### 部署脚本

[todo-list](https://move-book.com/your-first-move/hello-sui.html) 复制链接中的代码，并按操作部署到测试网

```shell 
sui client publish --json
```

### 合约交互

```shell
# 找到合约部署后packageId
"type": "published",
"packageId": "0x102f24e8218fa6fb837137ada5a0ba30bac96e30b085bd6de99a11727b794a79",

# 准备变量
export PACKAGE_ID=0x102f24e8218fa6fb837137ada5a0ba30bac96e30b085bd6de99a11727b794a79
export MY_ADDRESS=$(sui client active-address)

# 调用合约
sui client ptb \
--gas-budget 100000000 \
--assign sender @$MY_ADDRESS \
--move-call $PACKAGE_ID::todo_list::new \
# 将new函数的返回值存储至 list 中
--assign list \
# 将 list 对象传输给 sender
--transfer-objects "[list]" sender

# 执行成功后得到交互的响应信息，ObjectID类似一个TodoList的实例，拥有其所有权并可以调用其相关方法
Created Objects:    
    ObjectID: 0x3ac554c410b36c309313eced79e6d86e251637b80ab54180c4d44b86c0538064     
    Sender: 0x7074c1cfb8327dcefcf6f44d14d1747bd24859df02a8ba2f31eaf6504385cf79     
    Owner: Account Address ( 0x7074c1cfb8327dcefcf6f44d14d1747bd24859df02a8ba2f31eaf6504385cf79 ) 
    ObjectType: 0x102f24e8218fa6fb837137ada5a0ba30bac96e30b085bd6de99a11727b794a79::todo_list::TodoList 

# 配置LIST_ID
export LIST_ID=0x3ac554c410b36c309313eced79e6d86e251637b80ab54180c4d44b86c0538064

# 添加一个任务
sui client ptb \
--gas-budget 100000000 \
--move-call $PACKAGE_ID::todo_list::add @$LIST_ID "'0'"

# 查看
sui client object $LIST_ID

# 添加三个并删除两个, 验证同一个事务按下标删除
sui client ptb \
--gas-budget 100000000 \
--move-call $PACKAGE_ID::todo_list::add @$LIST_ID "'1'" \
--move-call $PACKAGE_ID::todo_list::add @$LIST_ID "'2'" \
--move-call $PACKAGE_ID::todo_list::add @$LIST_ID "'3'" \
--move-call $PACKAGE_ID::todo_list::remove @$LIST_ID 0 \
--move-call $PACKAGE_ID::todo_list::remove @$LIST_ID 0   

# 删除多个的场景下会有错误，目前还没有找到啥原因
# 复现步骤：
# 1.单独添加0  2.单独添加1  3.合并 删除0和1
sui client ptb \
--gas-budget 100000000 \
--move-call $PACKAGE_ID::todo_list::remove @$LIST_ID 0 \
--move-call $PACKAGE_ID::todo_list::remove @$LIST_ID 1 \
--move-call $PACKAGE_ID::todo_list::remove @$LIST_ID 2 \
--move-call $PACKAGE_ID::todo_list::remove @$LIST_ID 3 

# Error executing transaction: Failure 
error: "MoveAbort(MoveLocation { module: ModuleId { address: 0000000000000000000000000000000000000000000000000000000000000001, name: Identifier(\"vector\") }, function: 14, instruction: 11, function_name: Some(\"remove\") }, 131072) in command 1"
```


## 相关概念

### 包

包由模块组成，包发布到区块链上并由`地址`标识。
- 调用其函数的事务来与已发包的包交互
- 可以作为其他包的依赖，例如:自己编写的包可以依赖官方包

### 已发布的包

- 开发过程中包没有地址，一般需要设置为 0x0 
- 已发布的包会有一个链上唯一地址，其中包含其模块的字节码，已发布的包不可变，并且可以通过发送交易与其交互

### 模块

- 模块包含函数、类型、常量、变量等
- 模块可以引入其他依赖包, 以todolist为例:

```rust 
module   todo_list    ::   todo_list
定义模块   包/address   ::   模块名称

# 引入其他依赖包, std包/string模块/String类型 
use std::string::String;

# 定义结构体
public struct TodoList has key, store {
    id: UID,
    items: vector<String>
}

# 定义函数
public fun new(ctx: &mut TxContext): TodoList
```

### Move.toml

1. `[package]`: 包信息
    - name: 导入时的包名称
    - version: 包的版本号
    - edition: Move的版本
2. `[dependencies]`: 依赖包
    - override = true, 解决版本冲突问题
    - git 指定github仓库地址， local = path 指定本地路径
    - subdir = "remote/path"
    - rev = "main"  指定分支  
3. `[addresses]`: 地址
    - 部分用于添加地址的别名,可以在此指定任意地址，然后在代码中用作别名


### Address
> 地址是区块链上位置的唯一标识符。`它用于识别包、帐户和对象`, 地址的固定大小为32字节，通常使用16进制表示

`长度为 64 个字符（32 个字节），并以 0x 为前缀`
```python
>>> len("0x04bde040cca2b5fec3c47a30cdeb3e11f011395c49886c91629b7dbd4713b319")
66
>>> len("04bde040cca2b5fec3c47a30cdeb3e11f011395c49886c91629b7dbd4713b319")
64  
```

标准库的地址是 0x1 。小于 32 字节的地址在左侧用零填充。
```shell
0x1 = 0x0000000000000000000000000000000000000000000000000000000000000001   # Sui 标准库的地址（别名 std ）
0x2 - Sui 框架的地址（别名 sui ）
0x5 - Sui System 对象的地址
0x6 - 系统 Clock 对象的地址
0x8 - 系统 Random 对象的地址
0x403 - DenyList 系统对象的地址
```

### Account

- 账户是识别用户的一种方式，账户由私钥生成并由地址标识。
- 账户可以拥有对象，并且可以发送交易，每笔交易都有一个发送者(地址)
- Sui支持多种密码算法生成账户，ed25519, secp256k1, zklogin


### Transaction
> 与链交互的唯一方式，发起交易用于改变区块链的状态。

1. 交易结构
    - sender: 交互的操作者是谁
    - list (or a chain) of commands: 要执行的操作
    - command inputs: 简单类型值也可以是object
    - gas object: 用于支付gas费用对象
    - gas price and budget: 预估交易成本

2. commands
    - 交易由多个命令组成，并按照它们列出的顺序执行。并且可以使用之前命令的结果
    - 交易整体作为一个事务，要么全部成功，要么失败
    ```shell
    Inputs:
    - sender = 0xa11ce
    
    Commands:
    - payment = SplitCoins(Gas, [ 1000 ])
    - item = MoveCall(0xAAA::market::purchase, [ payment ])
    - TransferObjects(item, sender)
    ```
    1. SplitCoins - 一个内置命令，用于从传递的对象（在本例中为 Gas 对象）中分离出新硬币
    2. MoveCall - 使用给定参数调用包 0xAAA 、模块 market 中的函数 purchase 的命令 - 给定参数 payment object
    3. TransferObjects - 将对象传输给接收者的内置命令

3. 交易结果

交易对区块链状态的改变，可以通过以下方式更改状态：
- 使用 gas object 来支付交易
- 创建、更新和删除对象
- 记录事件
  

交易结果的组成：
- Transaction Digest: 交易摘要 - 交易的哈希值，用于识别交易
- Transaction Data: 交易数据 - 交易中使用的输入、命令和气体对象
- Transaction Effects: 交易效果 - 交易的状态和“效果”，更具体地说：交易的状态、对象及其新版本的更新、使用的气体对象、交易的气体成本以及交易发出的事件
- Events: 事件 - 交易发出的自定义事件
- Object Changes: 对象更改 - 对对象所做的更改，包括所有权的更改
- Balance Changes: 余额变化 - 交易涉及的账户总余额的变化


## 基础类型

### 变量

```rust
// 格式如下：
let <variable_name>[: <type>]  = <expression>;
let mut <variable_name>[: <type>] = <expression>;

let x: bool = true;
let mut y: u8 = 42;
y = 43;
let x: u8 = 42;  // shadowed
```

### 布尔值

```rust
// 无需显式指定类型 - 编译器可以从值中推断出类型
let x = true;
let y = false;
```

### 整数类型

```rust
let x: u8 = 42;
let y: u16 = 42;
// ...
let z: u256 = 42;

// Both are equivalent
let x: u8 = 42;
let x = 42u8;
```

### 整数溢出

```rust
let x: u8 = 255;
let y: u8 = 255;
let z: u16 = (x as u16) + ((y as u16) * 2);

let x = 255u8;
let y = 1u8;
// This will raise an error
let z = x + y;
```

### 运算符

```rust
// 加法、减法、乘法、除法和余数
//  + | -  | *  | /  | %
```

### 地址类型

```rust
// address 类型。它是一个 32 字节的值，可用于表示区块链上的任何地址。
// 地址以两种语法形式使用：前缀为 0x 的十六进制地址和命名地址。

// address literal
let value: address = @0x1;

// named address registered in Move.toml
let value = @std;
let other = @sui;
```

地址文字以 `@` 符号开头，后跟十六进制数字或标识符。十六进制数被解释为 32 字节值。

### 地址转换

由于地址类型是 32 字节值，因此可以将其转换为 `u256` 类型，反之亦然。它还可以与 `vector<u8>` 类型相互转换。

- 示例：将地址转换为 `u256` 类型并返回。

```rust
use sui::address;

let addr_as_u256: u256 = address::to_u256(@0x1);
let addr = address::from_u256(addr_as_u256);
```

- 示例：将地址转换为 `vector<u8>` 类型并返回。

```rust
use sui::address;

let addr_as_u8: vector<u8> = address::to_bytes(@0x1);
let addr = address::from_bytes(addr_as_u8);
```

- 示例：将地址转换为字符串。

```rust
use sui::address;
use std::string::String;

let addr_as_string: String = address::to_string(@0x1);
```

### 语句与表达式

最后一行是**表达式**将用于赋值，是**语句**将返回一个默认单元类型 `()` 

```rust
// block with an empty expression, however, the compiler will
// insert an empty expression automatically: `let none = { () }`
// let none = {};

// block with let statements and an expression.
let sum = {
    let a = 1;
    let b = 2;
    a + b // last expression is the value of the block
};

// block is an expression, so it can be used in an expression and
// doesn't have to be assigned to a variable.
{
    let a = 1;
    let b = 2;
    a + b; // not returned - semicolon.
    // compiler automatically inserts an empty expression `()`
};
```

### 结构体

数据合集，用什么来表示长方形的长和宽。Move 不支持递归结构，这意味着结构不能将自身包含为字段。

```rust
public struct Artist {
    name: String,
  	age: u8,
}
```



### 函数调用

`add` 的返回值是一个表达式 `a+b`，返回类型是`u8`

```rust
fun add(a: u8, b: u8): u8 {
    a + b
}

#[test]
fun some_other() {
    let sum = add(1, 2); // add(1, 2) is an expression with type u8
}
```

### 流程控制

它们也是表达式，因此它们返回一个值。

```rust
// if is an expression, so it returns a value; if there are 2 branches,
// the types of the branches must match.
if (bool_expr) expr1 else expr2;

// while is an expression, but it returns `()`.
while (bool_expr) { expr; };

// loop is an expression, but returns `()` as well.
loop { expr; break };
```
