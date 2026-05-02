# Support Boundary

This module holds the first functional support boundary for Phase 13.2.

## Responsibilities

- `tools.ts` exposes the governed support tool registry.
- `history.ts` loads support history with redaction.
- `scan.ts` performs the read-only support scan.
- `chat.ts` keeps the governed support chat flow, fallback and redaction.
- `audit.ts` records support audit rows with mandatory redaction.

## Compatibility

- `server/routes/support.ts` remains the HTTP facade.
- `db_scan` stays read-only.
- `run_checklist` stays safe and continues to live outside this slice.
- `fix_inconsistencies` stays approval-mandatory and is not expanded here.
- Audit, history and redaction stay mandatory.

## What stays out

- `fix_inconsistencies` execution changes.
- Deeper approval workflows.
- Any new write path beyond the existing chat history and audit persistence.
- Any schema or migration change.
