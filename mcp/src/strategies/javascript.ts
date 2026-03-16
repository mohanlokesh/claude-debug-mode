import { BaseStrategy } from './base.js';
import { Instrument } from '../types/instrument.js';

export class JavaScriptStrategy extends BaseStrategy {
  readonly extensions = ['.js', '.ts', '.jsx', '.tsx', '.mjs', '.cjs'] as const;

  regionStart(id: string): string {
    return `// #region claude-debug-${id}`;
  }

  regionEnd(id: string): string {
    return `// #endregion claude-debug-${id}`;
  }

  generateCapture(instrument: Instrument, port: number, logFile: string): string {
    const { id, capture = [], expressions = [], condition, hypothesisId } = instrument;
    const location = `${instrument.file}:${instrument.line}`;

    const capturedObj = capture.map((v) => `${JSON.stringify(v)}: typeof ${v} !== 'undefined' ? ${v} : '__undefined__'`).join(', ');
    const exprEntries = expressions.map((expr, i) => {
      return `try { __exprResults[${JSON.stringify(expr)}] = ${expr}; } catch(__e${i}) { __exprResults[${JSON.stringify(expr)}] = '__error__: ' + __e${i}.message; }`;
    });

    const logPayload = `{
      id: ${JSON.stringify(id)},
      ${hypothesisId ? `hypothesisId: ${JSON.stringify(hypothesisId)},` : ''}
      location: ${JSON.stringify(location)},
      timestamp: Date.now(),
      captured: { ${capturedObj} },
      expressions: __exprResults
    }`;

    const httpSend = `fetch('http://127.0.0.1:${port}/log', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(__payload),
      signal: AbortSignal.timeout(1000)
    }).catch(() => {
      try { require('fs').appendFileSync(${JSON.stringify(logFile)}, JSON.stringify(__payload) + '\\n'); } catch(_) {}
    })`;

    const body = `const __exprResults = {};
${exprEntries.join('\n')}
const __payload = ${logPayload};
${httpSend};`;

    const wrapped = condition
      ? `(() => { if (${condition}) { ${body} } })()`
      : `(() => { ${body} })()`;

    return wrapped;
  }

  generateTimerStart(id: string, label: string, port: number, _logFile: string): string {
    return `(() => {
  if (typeof globalThis.__claudeDebugTimers === 'undefined') globalThis.__claudeDebugTimers = {};
  globalThis.__claudeDebugTimers[${JSON.stringify(id)}] = { label: ${JSON.stringify(label)}, start: typeof performance !== 'undefined' ? performance.now() : Date.now() };
})()`;
  }

  generateTimerEnd(id: string, label: string, port: number, logFile: string): string {
    return `(() => {
  const __timer = (globalThis.__claudeDebugTimers || {})[${JSON.stringify(id)}];
  if (__timer) {
    const __end = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const __payload = {
      id: ${JSON.stringify(id)},
      location: 'timer',
      timestamp: Date.now(),
      captured: {},
      expressions: {},
      timing: { label: ${JSON.stringify(label)}, durationMs: __end - __timer.start }
    };
    fetch('http://127.0.0.1:${port}/log', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(__payload),
      signal: AbortSignal.timeout(1000)
    }).catch(() => {
      try { require('fs').appendFileSync(${JSON.stringify(logFile)}, JSON.stringify(__payload) + '\\n'); } catch(_) {}
    });
    delete globalThis.__claudeDebugTimers[${JSON.stringify(id)}];
  }
})()`;
  }

  generateFunctionProfile(instrument: Instrument, port: number, logFile: string): string {
    // Function profiling wraps an entire function - generates code to be placed before function
    // This is meant to monkey-patch a function in scope
    const { id, hypothesisId, label } = instrument;
    const funcName = label ?? 'unknownFunction';

    return `(() => {
  const __origFn = ${funcName};
  ${funcName} = function(...__args) {
    const __start = typeof performance !== 'undefined' ? performance.now() : Date.now();
    try {
      const __result = __origFn.apply(this, __args);
      if (__result && typeof __result.then === 'function') {
        return __result.then((__asyncResult) => {
          const __duration = (typeof performance !== 'undefined' ? performance.now() : Date.now()) - __start;
          const __payload = {
            id: ${JSON.stringify(id)},
            ${hypothesisId ? `hypothesisId: ${JSON.stringify(hypothesisId)},` : ''}
            location: ${JSON.stringify(`${instrument.file}:${instrument.line}`)},
            timestamp: Date.now(),
            captured: { args: __args, result: __asyncResult },
            expressions: {},
            timing: { label: ${JSON.stringify(funcName)}, durationMs: __duration }
          };
          fetch('http://127.0.0.1:${port}/log', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(__payload),
            signal: AbortSignal.timeout(1000)
          }).catch(() => {
            try { require('fs').appendFileSync(${JSON.stringify(logFile)}, JSON.stringify(__payload) + '\\n'); } catch(_) {}
          });
          return __asyncResult;
        });
      }
      const __duration = (typeof performance !== 'undefined' ? performance.now() : Date.now()) - __start;
      const __payload = {
        id: ${JSON.stringify(id)},
        ${hypothesisId ? `hypothesisId: ${JSON.stringify(hypothesisId)},` : ''}
        location: ${JSON.stringify(`${instrument.file}:${instrument.line}`)},
        timestamp: Date.now(),
        captured: { args: __args, result: __result },
        expressions: {},
        timing: { label: ${JSON.stringify(funcName)}, durationMs: __duration }
      };
      fetch('http://127.0.0.1:${port}/log', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(__payload),
        signal: AbortSignal.timeout(1000)
      }).catch(() => {
        try { require('fs').appendFileSync(${JSON.stringify(logFile)}, JSON.stringify(__payload) + '\\n'); } catch(_) {}
      });
      return __result;
    } catch (__err) {
      const __duration = (typeof performance !== 'undefined' ? performance.now() : Date.now()) - __start;
      const __payload = {
        id: ${JSON.stringify(id)},
        ${hypothesisId ? `hypothesisId: ${JSON.stringify(hypothesisId)},` : ''}
        location: ${JSON.stringify(`${instrument.file}:${instrument.line}`)},
        timestamp: Date.now(),
        captured: { args: __args },
        expressions: {},
        timing: { label: ${JSON.stringify(funcName)}, durationMs: __duration },
        error: __err instanceof Error ? __err.message : String(__err)
      };
      fetch('http://127.0.0.1:${port}/log', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(__payload),
        signal: AbortSignal.timeout(1000)
      }).catch(() => {
        try { require('fs').appendFileSync(${JSON.stringify(logFile)}, JSON.stringify(__payload) + '\\n'); } catch(_) {}
      });
      throw __err;
    }
  };
})()`;
  }
}
