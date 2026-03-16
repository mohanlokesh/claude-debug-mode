export type InstrumentType = 'capture' | 'timer-start' | 'timer-end' | 'function-profile';
export type InstrumentStatus = 'injected' | 'failed' | 'removed';

export interface Instrument {
  readonly id: string;
  readonly file: string;
  readonly line: number;
  readonly type: InstrumentType;
  readonly label?: string;
  readonly hypothesisId?: string;
  readonly capture?: readonly string[];
  readonly expressions?: readonly string[];
  readonly condition?: string;
  readonly createdAt: number;
  readonly status: InstrumentStatus;
}

export interface InstrumentOptions {
  readonly file: string;
  readonly line: number;
  readonly type?: InstrumentType;
  readonly label?: string;
  readonly hypothesisId?: string;
  readonly capture?: readonly string[];
  readonly expressions?: readonly string[];
  readonly condition?: string;
}

export interface TimerOptions {
  readonly file: string;
  readonly startLine: number;
  readonly endLine: number;
  readonly label: string;
  readonly hypothesisId?: string;
}

export interface FunctionProfileOptions {
  readonly file: string;
  readonly functionName: string;
  readonly captureArgs?: boolean;
  readonly captureResult?: boolean;
  readonly hypothesisId?: string;
}
