import { describe, expect, it } from 'bun:test';
import { Context } from '@deepseek-ai/cordis';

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
});
