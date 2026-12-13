# AGENTS.md

## 项目与规范

输出与讨论使用中文；源码标识符、代码注释与测试名称使用英文。

本仓库是独立的 Scoop LLM API 库，根 `Cone.toml` 定义 `scoop:scoop.llm.client`。实现前按任务阅读 [API 规范](docs/specs/SCOOP-LLM-CLIENT-SPEC.md)、[架构设计](docs/DESIGN.md)和[覆盖矩阵](docs/COVERAGE.md)；ConverseStream 还需遵循[专用规范](docs/specs/SCOOP-LLM-CONVERSE-STREAM-SPEC.md)。行为和公开 API 变更先更新规范，再同步实现、测试与[使用指南](docs/USAGE.md)。

语言、runtime 与构建规则以 [Scoop 仓库规范](https://github.com/scoop-lang/scoop/tree/main/docs/specs)和所用工具链的库声明为准。编写 Scoop 时使用工具链提供的示例与编程材料，不能直接照搬 Kotlin 的语法或协程 API。

## 范围

- 封装 LLM 请求、响应、协议流、相关资源 API、认证、取消、计时与资源寿命。
- 模型选择、工具执行、Agent 循环、设备音频、云部署和账号管理由应用承担。未知模型可使用显式 endpoint 和 capability，不建立自动推断模型能力的目录。
- 复用 Scoop 的 HTTP、URL、JSON、codec、并发和异步库。不要复制编译器、sysroot、HTTP 栈或序列化框架；正常依赖以 `Cone.toml` 表达。
- 原生字段及缺失／零／null 区别按规范保留。不以服务商元数据推导费用、预算、缓存寿命或通用认证机制。
- 项目尚未发布，可直接修正旧 API 并更新调用者，不为错误设计增加兼容别名或平行实现。

## 目录

- `src/`：公共模型、各协议适配和网络客户端。
- `tests/`：所属 Cone 的协议、行为与回环网络测试。
- `examples/`：通过 path 依赖本库的独立应用 Cone。
- `docs/`：规范、设计、示例、覆盖与精简验证记录。

## 验证

使用同一份已安装 Scoop 工具链及其配套系统库，保留 `scoop`／`sco` 的实际入口名称，不解析 multicall symlink 后改名调用。普通库开发不自动重建编译器或 sysroot。

一批修改完成后先 `scoop fmt .`，再 `scoop check . --release`／`scoop check . --tests --release`，随后运行受影响的 Cone 测试；跨 Cone、公开 codec 或链接变化还需 `scoop build . --release` 与 `scoop run --example protocol --release`。普通验证用 release，GC stress 仅用于专门的 GC 问题。Windows 使用 `sco`。

普通行为放在 `scoop.test` 用例中，网络行为使用本地回环服务。新增测试应验证真实规则或必要的功能组合，不复制全套产物快照，不靠删掉源码、工具或已有产物证明缓存复用。

`tests/live` 是明确标记 `@Ignore` 的真实服务用例；只有用户明确要求真实互通时才选择相应用例和 `--ignored`。凭据由运行环境提供，不写入源码、文档或日志。未经实际运行的协议、平台和供应商互通不得记为验证通过。

原始日志和临时消费者放在仓库外；文档只保留工具链、验证范围、结果与必要限制。代码按职责拆分，不留 TODO、空实现或尚未支持的占位分支。
