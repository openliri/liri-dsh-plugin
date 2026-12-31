import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { z } from 'zod';

const server = new McpServer(
  { name: 'openliri-fixture-mcp', version: '0.1.0' },
  { instructions: 'Fixture MCP server for DSH integration tests.' }
);

server.registerTool(
  'ping',
  {
    description: 'Return pong',
    inputSchema: { message: z.string().optional() },
  },
  async ({ message }) => ({
    content: [{ type: 'text', text: `pong:${message ?? 'ok'}` }],
  })
);

await server.connect(new StdioServerTransport());
