import { z } from 'zod';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { SessionManager } from '../session.js';
import {
  addInstrument as engineAddInstrument,
  removeInstrument as engineRemoveInstrument,
  removeInstruments as engineRemoveInstruments,
} from '../engine/instrumentationEngine.js';

export function registerInstrumentTools(server: McpServer): void {
  server.tool(
    'add_instrument',
    'Inject a capture instrument at a specific line in a file. Captures variable values, evaluates expressions, and supports conditional logging. Tags with hypothesisId for hypothesis-driven debugging.',
    {
      file: z.string().describe('Absolute path to the file'),
      line: z.number().describe('Line number (1-based) to inject after'),
      capture: z.array(z.string()).optional().describe('Variable names to capture'),
      expressions: z.array(z.string()).optional().describe('Arbitrary expressions to evaluate'),
      condition: z.string().optional().describe('JS/Python expression — only log when truthy'),
      hypothesisId: z.string().optional().describe('Hypothesis ID (e.g., "H1") for grouping'),
      label: z.string().optional().describe('Human-readable label for this instrument'),
    },
    async (params) => {
      const result = engineAddInstrument({
        file: params.file,
        line: params.line,
        capture: params.capture,
        expressions: params.expressions,
        condition: params.condition,
        hypothesisId: params.hypothesisId,
        label: params.label,
      });

      return {
        content: [
          {
            type: 'text' as const,
            text: JSON.stringify(result, null, 2),
          },
        ],
      };
    }
  );

  server.tool(
    'remove_instrument',
    'Remove a specific instrument by its ID, cleaning up the injected code from the source file.',
    {
      instrumentId: z.string().describe('The instrument ID to remove (e.g., "dbg-a1b2c3d4")'),
    },
    async (params) => {
      const result = engineRemoveInstrument(params.instrumentId);
      return {
        content: [
          {
            type: 'text' as const,
            text: JSON.stringify(result, null, 2),
          },
        ],
      };
    }
  );

  server.tool(
    'remove_instruments',
    'Remove all instruments, or all instruments in a specific file.',
    {
      file: z.string().optional().describe('If provided, only remove instruments in this file'),
    },
    async (params) => {
      const result = engineRemoveInstruments(params.file);
      return {
        content: [
          {
            type: 'text' as const,
            text: JSON.stringify(result, null, 2),
          },
        ],
      };
    }
  );

  server.tool(
    'list_instruments',
    'List all active instruments, optionally filtered by file or hypothesis.',
    {
      file: z.string().optional().describe('Filter by file path'),
      hypothesisId: z.string().optional().describe('Filter by hypothesis ID'),
    },
    async (params) => {
      const session = SessionManager.getInstance();
      const instruments = session.listInstruments({
        file: params.file,
        hypothesisId: params.hypothesisId,
      });
      return {
        content: [
          {
            type: 'text' as const,
            text: JSON.stringify(instruments, null, 2),
          },
        ],
      };
    }
  );
}
