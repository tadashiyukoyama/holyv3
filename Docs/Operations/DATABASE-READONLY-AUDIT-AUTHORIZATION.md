# Database Read-only Audit Authorization

## Phase 14.6 - Read-only audit execution gate package

This document is a documentation-only authorization package. It does not run the audit, does not touch a real database, does not change schema and does not authorize any migration by itself.

## What this package is for

Phase 14.5 prepared the runner and runbook for a future read-only audit of `table_groups.anchorTableId`. Phase 14.6 defines the operational authorization package that must exist before any future real execution window is considered.

Phase 14.7 will use [DATABASE-READONLY-AUDIT-WINDOW-PLAN.md](DATABASE-READONLY-AUDIT-WINDOW-PLAN.md) and [DATABASE-READONLY-AUDIT-EVIDENCE-TEMPLATE.md](DATABASE-READONLY-AUDIT-EVIDENCE-TEMPLATE.md) as the docs-only preparation for a future read-only execution window. Those docs do not execute anything by themselves.

## Who authorizes

- Architect / Guardiao
- No other role can open the execution window for the future read-only audit

## Preconditions before a future execution window

- Phase 14.1 inventory remains valid
- Phase 14.2 baseline proof remains valid
- Phase 14.3 migration scope remains documented
- Phase 14.4 helper remains pure and testable
- Phase 14.5 runner remains isolated and read-only
- The approved source must be identified through [ENVIRONMENT-BOUNDARY.md](ENVIRONMENT-BOUNDARY.md) before any real execution window
- The future execution target must be an approved read-only source
- Klaus/producao/V1 remains blocked for V2 audit execution
- No schema change, migration, seed or data correction may be in progress
- No VPS or deploy activity may be involved
- The operator must have explicit approval for the read-only window

## Expected future command shape

The future execution window is expected to use the read-only runner and report the result without writing anything:

```bash
npm.cmd exec tsx --eval "import { db } from './server/db/index.ts'; import { runOrphanAnchorAuditRunner } from './server/modules/database-integrity/orphanAnchorAuditRunner.ts'; const result = await runOrphanAnchorAuditRunner(db); console.log(JSON.stringify(result, null, 2));"
```

This command is only a future reference. It must not be executed in this phase.

## Evidence to record

- timestamp
- operator or approver name
- git branch and commit
- source used for the read-only audit
- `table_groups` total
- valid anchors total
- orphan anchors total
- safe orphan-anchor list
- final `ok` or `blocked` status
- evidence file path or ticket reference

No raw secrets, tokens, credentials or full database dumps may be recorded in the evidence package.

## Interpreting the result

### If the result is `ok`

- record the evidence
- confirm only that the audited source had no orphan anchors
- do not treat `ok` as migration approval
- migration discussion may continue only as a separate approval step

### If the result is `blocked`

- record the evidence
- do not correct data automatically
- do not create a migration
- open a separate data hygiene plan
- keep any migration slice blocked until the separate plan is approved and completed

## Criteria for a future migration gate

A migration gate can only open after all of these are true:

- baseline proof remains valid
- migration scope remains documented
- read-only runner evidence has been reviewed
- any `blocked` result has been resolved under a separate data hygiene plan
- the Guardiao explicitly authorizes the migration slice
- the migration still does not require a production write outside the approved change window

## Execution report template

Use this structure for a future read-only execution report:

1. Authorization reference
2. Source used
3. Command executed
4. Result status
5. Counts
6. Orphan-anchor list, if any
7. Decision
8. Follow-up required

The detailed field template lives in [DATABASE-READONLY-AUDIT-EVIDENCE-TEMPLATE.md](DATABASE-READONLY-AUDIT-EVIDENCE-TEMPLATE.md).

## Gate reminder

This package is docs-only. It does not execute the audit and does not authorize migration automatically. It only defines the authorization and evidence requirements for a future read-only execution window.
The source selection for any future execution window must follow [ENVIRONMENT-BOUNDARY.md](ENVIRONMENT-BOUNDARY.md).
The future window itself is documented in [DATABASE-READONLY-AUDIT-WINDOW-PLAN.md](DATABASE-READONLY-AUDIT-WINDOW-PLAN.md).
