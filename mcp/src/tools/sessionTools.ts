import { z } from 'zod';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { SessionManager } from '../session.js';

export function registerSessionTools(server: McpServer): void {
  server.tool(
    'start_debug_session',
    'Start a debug session with HTTP log server and file logger. Cleans up stale instruments from previous sessions.',
    {
      port: z.number().optional().describe('HTTP log server port (default: 9876)'),
      logFilePath: z.string().optional().describe('Path to debug log file'),
      cleanupStale: z.boolean().optional().describe('Remove stale debug regions from previous sessions (default: true)'),
      workspaceDir: z.string().optional().describe('Workspace root directory for stale region scanning'),
    },
    async (params) => {
      const session = SessionManager.getInstance();
      const status = await session.startSession(params);
      return {
        content: [
          {
            type: 'text' as const,
            text: JSON.stringify(status, null, 2),
          },
        ],
      };
    }
  );

  server.tool(
    'stop_debug_session',
    'Stop the active debug session. Optionally removes all injected instruments.',
    {
      removeAllInstruments: z.boolean().optional().describe('Remove all instruments before stopping (default: true)'),
    },
    async (params) => {
      const session = SessionManager.getInstance();
      await session.stopSession(params.removeAllInstruments ?? true);
      return {
        content: [
          {
            type: 'text' as const,
            text: 'Debug session stopped successfully.',
          },
        ],
      };
    }
  );

  server.tool(
    'get_session_status',
    'Get the current debug session status including instrument and log counts.',
    {},
    async () => {
      const session = SessionManager.getInstance();
      const status = session.getStatus();
      return {
        content: [
          {
            type: 'text' as const,
            text: JSON.stringify(status, null, 2),
          },
        ],
      };
    }
  );
}
