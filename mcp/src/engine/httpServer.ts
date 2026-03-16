import * as http from 'node:http';
import { logger } from '../utils/logger.js';
import { DebugLog } from '../types/log.js';

export type LogHandler = (log: DebugLog) => void;

export class HttpLogServer {
  private server: http.Server | null = null;
  private readonly port: number;
  private onLog: LogHandler;

  constructor(port: number, onLog: LogHandler) {
    this.port = port;
    this.onLog = onLog;
  }

  async start(): Promise<void> {
    return new Promise((resolve, reject) => {
      this.server = http.createServer((req, res) => {
        this.handleRequest(req, res);
      });

      this.server.on('error', (err) => {
        logger.error('HTTP server error', err);
        reject(err);
      });

      this.server.listen(this.port, '127.0.0.1', () => {
        logger.info(`HTTP log server listening on 127.0.0.1:${this.port}`);
        resolve();
      });
    });
  }

  async stop(): Promise<void> {
    return new Promise((resolve) => {
      if (!this.server) {
        resolve();
        return;
      }
      this.server.close(() => {
        logger.info('HTTP log server stopped');
        this.server = null;
        resolve();
      });
    });
  }

  private handleRequest(req: http.IncomingMessage, res: http.ServerResponse): void {
    const url = req.url ?? '/';
    const method = req.method ?? 'GET';

    if (method === 'GET' && url === '/health') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ status: 'ok' }));
      return;
    }

    if (method === 'POST' && url === '/log') {
      this.collectBody(req, (body) => {
        try {
          const log = JSON.parse(body) as DebugLog;
          this.onLog(log);
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ received: true }));
        } catch (err) {
          logger.error('Failed to parse log entry', err);
          res.writeHead(400, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: 'Invalid JSON' }));
        }
      });
      return;
    }

    if (method === 'POST' && url === '/batch') {
      this.collectBody(req, (body) => {
        try {
          const logs = JSON.parse(body) as DebugLog[];
          for (const log of logs) {
            this.onLog(log);
          }
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ received: logs.length }));
        } catch (err) {
          logger.error('Failed to parse batch log', err);
          res.writeHead(400, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: 'Invalid JSON' }));
        }
      });
      return;
    }

    res.writeHead(404);
    res.end('Not found');
  }

  private collectBody(req: http.IncomingMessage, callback: (body: string) => void): void {
    const chunks: Buffer[] = [];
    req.on('data', (chunk: Buffer) => chunks.push(chunk));
    req.on('end', () => callback(Buffer.concat(chunks).toString()));
  }
}
