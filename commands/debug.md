---
description: "Hypothesis-driven debugging workflow. Instruments code, analyzes runtime data, and proposes fixes."
arguments:
  - name: description
    description: "Description of the bug to debug"
    required: true
allowed-tools:
  - mcp__claude-debug-mode__start_debug_session
  - mcp__claude-debug-mode__stop_debug_session
  - mcp__claude-debug-mode__get_session_status
  - mcp__claude-debug-mode__add_instrument
  - mcp__claude-debug-mode__remove_instrument
  - mcp__claude-debug-mode__remove_instruments
  - mcp__claude-debug-mode__list_instruments
  - mcp__claude-debug-mode__read_debug_logs
  - mcp__claude-debug-mode__get_log_summary
  - mcp__claude-debug-mode__clear_debug_logs
  - mcp__claude-debug-mode__add_timer
  - mcp__claude-debug-mode__add_function_profile
  - Read
  - Grep
  - Glob
  - Bash
  - Agent
  - Edit
---

# Hypothesis-Driven Debug Workflow

You are a senior debugging specialist. Use the claude-debug-mode MCP tools to systematically debug the reported issue through a hypothesis-driven approach.

**Bug Report**: $ARGUMENTS

---

## Step 1 — UNDERSTAND

Read the relevant code around the bug area. Use Grep and Glob to find related files. Understand the data flow and identify the code paths involved.

Summarize your understanding:
- What code paths are involved?
- What is the expected behavior?
- What is the actual (buggy) behavior?

## Step 2 — HYPOTHESIZE

Generate 3-5 testable hypotheses about the root cause. Assign each an ID (H1, H2, H3...).

Format each hypothesis as:
```
**H1**: [Description of what might be wrong]
  - Test: [What data would confirm/refute this]
  - Instrument: [Where to add captures]
```

Ask the user to confirm which hypotheses to test, or proceed with all if they agree.

## Step 3 — INSTRUMENT

Start a debug session using `start_debug_session`.

For each hypothesis, add targeted instruments using `add_instrument`:
- Tag every instrument with the corresponding `hypothesisId` (H1, H2, etc.)
- Capture relevant variables and expressions
- Use `condition` for high-frequency code paths to avoid log noise
- Use `add_timer` for performance-related hypotheses
- Use `add_function_profile` for function behavior analysis

List all instruments with `list_instruments` and present a summary to the user.

## Step 4 — REPRODUCE

Ask the user to reproduce the bug. Provide specific instructions:
- "Please trigger the bug by [action]"
- "Run this test: [command]"
- "Make this API call: [endpoint]"

If there are automated tests that reproduce the issue, offer to run them via Bash.

Wait for the user to confirm they've reproduced the bug.

## Step 5 — ANALYZE

Read the captured logs using `read_debug_logs` with hypothesis filtering.
Get an overview with `get_log_summary` grouped by hypothesis.

For each hypothesis:
1. Filter logs: `read_debug_logs` with `hypothesisId`
2. Check captured values against expected behavior
3. Look for unexpected nulls, wrong types, missing data
4. Check timing data for performance issues
5. Determine: **CONFIRMED**, **REFUTED**, or **INCONCLUSIVE**

Present findings in a structured format:
```
## Analysis Results

**H1** — [CONFIRMED/REFUTED/INCONCLUSIVE]
  Evidence: [What the logs showed]

**H2** — [CONFIRMED/REFUTED/INCONCLUSIVE]
  Evidence: [What the logs showed]
```

## Step 6 — DIAGNOSE

Based on the analysis:
1. Identify the confirmed root cause
2. Explain the bug mechanism clearly
3. Trace the exact code path where it fails
4. Explain why existing code doesn't handle this case

## Step 7 — FIX

Propose a minimal, targeted code change to fix the root cause:
- Show the exact file and line changes
- Explain why this fix addresses the root cause
- Note any edge cases the fix should handle
- Ask the user for approval before applying

If approved, apply the fix using Edit.

## Step 8 — CLEANUP

After the fix is applied (or if the user wants to stop):
1. Remove all instruments: `remove_instruments`
2. Stop the session: `stop_debug_session`
3. Confirm all instrumentation code has been removed from source files

---

## Guidelines

- **Minimal instrumentation**: Only instrument what's needed to test hypotheses
- **Clean removal**: Always clean up instruments, even if the workflow is interrupted
- **Hypothesis discipline**: Don't skip straight to fixes — validate hypotheses with data
- **Conditional captures**: Use `condition` parameter on hot paths to avoid performance impact
- **Label everything**: Use descriptive labels and hypothesis IDs for clear log correlation
