# 更新与验证记录

## 2026-12-30  静态效应与调用绑定

使用 Scoop `0.2.0-alpha.1`、配套系统库和 registry 的 `0.2.0` 基础库。调用状态迁移为内部载荷效应，补全协议接口、凭据供应器与完成通知的效应行。新测试验证内外层调用身份及应用绑定的恢复。四个目标分别锁定生产、测试和 protocol 示例，另为 Wasm GC 的 Fetch 应用锁定构建和测试两种用途。

| 验证范围 | 结果 |
| --- | --- |
| macOS ARM64，release | 生产与测试源码检查、构建、protocol 示例通过。760 项普通测试通过，2 项真实服务用例忽略 |
| Wasm GC，Emscripten 7.0.5 与 Node 26 | 76 项测试、protocol 示例、Node Fetch 回环通过 |
| Linux 和 Windows | 本地仅执行依赖解析 |

迁移初期为排查旧宿主依赖的 `E1135`，曾在仓库外构建生成器。发布配置已锁定注册表中的 `scoop-codec-generator 0.2.0` 和 `scoop.generator 0.2.0`。14 组锁记录中的两个生成器归档校验值均与官方索引一致。发布验证使用 `--frozen`，无需显式指定生成器。protocol 和 Fetch 示例入口会报告潜在未处理异常警告 `W1130`。本轮未调用真实供应商。

## 2026-12-26  Wasm GC 与 Fetch

使用 Scoop 0.1.14 和 release 配置。Wasm GC 通过 `scoop.http.client` 使用 Fetch。先用基础库候选包联调，发布后将四个目标的依赖锁定至 registry 版本。浏览器使用独立临时应用验证。

| 验证范围 | 结果 |
| --- | --- |
| macOS ARM64 | 758 条通过，2 条需要单独指定的真实服务用例忽略 |
| Wasm GC，Emscripten 7.0.5 和 Node 26 | 76 条通过，protocol 示例通过 |
| Node 和 Chrome 回环 | Chat 重试与 SSE、Ollama NDJSON、ConverseStream、multipart、取消、超时和重定向策略通过。Chrome 另验证跨域预检与响应头可见性 |
| 本地部署的 Chat Completions 兼容服务 | macOS ARM64 和 Wasm GC（Node）分别完成列模型、普通生成、流式生成。均读取到用量，文本增量拼接与最终结果一致 |

## 2026-12-14：工具链、API 与发布流程

使用 `scoop 0.1.0-alpha.3`（`8efe3a6de68016df351e22d29d31375db304005c`），本机目标 `aarch64-apple-darwin`，普通验证全部为 release，不启用 GC stress。相关 API 的问题与替换入口见[审查记录](REVIEW.md)。

本轮更新七项直接 registry 依赖的最低版本为 `0.1.1`，保留配套 core／std／platform／test 与 JSON 的 `0.1.0`；提交三平台的生产、测试和 protocol 示例共 9 个锁记录。调用配置迁移为接收者工厂，模型能力直接传值，多候选便利视图要求显式选择，并同步规范、实际调用者和文档。新版编译器指出的未使用变量已清理。

| 验证范围 | 结果 |
| --- | --- |
| 格式与生产／测试语义检查 | 通过；生产和完整测试源码均无诊断 |
| `scoop build . --release --frozen` | 通过，生成生产库 `.slib` |
| `scoop test . --release --frozen` | 280 个容器，758 项通过，2 项真实服务用例按预期忽略，0 失败、0 未运行 |
| protocol 示例检查与 `scoop run --example protocol --release --frozen` | 通过；输出请求 JSON、`Hello, Scoop!` 和 `History items: 1`，包含新公共配置与模型绑定入口 |
| 工作流 `actionlint 1.7.12`、本地文档路径与 Git diff 检查 | 通过 |
| Scoop PM 打包、registry 索引与本地 S3 发布测试 | 通过；覆盖上传、重试、首页并发更新、已撤回版本和内容冲突 |

CI 和 Release 复用 `scoop-video` 的三平台与 registry 流程，固定 `scoop-base-cones` 工具提交及 Scoop `0.1.0-alpha.3`。初次 Windows CI 暴露换行转换造成的格式差异，已补齐与参考仓库相同的 `.scoop` LF 属性。Linux／Windows 本机仅完成依赖锁定，运行结果由 [GitHub Actions](https://github.com/scoop-lang/scoop-llm/actions)提供。本轮没有调用供应商真实服务或向 R2 正式发布；原始日志与候选包均放在仓库外。

随后三平台通过格式、源码、生产库及独立示例检查；macOS 完整 CI 通过。Linux／Windows 各有一项 Converse 负向用例因客户端拒绝超限流后重置连接、mock 继续写入而失败。已将负向 mock 的关闭处理限定为 portable `ConnectionReset`／`BrokenPipe`；CRC、截断、读取上限、失败状态及不重试断言仍完整保留，成功服务继续报告写入错误。最新完整运行结果见 Actions。

## 2026-11-24：拆仓

日期：2026-11-24。

## 来源与独立布局

来源是 Scoop 仓库的 `origin/codex/llm-client`，原始提交 `84d311854cf3083619888c747e3828ba12bce720`。源仓库没有名为 `codex/llm` 的分支，`codex/llm-client` 是对应的 LLM 客户端分支。

提取范围为 `sysroot/src/scoop.llm.client`、`docs/llm-client` 及两份 LLM 规范，共保留 75 个相关提交。路径已重写：库成为根 Cone，文档位于 `docs/`，规范位于 `docs/specs/`。过滤历史后的提交 ID 与原仓库不同；原分支和编译器工作树保留。未设置或发布新的远端。

本库沿用 MIT／Apache-2.0 双许可。独立应用通过显式 path 来源消费本 Cone，系统依赖来自同一 Scoop 安装；本仓库不包含编译器、runtime 或系统库副本。

## 修正内容

- 将旧模式绑定改为显式 `val`，字符串字符长度改为 `charLength`。
- 使用 `eventLoop()` 与 receiver 协程作用域，更新 HTTP 配置工厂、`Url.copy` 和 JSON DSL。
- 为可保存的 companion 显式声明 `scoop.codec` 生成接口，保留泛型 codec 的条件约束。
- `ModelCapabilities` 的解码改用现有 `ValueDecoder` 逐字段读取，避免当前生成器对 20 个构造器默认参数的组合展开；记录格式和默认值保持一致。
- 修正客户端所有者任务的启动同步：等待异步任务完成登记，取消与失败沿同一关闭路径收尾。
- 修正两处取消／并发读取测试的旧调度假设，等待读取任务实际启动后再取消或发起第二次读取；不依赖 `launch` 同步执行。
- 更新使用示例与文档链接，区分独立库和工具链资源；真实测试的忽略与缺少配置行为按实际代码说明。
- 增加可直接运行的独立协议消费者，验证生产库公开 API、请求／响应 codec 和历史恢复。

旧分支的逐批运行记录及跨主机、真实服务结果保留在 Git 历史中，不作为新仓库当前提交的验证结论。原始运行日志和临时诊断材料保留在仓库外。

## 验证环境与范围

工具链：`scoop 0.0.0-dev.20261123`，提交 `3910a8c5ee14722d0f15f46d3619b6a24bd6add4`，配套安装系统库；目标为 `aarch64-apple-darwin`。普通验证均采用 release，不启用 GC stress。

验证包含格式化与前端检查、生产库构建、所属 Cone 的普通测试，以及 `examples/protocol` 的跨 Cone 编译运行。普通网络测试只使用本地回环服务，两个 `@Ignore` 的真实服务测试保持默认忽略。

本次没有验证 Linux／Windows，也没有执行供应商生成、文件或实时会话请求；协议适配不等于任意模型、账号及当前服务版本都已互通。

## 执行结果

| 命令 | 结果 |
| --- | --- |
| `scoop fmt .` 与 `scoop fmt examples/protocol` | 成功；全部源码已按当前格式器整理 |
| `scoop check . --tests --release` | 通过，包含测试入口与 codec 生成，无诊断 |
| `scoop build . --release` | 通过，产出生产 `scoop.llm.client.slib` |
| `scoop test . --release` | 完整运行通过：279 个测试容器，755 项通过、2 项真实服务用例默认忽略，0 项失败、0 项未运行 |
| `scoop check examples/protocol --release` | 通过，从独立 Cone 检查公开 API |
| `scoop run examples/protocol --release` | 通过，输出请求 JSON、`Hello, Scoop!` 和 `History items: 1` |

本地 Markdown 链接及章节锚点检查通过，引用的 Scoop 源文件路径仍存在。使用示例已更新为当前事件循环、模式绑定和显式 codec 生成写法。

首次完整运行暴露的两处旧调度假设已修正，并在最终完整运行中通过。真实服务用例仍为默认忽略，不计入已验证的供应商互通结果。
