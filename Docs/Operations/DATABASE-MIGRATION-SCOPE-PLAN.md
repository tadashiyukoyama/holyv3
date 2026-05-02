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

## Phase gate

Phase 14.4 remains blocked until the Guardiao explicitly approves a real migration slice.
