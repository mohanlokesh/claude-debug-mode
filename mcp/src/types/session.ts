import { Instrument } from './instrument.js';
import { DebugLog } from './log.js';

export type SessionStatus = 'active' | 'stopped';

export interface DebugSession {
  readonly id: string;
  readonly httpPort: number;
  readonly logFilePath: string;
  readonly instruments: ReadonlyMap<string, Instrument>;
  readonly logs: readonly DebugLog[];
  readonly startedAt: number;
  readonly status: SessionStatus;
}

export interface SessionOptions {
  readonly port?: number;
  readonly logFilePath?: string;
  readonly cleanupStale?: boolean;
  readonly workspaceDir?: string;
}

export interface SessionStatusInfo {
  readonly id: string;
  readonly status: SessionStatus;
  readonly httpPort: number;
  readonly logFilePath: string;
  readonly instrumentCount: number;
  readonly logCount: number;
  readonly startedAt: number;
  readonly uptimeMs: number;
}
