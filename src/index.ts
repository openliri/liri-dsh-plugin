/**
 * OpenLiri MCP adapter plugin for DeepSeek Harness.
 *
 * Registers host-configured OpenLiri MCP servers through ctx.mcpManager.register.
 * Tool naming, permission checks, approvals, cancellation and credentials stay
 * owned by DSH's MCP manager / mcp-client; this plugin only maps the declarative
 * config to McpServerRegistration entries and disposes them with the plugin.
 */

export const name = 'openliri-mcp';

export const inject = ['mcpManager'] as const;

export type OpenLiriTransport = 'stdio' | 'streamable-http';

export interface OpenLiriServerConfig {
  /** Unique server name in the DSH registration scope. */
  serverName: string;
  transport: OpenLiriTransport;
  command?: string;
  args?: string[];
  env?: Record<string, string>;
  cwd?: string;
  url?: string;
  headers?: Record<string, string>;
  toolCallTimeoutMs?: number;
  startupTimeoutMs?: number;
  failOnStartupError?: boolean;
}

export interface OpenLiriPluginConfig {
  servers?: OpenLiriServerConfig[];
}

export interface McpServerRegistration {
  transport: 'stdio' | 'streamable-http';
  serverName: string;
  command?: string;
  args?: string[];
  env?: Record<string, string>;
  cwd?: string;
  url?: string;
  headers?: Record<string, string>;
}

export interface PluginContext {
  mcpManager: {
    register(name: string, entry: McpServerRegistration): () => void;
  };
  effect?(callback: () => (() => void) | void, label?: string): () => void;
}

export interface PresetOptions {
  /** Root containing liri-*-mcp checkouts (defaults to LIRI_MCP_DEV_ROOT). */
  devRoot?: string;
  /** Workspace root forwarded to MCP servers. */
  workspaceRoot?: string;
}

const SERVER_NAME_RE = /^[A-Za-z0-9_-]{1,32}$/u;

function asStringArray(value: unknown, field: string): string[] {
  if (value === undefined) return [];
  if (!Array.isArray(value) || !value.every((item) => typeof item === 'string')) {
    throw new Error(`openliri-mcp: ${field} must be a string array`);
  }
  return [...value];
}

function asStringMap(value: unknown, field: string): Record<string, string> | undefined {
  if (value === undefined) return undefined;
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new Error(`openliri-mcp: ${field} must be a string map`);
  }
  const out: Record<string, string> = {};
  for (const [key, val] of Object.entries(value as Record<string, unknown>)) {
    if (typeof val !== 'string') {
      throw new Error(`openliri-mcp: ${field}.${key} must be a string`);
    }
    out[key] = val;
  }
  return out;
}

export function normalizeServerConfig(
  raw: OpenLiriServerConfig,
  index: number
): McpServerRegistration {
  const serverName = typeof raw?.serverName === 'string' ? raw.serverName.trim() : '';
  if (!SERVER_NAME_RE.test(serverName)) {
    throw new Error(
      `openliri-mcp: servers[${index}].serverName must match ${SERVER_NAME_RE.source}`
    );
  }
  if (raw.transport === 'stdio') {
    const command = typeof raw.command === 'string' ? raw.command.trim() : '';
    if (!command) {
      throw new Error(`openliri-mcp: servers[${index}].command is required for stdio`);
    }
    const entry: McpServerRegistration = {
      transport: 'stdio',
      serverName,
      command,
      args: asStringArray(raw.args, `servers[${index}].args`),
    };
    const env = asStringMap(raw.env, `servers[${index}].env`);
    if (env) entry.env = env;
    if (typeof raw.cwd === 'string' && raw.cwd.trim()) entry.cwd = raw.cwd.trim();
    return entry;
  }
  if (raw.transport === 'streamable-http') {
    const url = typeof raw.url === 'string' ? raw.url.trim() : '';
    if (!/^https?:\/\//u.test(url)) {
      throw new Error(`openliri-mcp: servers[${index}].url must be http(s) for streamable-http`);
    }
    const entry: McpServerRegistration = {
      transport: 'streamable-http',
      serverName,
      url,
    };
    const headers = asStringMap(raw.headers, `servers[${index}].headers`);
    if (headers) entry.headers = headers;
    return entry;
  }
  throw new Error(`openliri-mcp: servers[${index}].transport must be stdio or streamable-http`);
}

const PRESETS: Readonly<Record<string, { repo: string; entry: string; env?: string }>> = {
  office: { repo: 'liri-office-mcp', entry: 'packages/office-mcp/src/server.ts', env: 'OFFICE_MCP_WORKSPACE_ROOT' },
  media: { repo: 'liri-media-mcp', entry: 'packages/media-mcp/src/server.ts', env: 'MEDIA_MCP_WORKSPACE_ROOT' },
  browser: { repo: 'liri-browser-mcp', entry: 'packages/browser-mcp/src/server.ts', env: 'BROWSER_MCP_WORKSPACE_ROOT' },
  notebook: { repo: 'liri-notebook-mcp', entry: 'packages/notebook-mcp/src/server.ts', env: 'NOTEBOOK_MCP_WORKSPACE_ROOT' },
  evals: { repo: 'liri-evals-mcp', entry: 'packages/evals-mcp/src/server.ts', env: 'EVALS_MCP_WORKSPACE_ROOT' },
};

export function presetServerConfig(
  preset: keyof typeof PRESETS,
  serverName: string,
  options: PresetOptions = {}
): OpenLiriServerConfig {
  const spec = PRESETS[preset];
  if (!spec) throw new Error(`openliri-mcp: unknown preset ${String(preset)}`);
  const devRoot = options.devRoot ?? process.env['LIRI_MCP_DEV_ROOT'] ?? '';
  if (!devRoot.trim()) {
    throw new Error('openliri-mcp: devRoot or LIRI_MCP_DEV_ROOT is required for presets');
  }
  const env: Record<string, string> = {};
  if (options.workspaceRoot && spec.env) env[spec.env] = options.workspaceRoot;
  return {
    serverName,
    transport: 'stdio',
    command: 'bun',
    args: ['run', `${devRoot.replace(/[\\/]+$/u, '')}/${spec.repo}/${spec.entry}`],
    ...(Object.keys(env).length > 0 ? { env } : {}),
  };
}

export function apply(ctx: PluginContext, config: OpenLiriPluginConfig = {}): void {
  if (!ctx?.mcpManager || typeof ctx.mcpManager.register !== 'function') {
    throw new Error('openliri-mcp: mcpManager service is required');
  }
  const servers = Array.isArray(config.servers) ? config.servers : [];
  const entries = servers.map((server, index) => normalizeServerConfig(server, index));
  const registerAll = (): (() => void) => {
    const disposers: Array<() => void> = [];
    try {
      for (const entry of entries) {
        disposers.push(ctx.mcpManager.register(entry.serverName, entry));
      }
    } catch (error) {
      for (const dispose of disposers.reverse()) dispose();
      throw error;
    }
    return () => {
      for (const dispose of disposers.reverse()) dispose();
    };
  };
  if (typeof ctx.effect === 'function') {
    ctx.effect(() => registerAll(), 'openliri-mcp.register()');
  } else {
    registerAll();
  }
}

export default { name, inject, apply };
