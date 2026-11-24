# scoop-llm

Scoop 语言的 LLM API 客户端。库的 Cone 坐标是 `scoop:scoop.llm.client:0.1.0`，源码包名是 `scoop.llm.client`。

提供类型化请求、普通与流式响应、工具调用数据、可保存的历史、结构化结果解码、token 用量和实际调用计时。协议适配包括 Chat Completions、Responses、Messages、Gemini generateContent／Interactions、Bedrock Converse、Cohere Chat v2、Ollama Chat，以及 Gemini Live、OpenAI Realtime 和 GPT-Live 会话。具体方言、辅助 API 与限制见[覆盖矩阵](docs/COVERAGE.md)。

应用决定模型、凭据、下一轮请求和工具执行；本库处理所选 API 的编码、网络、取消与资源关闭。

## 环境与依赖

使用带有配套预编译系统库和 `scoop.codec` 生成器的 Scoop 工具链。本次迁移采用 `0.0.0-dev.20261123`（`3910a8c5`），使用显式模式绑定、codec 生成注解及当前 HTTP／JSON DSL。项目尚未发布，不承诺与旧开发版工具链兼容。Windows 将下文的 `scoop` 命令替换为 `sco`。

本仓库是独立的普通 Cone。应用在自己的 `Cone.toml` 中指定来源，例如应用与本仓库并列时：

```toml
[dependencies]
"scoop:scoop.llm.client" = { path = "../scoop-llm" }
"scoop:scoop.asyncio" = "0.1.0"
```

应用使用其他系统库时，按实际 import 增加直接依赖；库自身的系统依赖已列在根目录 [Cone.toml](Cone.toml)。编译器与系统库由同一 Scoop 安装提供，无需把本库放回编译器仓库或复制 sysroot。

## 最小调用

下面的函数由应用传入 API key 和该端点支持的模型 ID。库不会读取环境变量或联网猜测模型配置。

```scoop
import scoop.asyncio.*
import scoop.llm.client.*

fun runHello(apiKey: String, modelId: String) {
    val model = LlmEndpoint(
        Providers.deepSeekChat(),
        LlmAuth.bearer(apiKey)
    ).model(modelId)
    val loop = eventLoop()
    loop.run suspend {
        withLlmClient suspend { client ->
            val result = client.generate(model, LlmRequest([Message([Text("你好")])]))
            println(result.text)
        }
    }
}
```

已有异步作用域的应用可以复用同一个 `LlmClient`。`LlmClient.open(scope, Some(http))` 借用已有 HTTP client；关闭 LLM client 会等待所属调用收尾，借入的 HTTP client 仍由调用者管理。流式调用使用 `withStream`／`openStream`，需要最终完整结果时显式选择 `StreamRetention.Result`。

无需服务或密钥的完整示例位于 [examples/protocol](examples/protocol)。它从另一个 Cone 消费本库，保存并恢复请求，编码 Chat 请求，解码固定响应并恢复可接续历史：

```sh
scoop run examples/protocol --release
```

更多调用见[使用指南](docs/USAGE.md)，包括认证、媒体、结构化输出、工具结果、各协议流和会话的资源寿命。

## 开发与验证

在本仓库根目录执行：

```sh
scoop fmt .
scoop check . --release
scoop check . --tests --release
scoop build . --release
scoop test . --release
```

普通测试使用纯协议数据和本地回环 HTTP／SSE／EventStream／NDJSON／WebSocket 服务，不需要供应商凭据。运行范围和实际结果见[验证记录](docs/PROGRESS.md)。

[tests/live](tests/live) 中两个真实服务用例带有 `@Ignore`，默认测试会跳过。只有显式选择用例并开启 `--ignored` 才运行：文件用例要求 `GOOGLE_AI_API_KEY`，Live 用例还要求 `GOOGLE_AI_LIVE_MODEL`。显式运行而缺少配置会报错；本仓库没有自动探测凭据或把配置缺失转成成功的运行器。真实服务请求可能产生供应商费用。

## 文档与来源

- [API 规范](docs/specs/SCOOP-LLM-CLIENT-SPEC.md)与 [ConverseStream 规范](docs/specs/SCOOP-LLM-CONVERSE-STREAM-SPEC.md)：数据与协议合同。
- [架构设计](docs/DESIGN.md)：protocol、dialect、provider、能力与应用职责。
- [使用指南](docs/USAGE.md)与[覆盖矩阵](docs/COVERAGE.md)：公开入口、示例与测试位置。
- [HTTP 集成说明](docs/HTTP-CLIENT-REVIEW.md)：传输配置、计时、取消与关闭。
- [协议资料](docs/INVESTIGATION.md)与 [AI SDK 历史对照](docs/AI-SDK-REVIEW.md)：设计依据。
- [迁移与验证记录](docs/PROGRESS.md)：拆分来源、工具链迁移和当前验证结果。

仓库从 Scoop 的 `codex/llm-client` 分支提取，保留与本库有关的 75 个提交。许可沿用 [MIT](LICENSE-MIT) 或 [Apache-2.0](LICENSE-APACHE)。
