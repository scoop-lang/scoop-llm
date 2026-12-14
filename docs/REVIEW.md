# 2026-12-14 API 与工具链审查

审查基线为 `6a19e4f`，更新使用 Scoop `0.1.0-alpha.3`。实际检查与运行结果见 [PROGRESS](PROGRESS.md)，公开合同先更新在[库规范](specs/SCOOP-LLM-CLIENT-SPEC.md)，使用方式同步到 [USAGE](USAGE.md) 和[独立消费者](../examples/protocol)。

| 优先级 | 发现与影响 | 改进与回归 |
| --- | --- | --- |
| P1 | `text`、`clientToolCalls`、`serverToolActivities` 静默选择首个候选，而 `toInput`／`decodeOutput` 要求显式选择。应用可能展示或执行未明确选中的候选，与随后保存的历史不一致。 | 多候选时三种便利视图统一抛 `AmbiguousCandidate`；使用 `candidate(index)` 选择实际协议索引。无候选时保留空视图。[响应选择](../tests/response/selection.scoop)和[真实回环生成](../tests/client/generate.scoop)覆盖 response／result，Chat、Gemini 与流式恢复用例迁移为显式选择。 |
| P2 | `endpoint.model` 接收 `ModelCapabilities?`，None 与显式空描述产生完全相同的结果，调用方却必须增加 Some 包装。 | 参数直接接收 `ModelCapabilities`，默认空描述。原有能力拒绝、实时会话和计数测试迁移，独立消费者确认公开签名。 |
| P2 | 超时、重试和完成回调组成较复杂的传输配置，三个长构造器与当前 HTTP 库的配置方式不一致。 | 三个接收者工厂替换旧公开构造器；配置结果不可变，嵌套块保留当前设置，完整赋值表示替换。[配置测试](../tests/client/configuration.scoop)覆盖 None／零、重复空块、替换、快照和失败；原有网络、取消、重试与回调测试使用新入口。 |
| P2 | 文档仍指向 2026-11 开发工具链，缺少可复现的三平台依赖选择、CI 和发布入口。 | 更新最低库版本并提交 9 个目标／用途锁记录；登记 protocol 示例。参照 `scoop-video` 接入三平台 release 测试、源码候选、本地 S3 发布测试和标签触发的 R2 发布。 |

新编译器的 W0801 检查还指出了未使用的异常或构造结果。丢弃结果改用 `_`，WebSocket 结束观察改为从 try 表达式取得最终错误，保留异常与资源清理行为。

实际 CI 还暴露了两处平台问题：Windows 的 Git 换行转换影响了 7 个源文件的格式检查，已采用与 `scoop-video` 相同的 LF 属性；Linux 与 Windows 的 Converse 负向流测试在客户端拒绝损坏或超限正文后，mock 继续分块写入而收到连接重置。负向辅助函数仅接受 `ConnectionReset`／`BrokenPipe`，普通成功服务仍报告写入失败，客户端的 CRC、截断、字节上限、失败状态和不重试断言均保留。

此次改动集中在现有客户端的调用和读取边界。请求、响应、历史及工具数据仍使用各自的 codec；protocol／dialect、明确模型绑定、服务拒绝重试和借入 HTTP client 的关闭责任沿用现有合同。供应商真实互通和其他主机的运行结论只按本轮实际验证记录陈述。
