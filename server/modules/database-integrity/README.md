# Database Integrity

Read-only evidence tooling for database integrity gates.

Phase 14.4 adds the orphan-anchor audit helper used to prove whether `table_groups.anchorTableId` rows resolve to existing `tables.id` values before any real migration is written.

Rules:

- read only
- pure and testable with fake rows
- no schema change
- no migration
- no real database access
- no data correction

The current helper focuses on `table_groups.anchorTableId` because Phase 14.3 identified it as the first migration candidate. If a future audit finds another integrity blocker, that must be documented before any schema change.
