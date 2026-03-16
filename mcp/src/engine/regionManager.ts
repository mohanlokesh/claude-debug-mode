import * as fs from 'node:fs';
import * as path from 'node:path';
import { logger } from '../utils/logger.js';

interface InjectionResult {
  readonly success: boolean;
  readonly error?: string;
}

function getRegionMarkers(id: string, ext: string): { start: string; end: string } {
  const isPython = ext === '.py';
  if (isPython) {
    return {
      start: `# region claude-debug-${id}`,
      end: `# endregion claude-debug-${id}`,
    };
  }
  return {
    start: `// #region claude-debug-${id}`,
    end: `// #endregion claude-debug-${id}`,
  };
}

export function injectAtLine(file: string, line: number, code: string, id: string): InjectionResult {
  try {
    const content = fs.readFileSync(file, 'utf-8');
    const lines = content.split('\n');
    const ext = path.extname(file);
    const markers = getRegionMarkers(id, ext);

    const targetLine = lines[line - 1] ?? '';
    const indent = targetLine.match(/^(\s*)/)?.[1] ?? '';

    const injectedLines = [
      `${indent}${markers.start}`,
      ...code.split('\n').map((l) => `${indent}${l}`),
      `${indent}${markers.end}`,
    ];

    lines.splice(line, 0, ...injectedLines);
    fs.writeFileSync(file, lines.join('\n'), 'utf-8');

    logger.info(`Injected instrument ${id} at ${file}:${line}`);
    return { success: true };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    logger.error(`Failed to inject at ${file}:${line}`, err);
    return { success: false, error: message };
  }
}

export function removeById(file: string, id: string): InjectionResult {
  try {
    const content = fs.readFileSync(file, 'utf-8');
    const ext = path.extname(file);
    const markers = getRegionMarkers(id, ext);

    const startMarker = markers.start;
    const endMarker = markers.end;

    const lines = content.split('\n');
    const result: string[] = [];
    let skipping = false;

    for (const line of lines) {
      if (line.trim() === startMarker || line.trimEnd().endsWith(startMarker)) {
        skipping = true;
        continue;
      }
      if (line.trim() === endMarker || line.trimEnd().endsWith(endMarker)) {
        skipping = false;
        continue;
      }
      if (!skipping) {
        result.push(line);
      }
    }

    fs.writeFileSync(file, result.join('\n'), 'utf-8');
    logger.info(`Removed instrument ${id} from ${file}`);
    return { success: true };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    logger.error(`Failed to remove ${id} from ${file}`, err);
    return { success: false, error: message };
  }
}

export function removeAll(file: string): InjectionResult {
  try {
    const content = fs.readFileSync(file, 'utf-8');
    const lines = content.split('\n');
    const result: string[] = [];
    let skipping = false;

    const regionStartPattern = new RegExp(
      String.raw`^(\/\/\s*#region|#\s*region)\s+claude-debug-`
    );
    const regionEndPattern = new RegExp(
      String.raw`^(\/\/\s*#endregion|#\s*endregion)\s+claude-debug-`
    );

    for (const line of lines) {
      const trimmed = line.trim();
      if (regionStartPattern.test(trimmed)) {
        skipping = true;
        continue;
      }
      if (regionEndPattern.test(trimmed)) {
        skipping = false;
        continue;
      }
      if (!skipping) {
        result.push(line);
      }
    }

    fs.writeFileSync(file, result.join('\n'), 'utf-8');
    return { success: true };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return { success: false, error: message };
  }
}

export interface StaleRegion {
  readonly file: string;
  readonly id: string;
}

export function scanForStale(directory: string, extensions: string[] = ['.ts', '.js', '.py']): StaleRegion[] {
  const stale: StaleRegion[] = [];
  const regionPattern = new RegExp(
    String.raw`(?:\/\/\s*#region|#\s*region)\s+claude-debug-(\S+)`
  );

  function walk(dir: string): void {
    try {
      const entries = fs.readdirSync(dir, { withFileTypes: true });
      for (const entry of entries) {
        const fullPath = path.join(dir, entry.name);
        if (entry.isDirectory()) {
          if (entry.name === 'node_modules' || entry.name === '.git' || entry.name === 'dist') continue;
          walk(fullPath);
        } else if (extensions.some((ext) => entry.name.endsWith(ext))) {
          const content = fs.readFileSync(fullPath, 'utf-8');
          const fileLines = content.split('\n');
          for (const fileLine of fileLines) {
            const match = regionPattern.exec(fileLine.trim());
            if (match) {
              stale.push({ file: fullPath, id: `dbg-${match[1]}` });
            }
          }
        }
      }
    } catch {
      // Skip directories we can't read
    }
  }

  walk(directory);
  return stale;
}
