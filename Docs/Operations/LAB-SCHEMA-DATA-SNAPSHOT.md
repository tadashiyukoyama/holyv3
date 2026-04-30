# LAB Schema and Critical Data Snapshot

## Scope

- Branch: `docs/architecture-master-plan`
- Snapshot date: `2026-04-30`
- Source: repository schema, migrations and inventory trace only
- No live deploy
- No VPS
- No sensitive real data copied here

## Snapshot intent

This document freezes the structural baseline before the large refactors.
It exists so the next refactor phases can compare schema, invariants and critical data categories against a known baseline.

## Schema baseline

The inventory and current repository show the following critical schema groups:

- `users`
- `settings`
- `customers`
- `dining_rooms`
- `tables`
- `reservations`
- `waitlist`
- `coupons`
- `restaurant_events`
- `support_audit`
- `support_messages`
- `memory_short`
- `memory_long`
- `messaging_channels`
- `messaging_contacts`
- `messaging_channel_identities`
- `messaging_conversations`
- `messaging_messages`
- `messaging_preferences`
- `messaging_alerts`
- `messaging_action_outbox`
- `manager_contacts`
- `manager_tasks`
- `manager_documents`

## Critical data invariants

The refactor phases must preserve these categories of data and behavior:

- reservation statuses: `pending`, `confirmed`, `checked_in`, `cancelled`
- waitlist statuses: `waiting`, `contacted`, `seated`, `cancelled`
- outbox statuses: `queued`, `processing`, `sent`, `failed`, `dead`
- room-scoped reservation rules by house
- message identity separate from contact/session identity
- channel diagnostic keys and secret masking behavior
- Telegram manager media paths under `/menu-real/telegram/*`
- public webhooks for WhatsApp, Instagram and Telegram
- cleanup support for `dryRun` and `preserveNames`

## Migration baseline

- Repository migration support is already covered by tests.
- `server/db/migrate.test.ts` and `server/db/migrationJournal.test.ts` passed in the local validation run.
- No migration was executed in this phase.

## Critical non-sensitive values recorded

- public version endpoint exists at `/api/version`
- `whatsapp` is preserved as an alias route to `/atendimento`
- the maintenance cleanup flow supports `dryRun` and `preserveNames`
- settings include explicit keys for WhatsApp, Instagram and Telegram channel configuration

## What is intentionally not recorded

- live row counts from production
- credentials, secrets, tokens or connection strings
- customer names, phone numbers or live message bodies
- VPS file paths outside the approved docs boundary

## Guardian veto point

The Guardian must veto any refactor that:

- removes one of the schema groups above
- changes a critical status enum without approval
- breaks room-scoped reservation behavior
- exposes secrets or live data in the snapshot
- changes outbox or messaging identity semantics without an approved plan

## Phase 3 gate

Phase 3 is blocked until the Architect explicitly approves the next refactor step.

