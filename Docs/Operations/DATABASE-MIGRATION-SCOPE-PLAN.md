# Database Migration Scope Plan

## Phase 14.3 - Database migration scope / rollback-backfill plan

Docs-only / migration design gate. This document does not create or run a migration, does not alter schema, and does not touch a real database.

## Recommendation

`table_groups.anchorTableId` is the first recommended migration candidate for Phase 14.

Why this candidate:

- it is the only unresolved integrity gap still tracked in the database inventory and baseline proof
- it is already indexed, but it is not FK-backed yet
- the merge/split flow already treats it as the anchor pointer for grouped tables
- the impact surface is localized to `table_groups`, `tables`, merge/split/vacate and the tables floor map

If a future audit shows another gap is more urgent, this recommendation must be revised before any migration is written.

## Baseline the plan must preserve

- `server/db/schema.ts`
- `server/db/migrate.ts`
- `drizzle/*.sql`
- `drizzle/meta/_journal.json`
- `Docs/Architecture/DATABASE-INTEGRITY-INVENTORY.md`
- `Docs/Architecture/DATA-FIELD-INVENTORY.md`
- `Docs/Operations/DATABASE-BASELINE-PROOF.md`

## Intended schema delta

The intended delta, not yet implemented, is:

- add a foreign key from `table_groups.anchor_table_id` to `tables.id`
- keep the column indexed and non-null
- freeze the delete rule before implementation; `RESTRICT` / `NO ACTION` is the safest default until product review says otherwise

## Impact analysis

### Schema impact

- `table_groups` gains FK-backed anchor integrity
- `tables` remains the referenced target table
- no new table, no new payload and no route contract change is expected

### Runtime impact

- `mergeTablesById` already writes the anchor table id first, so the constraint should reinforce the current behavior instead of changing it
- `splitTableById` deletes the group after tables are restored, so the FK must not break restore/delete order
- `vacateTableById` should remain unaffected

### UX impact

- no UI copy, route or payload change is expected
- the floor map should keep the same behavior unless an invalid anchor is detected during save or merge
- Mesas smoke remains necessary before and after any future migration

## Backfill and data hygiene

- Before the migration is written, prove that every existing `table_groups.anchorTableId` resolves to an existing `tables.id`
- If any orphan anchor exists, the future migration must stop and the data must be repaired or the orphan group must be removed before the FK is added
- No real data was inspected in this docs-only slice

## Rollback plan

- Drop the FK if the migration exposes a hidden data issue
- Keep the column and index in place so no data rewrite is required to roll back
- Preserve the current application flow until the baseline is repaired

## Read-only orphan-anchor audit

- Before any real migration is written, run the read-only orphan-anchor audit in `server/modules/database-integrity/orphanAnchorAudit.ts`
- The helper is pure and testable with fake rows or controlled query results
- The helper must return `ok` only when every `table_groups.anchorTableId` resolves to an existing `tables.id`
- If the helper returns `blocked`, the migration slice stays blocked until the data hygiene issue is handled under separate approval
- This audit does not touch a real database and does not correct data

## Read-only audit runner

- Before any real migration is written, prepare the runner in `server/modules/database-integrity/orphanAnchorAuditRunner.ts`
- The runner must collect only `table_groups.id`, `table_groups.anchorTableId` and `tables.id`
- The runner must remain isolated from public routes and startup hooks
- The runner delegates to the pure helper and must not add write paths, backfill logic or schema changes
- `ok` from the runner does not authorize migration automatically
- `blocked` from the runner keeps the migration slice blocked until separate approval resolves the data hygiene issue

## Validation gates for a future migration slice

### Pre-migration

- Re-run `Docs/Operations/DATABASE-BASELINE-PROOF.md`
- Re-check the journal order and the tracked schema files
- Run an orphan-anchor audit against `table_groups.anchorTableId`
- Run the tables smoke and atomicity tests
- Perform manual Mesas merge/split/vacate smoke on a candidate build

### Post-migration

- Re-run the migration journal tests
- Re-run the tables smoke and atomicity tests
- Repeat manual Mesas smoke and reservation-linked table checks
- Confirm no regression in floor-map behavior, room-scoped reservations or merged-table restoration

## Risk register

- Orphan anchors may exist in historical data
- Merge/split order may hide assumptions about group deletion timing
- The floor map may depend on implicit anchor semantics that are not obvious from the schema alone
- A rollback could expose stale data quality problems if backfill is skipped
- The read-only audit helper proves the data shape, but it does not repair it; a separate hygiene step is still required if orphans are found

## Phase gate

Phase 14.5 is the read-only audit runner gate. Phase 14.6 adds the execution authorization package in [DATABASE-READONLY-AUDIT-AUTHORIZATION.md](DATABASE-READONLY-AUDIT-AUTHORIZATION.md). The next real migration slice remains blocked until the audit evidence is reviewed, the authorization package is accepted, and the Guardiao explicitly approves it.
