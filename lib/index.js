// src/index.ts
var name = "openliri-mcp";
var inject = ["mcpManager"];
var SERVER_NAME_RE = /^[A-Za-z0-9_-]{1,32}$/u;
function asStringArray(value, field) {
  if (value === undefined)
    return [];
  if (!Array.isArray(value) || !value.every((item) => typeof item === "string")) {
    throw new Error(`openliri-mcp: ${field} must be a string array`);
  }
  return [...value];
}
function asStringMap(value, field) {
  if (value === undefined)
    return;
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new Error(`openliri-mcp: ${field} must be a string map`);
  }
  const out = {};
  for (const [key, val] of Object.entries(value)) {
    if (typeof val !== "string") {
      throw new Error(`openliri-mcp: ${field}.${key} must be a string`);
    }
    out[key] = val;
  }
  return out;
}
function normalizeServerConfig(raw, index) {
  const serverName = typeof raw?.serverName === "string" ? raw.serverName.trim() : "";
  if (!SERVER_NAME_RE.test(serverName)) {
    throw new Error(`openliri-mcp: servers[${index}].serverName must match ${SERVER_NAME_RE.source}`);
  }
  if (raw.transport === "stdio") {
    const command = typeof raw.command === "string" ? raw.command.trim() : "";
    if (!command) {
      throw new Error(`openliri-mcp: servers[${index}].command is required for stdio`);
    }
    const entry = {
      transport: "stdio",
      serverName,
      command,
      args: asStringArray(raw.args, `servers[${index}].args`)
    };
    const env = asStringMap(raw.env, `servers[${index}].env`);
    if (env)
      entry.env = env;
    if (typeof raw.cwd === "string" && raw.cwd.trim())
      entry.cwd = raw.cwd.trim();
    return entry;
  }
  if (raw.transport === "streamable-http") {
    const url = typeof raw.url === "string" ? raw.url.trim() : "";
    if (!/^https?:\/\//u.test(url)) {
      throw new Error(`openliri-mcp: servers[${index}].url must be http(s) for streamable-http`);
    }
    const entry = {
      transport: "streamable-http",
      serverName,
      url
    };
    const headers = asStringMap(raw.headers, `servers[${index}].headers`);
    if (headers)
      entry.headers = headers;
    return entry;
  }
  throw new Error(`openliri-mcp: servers[${index}].transport must be stdio or streamable-http`);
}
var PRESETS = {
  office: { repo: "liri-office-mcp", entry: "packages/office-mcp/src/server.ts", env: "OFFICE_MCP_WORKSPACE_ROOT" },
  media: { repo: "liri-media-mcp", entry: "packages/media-mcp/src/server.ts", env: "MEDIA_MCP_WORKSPACE_ROOT" },
  browser: { repo: "liri-browser-mcp", entry: "packages/browser-mcp/src/server.ts", env: "BROWSER_MCP_WORKSPACE_ROOT" },
  notebook: { repo: "liri-notebook-mcp", entry: "packages/notebook-mcp/src/server.ts", env: "NOTEBOOK_MCP_WORKSPACE_ROOT" },
  evals: { repo: "liri-evals-mcp", entry: "packages/evals-mcp/src/server.ts", env: "EVALS_MCP_WORKSPACE_ROOT" }
};
function presetServerConfig(preset, serverName, options = {}) {
  const spec = PRESETS[preset];
  if (!spec)
    throw new Error(`openliri-mcp: unknown preset ${String(preset)}`);
  const devRoot = options.devRoot ?? process.env["LIRI_MCP_DEV_ROOT"] ?? "";
  if (!devRoot.trim()) {
    throw new Error("openliri-mcp: devRoot or LIRI_MCP_DEV_ROOT is required for presets");
  }
  const env = {};
  if (options.workspaceRoot && spec.env)
    env[spec.env] = options.workspaceRoot;
  return {
    serverName,
    transport: "stdio",
    command: "bun",
    args: ["run", `${devRoot.replace(/[\\/]+$/u, "")}/${spec.repo}/${spec.entry}`],
    ...Object.keys(env).length > 0 ? { env } : {}
  };
}
function apply(ctx, config = {}) {
  if (!ctx?.mcpManager || typeof ctx.mcpManager.register !== "function") {
    throw new Error("openliri-mcp: mcpManager service is required");
  }
  const servers = Array.isArray(config.servers) ? config.servers : [];
  const entries = servers.map((server, index) => normalizeServerConfig(server, index));
  const registerAll = () => {
    const disposers = [];
    try {
      for (const entry of entries) {
        disposers.push(ctx.mcpManager.register(entry.serverName, entry));
      }
    } catch (error) {
      for (const dispose of disposers.reverse())
        dispose();
      throw error;
    }
    return () => {
      for (const dispose of disposers.reverse())
        dispose();
    };
  };
  if (typeof ctx.effect === "function") {
    ctx.effect(() => registerAll(), "openliri-mcp.register()");
  } else {
    registerAll();
  }
}
var src_default = { name, inject, apply };
export {
  apply,
  src_default as default,
  inject,
  name,
  normalizeServerConfig,
  presetServerConfig
};

//# debugId=2C14FA5D46BB325664756E2164756E21
