import { describe, expect, it } from 'bun:test';

import {
  apply,
  normalizeServerConfig,
  presetServerConfig,
  type McpServerRegistration,
  type PluginContext,
} from '../src/index';

describe('openliri-dsh-plugin', () => {
  it('normalizes stdio and streamable-http configs and validates names/urls', () => {
    const stdio = normalizeServerConfig(
      {
        serverName: 'liri_office',
        transport: 'stdio',
        command: 'bun',
        args: ['run', 'server.ts'],
        env: { OFFICE_MCP_WORKSPACE_ROOT: '/ws' },
      },
      0
    );
    expect(stdio).toEqual({
      transport: 'stdio',
      serverName: 'liri_office',
      command: 'bun',
      args: ['run', 'server.ts'],
      env: { OFFICE_MCP_WORKSPACE_ROOT: '/ws' },
    });
    const http = normalizeServerConfig(
      {
        serverName: 'liri_http',
        transport: 'streamable-http',
        url: 'http://127.0.0.1:3335/mcp',
        headers: { Authorization: 'Bearer x' },
      },
      1
    );
    expect(http.transport).toBe('streamable-http');
    expect(() =>
      normalizeServerConfig(
        { serverName: 'bad name', transport: 'stdio', command: 'bun' },
        0
      )
    ).toThrow(/serverName/);
    expect(() =>
      normalizeServerConfig(
        { serverName: 'ok', transport: 'streamable-http', url: 'file:///tmp/x' },
        0
      )
    ).toThrow(/url/);
    expect(() =>
      normalizeServerConfig({ serverName: 'ok', transport: 'stdio' }, 0)
    ).toThrow(/command/);
  });

  it('registers servers and disposes all of them through ctx.effect', () => {
    const registered: Array<[string, McpServerRegistration]> = [];
    const disposed: string[] = [];
    let disposer: (() => void) | undefined;
    const ctx: PluginContext = {
      mcpManager: {
        register(serverName, entry) {
          registered.push([serverName, entry]);
          return () => disposed.push(serverName);
        },
      },
      effect(callback) {
        disposer = (callback() as (() => void) | void) ?? undefined;
        return () => disposer?.();
      },
    };
    apply(ctx, {
      servers: [
        {
          serverName: 'liri_notebook',
          transport: 'stdio',
          command: 'bun',
          args: ['run', 'notebook.ts'],
        },
        {
          serverName: 'liri_evals',
          transport: 'stdio',
          command: 'bun',
          args: ['run', 'evals.ts'],
          env: { EVALS_MCP_ALLOW_RUN: 'false' },
        },
      ],
    });
    expect(registered.map(([n]) => n)).toEqual(['liri_notebook', 'liri_evals']);
    disposer?.();
    expect(disposed).toEqual(['liri_evals', 'liri_notebook']);
  });

  it('rolls back already registered servers when a later registration fails', () => {
    const disposed: string[] = [];
    const ctx: PluginContext = {
      mcpManager: {
        register(serverName) {
          if (serverName === 'second') throw new Error('duplicate server');
          return () => disposed.push(serverName);
        },
      },
    };
    expect(() =>
      apply(ctx, {
        servers: [
          { serverName: 'first', transport: 'stdio', command: 'bun' },
          { serverName: 'second', transport: 'stdio', command: 'bun' },
        ],
      })
    ).toThrow(/duplicate server/);
    expect(disposed).toEqual(['first']);
  });

  it('builds preset entries from explicit devRoot and workspaceRoot', () => {
    expect(
      presetServerConfig('notebook', 'liri_notebook', {
        devRoot: '/repos',
        workspaceRoot: '/ws',
      })
    ).toEqual({
      serverName: 'liri_notebook',
      transport: 'stdio',
      command: 'bun',
      args: ['run', '/repos/liri-notebook-mcp/packages/notebook-mcp/src/server.ts'],
      env: { NOTEBOOK_MCP_WORKSPACE_ROOT: '/ws' },
    });
    expect(() => presetServerConfig('browser', 'liri_browser', { devRoot: '' })).toThrow(
      /devRoot/
    );
  });
});
