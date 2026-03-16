import { Instrument, InstrumentOptions, TimerOptions, FunctionProfileOptions } from '../types/instrument.js';
import { SessionManager } from '../session.js';
import { BaseStrategy } from '../strategies/base.js';
import { JavaScriptStrategy } from '../strategies/javascript.js';
import { PythonStrategy } from '../strategies/python.js';
import { validateFile } from './validator.js';
import { injectAtLine, removeById, removeAll as removeAllRegions } from './regionManager.js';
import { generateInstrumentId } from '../utils/idGenerator.js';
import { logger } from '../utils/logger.js';

interface EngineResult {
  readonly success: boolean;
  readonly instrument?: Instrument;
  readonly instruments?: Instrument[];
  readonly error?: string;
}

const strategies: BaseStrategy[] = [new JavaScriptStrategy(), new PythonStrategy()];

function getStrategy(file: string): BaseStrategy | undefined {
  return strategies.find((s) => s.supports(file));
}

export function addInstrument(options: InstrumentOptions): EngineResult {
  const session = SessionManager.getInstance();
  if (!session.isActive()) {
    return { success: false, error: 'No active debug session. Call start_debug_session first.' };
  }

  const validation = validateFile(options.file, options.line);
  if (!validation.valid) {
    return { success: false, error: validation.error };
  }

  const strategy = getStrategy(options.file);
  if (!strategy) {
    return { success: false, error: `Unsupported file type: ${options.file}` };
  }

  const id = generateInstrumentId();
  const instrument: Instrument = {
    id,
    file: options.file,
    line: options.line,
    type: options.type ?? 'capture',
    label: options.label,
    hypothesisId: options.hypothesisId,
    capture: options.capture,
    expressions: options.expressions,
    condition: options.condition,
    createdAt: Date.now(),
    status: 'injected',
  };

  const code = strategy.generateCapture(instrument, session.getPort(), session.getLogFilePath());
  const result = injectAtLine(options.file, options.line, code, id);

  if (!result.success) {
    return {
      success: false,
      instrument: { ...instrument, status: 'failed' },
      error: result.error,
    };
  }

  session.addInstrument(instrument);
  logger.info(`Instrument added: ${id} at ${options.file}:${options.line}`);
  return { success: true, instrument };
}

export function addTimer(options: TimerOptions): EngineResult {
  const session = SessionManager.getInstance();
  if (!session.isActive()) {
    return { success: false, error: 'No active debug session.' };
  }

  const startValidation = validateFile(options.file, options.startLine);
  if (!startValidation.valid) {
    return { success: false, error: startValidation.error };
  }

  const endValidation = validateFile(options.file, options.endLine);
  if (!endValidation.valid) {
    return { success: false, error: endValidation.error };
  }

  const strategy = getStrategy(options.file);
  if (!strategy) {
    return { success: false, error: `Unsupported file type: ${options.file}` };
  }

  const startId = generateInstrumentId();
  const endId = generateInstrumentId();
  const port = session.getPort();
  const logFile = session.getLogFilePath();

  // Inject end first (higher line number) to preserve line numbers
  const endCode = strategy.generateTimerEnd(startId, options.label, port, logFile);
  const endResult = injectAtLine(options.file, options.endLine, endCode, endId);
  if (!endResult.success) {
    return { success: false, error: `Failed to inject timer end: ${endResult.error}` };
  }

  const startCode = strategy.generateTimerStart(startId, options.label, port, logFile);
  const startResult = injectAtLine(options.file, options.startLine, startCode, startId);
  if (!startResult.success) {
    removeById(options.file, endId);
    return { success: false, error: `Failed to inject timer start: ${startResult.error}` };
  }

  const startInstrument: Instrument = {
    id: startId,
    file: options.file,
    line: options.startLine,
    type: 'timer-start',
    label: options.label,
    hypothesisId: options.hypothesisId,
    createdAt: Date.now(),
    status: 'injected',
  };

  const endInstrument: Instrument = {
    id: endId,
    file: options.file,
    line: options.endLine,
    type: 'timer-end',
    label: options.label,
    hypothesisId: options.hypothesisId,
    createdAt: Date.now(),
    status: 'injected',
  };

  session.addInstrument(startInstrument);
  session.addInstrument(endInstrument);

  return { success: true, instruments: [startInstrument, endInstrument] };
}

export function addFunctionProfile(options: FunctionProfileOptions): EngineResult {
  const session = SessionManager.getInstance();
  if (!session.isActive()) {
    return { success: false, error: 'No active debug session.' };
  }

  // Find the function in the file
  const validation = validateFile(options.file);
  if (!validation.valid) {
    return { success: false, error: validation.error };
  }

  const strategy = getStrategy(options.file);
  if (!strategy) {
    return { success: false, error: `Unsupported file type: ${options.file}` };
  }

  // Find function declaration line
  const fs = require('node:fs') as typeof import('node:fs');
  const content = fs.readFileSync(options.file, 'utf-8');
  const lines = content.split('\n');
  let funcLine = -1;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (
      line.includes(`function ${options.functionName}`) ||
      line.includes(`${options.functionName} =`) ||
      line.includes(`def ${options.functionName}`) ||
      line.match(new RegExp(`\\b${options.functionName}\\s*\\(`))
    ) {
      funcLine = i + 1;
      break;
    }
  }

  if (funcLine === -1) {
    return { success: false, error: `Function '${options.functionName}' not found in ${options.file}` };
  }

  const id = generateInstrumentId();
  const instrument: Instrument = {
    id,
    file: options.file,
    line: funcLine,
    type: 'function-profile',
    label: options.functionName,
    hypothesisId: options.hypothesisId,
    createdAt: Date.now(),
    status: 'injected',
  };

  const code = strategy.generateFunctionProfile(instrument, session.getPort(), session.getLogFilePath());
  const result = injectAtLine(options.file, funcLine, code, id);

  if (!result.success) {
    return { success: false, error: result.error };
  }

  session.addInstrument(instrument);
  return { success: true, instrument };
}

export function removeInstrument(instrumentId: string): EngineResult {
  const session = SessionManager.getInstance();
  const instrument = session.removeInstrument(instrumentId);
  if (!instrument) {
    return { success: false, error: `Instrument not found: ${instrumentId}` };
  }

  const result = removeById(instrument.file, instrumentId);
  if (!result.success) {
    return { success: false, error: result.error };
  }

  return { success: true, instrument: { ...instrument, status: 'removed' } };
}

export function removeInstruments(file?: string): EngineResult {
  const session = SessionManager.getInstance();
  const instruments = session.listInstruments(file ? { file } : undefined);

  if (file) {
    removeAllRegions(file);
  } else {
    const files = new Set(instruments.map((i) => i.file));
    for (const f of files) {
      removeAllRegions(f);
    }
  }

  for (const inst of instruments) {
    session.removeInstrument(inst.id);
  }

  return {
    success: true,
    instruments: instruments.map((i) => ({ ...i, status: 'removed' as const })),
  };
}
