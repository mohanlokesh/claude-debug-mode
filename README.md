# claude-debug-mode

A Claude Code plugin for **hypothesis-driven debugging** with code instrumentation. Inspired by Cursor AI's Debug Mode.

## What It Does

Instead of adding `console.log` statements manually, this plugin lets Claude:

1. **Hypothesize** — Generate theories about why a bug occurs
2. **Instrument** — Inject targeted capture points into source files using MCP tools
3. **Reproduce** — Run the code to collect runtime data
4. **Analyze** — Filter and correlate logs against hypotheses
5. **Fix** — Propose minimal changes based on evidence
6. **Cleanup** — Remove all instrumentation automatically

## Installation

### As a Claude Code Plugin

Add to your project's `.claude/plugins/` or globally:

```bash
# Clone or copy this directory
cp -r claude-debug-mode ~/.claude/plugins/

# Build the MCP server
cd ~/.claude/plugins/claude-debug-mode/mcp
npm install
npm run build
```

### Manual MCP Registration

```bash
claude mcp add --transport stdio claude-debug-mode -- node /path/to/claude-debug-mode/mcp/dist/index.js
```

## Usage

### Interactive Mode (Slash Command)

```
/debug "billing total is wrong when discount exceeds 50%"
```

This launches the full hypothesis-driven workflow interactively.

### Autonomous Mode (Agent)

The `debug-agent` can investigate bugs autonomously — it reads code, instruments, runs tests, analyzes logs, and proposes fixes without user interaction.

### Direct MCP Tool Usage

You can also use the 12 MCP tools directly:

#### Session Management
- `start_debug_session` — Start HTTP log server + session
- `stop_debug_session` — Cleanup and stop
- `get_session_status` — Session info and counts

#### Instrumentation
- `add_instrument` — Inject variable capture at a specific line
- `remove_instrument` — Remove a specific instrument
- `remove_instruments` — Remove all (or per-file) instruments
- `list_instruments` — List active instruments

#### Log Analysis
- `read_debug_logs` — Read logs with filtering (hypothesis, instrument, time)
- `get_log_summary` — Aggregated stats grouped by hypothesis/instrument/location
- `clear_debug_logs` — Clear all captured logs

#### Profiling
- `add_timer` — Measure execution time between two lines
- `add_function_profile` — Wrap a function for full profiling (args, result, timing)

## Supported Languages

- **JavaScript / TypeScript** (.js, .ts, .jsx, .tsx, .mjs, .cjs)
- **Python** (.py)

## How Instrumentation Works

1. Code is injected using **region markers** that are easy to identify and remove:
   ```js
   // #region claude-debug-dbg-a1b2c3d4
   (() => { /* capture code */ })()
   // #endregion claude-debug-dbg-a1b2c3d4
   ```

2. Instruments send logs via HTTP to a local server (port 9876 by default), with file-based fallback.

3. All instruments are tagged with hypothesis IDs for correlation.

4. Cleanup removes all region-marked code, leaving source files exactly as they were.

## Architecture

```
Plugin
├── .claude-plugin/plugin.json    # Plugin manifest
├── .mcp.json                     # MCP server config
├── commands/debug.md             # /debug slash command
├── agents/
│   ├── debug-agent.md            # Autonomous debugger
│   └── hypothesis-analyzer.md    # Log analysis specialist
├── hooks/auto-cleanup.json       # Session-end cleanup
└── mcp/                          # MCP server (TypeScript)
    └── src/
        ├── index.ts              # Entry + tool registration
        ├── session.ts            # Session state management
        ├── tools/                # 12 MCP tool definitions
        ├── engine/               # Instrumentation engine
        ├── strategies/           # Language-specific code gen
        ├── types/                # TypeScript interfaces
        └── utils/                # ID generation, logging
```
