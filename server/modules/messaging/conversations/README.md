# Messaging Conversations

Phase 3.3 extracts conversation lifecycle, filtering, metadata and bundle logic from `server/messaging/service.ts`.

This module is responsible for:

- conversation lookup and creation
- list/search/filter queries for the inbox
- conversation detail bundles
- metadata updates and snapshot emission
- conversation status updates
- message history loading for conversation-scoped reply logic

Contacts and identities stay in `../contacts/`. Messages, handoff, preferences and later slices stay separate.
