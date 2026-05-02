# Database Integrity

Read-only evidence tooling for database integrity gates.

Phase 14.4 adds the orphan-anchor audit helper used to prove whether `table_groups.anchorTableId` rows resolve to existing `tables.id` values before any real migration is written.

Phase 14.5 adds the read-only audit runner that can collect only `table_groups.id`, `table_groups.anchorTableId` and `tables.id` from a future approved data source, then feed those rows into the pure helper. The runner is isolated, testable with fakes and does not auto-run or expose any public route.

Rules:

- read only
- pure and testable with fake rows
- runner collects only minimal read-only fields
- no schema change
- no migration
- no real database access
- no data correction

The current helper focuses on `table_groups.anchorTableId` because Phase 14.3 identified it as the first migration candidate. The Phase 14.5 runner is preparation only: it does not authorize migration by itself, it does not connect to VPS, and it must stay separate from any public route or startup hook. If a future audit finds another integrity blocker, that must be documented before any schema change.
