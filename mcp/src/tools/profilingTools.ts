import { z } from 'zod';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import {
  addTimer as engineAddTimer,
  addFunctionProfile as engineAddFunctionProfile,
} from '../engine/instrumentationEngine.js';

export function registerProfilingTools(server: McpServer): void {
  server.tool(
    'add_timer',
    'Measure execution time between two lines in a file. Injects a timer start at startLine and timer end at endLine.',
    {
      file: z.string().describe('Absolute path to the file'),
      startLine: z.number().describe('Line number for timer start (1-based)'),
      endLine: z.number().describe('Line number for timer end (1-based, must be > startLine)'),
      label: z.string().describe('Label for the timer measurement'),
      hypothesisId: z.string().optional().describe('Hypothesis ID for grouping'),
    },
    async (params) => {
      if (params.endLine <= params.startLine) {
        return {
          content: [
            {
              type: 'text' as const,
              text: JSON.stringify({ success: false, error: 'endLine must be greater than startLine' }),
            },
          ],
        };
      }

      const result = engineAddTimer({
        file: params.file,
        startLine: params.startLine,
        endLine: params.endLine,
        label: params.label,
        hypothesisId: params.hypothesisId,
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
    'add_function_profile',
    'Wrap a function for full profiling — captures arguments, return value, execution time, and errors.',
    {
      file: z.string().describe('Absolute path to the file containing the function'),
      functionName: z.string().describe('Name of the function to profile'),
      captureArgs: z.boolean().optional().describe('Whether to capture function arguments (default: true)'),
      captureResult: z.boolean().optional().describe('Whether to capture return value (default: true)'),
      hypothesisId: z.string().optional().describe('Hypothesis ID for grouping'),
    },
    async (params) => {
      const result = engineAddFunctionProfile({
        file: params.file,
        functionName: params.functionName,
        captureArgs: params.captureArgs,
        captureResult: params.captureResult,
        hypothesisId: params.hypothesisId,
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
}
