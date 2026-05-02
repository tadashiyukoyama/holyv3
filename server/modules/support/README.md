# Support Boundary

This module holds the functional support boundary built across Phases 13.2, 13.3 and 13.4.

## Responsibilities

- `tools.ts` exposes the governed support tool registry.
- `history.ts` loads support history with redaction.
- `scan.ts` performs the read-only support scan.
- `chat.ts` keeps the governed support chat flow, fallback and redaction.
- `audit.ts` records support audit rows with mandatory redaction.
- `approvals.ts` keeps the safe checklist flow and the support tool approval gate.
- `fixes.ts` keeps the existing `fix_inconsistencies` repair limited to channel sync plus scan.

## Compatibility

- `server/routes/support.ts` remains the HTTP facade.
- `db_scan` stays read-only.
- `run_checklist` stays safe and continues to live outside this slice.
- `fix_inconsistencies` stays approval-mandatory and is not expanded here.
- Audit, history and redaction stay mandatory.

## What stays out

- New repair paths or new support tools.
- Deeper approval workflows.
- Any new write path beyond the existing chat history and audit persistence.
- Any schema or migration change.
