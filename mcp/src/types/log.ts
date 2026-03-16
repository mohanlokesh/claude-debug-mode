export interface DebugLog {
  readonly id: string;
  readonly hypothesisId?: string;
  readonly location: string;
  readonly timestamp: number;
  readonly captured: Record<string, unknown>;
  readonly expressions: Record<string, unknown>;
  readonly timing?: { readonly label: string; readonly durationMs: number };
  readonly error?: string;
}

export interface LogFilter {
  readonly hypothesisId?: string;
  readonly instrumentId?: string;
  readonly since?: number;
  readonly limit?: number;
}

export type LogGroupBy = 'hypothesis' | 'instrument' | 'location';

export interface LogSummaryEntry {
  readonly key: string;
  readonly count: number;
  readonly firstSeen: number;
  readonly lastSeen: number;
  readonly hasErrors: boolean;
}

export interface LogSummary {
  readonly groupBy: LogGroupBy;
  readonly totalLogs: number;
  readonly entries: readonly LogSummaryEntry[];
}
