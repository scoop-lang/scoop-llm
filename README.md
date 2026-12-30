# scoop-llm

Scoop 语言的 LLM API 客户端。库的 Cone 坐标是 `scoop:scoop.llm.client:0.2.0`，源码包名是 `scoop.llm.client`。

提供类型化请求、普通与流式响应、工具调用数据、可保存的历史、结构化结果解码、token 用量和实际调用计时。协议适配包括 Chat Completions、Responses、Messages、Gemini generateContent／Interactions、Bedrock Converse、Cohere Chat v2、Ollama Chat，以及 Gemini Live、OpenAI Realtime 和 GPT-Live 会话。具体方言、辅助 API 与限制见[覆盖矩阵](docs/COVERAGE.md)。

应用决定模型、凭据、下一轮请求和工具执行；本库处理所选 API 的编码、网络、取消与资源关闭。

## 环境与依赖

本版使用 Scoop `0.2.0-alpha.1`、配套系统库和 `0.2.0` 基础库，支持静态效应检查。自定义认证和完成通知的回调签名见[效应与调用作用域](docs/USAGE.md#效应与调用作用域)。

根目录 [Cone.toml](Cone.toml) 在 `[build-dependencies]` 中声明了 `scoop:scoop-codec-generator:0.2.0`。构建本库时，Scoop 会自动获取并在宿主机上构建 `scoop.codec` 生成器，应用无需额外声明或全局安装。Windows 将下文的 `scoop` 命令替换为 `sco`。

应用可以在自己的 `Cone.toml` 中直接引用 registry 包。

```toml
[dependencies]
"scoop:scoop.llm.client" = "0.2.0"
"scoop:scoop.asyncio" = "0.2.0"
```

本地联调时，如果应用与本仓库并列，可将上面的客户端版本改为 `{ path = "../scoop-llm" }`。应用使用其他库时，按实际 import 增加直接依赖。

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
scoop run --example protocol --release
```

更多调用见[使用指南](docs/USAGE.md)，包括认证、媒体、结构化输出、工具结果、各协议流和会话的资源寿命。

常用配置和结果读取方式如下。

- `endpoint.model(id, capabilities)` 直接接收能力描述，省略时各项为 Unknown。
- `llmCallOptions { ... }`、`llmTimeouts { ... }`、`llmRetryOptions { ... }` 替换三个公开配置构造器。超时与重试可用嵌套块修改，也可赋入完整配置；结果是不可变快照。
- `result.text`、`clientToolCalls` 和 `serverToolActivities` 在多个候选时报告 `AmbiguousCandidate`。使用 `result.response.candidate(index)` 显式选择；index 是协议索引。

```scoop
val options = llmCallOptions {
    timeouts { readIdle = None }
    retries { maxRetries = 0L }
}
val result = client.generate(model, request, options)
```

具体审查发现与迁移依据见 [API 审查记录](docs/REVIEW.md)。

## Wasm GC

同一个 Cone 支持 `wasm32-unknown-wasmgc`。模型列表、`generate`、`withStream` 等 HTTP 操作沿用上面的 API，底层使用宿主 Fetch。浏览器访问跨域服务需要服务端允许来源、方法和认证头。WebSocket 会话与内置 AWS SigV4 仅在原生端提供。计时和认证差异见[使用指南](docs/USAGE.md#wasm-gc-与-fetch)。

本地验证需要宿主机 SDK、Wasm GC SDK、Emscripten 和支持 Wasm GC、Web Crypto、Fetch 的 Node。CI 采用 Emscripten 7.0.5、Node 26。以下命令运行可移植单元测试和[本地 HTTP 测试应用](test-web)，不需要外部服务。

```sh
scoopup target add wasm32-unknown-wasmgc --skip-docs
scoop test . --target wasm32-unknown-wasmgc --release
scoop check --test-cone test-web --target wasm32-unknown-wasmgc --release
scoop build --test-cone test-web --target wasm32-unknown-wasmgc --release
node test-web/run.mjs
```

## 开发与验证

仓库提交了 macOS ARM64、Linux x86-64 GNU、Windows x64 和 Wasm GC 的生产、测试及示例依赖锁。生成器按构建宿主机解析。在本仓库根目录执行以下命令。

```sh
scoop pm resolve
scoop pm resolve --purpose test
scoop pm resolve --example protocol
scoop pm fetch --locked
scoop pm fetch --locked --purpose test
scoop pm fetch --locked --example protocol
scoop fmt .
scoop fmt --examples
scoop check . --release --frozen
scoop check . --tests --release --frozen
scoop build . --release --frozen
scoop test . --release --frozen
scoop run --example protocol --release --frozen
```

普通测试使用纯协议数据和本地回环 HTTP／SSE／EventStream／NDJSON／WebSocket 服务，不需要供应商凭据。运行范围和实际结果见[验证记录](docs/PROGRESS.md)。

[tests/live](tests/live) 中两个真实服务用例带有 `@Ignore`，默认测试会跳过。只有显式选择用例并开启 `--ignored` 才运行：文件用例要求 `GOOGLE_AI_API_KEY`，Live 用例还要求 `GOOGLE_AI_LIVE_MODEL`。显式运行而缺少配置会报错；本仓库没有自动探测凭据或把配置缺失转成成功的运行器。真实服务请求可能产生供应商费用。

## CI 与 registry 发布

[CI](https://github.com/scoop-lang/scoop-llm/blob/main/.github/workflows/ci.yml) 和 [Release](https://github.com/scoop-lang/scoop-llm/blob/main/.github/workflows/release.yml) 每次运行都从[官方发行索引](https://release.scoop-lang.org/latest.toml)读取一次最新版本。四个目标的测试、打包、发布和 registry 写入脚本共用这次选定的 Scoop 版本。

CI 在 PR 和推送到 `main` 时运行，在 Linux x86-64、macOS ARM64 和 Windows x64 上检查格式与源码、构建 release 库、运行独立 protocol 示例及完整普通测试。各平台先用 `pm resolve` 解析宿主机生成器和依赖，再用 `pm fetch --locked` 获取锁定的源码及原生库，后续构建使用 `--frozen`。Wasm GC 作业用同一版本构建并运行可移植测试、protocol 示例与 Fetch 回环应用。真实服务用例保持默认忽略。

CI 将项目和发布工具签出到并列目录。Scoop PM 按根目录 `Cone.toml` 的 `[publish]` 清单打包源码、测试、示例、文档和许可证。CI 检查候选归档中没有 `tools/` 或 `compiler/`，再用 `scoop-base-cones` 的脚本验证本地 S3 发布、重试和冲突。Actions 中的 `registry-candidate` artifact 包含候选源码包和索引。

手动运行 Release 时选择 Git ref 并输入 `scoop/scoop.llm.client/vVERSION`，只生成与标签坐标一致的候选，不读取发布凭据或上传 R2。正式发布由推送版本标签触发；流程复用同一提交在 `main` 上成功的 push CI，未找到时重新运行四个目标的检查和测试。

发布作业读取已配置的 secrets `R2_ACCESS_KEY_ID`、`R2_SECRET_ACCESS_KEY`，以及 variables `R2_ENDPOINT_URL`、`R2_BUCKET_NAME`，上传本次验证过的候选，更新包索引和 registry 首页。相同版本、相同内容可重试，内容冲突时停止。

发布前更新根 `Cone.toml` 的版本，重新解析锁文件并合入 `main`，在对应提交上推送匹配的标签，例如：

```sh
git tag scoop/scoop.llm.client/v0.2.0
git push origin refs/tags/scoop/scoop.llm.client/v0.2.0
```

## 文档与来源

- [API 规范](docs/specs/SCOOP-LLM-CLIENT-SPEC.md)与 [ConverseStream 规范](docs/specs/SCOOP-LLM-CONVERSE-STREAM-SPEC.md)：数据与协议合同。
- [架构设计](docs/DESIGN.md)：protocol、dialect、provider、能力与应用职责。
- [使用指南](docs/USAGE.md)与[覆盖矩阵](docs/COVERAGE.md)：公开入口、示例与测试位置。
- [HTTP 集成说明](docs/HTTP-CLIENT-REVIEW.md)：传输配置、计时、取消与关闭。
- [协议资料](docs/INVESTIGATION.md)与 [AI SDK 历史对照](docs/AI-SDK-REVIEW.md)：设计依据。
- [迁移与验证记录](docs/PROGRESS.md)：拆分来源、工具链迁移和当前验证结果。
- [API 审查记录](docs/REVIEW.md)：本轮问题、替换入口和必要回归。

仓库从 Scoop 的 `codex/llm-client` 分支提取，保留与本库有关的 75 个提交。许可沿用 [MIT](LICENSE-MIT) 或 [Apache-2.0](LICENSE-APACHE)。
