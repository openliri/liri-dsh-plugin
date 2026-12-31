# OpenLiri MCP（DeepSeek Harness 适配）

把 host-neutral 的 `liri-*-mcp` 服务器接入 DSH MCP manager。

- 通过 `ctx.mcpManager.register` 注册配置的服务器；
- 插件卸载时回滚全部注册；
- 支持 stdio 与 Streamable HTTP；工具名使用 DSH 的 `mcp__<serverName>__<tool>` 规则；
- DSH 不支持 MCP prompt templates；支持 tools、resources 与 server instructions；
- 权限、审批、凭据、超时与重连仍归 DSH；
- `liri-evals-mcp` 的 `eval_run_suite` 仍需 server 侧 `EVALS_MCP_ALLOW_RUN=true`，DSH 侧应叠加工具限制/审批。
