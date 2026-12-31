export interface OpenLiriServerConfig {
  serverName: string;
  transport: 'stdio' | 'streamable-http';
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
  mcpManager: { register(name: string, entry: McpServerRegistration): () => void };
  effect?(callback: () => (() => void) | void, label?: string): () => void;
}
export interface PresetOptions {
  devRoot?: string;
  workspaceRoot?: string;
}
export declare const name: 'openliri-mcp';
export declare const inject: readonly ['mcpManager'];
export declare function normalizeServerConfig(raw: OpenLiriServerConfig, index: number): McpServerRegistration;
export declare function presetServerConfig(preset: 'office' | 'media' | 'browser' | 'notebook' | 'evals', serverName: string, options?: PresetOptions): OpenLiriServerConfig;
export declare function apply(ctx: PluginContext, config?: OpenLiriPluginConfig): void;
declare const _default: { name: typeof name; inject: typeof inject; apply: typeof apply };
export default _default;
