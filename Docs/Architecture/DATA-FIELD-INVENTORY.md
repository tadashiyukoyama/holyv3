# Data Field Inventory

This document is the schema annex of the Master Inventory Final.
It is documentation only and does not start Phase 8 or Phase 14.
Phase 14.1 uses this annex as the field baseline for the database integrity inventory, Phase 14.2 uses it as part of the proof cross-check before any migration is allowed, Phase 14.3 uses it as the field baseline for the migration scope plan, Phase 14.4 uses it as the field baseline for the read-only orphan-anchor audit, Phase 14.5 uses it as the field baseline for the read-only audit runner, and Phase 14.6 uses it as the field baseline for the authorization package. The companion program smoke matrix in `Docs/Operations/PROGRAM-REGRESSION-SMOKE-MATRIX.md` uses the same field boundaries to classify which surfaces are automated, manual, post-deploy or blocked.

Use it together with:

- [API-ROUTE-MATRIX.md](API-ROUTE-MATRIX.md)
- [RBAC-ACTION-MATRIX.md](RBAC-ACTION-MATRIX.md)
- [STATE-MACHINES.md](STATE-MACHINES.md)
- [ALERTS-CATALOG.md](ALERTS-CATALOG.md)
- [FILE-TEST-TRACEABILITY.md](FILE-TEST-TRACEABILITY.md)
- [PRODUCTION-RISK-REGISTER.md](PRODUCTION-RISK-REGISTER.md)

## Legend

- `PII` means personally identifiable information.
- `Secret risk` means the field can carry credentials, tokens, webhook secrets or channel configuration that must not be shown raw in the UI.
- `Retention` records what the code suggests; if no explicit retention exists, the doc says so.
- `Constraints` lists the primary key, unique indexes and important foreign keys found in `server/db/schema.ts`.

| Table | Critical fields | PII / secret risk | Constraints and indexes | Retention | Notes |
| --- | --- | --- | --- | --- | --- |
| `users` | `id`, `email`, `passwordHash`, `role`, `createdAt`, `updatedAt` | `email` is PII; `passwordHash` is secret-sensitive | PK `id` | no coded retention; account lifecycle driven | Auth and RBAC source table |
| `settings` | `key`, `value`, `updatedAt` | `value` may hold secrets, tokens, webhooks and branding settings | PK `key` | no coded retention; manual operational lifecycle | Must be redacted before UI display |
| `customers` | `id`, `name`, `company`, `phone`, `notes`, `historySummary`, `lastContactAt`, `lastChannel`, `lastSector` | `name`, `company`, `phone`, `notes`, `historySummary` are PII or soft-sensitive | PK `id`; indexes on `phone`, `name`, `company`, `lastContactAt` | no coded retention; business record | CRM source of truth for contact linkage |
| `dining_rooms` | `id`, `name`, `houseKey`, `width`, `height`, `background` | low; house label is business data | PK `id`; unique `houseKey` | persistent until edited or deleted | Houses / rooms for floor plan |
| `table_groups` | `id`, `roomId`, `anchorTableId`, `name`, `snapshot` | low; snapshot can expose layout context | PK `id`; FK `roomId`; indexes on `roomId`, `anchorTableId` | persistent until layout changes | Merge/split grouping boundary; read-only orphan-anchor proof gate and read-only runner use `anchorTableId` before any future migration |
| `tables` | `id`, `roomId`, `groupId`, `code`, `name`, `capacity`, `shape`, `status`, `mergeRole`, `isActive`, `x`, `y`, `w`, `h`, `rotation`, `notes` | `notes` can carry sensitive operational context | PK `id`; FKs `roomId`, `groupId`; indexes on `roomId`, `groupId`, `code` | persistent layout record | Visual table map source |
| `reservations` | `id`, `code`, `customerId`, `customerName`, `customerPhone`, `roomId`, `reservationDate`, `reservationTime`, `partySize`, `status`, `tableId`, `tableAssignedAt`, `notes`, `source` | `customerName`, `customerPhone`, `notes` are PII; `source` is channel provenance | PK `id`; FKs `customerId`, `roomId`, `tableId`; indexes on `reservationDate`, `roomId`, `tableId` | preserved until operator delete or domain lifecycle removal | Reservation source supports manual, waitlist, WhatsApp, Instagram, site chat, Telegram and web |
| `waitlist` | `id`, `customerName`, `customerPhone`, `roomId`, `partySize`, `status`, `notes` | `customerName`, `customerPhone`, `notes` are PII | PK `id`; FK `roomId`; indexes on `status`, `roomId` | preserved until cancelled or converted | Queue lifecycle source |
| `coupons` | `id`, `code`, `description`, `couponType`, `discountPercent`, `minimumPartySize`, `appliesToBirthday`, `active` | low; promotional data only | PK `id` | persistent until deactivated or deleted | Used by AI/public replies and admin CRUD |
| `restaurant_events` | `id`, `title`, `eventDate`, `houseKey`, `notes` | `notes` can hold operational or public content | PK `id`; index on `houseKey` | persistent until deleted | Public / admin event source |
| `support_audit` | `id`, `actor`, `action`, `payload`, `createdAt` | `payload` can include sensitive operational context | PK `id` | audit log; keep unless explicit policy changes | Internal support audit trail |
| `support_messages` | `id`, `sessionId`, `role`, `content`, `meta`, `createdAt` | `content` and `meta` can contain user or system details | PK `id` | conversation history; no coded purge | Support chat history |
| `memory_short` | `id`, `key`, `value`, `createdAt` | `value` may hold contextual memory text | PK `id` | no coded retention | Short memory key/value store |
| `memory_long` | `id`, `key`, `value`, `createdAt` | `value` may hold long-form memory text | PK `id` | no coded retention | Long memory key/value store |
| `messaging_channels` | `id`, `code`, `name`, `kind`, `provider`, `enabled`, `config`, `createdAt`, `updatedAt` | `config` may hold channel credentials, webhook settings and tokens | PK `id`; unique `code`; index on `kind` | persistent channel registry | Source for WhatsApp, Instagram, Telegram and site chat configuration |
| `messaging_contacts` | `id`, `customerId`, `contactType`, `displayName`, `phone`, `email`, `notes`, `profile`, `lastSeenAt`, `sourceChannel` | `displayName`, `phone`, `email`, `notes`, `profile`, `sourceChannel` are PII or channel-trace data | PK `id`; unique `customerId`; indexes on `phone`, `contactType` | persistent identity record | Links customer CRM with messaging identities |
| `messaging_channel_identities` | `id`, `contactId`, `channelCode`, `externalId`, `externalHandle`, `externalPhone`, `isPrimary`, `metadata`, `lastSeenAt` | `externalId`, `externalHandle`, `externalPhone`, `metadata` are identity-sensitive | PK `id`; FK `contactId`; unique `(channelCode, externalId)`; index on `contactId` | persistent identity mapping | One contact can have multiple channel identities |
| `messaging_conversations` | `id`, `contactId`, `channelCode`, `status`, `serviceSector`, `priority`, `summary`, `assignedUserId`, `reservationId`, `lastMessageAt`, `lastIncomingAt`, `lastOutgoingAt`, `metadata`, `createdAt`, `updatedAt` | `summary`, `metadata` can hold sensitive conversation state | PK `id`; FKs `contactId`, `assignedUserId`, `reservationId`; indexes on `contactId`, `channelCode`, `reservationId`, `status`, `serviceSector` | persistent conversation record | Inbox / handoff / reservation binding |
| `messaging_messages` | `id`, `conversationId`, `direction`, `role`, `externalMessageId`, `content`, `payload`, `status`, `createdAt` | `content` and `payload` may include user text, attachments and provider metadata | PK `id`; FK `conversationId`; unique `externalMessageId`; indexes on `conversationId`, `createdAt` | persistent history | Message persistence and dedupe source |
| `messaging_preferences` | `id`, `contactId`, `prefKey`, `prefValue`, `sourceChannel`, `confidence`, `createdAt`, `updatedAt` | `prefValue` may hold preference memory or personal context | PK `id`; FK `contactId`; unique `(contactId, prefKey)`; index on `prefKey` | persistent preference memory | Used by the operational memory layer |
| `messaging_alerts` | `id`, `alertType`, `severity`, `title`, `message`, `deliveryChannel`, `contactId`, `conversationId`, `reservationId`, `status`, `payload`, `acknowledgedAt`, `resolvedAt`, `createdAt`, `updatedAt` | `message` and `payload` may include operational or customer-sensitive details | PK `id`; FKs `contactId`, `conversationId`, `reservationId`; indexes on `status`, `alertType`, `reservationId` | persistent alert trail | Telegram manager / central alert source |
| `messaging_action_outbox` | `id`, `actionType`, `status`, `dedupeKey`, `payload`, `attemptCount`, `lastError`, `availableAt`, `processedAt`, `createdAt`, `updatedAt` | `payload` and `lastError` may include external-provider details | PK `id`; unique `dedupeKey`; indexes on `actionType`, `status`, `availableAt` | worker-managed lifecycle; no coded purge | Reliable side-effect queue |
| `manager_contacts` | `id`, `contactType`, `name`, `company`, `role`, `phone`, `email`, `notes`, `metadata`, `lastSeenAt`, `createdAt`, `updatedAt` | `name`, `company`, `role`, `phone`, `email`, `notes`, `metadata` are PII or operationally sensitive | PK `id`; indexes on `name`, `company`, `phone` | persistent manager reference | Telegram manager support contacts |
| `manager_tasks` | `id`, `taskType`, `title`, `description`, `status`, `priority`, `dueAt`, `contactId`, `sourceAlertId`, `sourceConversationId`, `sourceReservationId`, `payload`, `createdAt`, `updatedAt` | `description`, `payload` may contain sensitive operational context | PK `id`; FKs to manager contacts, alerts, conversations and reservations; indexes on `status`, `dueAt`, `taskType` | persistent task record | Manager executive task tracker |
| `manager_documents` | `id`, `contactId`, `title`, `category`, `description`, `fileName`, `storagePath`, `tags`, `status`, `createdAt`, `updatedAt` | `storagePath`, `fileName`, `tags`, `description` can reveal internal docs | PK `id`; FK `contactId`; indexes on `title`, `category`, `status` | persistent document record | Manager executive document tracker |

## Notes

- No automatic retention policy is encoded in the schema for the main business tables. Deletion and cleanup are operational decisions, not hidden database rules.
- The biggest secret risks are `settings.value`, `messaging_channels.config`, `messaging_messages.payload`, `messaging_alerts.payload`, `support_audit.payload` and `support_messages.meta`.
- The biggest PII surfaces are `customers`, `reservations`, `waitlist`, `messaging_contacts`, `messaging_channel_identities`, `manager_contacts`, `manager_tasks` and `manager_documents`.
