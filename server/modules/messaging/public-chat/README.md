# Messaging Public Chat

Boundary for public-chat metadata and session normalization.

Phase 3.6 extracted the safe helper slice here:

- public conversation metadata patches
- Instagram public-session metadata normalization
- service-sector normalization for public chat

The remaining public-chat orchestration stays in `server/messaging/service.ts` because it is still coupled to conversation state, delivery persistence and reply composition.
