# Database Read-only Audit Evidence Template

## Purpose

Use this template for a future read-only execution report of `table_groups.anchorTableId`.

This is a documentation-only scaffold. It does not execute anything, does not touch a real database, does not change schema and does not authorize migration.

## Sanitized report template

```text
Authorization reference:
Timestamp:
Operator:
Approver:
Branch audited:
Commit audited:
Approved read-only source:
Environment confirmed:
Not Klaus:
ENVIRONMENT-BOUNDARY consulted:
Future command reference:
table_groups total:
anchorTableId non-null total:
valid anchors total:
orphan anchors total:
Safe orphan list:
Final status: ok | blocked | blocked_execution
Guardiao decision:
Follow-up required:
```

## Required safety rules

- Do not include secrets, tokens, credentials, full dumps or raw PII
- Do not include `.env` contents
- Do not include database connection strings
- Do not include runtime files or backup payloads
- Keep orphan details to the minimum safe data needed for the report

## Result handling

- `ok` means the audited source had no orphan anchors
- `ok` does not authorize migration automatically
- `blocked` means orphan anchors were found and migration remains blocked
- `blocked` requires a separate data hygiene plan
- `blocked_execution` means the approved read-only source was unavailable or the execution could not run safely

## Evidence storage

- Store only sanitized evidence
- Use the smallest possible safe orphan list
- Prefer a ticket reference or doc path over raw dumps

## Reference documents

- [DATABASE-READONLY-AUDIT-WINDOW-PLAN.md](DATABASE-READONLY-AUDIT-WINDOW-PLAN.md)
- [DATABASE-READONLY-AUDIT-AUTHORIZATION.md](DATABASE-READONLY-AUDIT-AUTHORIZATION.md)
- [DATABASE-READONLY-AUDIT-RUNBOOK.md](DATABASE-READONLY-AUDIT-RUNBOOK.md)
