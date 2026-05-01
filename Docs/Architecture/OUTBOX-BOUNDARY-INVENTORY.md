# Outbox Boundary Inventory

## Phase 11.1

- Branch: `refactor/outbox-boundary-inventory`
- Status: docs-only inventory and boundary proposal
- Goal: map the current outbox, retry, dedupe, delivery-status and messaging side effects before any functional extraction, without changing behavior.

## Current outbox surface

### Queue and retry primitives

- `server/messaging/actionOutbox.ts`
  - owns the `queued`, `processing`, `sent`, `failed` and `dead` states
  - owns `dedupeKey`, `availableAt`, `attemptCount`, `lastError` and `processedAt`
  - owns enqueue, claim, complete, fail, dead-letter and drain helpers

- `server/modules/outbox/enqueue.ts`
  - owns the new enqueue draft helper extracted in Phase 11.2
  - owns dedupe normalization and the initial queued shape

- `server/messaging/publicInboundQueue.ts`
  - enqueues `public_inbound_message` into the existing action outbox
  - drains the queue through the same action-outbox retry path

### Delivery and messaging side effects

- `server/messaging/outbound.ts`
  - performs the provider/channel delivery dispatch
  - normalizes delivery state and provider errors

- `server/messaging/whatsappDelivery.ts`
  - resolves WhatsApp delivery mode and required config keys

- `server/messaging/service.ts`
  - persists public outbound messages
  - retries outbound messages
  - summarizes delivery activity for status/diagnostics
  - flushes the public inbound queue and other queued side effects during sync

- `server/routes/messaging.ts`
  - exposes public messaging status, inbound, outbound and retry endpoints
  - wires channel settings into the messaging summary and delivery flows

- `server/routes/messaging-webhooks.ts`
  - ingests WhatsApp, Instagram and Telegram webhooks
  - normalizes inbound payloads and enqueues them for messaging-core delivery

- `server/modules/channels/whatsapp/delivery.ts`
  - compatibility facade over the shared WhatsApp delivery helpers

### Channel integration points

- WhatsApp delivery uses the shared delivery helpers and the messaging service summary.
- Instagram inbound normalizes webhook messages before routing to messaging-core/inbox.
- Public inbound queue and delivery retry remain coupled to the same action-outbox mechanism.

## Routes and API impacted

- `GET /api/messaging/status`
- `GET /api/messaging/channels`
- `PATCH /api/messaging/channels/instagram`
- `POST /api/messaging/inbound`
- `POST /api/messaging/outbound`
- `POST /api/messaging/outbound/:id/retry`
- webhook ingestion routes handled by `server/routes/messaging-webhooks.ts`

## Tables and fields involved

- `messaging_action_outbox`
  - `status`
  - `dedupe_key`
  - `payload`
  - `attempt_count`
  - `last_error`
  - `available_at`
  - `processed_at`
  - `created_at`
  - `updated_at`

- `messaging_messages`
  - `conversation_id`
  - `direction`
  - `role`
  - `external_message_id`
  - `content`
  - `payload`
  - `status`
  - `created_at`

- `messaging_conversations`
  - `last_incoming_at`
  - `last_outgoing_at`
  - `metadata`

## Existing tests

- `server/messaging/actionOutbox.test.ts`
- `server/messaging/publicInboundQueue.test.ts`
- `server/messaging/outbound.test.ts`
- `server/messaging/service.test.ts`
- `server/routes/messaging.test.ts`
- `server/routes/messaging-webhooks.test.ts`
- `server/modules/channels/whatsapp/service.test.ts`
- `server/modules/channels/whatsapp/webhook.test.ts`
- `server/modules/channels/instagram/webhook.test.ts`
- `server/modules/channels/instagram/settings.test.ts`
- `server/modules/channels/instagram/diagnostics.test.ts`

## Gaps

- There is no dedicated outbox module boundary yet.
- Queue writes, retry control, dedupe and delivery status still live in shared messaging code.
- Dead-letter handling is still part of the shared outbox mechanism.
- Public inbound queue behavior is coupled to the same outbox table.

## Proposed Phase 11 split

1. `11.2` enqueue/boundary
   - already started as the first functional slice
   - isolate queue writes and public inbound enqueueing
2. `11.3` processor/retry/dedupe
   - isolate claim, retry control and dedupe handling
3. `11.4` deliveryStatus/deadLetter
   - isolate delivery-status reporting and dead-letter surfacing
4. `11.5` final parity closure
   - prove no duplicate delivery, no API regression and no secret exposure

## Safety note

- This inventory does not change behavior.
- No functional code was altered for Phase 11.1.
- Phase 11.2 is the first functional slice and keeps processor/retry/dead-letter untouched.
- Fase 11 functional remains blocked until the next explicit approval.
