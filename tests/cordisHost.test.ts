import { describe, expect, it } from 'bun:test';
import { resolve } from 'node:path';
import { Context } from '@deepseek-ai/cordis';
import McpManager from '@deepseek-ai/dsh-mcp-manager';

import * as plugin from '../src/index';

describe('openliri-dsh-plugin on real Cordis host', () => {
  it('loads as a Cordis plugin, registers servers and disposes on unload', async () => {
    const ctx = new Context();
    const registered: string[] = [];
    const disposed: string[] = [];
    ctx.provide('mcpManager', {
      register(name: string) {
        registered.push(name);
        return () => {
          disposed.push(name);
        };
      },
    });
    const fiber = await ctx.plugin(plugin, {
      servers: [
        {
          serverName: 'liri_notebook',
          transport: 'stdio',
          command: process.execPath,
          args: ['run', 'notebook.ts'],
          env: { NOTEBOOK_MCP_WORKSPACE_ROOT: '/ws' },
        },
      ],
    });
    expect(registered).toEqual(['liri_notebook']);
    await fiber.dispose();
    expect(disposed).toEqual(['liri_notebook']);
    await ctx.fiber.dispose();
  });

  it('waits for mcpManager injection when service is provided later', async () => {
    const ctx = new Context();
    const registered: string[] = [];
    const fiberPromise = ctx.plugin(plugin, {
      servers: [{ serverName: 'liri_evals', transport: 'stdio', command: 'bun' }],
    });
    expect(registered).toEqual([]);
    ctx.provide('mcpManager', {
      register(name: string) {
        registered.push(name);
        return () => registered.push(`dispose:${name}`);
      },
    });
    const fiber = await fiberPromise;
    expect(registered).toEqual(['liri_evals']);
    await fiber.dispose();
    expect(registered).toEqual(['liri_evals', 'dispose:liri_evals']);
    await ctx.fiber.dispose();
  });

  it('mounts a real stdio MCP server through real dsh-mcp-manager and removes tools on unload', async () => {
    const ctx = new Context();
    const toolRegistrations = new Map<string, { name?: string }>();
    ctx.provide('tools', {
      register(definition: { name?: string }) {
        if (definition.name) toolRegistrations.set(definition.name, definition);
        return () => {
          if (definition.name) toolRegistrations.delete(definition.name);
        };
      },
    });
    await ctx.plugin(McpManager, { servers: {} });
    const fixture = resolve(import.meta.dir, 'fixtures/fixtureMcpServer.ts');
    const fiber = await ctx.plugin(plugin, {
      servers: [
        {
          serverName: 'fixture',
          transport: 'stdio',
          command: process.execPath,
          args: ['run', fixture],
        },
      ],
    });
    await ctx.mcpManager.whenSettled(AbortSignal.timeout(15_000));
    expect([...toolRegistrations.keys()]).toContain('mcp__fixture__ping');
    expect(ctx.mcpManager.list().find((row) => row.name === 'fixture')?.status).toMatchObject({
      state: 'connected',
      toolCount: 1,
    });
    await fiber.dispose();
    await ctx.fiber.dispose();
    expect(toolRegistrations.size).toBe(0);
  }, 30_000);
});
