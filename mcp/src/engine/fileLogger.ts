import * as fs from 'node:fs';
import * as path from 'node:path';
import { DebugLog } from '../types/log.js';
import { logger } from '../utils/logger.js';

export class FileLogger {
  private readonly filePath: string;

  constructor(filePath: string) {
    this.filePath = filePath;
    const dir = path.dirname(filePath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
  }

  append(log: DebugLog): void {
    try {
      fs.appendFileSync(this.filePath, JSON.stringify(log) + '\n', 'utf-8');
    } catch (err) {
      logger.error('Failed to write to log file', err);
    }
  }

  readAll(): DebugLog[] {
    try {
      if (!fs.existsSync(this.filePath)) {
        return [];
      }
      const content = fs.readFileSync(this.filePath, 'utf-8');
      return content
        .split('\n')
        .filter((line) => line.trim().length > 0)
        .map((line) => JSON.parse(line) as DebugLog);
    } catch (err) {
      logger.error('Failed to read log file', err);
      return [];
    }
  }

  clear(): void {
    try {
      fs.writeFileSync(this.filePath, '', 'utf-8');
    } catch (err) {
      logger.error('Failed to clear log file', err);
    }
  }

  getFilePath(): string {
    return this.filePath;
  }
}
