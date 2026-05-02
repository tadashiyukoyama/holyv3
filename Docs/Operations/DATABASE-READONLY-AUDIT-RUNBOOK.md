# Database Read-only Audit Runbook

## Phase 14.5 - Database read-only audit runner / operational gate

This runbook is operational preparation only. It does not create a migration, does not change schema, does not touch a real database and does not execute anything automatically.

## Purpose

Provide a safe future path to run the orphan-anchor audit against an approved read-only data source, collect only the minimum rows required, and feed them to the pure helper in `server/modules/database-integrity/orphanAnchorAudit.ts`.

The runner in `server/modules/database-integrity/orphanAnchorAuditRunner.ts` is intentionally isolated from public routes and startup hooks.
Any future execution window must first resolve the environment boundary in [ENVIRONMENT-BOUNDARY.md](ENVIRONMENT-BOUNDARY.md).

## Authorization

Only the Architect/Guardiao can authorize a real execution window.

The execution window must be separate from any migration approval. A result of `ok` does not authorize a migration automatically. A result of `blocked` stops the migration slice until the data hygiene issue is handled under separate approval.

Phase 14.6 adds the authorization package in [DATABASE-READONLY-AUDIT-AUTHORIZATION.md](DATABASE-READONLY-AUDIT-AUTHORIZATION.md). That package defines the explicit approval checklist for any future real execution window and remains docs-only until the Guardiao opens a separate read-only run.

Phase 14.7 adds the window plan in [DATABASE-READONLY-AUDIT-WINDOW-PLAN.md](DATABASE-READONLY-AUDIT-WINDOW-PLAN.md) and the sanitized evidence template in [DATABASE-READONLY-AUDIT-EVIDENCE-TEMPLATE.md](DATABASE-READONLY-AUDIT-EVIDENCE-TEMPLATE.md). Those docs only prepare the future run and still do not authorize migration automatically.

## Read-only source requirements

- collect only `table_groups.id`
- collect only `table_groups.anchorTableId`
- collect only `tables.id`
- do not insert, update or delete anything
- do not run against production unless a separate read-only operational gate explicitly allows it
- do not use Klaus/producao/V1 for LAB V2 work
- do not connect through VPS automation
- do not hide the result behind a public route or startup hook

## Future execution shape

The future operator command is expected to follow the same pattern as:

```bash
npm.cmd exec tsx --eval "import { db } from './server/db/index.ts'; import { runOrphanAnchorAuditRunner } from './server/modules/database-integrity/orphanAnchorAuditRunner.ts'; const result = await runOrphanAnchorAuditRunner(db); console.log(JSON.stringify(result, null, 2));"
```

The command above is only a future reference. It must not be executed in this phase, and it still requires a separate read-only approval window before any real database is touched.

Before any real execution window, confirm the source and environment in [ENVIRONMENT-BOUNDARY.md](ENVIRONMENT-BOUNDARY.md) and verify that Klaus/producao/V1 is not the target. The expected target is LAB V2 or another explicitly approved read-only source.

## Result handling

- `ok`: anchors resolved cleanly in the approved read-only source, but that still does not authorize migration automatically
- `blocked`: orphan anchors exist and the migration slice remains blocked until data hygiene is resolved under a separate gate

## Evidence expected from the future run

- total `table_groups`
- total valid anchors
- total orphan anchors
- safe list of orphan anchors
- no writes, no corrections, no schema change
- no secrets, tokens or credentials in the output

## Gate rule

Phase 14.5 prepares the operational runner only. The next real migration slice remains blocked until the read-only audit evidence is reviewed and the Guardiao explicitly approves the next migration step.
The operational source used for any future run must match [ENVIRONMENT-BOUNDARY.md](ENVIRONMENT-BOUNDARY.md).
The report format for that future run must follow [DATABASE-READONLY-AUDIT-EVIDENCE-TEMPLATE.md](DATABASE-READONLY-AUDIT-EVIDENCE-TEMPLATE.md).
