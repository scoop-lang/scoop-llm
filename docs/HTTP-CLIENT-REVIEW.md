# HTTP client 集成说明

更新：2026-11-24。本文记录独立 LLM 库与当前 `scoop.http.client` 的实际边界。旧分支中针对 HTTP 库的待办评审保留在 Git 历史中；本库现在直接消费配套工具链的预编译 HTTP 库。调用合同以 [LLM 规范](specs/SCOOP-LLM-CLIENT-SPEC.md)和 [HTTP client 规范](https://github.com/scoop-lang/scoop/blob/main/docs/specs/SCOOP-HTTP-CLIENT-SPEC.md)为准。

## 构造与资源寿命

事件循环使用 `val loop = eventLoop()`，`loop.run` 和 `coroutineScope` 接受 receiver 回调。`HttpClient.open(scope)` 创建可复用的 client，`withHttpClient` 组合打开与异步关闭。请求及配置使用 `httpRequest`、`httpClientConfig`、`httpCallOptions`、`httpTimeoutOptions`、`httpWebSocketOptions` 等工厂 DSL；这些配置类的构造器不是应用入口。

`LlmClient.open(scope, httpClient)` 可以拥有或借用 HTTP client。未传 HTTP client 时由库创建并关闭；借入时仅关闭本 LLM client 的调用和会话。打开操作等待所属任务完成启动登记，不能假定 `launch` 在返回前已执行回调。取消、关闭和完成回调必须等真实收尾，不能依赖 GC 释放连接。

客户端的 JSON 编码使用 `scoop.json` 的 `jsonObject`／`jsonArray` DSL 和 `scoop.codec` 生成的 codec。URL 路径、query 与协议切换使用 `Url.copy`，由 `scoop.url` 处理编码；不在 LLM 库内另写 URL 或 JSON builder。

## 请求级配置

[http_request.scoop](../src/client/http_request.scoop)为每次尝试构造完整请求与请求级配置：

- poolAcquire、DNS、TCP、TLS 和代理握手超时从借入或自建 HTTP client 的 `defaultTimeouts` 读取。
- 响应头与读取空闲超时采用 `LlmTimeouts`，缺省均为 300 秒；写入空闲超时缺省 60 秒。
- 逻辑调用总时限由 LLM 层管理，覆盖认证、重试等待、传输和解码；HTTP 尝试的 total 设为 None，避免两套不一致的总时限。
- 请求级配置显式替换所需字段，不把 DSL 的缺省值当作“继承 client 配置”。
- LLM 请求关闭 HTTP 通用重试、重定向、Cookie、HTTP cache 和 origin 自动认证。TLS、连接池、代理与实际传输继续由原 HTTP client 提供。

认证由 endpoint 显式提供，每次尝试重新取得字段。SigV4 签名覆盖实际 URL、headers 与正文；自定义凭据字段与已有字段冲突会在发送前报错。重定向关闭后，库不会将这次生成的认证字段自动转发给其他地址。

## 错误、重试与流

LLM 层使用完整 HTTP 响应读取状态与原始错误正文，再由 dialect 解释供应商错误。不能先用通用 JSON 成功捷径丢失非 2xx 的服务错误、截断信息或原始 bytes。

一次生成只有 LLM 层按具体协议事实决定有限重试，缺省最多两次。HTTP 通用状态重试不叠加执行；认证或本地编码失败不会因为异常类型相似就变成服务拒绝。已经交付流事件或无法确定发送结果时，不自动重放生成。

SSE、NDJSON、AWS EventStream 和 WebSocket 复用底层传输与定界能力。协议 reducer 解释事件和完成状态：ConverseStream、Gemini SSE 等允许在 EOF 交付最终更新；要求显式终止事件的协议不能将截断流当作成功。持久会话不自动重连或恢复模型状态。

流采用单消费者和背压，`textDeltas()` 驱动同一个 reducer。缺省 EventsOnly 不累计普通正文；显式 Result 保存最终结果。提前退出应使用 `useAsync`／`withStream` 完成关闭，借入 HTTP client 的所有权保持不变。

## 计时

HTTP observer 提供实际排池、DNS、TCP、代理、TLS、发送和响应阶段。连接复用时未发生的建连阶段保持 None；失败和取消保留已经观测到的阶段。

首个 HTTP 字节可能是信息响应，响应头接收也不等于正文完成。这些时间与 LLM 的首个事件、首个输出、最终完成分别保存。WebSocket 消息使用真实发送和接收时刻，不借用握手时间。服务端 timestamp 和 latency 仍属于原生响应，不能替代客户端测量。

## 验证位置

协议及网络行为由 [tests/client](../tests/client)、[tests/network](../tests/network)、[tests/metrics](../tests/metrics)、各协议 stream／session 目录和[HTTP 计时测试](../tests/response/http_timing.scoop)覆盖。实际执行范围见[验证记录](PROGRESS.md)。本仓库不复制 HTTP 库的完整测试套件，不把过去对底层库的建议列为本库的新验收门槛。
