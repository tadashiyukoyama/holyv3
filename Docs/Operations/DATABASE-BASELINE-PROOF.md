# Database Baseline Proof

## Phase 14.2 - Database baseline proof / integrity verification

Docs-only / evidence verification. This document proves that the Phase 14.1 inventory matches the versioned schema and migration files that are already in the repository.

No schema was changed, no migration was created or run, and no real database was accessed for this proof.

## Evidence checklist

| Evidence area | Versioned source | Verification result |
| --- | --- | --- |
| Schema baseline | `server/db/schema.ts` | The protected tables, relations, indexes and constraints referenced by Phase 14.1 are present in the tracked schema file. |
| DB bootstrap | `server/db/index.ts` | The database helper still requires `DATABASE_URL`; this proof does not open a real connection. |
| Migration gate | `server/db/migrate.ts` | Migrations are still gated behind `RUN_MIGRATIONS=true`; this proof does not run them. |
| Migration tests | `server/db/migrate.test.ts`, `server/db/migrationJournal.test.ts` | The existing tests assert the migration gate and journal ordering without requiring a live database. |
| Versioned migrations | `drizzle/*.sql` | The tracked SQL files define the current baseline; no new migration file was created in this slice. |
| Journal ordering | `drizzle/meta/_journal.json` | The journal order matches the tracked SQL files and remains the canonical migration sequence. |
| Field baseline | `Docs/Architecture/DATA-FIELD-INVENTORY.md` | The inventory still names the sensitive columns and protected tables used as the baseline proof. |
| Integrity inventory | `Docs/Architecture/DATABASE-INTEGRITY-INVENTORY.md` | The inventory still lists the protected tables, critical relations, constraints, indexes and unresolved gaps. |

## Proof summary

- Protected tables covered by the inventory are present in the schema baseline.
- Versioned migrations exist only in the tracked `drizzle/` SQL files and the journal order matches them.
- FK-backed relations and application-governed relations remain documented separately.
- `table_groups.anchorTableId` remains an unresolved gap and is not corrected in this slice.
- `settings.value` and `messaging_channels.config` remain sensitive surfaces that require redaction.
- No schema change, no migration file, no migration run, no seed run and no real DB access occurred in this slice.
- The read-only orphan-anchor audit helper in `server/modules/database-integrity/orphanAnchorAudit.ts` is the next proof gate before any real migration; it is pure, testable with fake rows and still does not touch a real database in this slice.
- Phase 14.5 adds the operational runner in `server/modules/database-integrity/orphanAnchorAuditRunner.ts`, which only prepares the minimal read-only source for the helper and still does not authorize migration automatically.
- Phase 14.6 adds the execution authorization package in [DATABASE-READONLY-AUDIT-AUTHORIZATION.md](DATABASE-READONLY-AUDIT-AUTHORIZATION.md); it documents who can approve a future read-only run, what evidence to record and why `ok` still does not authorize migration automatically.

## Program smoke coordination

The companion matrix lives in [PROGRAM-REGRESSION-SMOKE-MATRIX.md](PROGRAM-REGRESSION-SMOKE-MATRIX.md). It classifies the current surfaces as `automated-covered`, `manual-smoke-needed`, `post-deploy-needed` or `blocked` so the project can answer "already runs?", "changed behavior?" and "can approve?" without pretending that CI alone proves production behavior. The matrix covers login, settings, mesas, reservas, fila/waitlist, assign, WhatsApp, Instagram, Telegram/webhooks, IA publica, outbox, suporte interno, banco/integridade, site publico, app interno and deploy/VPS.

## Future migration requirements

Before any future migration slice, the project must prove:

1. The inventory still matches the tracked schema and journal.
2. The intended schema delta is isolated and documented.
3. Backfill, rollback, the read-only orphan-anchor audit and the read-only execution authorization package are documented before the migration is written, and the design lives in [DATABASE-MIGRATION-SCOPE-PLAN.md](DATABASE-MIGRATION-SCOPE-PLAN.md) and [DATABASE-READONLY-AUDIT-AUTHORIZATION.md](DATABASE-READONLY-AUDIT-AUTHORIZATION.md).
4. No protected table or sensitive field is changed without an explicit integrity review.
5. No real database write is attempted before the migration is approved.

## Phase 14.3 gate criteria

Phase 14.3 is documented in [DATABASE-MIGRATION-SCOPE-PLAN.md](DATABASE-MIGRATION-SCOPE-PLAN.md) and can only move forward to a real migration after:

- this proof is accepted by the Architect/Guardiao;
- the intended migration scope, including the first candidate and the rollback/backfill plan, is documented against the same baseline;
- rollback and backfill proof are defined;
- the read-only execution authorization package exists for any future approved audit window;
- any new integrity gap is explicitly listed before a migration is created;
- the repository stays free of real database access during the evidence phase.

## Phase 14.4 read-only audit gate

- The read-only helper in `server/modules/database-integrity/orphanAnchorAudit.ts` proves whether `table_groups.anchorTableId` rows point to real `tables.id` values without touching the database.
- It returns `ok` when there are no orphan anchors and `blocked` when at least one orphan is found.
- The helper is pure and testable with fake rows; it does not correct data.
- Any future real migration slice must stay blocked until the audit evidence is reviewed and the Guardiao explicitly authorizes the next migration step.

## Phase 14.5 read-only audit runner gate

- `server/modules/database-integrity/orphanAnchorAuditRunner.ts` is an isolated operational helper that collects only `table_groups.id`, `table_groups.anchorTableId` and `tables.id` from an approved read-only source.
- It delegates to the pure orphan-anchor helper and does not add a public route, startup hook or write path.
- The runner is preparation only: `ok` does not authorize migration automatically and `blocked` keeps the migration slice blocked.
- Any future real migration slice must still wait for separate approval after the read-only runner evidence is reviewed.

## Phase 14.6 read-only audit authorization package

- `Docs/Operations/DATABASE-READONLY-AUDIT-AUTHORIZATION.md` defines the explicit approval checklist for a future real read-only execution window.
- It records who authorizes, what evidence is required, how to interpret `ok` and `blocked`, and how to handle either outcome.
- The package is docs-only and does not authorize migration automatically.
- Any future real migration slice still requires separate Guardiao approval after the authorization package and evidence are reviewed.

## Guardrail

CI, build and automated tests are not the same as production validation. Deploy remains manual/gated and is not executed in this slice. The read-only orphan-anchor audit and its runner are evidence gates, not migrations, and they do not touch a real database.
