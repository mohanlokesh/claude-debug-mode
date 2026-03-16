import { BaseStrategy } from './base.js';
import { Instrument } from '../types/instrument.js';

export class PythonStrategy extends BaseStrategy {
  readonly extensions = ['.py'] as const;

  regionStart(id: string): string {
    return `# region claude-debug-${id}`;
  }

  regionEnd(id: string): string {
    return `# endregion claude-debug-${id}`;
  }

  generateCapture(instrument: Instrument, port: number, logFile: string): string {
    const { id, capture = [], expressions = [], condition, hypothesisId } = instrument;
    const location = `${instrument.file}:${instrument.line}`;

    const capturedDict = capture
      .map((v) => `${JSON.stringify(v)}: ${v} if '${v}' in dir() else '__undefined__'`)
      .join(', ');

    const exprLines = expressions.map((expr) => {
      const escaped = expr.replace(/'/g, "\\'");
      return `try:\n    __expr_results['${escaped}'] = ${expr}\nexcept Exception as __e:\n    __expr_results['${escaped}'] = f'__error__: {__e}'`;
    });

    const hypothesisLine = hypothesisId ? `'hypothesisId': ${JSON.stringify(hypothesisId)},` : '';

    const body = `import json as __json, time as __time
try:
    from urllib.request import Request as __Req, urlopen as __urlopen
except ImportError:
    from urllib2 import Request as __Req, urlopen as __urlopen
__expr_results = {}
${exprLines.join('\n')}
__payload = __json.dumps({
    'id': ${JSON.stringify(id)},
    ${hypothesisLine}
    'location': ${JSON.stringify(location)},
    'timestamp': int(__time.time() * 1000),
    'captured': { ${capturedDict} },
    'expressions': __expr_results
})
try:
    __req = __Req('http://127.0.0.1:${port}/log', __payload.encode(), {'Content-Type': 'application/json'})
    __urlopen(__req, timeout=1)
except Exception:
    try:
        with open(${JSON.stringify(logFile)}, 'a') as __f:
            __f.write(__payload + '\\n')
    except Exception:
        pass`;

    if (condition) {
      const indented = body.split('\n').map((l) => `    ${l}`).join('\n');
      return `if ${condition}:\n${indented}`;
    }
    return body;
  }

  generateTimerStart(id: string, label: string, _port: number, _logFile: string): string {
    return `import time as __time
if not hasattr(__builtins__ if isinstance(__builtins__, dict) else type(__builtins__), '__claude_debug_timers'):
    __claude_debug_timers = {}
else:
    try:
        __claude_debug_timers
    except NameError:
        __claude_debug_timers = {}
__claude_debug_timers[${JSON.stringify(id)}] = {'label': ${JSON.stringify(label)}, 'start': __time.perf_counter()}`;
  }

  generateTimerEnd(id: string, label: string, port: number, logFile: string): string {
    return `import json as __json, time as __time
try:
    from urllib.request import Request as __Req, urlopen as __urlopen
except ImportError:
    from urllib2 import Request as __Req, urlopen as __urlopen
try:
    __timer = __claude_debug_timers.get(${JSON.stringify(id)})
    if __timer:
        __end = __time.perf_counter()
        __payload = __json.dumps({
            'id': ${JSON.stringify(id)},
            'location': 'timer',
            'timestamp': int(__time.time() * 1000),
            'captured': {},
            'expressions': {},
            'timing': {'label': ${JSON.stringify(label)}, 'durationMs': (__end - __timer['start']) * 1000}
        })
        try:
            __req = __Req('http://127.0.0.1:${port}/log', __payload.encode(), {'Content-Type': 'application/json'})
            __urlopen(__req, timeout=1)
        except Exception:
            try:
                with open(${JSON.stringify(logFile)}, 'a') as __f:
                    __f.write(__payload + '\\n')
            except Exception:
                pass
        del __claude_debug_timers[${JSON.stringify(id)}]
except NameError:
    pass`;
  }

  generateFunctionProfile(instrument: Instrument, port: number, logFile: string): string {
    const { id, hypothesisId, label } = instrument;
    const funcName = label ?? 'unknown_function';
    const hypothesisLine = hypothesisId ? `'hypothesisId': ${JSON.stringify(hypothesisId)},` : '';

    return `import functools as __functools, json as __json, time as __time
try:
    from urllib.request import Request as __Req, urlopen as __urlopen
except ImportError:
    from urllib2 import Request as __Req, urlopen as __urlopen
def __claude_debug_profile(__fn):
    @__functools.wraps(__fn)
    def __wrapper(*__args, **__kwargs):
        __start = __time.perf_counter()
        try:
            __result = __fn(*__args, **__kwargs)
            __duration = (__time.perf_counter() - __start) * 1000
            __payload = __json.dumps({
                'id': ${JSON.stringify(id)},
                ${hypothesisLine}
                'location': ${JSON.stringify(`${instrument.file}:${instrument.line}`)},
                'timestamp': int(__time.time() * 1000),
                'captured': {'args': str(__args), 'kwargs': str(__kwargs), 'result': str(__result)},
                'expressions': {},
                'timing': {'label': ${JSON.stringify(funcName)}, 'durationMs': __duration}
            })
            try:
                __req = __Req('http://127.0.0.1:${port}/log', __payload.encode(), {'Content-Type': 'application/json'})
                __urlopen(__req, timeout=1)
            except Exception:
                try:
                    with open(${JSON.stringify(logFile)}, 'a') as __f:
                        __f.write(__payload + '\\n')
                except Exception:
                    pass
            return __result
        except Exception as __err:
            __duration = (__time.perf_counter() - __start) * 1000
            __payload = __json.dumps({
                'id': ${JSON.stringify(id)},
                ${hypothesisLine}
                'location': ${JSON.stringify(`${instrument.file}:${instrument.line}`)},
                'timestamp': int(__time.time() * 1000),
                'captured': {'args': str(__args), 'kwargs': str(__kwargs)},
                'expressions': {},
                'timing': {'label': ${JSON.stringify(funcName)}, 'durationMs': __duration},
                'error': str(__err)
            })
            try:
                __req = __Req('http://127.0.0.1:${port}/log', __payload.encode(), {'Content-Type': 'application/json'})
                __urlopen(__req, timeout=1)
            except Exception:
                try:
                    with open(${JSON.stringify(logFile)}, 'a') as __f:
                        __f.write(__payload + '\\n')
                except Exception:
                    pass
            raise
    return __wrapper
${funcName} = __claude_debug_profile(${funcName})`;
  }
}
