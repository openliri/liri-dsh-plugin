# liri-dsh-plugin

DeepSeek Harness (DSH) Cordis adapter bundle for OpenLiri MCP servers.

## What it does

- DSH plugin `openliri-mcp` injects `mcpManager`.
- `apply(ctx, config)` validates declarative server configs and registers them through
  `ctx.mcpManager.register(serverName, entry)`; disposal rolls back all registrations.
- Supports `stdio` and `streamable-http` entries; tool naming, permissions, approvals,
  cancellation, OAuth and credentials remain owned by DSH.
- Built-in presets (`office`, `media`, `browser`, `notebook`, `evals`) resolve local
  checkouts under an explicit `devRoot` / `LIRI_MCP_DEV_ROOT`.

## Config example

```yaml
- id: openliri-mcp
  name: '@openliri/dsh-plugin'
  config:
    servers:
      - serverName: liri_office
        transport: stdio
        command: bun
        args: ['run', '<repo>/liri-office-mcp/packages/office-mcp/src/server.ts']
        env:
          OFFICE_MCP_WORKSPACE_ROOT: '<workspace>'
      - serverName: liri_browser
        transport: stdio
        command: bun
        args: ['run', '<repo>/liri-browser-mcp/packages/browser-mcp/src/server.ts']
        env:
          BROWSER_MCP_WORKSPACE_ROOT: '<workspace>'
```

## Development

```bash
bun test
```

The package targets DSH `@deepseek-ai/cordis` / `@deepseek-ai/dsh-mcp-manager`
(peer dependencies); DSH host owns the actual MCP client connections.
