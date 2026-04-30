# Messaging Contacts

Phase 3.2 extracts contact and identity ownership from `server/messaging/service.ts`.

This module is responsible for:

- contact creation and refresh
- channel identity resolution by `channelCode + externalId`
- optional customer linking
- the public contact list used by the central inbox

The module stays narrow on purpose. Conversation bundles, messages, handoff, preferences and Telegram remain in their own slices.
