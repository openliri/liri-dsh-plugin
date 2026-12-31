# OpenLiri MCP for DeepSeek Harness

Connects the host-neutral `liri-*-mcp` servers to DSH's MCP manager.

- Registers configured servers with `ctx.mcpManager.register`.
- Disposes all registrations when the plugin unloads.
- Supports stdio and Streamable HTTP; tool naming uses DSH's
  `mcp__<serverName>__<tool>` convention.
- MCP prompt templates are not supported by DSH; tools, resources and server
  instructions are supported.
- Permissions, approvals, credentials, timeouts and reconnection stay in DSH.
- For `liri-evals-mcp`, `eval_run_suite` still requires the server-side
  `EVALS_MCP_ALLOW_RUN=true`; apply DSH tool restrictions/approval on top.
