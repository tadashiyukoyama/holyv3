# Outbox Boundary Inventory

## Phase 11.1

- Branch: `refactor/outbox-boundary-inventory`
- Status: docs-only inventory and boundary proposal
- Goal: map the current outbox, retry, dedupe, delivery-status and messaging side effects before any functional extraction, without changing behavior.
- Phase 11.2 extracted the enqueue boundary and Phase 11.3 extracted processor, retry and dedupe helpers behind `server/modules/outbox/` without changing the public contract, while Phase 11.5 now closes the phase without changing the public contract.

## Current outbox surface

### Queue and retry primitives

- `server/messaging/actionOutbox.ts`
  - keeps the public compatibility facade for enqueue and drain entrypoints
  - preserves the legacy method names while the module boundary owns the implementation

- `server/modules/outbox/enqueue.ts`
  - owns the new enqueue draft helper extracted in Phase 11.2
  - owns dedupe normalization and the initial queued shape

- `server/modules/outbox/dedupe.ts`
  - owns duplicate insert detection and dedupe-key lookup

- `server/modules/outbox/processor.ts`
  - owns due-item loading, claim, complete and drain orchestration

- `server/modules/outbox/retry.ts`
  - owns retry state transitions and the retry/dead-letter decision helper
  - keeps dead-letter handling inside the retry boundary for now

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

- The outbox module boundary now covers enqueue, processor, retry and dedupe; deliveryStatus remains intentionally outside the outbox boundary unless a separable future boundary is confirmed.
- Queue writes live in the enqueue boundary, while processor/retry/dedupe live in the outbox module.
- Dead-letter handling remains part of `retry.ts`; deliveryStatus is not a separate outbox boundary today.
- Public inbound queue behavior is coupled to the same outbox table.

## Proposed Phase 11 split

1. `11.2` enqueue/boundary
   - already started as the first functional slice
   - isolate queue writes and public inbound enqueueing
2. `11.3` processor/retry/dedupe
   - started on `refactor/outbox-processor-retry-dedupe`
   - isolate claim, retry control, dedupe handling and retry-state transitions
3. `11.4` deliveryStatus/deadLetter decision
   - docs-only boundary decision
   - deadLetter stays in `retry.ts`
   - deliveryStatus remains future work only if a separable boundary is later confirmed
4. `11.5` final parity closure
   - completed as the formal close of Phase 11
   - prove no duplicate delivery, no API regression and no secret exposure
   - keep enqueue, processor, retry and dedupe as the real outbox boundary

## Phase 11.4 decision

- Branch: `codex/outbox-deliverystatus-decision`
- Status: docs-only / boundary decision
- Decision: `deadLetter` stays covered by `server/modules/outbox/retry.ts`; `deliveryStatus` is not a real outbox boundary today and only becomes future work if a separable boundary emerges.
- Compatibility: `server/messaging/actionOutbox.ts` and `server/messaging/outbound.ts` remain unchanged.
- Result: no new outbox code files were created in this slice.

## Phase 11.5 final parity closure

- Branch: `codex/outbox-final-parity-closure`
- Status: docs-only / final parity closure
- Decision: Phase 11 is now formally closed after 11.1 inventory, 11.2 enqueue, 11.3 processor/retry/dedupe and 11.4 deliveryStatus/deadLetter decision; the outbox boundary covers enqueue, processor, retry and dedupe, `deadLetter` stays covered by `retry.ts`, and `deliveryStatus` remains outside the boundary unless a future separable boundary is confirmed.
- Compatibility: `server/messaging/actionOutbox.ts` and `server/messaging/outbound.ts` remain unchanged.
- Result: no new outbox code files were created and no functional code was altered for the final closure.
- Preserved state: `queued`, `processing`, `sent`, `failed`, `dead`, `dedupeKey`, `availableAt`, `attemptCount`, `lastError` and `processedAt`.
- Phase 12: not started.

## Safety note

- This inventory does not change behavior.
- No functional code was altered for Phase 11.1.
- Phase 11.2 extracted enqueue, Phase 11.3 extracted processor/retry/dedupe, Phase 11.4 documented the deliveryStatus/deadLetter decision and Phase 11.5 formally closed the phase while keeping the public contract intact.
- Delivery-status reporting remains outside the outbox boundary unless a separable future boundary is confirmed.
