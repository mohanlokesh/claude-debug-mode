import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { registerSessionTools } from './tools/sessionTools.js';
import { registerInstrumentTools } from './tools/instrumentTools.js';
import { registerLogTools } from './tools/logTools.js';
import { registerProfilingTools } from './tools/profilingTools.js';
import { logger } from './utils/logger.js';

const server = new McpServer({
  name: 'claude-debug-mode',
  version: '1.0.0',
});

registerSessionTools(server);
registerInstrumentTools(server);
registerLogTools(server);
registerProfilingTools(server);

async function main(): Promise<void> {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  logger.info('claude-debug-mode MCP server started on stdio');
}

main().catch((err) => {
  logger.error('Failed to start MCP server', err);
  process.exit(1);
});
