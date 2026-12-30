# LLM API 覆盖与验收

本页对照当前公开入口、所属 Cone 的测试和[迁移与验证记录](PROGRESS.md)，说明当前交付范围。API 合同见[库规范](specs/SCOOP-LLM-CLIENT-SPEC.md)，调用方式见[使用示例](USAGE.md)。

## 静态效应

`tests/client/effects.scoop` 验证失败回调中的嵌套调用、独立调用标识、外层状态恢复和应用载荷绑定的保留。认证、生命周期、流及 WebSocket 继续使用各自的回环测试。实际工具链与结果见[验证记录](PROGRESS.md)。

## 目标平台

| 目标 | 传输与限制 | 验收入口 |
| --- | --- | --- |
| Linux、macOS、Windows | 原生 HTTP、WebSocket、SigV4 | 协议测试与原生回环服务 |
| Wasm GC | Fetch HTTP、SSE、NDJSON、AWS EventStream、内存 multipart。无 WebSocket 会话和内置 SigV4 | 可移植数据与流测试、protocol 示例、[Fetch 应用](../test-web) |

下表按协议说明能力，Web 端另受[宿主限制](USAGE.md#wasm-gc-与-fetch)。回环应用覆盖 Chat Completions 的 429 重试、认证刷新、SSE 增量和用量、文件上传、提前关闭、重定向拒绝与超时，同时校验 Ollama NDJSON 和 ConverseStream 的二进制帧及用量。真实服务验证范围见[验证记录](PROGRESS.md)。

## 协议与方言

Provider 固定一种 protocol／dialect；模型 ID、URL、认证和 capability 由调用方明确绑定。同一供应商的不同 API 使用不同 provider，不按模型名称切换协议。下表的功能描述的是已实现的适配入口，不宣称任意模型或账号都支持相同能力。

| Provider | Protocol 与生成传输 | 已接入辅助操作 | 主要测试目录 |
| --- | --- | --- | --- |
| openai-chat | Chat Completions：HTTP／SSE | 模型列表／详情，文件操作 | [chat](../tests/chat) |
| deepseek-chat | Chat Completions：HTTP／SSE；独立 reasoning 回传规则 | 模型列表 | [chat](../tests/chat) |
| openrouter-chat | Chat Completions：HTTP／SSE；结构化 reasoning 与原生搜索 | 模型列表／详情 | [chat/openrouter](../tests/chat/openrouter) |
| openai-responses | Responses：HTTP／SSE／WebSocket | token count，读取／取消／删除，显式压缩，模型列表／详情，文件操作 | [responses](../tests/responses) |
| deepseek-responses | Responses：HTTP／SSE；独立 reasoning 与接续规则 | 模型列表 | [responses/deepseek](../tests/responses/deepseek) |
| anthropic-messages | Messages：HTTP／SSE；显式 API 版本 | token count，模型列表／详情，文件操作 | [messages](../tests/messages) |
| gemini-generate-content | generateContent：HTTP／SSE | token count，模型列表／详情，文件上传／列表／读取／删除 | [generate_content](../tests/generate_content) |
| gemini-interactions | Interactions：HTTP／SSE | 读取／取消／删除，GET 事件及显式游标接续，模型列表／详情，文件操作及 URI 登记 | [interactions](../tests/interactions) |
| bedrock-converse | Converse／ConverseStream：HTTP／AWS EventStream | 模型列表／详情，显式 SigV4 认证 | [converse](../tests/converse)、[aws](../tests/aws) |
| cohere-chat-v2 | Chat v2：HTTP／SSE | 模型列表／详情 | [cohere](../tests/cohere) |
| ollama-chat | Chat：HTTP／NDJSON | 模型列表与 POST 详情查询 | [ollama](../tests/ollama) |
| gemini-live | BidiGenerateContent：WebSocket；setup 确认 | 显式内容、媒体、工具结果与会话通知 | [gemini_live](../tests/gemini_live) |
| openai-realtime | Realtime：WebSocket；session.created／updated | 显式响应、会话 item、音频缓冲和函数／MCP 事件 | [realtime](../tests/realtime) |
| openai-gpt-live | GPT-Live：WebSocket；session.start／started | 音频、上下文、后端 Responses 命令与原始嵌套事件 | [gpt_live](../tests/gpt_live) |

OpenAI／Anthropic 文件操作包括上传、列表、元数据、下载和删除；Gemini 没有按已上传 file ID 下载的封装，实际 downloadUri 保留原文。会话 provider 的辅助资源可通过相应普通 API provider 显式访问，不自动切换入口。各辅助 API 的网络与清理测试集中在 [files](../tests/files)、[models](../tests/models) 和 [count](../tests/count)。

## 共同合同与使用方式

| 设计要求 | 实现与验收位置 |
| --- | --- |
| 缺省参数自然产生简单入口 | LlmRequest、User 消息及 LlmGenerationOptions；[缺省值测试](../tests/request/defaults.scoop) |
| 模型 capability 明确描述输入、输出、形式及工具组合 | Supported／Unsupported／Unknown 与请求检查；[capability](../tests/capability)、[client](../tests/client) |
| 客户端函数／custom／原生工具与服务端工具区分 | 有序 ToolDefinition 与执行方分别编码；各协议的 tools、server_tools 和流事件测试 |
| 文本、媒体、签名、reasoning、工具及历史可保存 | 公共 companion codec 和按 dialect 归属的原生历史；各协议的 media、history、tool_results 测试 |
| 单次生成、流式、结构化结果共用 API，多个候选显式选择 | generate／openStream／withStream，textDeltas 与 decodeOutput；[network](../tests/network)、[response](../tests/response) |
| 实际计时、token 与发送／接收时间戳 | 每次 HTTP 尝试与每条会话消息分别采样；[计时](../tests/response/timing.scoop)、[HTTP 时序](../tests/response/http_timing.scoop)、[metrics](../tests/metrics) 及各 session 测试 |
| 附加信息保留原文 | native 与 dialect 扩展，不计算费用或推断缓存失效；兼容用例只验证缺失／改变形状不妨碍主线 |
| 真实连接有界关闭与所有权 | HTTP／WebSocket 共享寿命，借入 HttpClient 不被连带关闭；各协议网络和 session 测试 |

最小调用始终使用 endpoint.model、LlmRequest 和 client.generate；没有另一套 prompt／SimpleClient 入口。Messages 的必需输出上限来自 provider 的可配置缺省，其余未给出的生成参数保持省略。会话入口也是完整 open 方法的缺省参数加 useAsync，模型与凭据仍由应用提供。

[共同入口示例测试](../tests/examples/common_entry.scoop) 将同一个已序列化请求交给 Responses、Messages 和 generateContent：复用 HTTP，混合声明客户端与服务端工具，保存结果及真实时间戳，并在认证前拒绝跨 dialect 的原生历史。它补充协议之间的组合验收；不会重新执行所有协议测试。

## 验证范围

普通测试使用纯协议数据或本地回环 HTTP／SSE／EventStream／NDJSON／WebSocket 服务。当前工具链、执行命令与结果见 [PROGRESS](PROGRESS.md)。[独立协议示例](../examples/protocol)通过 path 依赖消费生产库，演示公开 API 与 codec 往返。

[tests/live](../tests/live) 中两个真实服务测试均标记 `@Ignore`，默认不执行。显式选择并启用 `--ignored` 时需要相应的 Google key／model 环境变量；缺少配置会报错。库本身不读取环境变量。

2026-12-14 本机 macOS ARM64 使用 `0.1.0-alpha.3` 完成 release 构建、758 项普通测试和独立协议示例，两个真实用例按预期忽略。三平台 CI 的实际运行结果见 [GitHub Actions](https://github.com/scoop-lang/scoop-llm/actions)。本轮没有执行供应商真实请求；旧分支的真实服务与跨主机记录可以在 Git 历史中查阅，不能据此宣称本次提交已经完成全部供应商互通。表中的适配入口不保证任意模型、账号或服务版本都支持相同能力。

范围到上述 LLM API 及相关辅助操作为止。模型选择、工具执行、Agent 循环、设备音频处理、云部署、账号管理、计费计算与缓存寿命判断由库外承担。
