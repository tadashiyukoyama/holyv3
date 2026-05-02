# Database Integrity Inventory

## Phase 14.1 - Database integrity inventory + migration baseline

Docs-only / inventory decision. This document records the current baseline for schema, migrations, protected tables, relations,
indexes, constraints, fake-seed assumptions and migration risk before any structural change.

No schema was changed, no migration was created or run, and no real database was accessed for this inventory.

## Current baseline

- `server/db/schema.ts`
- `server/db/index.ts`
- `server/db/migrate.ts`
- `server/db/migrate.test.ts`
- `server/db/migrationJournal.test.ts`
- `drizzle/0000_init.sql`
- `drizzle/0001_unified_messaging.sql`
- `drizzle/0002_table_groups_and_table_merge.sql`
- `drizzle/0003_coupon_rules.sql`
- `drizzle/0004_reservation_checkin_and_timer.sql`
- `drizzle/0005_house_scoped_reservations.sql`
- `drizzle/0006_events_house_scope.sql`
- `drizzle/0007_central_customer_history_and_sector.sql`
- `drizzle/0008_messaging_action_outbox.sql`
- `drizzle/meta/_journal.json`
- `Docs/Architecture/DATA-FIELD-INVENTORY.md`

## Protected tables

- Core and configuration: `users`, `settings`, `customers`, `dining_rooms`, `table_groups`, `tables`, `reservations`,
  `waitlist`, `coupons`, `restaurant_events`
- Support and memory: `support_audit`, `support_messages`, `memory_short`, `memory_long`
- Messaging and channels: `messaging_channels`, `messaging_contacts`, `messaging_channel_identities`,
  `messaging_conversations`, `messaging_messages`, `messaging_preferences`, `messaging_alerts`,
  `messaging_action_outbox`
- Manager surface: `manager_contacts`, `manager_tasks`, `manager_documents`

## Critical relations

- `reservations` -> `customers`, `dining_rooms`, `tables`
- `reservations` <-> `waitlist` is a business-flow relation only; there is no direct FK baseline to prove yet
- `waitlist` <-> `assign` is also a business-flow relation only; the handoff is governed by application logic
- `tables` -> `dining_rooms` and `table_groups`
- `table_groups.anchorTableId` is tracked as a current integrity gap because it is indexed but not FK-backed
- `messaging` -> `messaging_contacts`, `messaging_channel_identities`, `messaging_conversations`,
  `messaging_messages`, `messaging_preferences`, `messaging_alerts`
- `outbox` -> `messaging_action_outbox`
- `support` -> `support_audit` and `support_messages`
- `channels` -> `settings` and `messaging_channels`
- `manager` -> `manager_contacts`, `manager_tasks`, `manager_documents`, `messaging_alerts`, `messaging_conversations`,
  `reservations`

## Constraints and indexes to preserve

- `users.email` remains unique
- `dining_rooms.houseKey` remains unique
- `tables.roomId`, `tables.groupId` and `tables.code` remain indexed
- `reservations.customerId`, `reservations.roomId`, `reservations.tableId` and `reservations.reservationDate`
  remain indexed
- `waitlist.status` and `waitlist.roomId` remain indexed
- `coupons.code` remains unique
- `messaging_channels.code` remains unique and `messaging_channels.kind` remains indexed
- `messaging_contacts.phone`, `messaging_contacts.contactType` and the unique `customerId` relation remain preserved
- `messaging_channel_identities.channelCode + externalId` remains the current uniqueness baseline
- `messaging_conversations.contactId`, `messaging_conversations.channelCode`, `messaging_conversations.reservationId`,
  `messaging_conversations.status` and `messaging_conversations.serviceSector` remain indexed
- `messaging_messages.conversationId`, `messaging_messages.createdAt` and `messaging_messages.externalMessageId`
  remain part of the current integrity baseline
- `messaging_preferences.contactId + prefKey` remains unique
- `messaging_alerts.status`, `messaging_alerts.alertType` and `messaging_alerts.reservationId` remain indexed
- `messaging_action_outbox.dedupeKey` remains unique and `actionType`, `status`, `availableAt` remain indexed
- `manager_contacts.name`, `manager_contacts.company` and `manager_contacts.phone` remain indexed
- `manager_tasks.status`, `manager_tasks.dueAt` and `manager_tasks.taskType` remain indexed
- `manager_documents.title`, `manager_documents.category` and `manager_documents.status` remain indexed

## Integrity gaps to document, not fix yet

- `table_groups.anchorTableId` is not FK-backed yet and is the first recommended migration candidate for Phase 14.3
- `settings.value` and `messaging_channels.config` can hold secrets and must keep redaction rules
- `waitlist` -> `reservations` conversion and `assign` are still business logic, not schema-enforced relations
- `messaging_channel_identities.channelCode`, `messaging_conversations.channelCode` and similar channel selectors are not
  FK-backed
- `messaging_messages.externalMessageId` and `messaging_action_outbox.dedupeKey` must keep null/unique behavior under
  review
- fake seed coverage is only a baseline reference here; no real seed is created or run in this slice

## Phase 14.4 read-only audit gate

- `server/modules/database-integrity/orphanAnchorAudit.ts` provides the pure orphan-anchor audit helper for `table_groups.anchorTableId`
- the helper is read-only, testable with fake rows and returns `ok` when there are no orphans and `blocked` when at least one orphan is found
- the helper does not touch a real database and does not correct data
- any future real migration slice must be blocked until the read-only audit proves the current anchors or the data hygiene issue is resolved under separate approval

## Phase 14.5 read-only audit runner gate

- `server/modules/database-integrity/orphanAnchorAuditRunner.ts` collects only `table_groups.id`, `table_groups.anchorTableId` and `tables.id`
- the runner is isolated from public routes and startup hooks and delegates to the pure helper
- the runner is preparation only; `ok` does not authorize migration automatically and `blocked` keeps the migration slice blocked
- any future real migration slice must still wait for the read-only runner evidence and separate Guardiao approval

## Phase 14.6 read-only audit authorization package

- `Docs/Operations/DATABASE-READONLY-AUDIT-AUTHORIZATION.md` defines the approval checklist for a future real read-only execution window
- it documents who authorizes, what evidence to record and how to interpret `ok` and `blocked`
- it is docs-only and does not authorize migration automatically
- any future real migration slice still needs separate Guardiao approval after the authorization package and evidence are reviewed

## Proof required before Phase 14.2

- The inventory must match `server/db/schema.ts`, `drizzle/` and `drizzle/meta/_journal.json`
- Every protected table listed above must be covered in the documentation baseline
- Every critical relation listed above must be either FK-backed or explicitly documented as application-governed
- Any future migration must include rollback and backfill proof before it is written
- No schema change, no migration, no seed and no real DB access is allowed in Phase 14.1
- The real database must stay untouched until the integrity gaps and proof checklist are approved

## Phase 14.3 migration scope plan

- The migration scope, rollback and backfill plan now lives in [../Operations/DATABASE-MIGRATION-SCOPE-PLAN.md](../Operations/DATABASE-MIGRATION-SCOPE-PLAN.md)
- `table_groups.anchorTableId` is the first recommended migration candidate
- No migration was created, run or implied in this docs-only design gate

## Guardrail

The next real migration slice stays blocked until the read-only audit evidence is reviewed and a real migration slice is explicitly authorized.

## Phase 14.2 proof alignment

- The evidence verification for Phase 14.2 is documented in [../Operations/DATABASE-BASELINE-PROOF.md](../Operations/DATABASE-BASELINE-PROOF.md).
- The regression and smoke classification for the wider program is documented in [../Operations/PROGRAM-REGRESSION-SMOKE-MATRIX.md](../Operations/PROGRAM-REGRESSION-SMOKE-MATRIX.md).
- Phase 14.2 cross-checks the versioned schema, migration journal and protected field inventory without changing structure or touching a real database.
- Phase 14.3 is now documented as a docs-only migration design gate in [../Operations/DATABASE-MIGRATION-SCOPE-PLAN.md](../Operations/DATABASE-MIGRATION-SCOPE-PLAN.md); the actual migration slice remains blocked until the Guardiao explicitly authorizes it.
