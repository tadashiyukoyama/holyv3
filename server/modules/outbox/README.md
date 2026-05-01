# Outbox Enqueue Boundary

This module owns the initial enqueue boundary for the messaging outbox.

## Responsibility

- normalize dedupe keys
- build the initial queued draft for outbox items
- preserve payload, `availableAt`, `attemptCount`, `lastError` and `processedAt` defaults
- keep enqueue shape explicit before the item reaches the shared action outbox flow

## Out of scope for this slice

- processor
- retry control
- dedupe processing
- delivery-status reporting
- dead-letter handling

## Compatibility note

`server/messaging/actionOutbox.ts` still acts as the compatibility facade for the public enqueue API. This slice only extracts the enqueue draft helpers.

## Safety

- schema unchanged
- migration unchanged
- frontend untouched
- processor/retry/dead-letter untouched
