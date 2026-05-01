# Outbox Boundaries

This module owns the messaging outbox boundaries extracted in Phase 11.

## Responsibility

- Phase 11.2: enqueue boundary
- Phase 11.3: processor / retry / dedupe boundary
- normalize dedupe keys
- build the initial queued draft for outbox items
- load due items, claim them and mark them complete
- manage retry decisions and dead-letter transitions as part of the retry flow

## Out of scope for this slice

- delivery-status reporting as a separate boundary
- delivery adapters
- frontend
- schema changes
- migration changes

## Compatibility note

`server/messaging/actionOutbox.ts` remains the compatibility facade for the public outbox API. Phase 11.2 introduced the enqueue draft boundary and Phase 11.3 now moves processor, retry and dedupe helpers behind the module boundary while keeping the public entrypoints intact.

## Safety

- schema unchanged
- migration unchanged
- frontend untouched
- processor/retry/dedupe extracted
- deliveryStatus surface remains future work
