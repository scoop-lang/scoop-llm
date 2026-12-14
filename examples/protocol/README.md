# 纯协议消费者

这个独立应用通过 `path = "../.."` 依赖本仓库，演示生产库的公开 API 与 codec。它保存并恢复 `LlmRequest`，编码 OpenAI Chat 请求，再解码固定响应并恢复可接续历史；不连接服务，也不需要凭据。

在仓库根目录运行：

```sh
scoop run --example protocol --release
```

输出第一行是包含 `model` 和 `messages` 的请求 JSON，随后是：

```text
Hello, Scoop!
History items: 1
```

`example-model` 仅用于展示请求编码，没有联网查询或选择模型。
