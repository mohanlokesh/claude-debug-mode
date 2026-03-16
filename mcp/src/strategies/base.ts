import { Instrument } from '../types/instrument.js';

export abstract class BaseStrategy {
  abstract readonly extensions: readonly string[];

  abstract generateCapture(instrument: Instrument, port: number, logFile: string): string;
  abstract generateTimerStart(id: string, label: string, port: number, logFile: string): string;
  abstract generateTimerEnd(id: string, label: string, port: number, logFile: string): string;
  abstract generateFunctionProfile(
    instrument: Instrument,
    port: number,
    logFile: string
  ): string;
  abstract regionStart(id: string): string;
  abstract regionEnd(id: string): string;

  supports(file: string): boolean {
    return this.extensions.some((ext) => file.endsWith(ext));
  }
}
