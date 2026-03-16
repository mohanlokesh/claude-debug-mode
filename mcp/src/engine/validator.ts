import * as fs from 'node:fs';
import * as path from 'node:path';

export interface ValidationResult {
  readonly valid: boolean;
  readonly error?: string;
}

export function validateFileExists(file: string): ValidationResult {
  try {
    fs.accessSync(file, fs.constants.R_OK | fs.constants.W_OK);
    return { valid: true };
  } catch {
    return { valid: false, error: `File not accessible: ${file}` };
  }
}

export function validateLineInRange(file: string, line: number): ValidationResult {
  const content = fs.readFileSync(file, 'utf-8');
  const lineCount = content.split('\n').length;
  if (line < 1 || line > lineCount) {
    return { valid: false, error: `Line ${line} out of range (1-${lineCount}) in ${file}` };
  }
  return { valid: true };
}

export function validateNotBinary(file: string): ValidationResult {
  const fd = fs.openSync(file, 'r');
  const buffer = Buffer.alloc(8192);
  const bytesRead = fs.readSync(fd, buffer, 0, 8192, 0);
  fs.closeSync(fd);

  for (let i = 0; i < bytesRead; i++) {
    if (buffer[i] === 0) {
      return { valid: false, error: `File appears to be binary: ${file}` };
    }
  }
  return { valid: true };
}

export function validateInWorkspace(file: string, workspaceDir: string): ValidationResult {
  const resolved = path.resolve(file);
  const workspace = path.resolve(workspaceDir);
  if (!resolved.startsWith(workspace)) {
    return { valid: false, error: `File ${file} is outside workspace ${workspaceDir}` };
  }
  return { valid: true };
}

export function validateFile(file: string, line?: number, workspaceDir?: string): ValidationResult {
  const checks = [
    validateFileExists(file),
    validateNotBinary(file),
    ...(workspaceDir ? [validateInWorkspace(file, workspaceDir)] : []),
    ...(line !== undefined ? [validateLineInRange(file, line)] : []),
  ];

  for (const check of checks) {
    if (!check.valid) return check;
  }
  return { valid: true };
}
