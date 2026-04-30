# Messaging Replies

Boundary for public reply helpers and quick-reply composition.

Phase 3.6 extracted the safe slice here:

- quick-reply generation
- public reply intent mapping
- compound information lead helper

The remaining public reply orchestration stays in `server/messaging/service.ts` because it still depends on the active conversation state, delivery persistence and approval/handoff branches.
