import { z } from 'zod';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { SessionManager } from '../session.js';
import { LogGroupBy } from '../types/log.js';

export function registerLogTools(server: McpServer): void {
  server.tool(
    'read_debug_logs',
    'Read captured debug logs with optional filtering by hypothesis, instrument, time range, or count limit.',
    {
      hypothesisId: z.string().optional().describe('Filter logs by hypothesis ID'),
      instrumentId: z.string().optional().describe('Filter logs by instrument ID'),
      since: z.number().optional().describe('Only logs after this timestamp (ms)'),
      limit: z.number().optional().describe('Maximum number of logs to return (most recent)'),
      format: z.enum(['json', 'table', 'compact']).optional().describe('Output format (default: json)'),
    },
    async (params) => {
      const session = SessionManager.getInstance();
      const logs = session.getLogs({
        hypothesisId: params.hypothesisId,
        instrumentId: params.instrumentId,
        since: params.since,
        limit: params.limit,
      });

      let text: string;
      const format = params.format ?? 'json';

      if (format === 'compact') {
        text = logs
          .map((log) => {
            const parts = [`[${new Date(log.timestamp).toISOString()}]`, log.location];
            if (log.hypothesisId) parts.push(`(${log.hypothesisId})`);
            if (Object.keys(log.captured).length > 0) parts.push(JSON.stringify(log.captured));
            if (Object.keys(log.expressions).length > 0) parts.push(`expr=${JSON.stringify(log.expressions)}`);
            if (log.timing) parts.push(`${log.timing.label}: ${log.timing.durationMs.toFixed(2)}ms`);
            if (log.error) parts.push(`ERROR: ${log.error}`);
            return parts.join(' ');
          })
          .join('\n');
      } else if (format === 'table') {
        const header = 'Time | Location | Hypothesis | Captured | Timing | Error';
        const separator = '---|---|---|---|---|---';
        const rows = logs.map((log) => {
          const time = new Date(log.timestamp).toISOString().slice(11, 23);
          const hyp = log.hypothesisId ?? '-';
          const captured = Object.keys(log.captured).length > 0 ? JSON.stringify(log.captured) : '-';
          const timing = log.timing ? `${log.timing.durationMs.toFixed(2)}ms` : '-';
          const error = log.error ?? '-';
          return `${time} | ${log.location} | ${hyp} | ${captured} | ${timing} | ${error}`;
        });
        text = [header, separator, ...rows].join('\n');
      } else {
        text = JSON.stringify(logs, null, 2);
      }

      return {
        content: [
          {
            type: 'text' as const,
            text: logs.length === 0 ? 'No logs found matching the filter criteria.' : text,
          },
        ],
      };
    }
  );

  server.tool(
    'get_log_summary',
    'Get an aggregated summary of debug logs grouped by hypothesis, instrument, or location.',
    {
      groupBy: z.enum(['hypothesis', 'instrument', 'location']).optional().describe('How to group the summary (default: instrument)'),
    },
    async (params) => {
      const session = SessionManager.getInstance();
      const summary = session.getLogSummary((params.groupBy as LogGroupBy) ?? 'instrument');
      return {
        content: [
          {
            type: 'text' as const,
            text: JSON.stringify(summary, null, 2),
          },
        ],
      };
    }
  );

  server.tool(
    'clear_debug_logs',
    'Clear all captured debug logs from the current session.',
    {},
    async () => {
      const session = SessionManager.getInstance();
      session.clearLogs();
      return {
        content: [
          {
            type: 'text' as const,
            text: 'All debug logs cleared.',
          },
        ],
      };
    }
  );
}
