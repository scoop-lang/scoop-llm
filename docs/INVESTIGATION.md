# LLM 协议资料与适配边界

更新：2026-11-24。本库已实现相应协议适配；本文保留选择协议与核对上游接口的依据，当前公开入口及测试位置见[覆盖矩阵](COVERAGE.md)。原始调研和实施前的建议保留在 Git 历史中，不再把已经完成的功能列为待办。规范以 [API 合同](specs/SCOOP-LLM-CLIENT-SPEC.md)和[架构设计](DESIGN.md)为准。

## 协议必须分别处理

供应商名称、模型 ID 和 API 协议不能互相替代。一个 provider 固定 protocol 与 dialect，endpoint 提供地址和认证，model 绑定实际 ID 与可选能力描述。兼容接口只有在字段与行为确实一致时才能复用 dialect；更换域名不代表任意协议都兼容。

| 协议 | 适配时保留的区别 | 主要资料 |
| --- | --- | --- |
| Chat Completions | choices、candidate index、SSE delta、分段工具参数、尾部 usage、方言 reasoning 历史 | [OpenAI Chat](https://developers.openai.com/api/reference/resources/chat/subresources/completions/methods/create)、[OpenRouter reasoning](https://openrouter.ai/docs/guides/best-practices/reasoning-tokens) |
| Responses | 有序 output item、实际 call ID、服务端工具、显式完成事件与 WebSocket 消息 | [Responses 迁移](https://developers.openai.com/api/docs/guides/migrate-to-responses)、[WebSocket](https://developers.openai.com/api/docs/guides/websocket-mode)、[DeepSeek Responses](https://api-docs.deepseek.com/api/create-response/) |
| Messages | content block、tool_use／tool_result、thinking 与 signature、版本与停止状态 | [Messages 流](https://platform.claude.com/docs/en/build-with-claude/streaming) |
| Gemini generateContent | 多候选 parts、thoughtSignature、grounding、functionResponse、SSE EOF 用量 | [API](https://ai.google.dev/api/generate-content)、[thought signatures](https://ai.google.dev/gemini-api/docs/thought-signatures) |
| Gemini Interactions | 有序 steps、服务端步骤、requires_action、资源操作与 GET 事件游标 | [Interactions](https://ai.google.dev/gemini-api/docs/interactions-overview) |
| Bedrock Converse | AWS 二进制 EventStream、reasoning、additional model fields、metadata | [ConverseStream](https://docs.aws.amazon.com/bedrock/latest/APIReference/API_runtime_ConverseStream.html) |
| Cohere Chat v2 | content、tool-plan、tool-call、citation、usage 口径与参数组合 | [Chat stream](https://docs.cohere.com/v2/reference/chat-stream) |
| Ollama Chat | NDJSON、done／done_reason、thinking、JSON 工具参数和流中 error | [Chat](https://docs.ollama.com/api/chat)、[streaming](https://docs.ollama.com/api/streaming) |
| Gemini Live | setup 确认、双向内容和媒体、转写、工具取消与服务通知 | [Live API](https://ai.google.dev/gemini-api/docs/live-api) |
| OpenAI Realtime | session.created／updated、响应和 item 事件、音频缓冲与函数／MCP 事件 | [Realtime](https://developers.openai.com/api/docs/guides/realtime) |
| OpenAI GPT-Live | session.start／started、音频与上下文命令、嵌套 Responses 原文 | [Live conversations](https://developers.openai.com/api/docs/guides/live-conversations) |

资料链接是维护时核对协议的入口，不表示本次拆仓已经通过每个供应商的真实互通测试。上游的可用模型、接口版本和服务限制会变化；更新适配器时应核对涉及的具体合同。当前版本与缺省值见源码和规范，不按模型名称猜测协议年代。

## 地址、认证与传输

API 地址由 endpoint 显式提供或采用已选 provider 的缺省。路径前缀和 query 按协议追加规则保留，model ID 仅在协议要求时编码成 URL 路径段；不从 ARN、斜杠或模型名称推导地区、部署或账号配置。

API key、Bearer、动态 header 和 AWS SigV4 都属于具体服务的认证。凭据刷新由调用者提供的 suspend 回调完成，库在每次实际尝试调用它，不读取环境或实现云登录。Bedrock 的 region 与凭据同样显式提供，[API key 的服务限制](https://docs.aws.amazon.com/bedrock/latest/userguide/api-keys-use.html)不能推广成所有双向协议均可用。

HTTP、TLS、连接池、代理、取消、定界及 WebSocket 由现有系统库提供，具体配置见 [HTTP 集成说明](HTTP-CLIENT-REVIEW.md)。SSE 重连不等于恢复一次模型生成；已经收到内容或发送结果不明确时不自动重放。

## 共同数据与原生差异

- 公共消息、媒体、客户端工具与服务端工具表达可共享的语义；未知内容和供应商附加字段保留原始 JSON。
- 客户端函数、custom 和原生工具可能都需要应用执行。服务端搜索、代码执行等属于服务端活动，不能混入客户端待执行列表。
- reasoning、signature、encrypted 内容和实际 call ID 是继续对话所需的协议数据，不能用展示文本重建。保存的历史有明确 dialect 归属，跨协议复用必须显式转换。
- token 缺失、零与未知分别保存；缓存读写、思考和模态细项按供应商口径解释，不根据字段名称推导金额或缓存寿命。
- 请求扩展附着于实际有语义的位置，不能覆盖公共 API 管理的字段，也不构成多层隐式配置继承。

结构化输出控制与普通生成共用调用路径。JSON Schema 是发给模型的约束；本地 `ValueDecoder` 负责解码完整输出，两者不自动互相生成。

## 维护与验证

每个适配器的维护应覆盖真实线格式、分段读取、未知字段、错误与终止条件，并补充历史保存后继续、工具结果与媒体等必要组合。普通行为使用所属 Cone 的 `scoop.test`；回环网络服务验证实际传输和资源收尾。

普通构建消费安装工具链的系统库。无需开发 sysroot、特定远程主机或历史私有运行器；完整命令和当前结果见[验证记录](PROGRESS.md)。真实互通只在明确选择对应服务时执行，结果按实际协议、模型和操作记录，不用 mock 通过代替供应商验证。

模型选择、工具执行、Agent 循环、音频设备、会话数据库、RAG、云部署、账号管理和计费由库外承担。可以复用 HTTP 不构成增加这些功能的理由。
