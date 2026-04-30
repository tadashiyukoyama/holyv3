# Messaging Messages

Phase 3.4 extracts message persistence, dedupe and delivery-status updates from `server/messaging/service.ts`.

This module is responsible for:

- inbound and outbound message persistence
- message lookup by id and external id
- conversation-scoped message listing
- dedupe / idempotency for external message ids
- retry payload cleanup and delivery retry bookkeeping
- delivery status snapshot emission after writes

Conversation orchestration, contact resolution and channel delivery resolution stay in the neighboring modules and in the main service facade where needed.
