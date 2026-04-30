# Messaging Modules

This folder contains the incremental decomposition of `server/messaging/service.ts`.

Phase 3.1 introduces the shared `core/` slice first.
Phase 3.6 now adds `public-chat/` and `replies/` as extracted boundaries.
The remaining slice in this folder stays as a planned boundary for later PRs:

- `conversations/`
- `contacts/`
- `messages/`
- `handoff/`
- `preferences/`
- `service-sectors/`
