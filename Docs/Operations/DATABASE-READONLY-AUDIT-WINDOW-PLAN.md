# Database Read-only Audit Window Plan

## Phase 14.7 - Read-only audit window plan

This document prepares a future execution window only. It does not execute the audit, does not touch a real database, does not change schema, does not create a migration and does not authorize migration automatically.

## Purpose

Prepare a human-approved execution window for the orphan-anchor audit of `table_groups.anchorTableId` against `tables.id`.

The real execution, when eventually approved, must stay read-only and must be blocked unless the environment boundary has been reconfirmed in [ENVIRONMENT-BOUNDARY.md](ENVIRONMENT-BOUNDARY.md).

## Canonical environment gate

- Before any real execution, consult [ENVIRONMENT-BOUNDARY.md](ENVIRONMENT-BOUNDARY.md)
- Klaus / producao / V1 is blocked:
  - `45.39.210.21`
  - `klaus-vps-01`
  - `/opt/holyoficialcelso`
- LAB V2 is the expected approved source when the Guardiao opens a separate read-only window:
  - `45.39.210.196`
  - `holywater-lab-v2`
  - `deploy`
  - `/opt/holiwater-lab`
- Any other read-only source must be approved explicitly by the Guardiao before use
- The report must state clearly that the execution target is not Klaus

## Authorization checklist

- Guardiao explicitly authorizes the read-only window
- Operator and approver are named in the report
- Branch and commit audited are recorded
- Approved read-only source is recorded
- Environment is confirmed before execution
- `ENVIRONMENT-BOUNDARY.md` was consulted before the run
- No migration, schema change, deploy, VPS or write activity is in progress
- The command is future reference only and must not be executed in this phase

## Future command reference

The expected command shape for the future read-only execution window is:

```bash
npm.cmd exec tsx --eval "import { db } from './server/db/index.ts'; import { runOrphanAnchorAuditRunner } from './server/modules/database-integrity/orphanAnchorAuditRunner.ts'; const result = await runOrphanAnchorAuditRunner(db); console.log(JSON.stringify(result, null, 2));"
```

This command is reference only. It must not be executed in this phase.

## Required report fields

Any future execution report should capture at least:

- timestamp
- operator / approver
- branch audited
- commit audited
- approved read-only source
- environment confirmed
- confirmation that the target is not Klaus
- confirmation that `ENVIRONMENT-BOUNDARY.md` was consulted
- command reference
- `table_groups` total
- total non-null `anchorTableId`
- total valid anchors
- total orphan anchors
- safe orphan list, if any
- final status: `ok`, `blocked` or `blocked_execution`
- Guardiao decision
- follow-up required

## Minimum fields to collect

- `table_groups.id`
- `table_groups.anchorTableId`
- `tables.id`

## Result interpretation

### `ok`

- no orphan anchors were found in the audited source
- record evidence
- `ok` does not authorize migration automatically
- migration discussion may continue only as a separate approval step

### `blocked`

- orphan anchors were found
- record evidence
- do not correct data automatically
- do not create a migration
- open a separate data hygiene plan
- migration remains blocked until that separate plan is approved and completed

### `blocked_execution`

- approved read-only source was unavailable or the execution failed due to access / permission issues
- stop
- do not switch source without explicit approval
- resolve access or source approval before any future window

## Evidence and report template

Use [DATABASE-READONLY-AUDIT-EVIDENCE-TEMPLATE.md](DATABASE-READONLY-AUDIT-EVIDENCE-TEMPLATE.md) for the future run report.

No raw secrets, tokens, credentials, full dumps or unredacted PII may be recorded in the evidence package.

## Future migration gate

A migration gate can only open after all of these are true:

- baseline proof remains valid
- migration scope remains documented
- read-only audit evidence was reviewed
- any `blocked` result was resolved under a separate data hygiene plan
- the Guardiao explicitly authorizes the next migration slice
- `ok` still does not open migration automatically

## Status

This phase is docs-only preparation. The real read-only audit remains blocked until explicit human authorization.
