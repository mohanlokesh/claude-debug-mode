import { randomUUID } from 'node:crypto';

export function generateInstrumentId(): string {
  return `dbg-${randomUUID().slice(0, 8)}`;
}

export function generateSessionId(): string {
  return `session-${randomUUID().slice(0, 8)}`;
}
