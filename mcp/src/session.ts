import { DebugSession, SessionOptions, SessionStatus, SessionStatusInfo } from './types/session.js';
import { Instrument } from './types/instrument.js';
import { DebugLog, LogFilter, LogGroupBy, LogSummary, LogSummaryEntry } from './types/log.js';
import { HttpLogServer } from './engine/httpServer.js';
import { FileLogger } from './engine/fileLogger.js';
import { scanForStale, removeAll } from './engine/regionManager.js';
import { generateSessionId } from './utils/idGenerator.js';
import { logger } from './utils/logger.js';
import * as path from 'node:path';

const DEFAULT_PORT = 9876;
const DEFAULT_LOG_FILE = '.claude-debug/debug.log';

export class SessionManager {
  private static instance: SessionManager | null = null;

  private session: DebugSession | null = null;
  private httpServer: HttpLogServer | null = null;
  private fileLogger: FileLogger | null = null;
  private mutableInstruments: Map<string, Instrument> = new Map();
  private mutableLogs: DebugLog[] = [];

  static getInstance(): SessionManager {
    if (!SessionManager.instance) {
      SessionManager.instance = new SessionManager();
    }
    return SessionManager.instance;
  }

  async startSession(options: SessionOptions = {}): Promise<SessionStatusInfo> {
    if (this.session?.status === 'active') {
      return this.getStatus();
    }

    const port = options.port ?? DEFAULT_PORT;
    const workspaceDir = options.workspaceDir ?? process.cwd();
    const logFilePath = options.logFilePath ?? path.join(workspaceDir, DEFAULT_LOG_FILE);

    // Clean up stale regions from previous sessions
    if (options.cleanupStale !== false) {
      const stale = scanForStale(workspaceDir);
      if (stale.length > 0) {
        logger.info(`Found ${stale.length} stale debug regions, cleaning up...`);
        const filesWithStale = new Set(stale.map((s) => s.file));
        for (const file of filesWithStale) {
          removeAll(file);
        }
      }
    }

    this.fileLogger = new FileLogger(logFilePath);
    this.mutableLogs = this.fileLogger.readAll();

    this.httpServer = new HttpLogServer(port, (log) => this.onLogReceived(log));
    await this.httpServer.start();

    this.mutableInstruments = new Map();
    const sessionId = generateSessionId();

    this.session = {
      id: sessionId,
      httpPort: port,
      logFilePath,
      instruments: this.mutableInstruments,
      logs: this.mutableLogs,
      startedAt: Date.now(),
      status: 'active',
    };

    logger.info(`Debug session started: ${sessionId}`);
    return this.getStatus();
  }

  async stopSession(removeAllInstruments = true): Promise<void> {
    if (!this.session) return;

    if (removeAllInstruments) {
      const files = new Set(
        Array.from(this.mutableInstruments.values()).map((i) => i.file)
      );
      for (const file of files) {
        removeAll(file);
      }
      this.mutableInstruments.clear();
    }

    if (this.httpServer) {
      await this.httpServer.stop();
      this.httpServer = null;
    }

    this.session = {
      ...this.session,
      status: 'stopped' as SessionStatus,
    };

    logger.info(`Debug session stopped: ${this.session.id}`);
  }

  getStatus(): SessionStatusInfo {
    if (!this.session) {
      return {
        id: '',
        status: 'stopped',
        httpPort: 0,
        logFilePath: '',
        instrumentCount: 0,
        logCount: 0,
        startedAt: 0,
        uptimeMs: 0,
      };
    }

    return {
      id: this.session.id,
      status: this.session.status,
      httpPort: this.session.httpPort,
      logFilePath: this.session.logFilePath,
      instrumentCount: this.mutableInstruments.size,
      logCount: this.mutableLogs.length,
      startedAt: this.session.startedAt,
      uptimeMs: Date.now() - this.session.startedAt,
    };
  }

  isActive(): boolean {
    return this.session?.status === 'active';
  }

  getPort(): number {
    return this.session?.httpPort ?? DEFAULT_PORT;
  }

  getLogFilePath(): string {
    return this.session?.logFilePath ?? '';
  }

  addInstrument(instrument: Instrument): void {
    this.mutableInstruments.set(instrument.id, instrument);
  }

  removeInstrument(id: string): Instrument | undefined {
    const instrument = this.mutableInstruments.get(id);
    if (instrument) {
      this.mutableInstruments.delete(id);
    }
    return instrument;
  }

  getInstrument(id: string): Instrument | undefined {
    return this.mutableInstruments.get(id);
  }

  listInstruments(filter?: { file?: string; hypothesisId?: string }): Instrument[] {
    let instruments = Array.from(this.mutableInstruments.values());
    if (filter?.file) {
      instruments = instruments.filter((i) => i.file === filter.file);
    }
    if (filter?.hypothesisId) {
      instruments = instruments.filter((i) => i.hypothesisId === filter.hypothesisId);
    }
    return instruments;
  }

  getLogs(filter?: LogFilter): DebugLog[] {
    let logs = [...this.mutableLogs];
    if (filter?.hypothesisId) {
      logs = logs.filter((l) => l.hypothesisId === filter.hypothesisId);
    }
    if (filter?.instrumentId) {
      logs = logs.filter((l) => l.id === filter.instrumentId);
    }
    if (filter?.since) {
      logs = logs.filter((l) => l.timestamp >= filter.since!);
    }
    if (filter?.limit) {
      logs = logs.slice(-filter.limit);
    }
    return logs;
  }

  getLogSummary(groupBy: LogGroupBy = 'instrument'): LogSummary {
    const groups = new Map<string, DebugLog[]>();

    for (const log of this.mutableLogs) {
      let key: string;
      switch (groupBy) {
        case 'hypothesis':
          key = log.hypothesisId ?? 'untagged';
          break;
        case 'location':
          key = log.location;
          break;
        case 'instrument':
        default:
          key = log.id;
          break;
      }
      const existing = groups.get(key) ?? [];
      groups.set(key, [...existing, log]);
    }

    const entries: LogSummaryEntry[] = Array.from(groups.entries()).map(([key, logs]) => ({
      key,
      count: logs.length,
      firstSeen: Math.min(...logs.map((l) => l.timestamp)),
      lastSeen: Math.max(...logs.map((l) => l.timestamp)),
      hasErrors: logs.some((l) => l.error !== undefined),
    }));

    return {
      groupBy,
      totalLogs: this.mutableLogs.length,
      entries,
    };
  }

  clearLogs(): void {
    this.mutableLogs = [];
    this.fileLogger?.clear();
  }

  private onLogReceived(log: DebugLog): void {
    this.mutableLogs.push(log);
    this.fileLogger?.append(log);
    logger.debug(`Log received from ${log.id}`, log);
  }
}
