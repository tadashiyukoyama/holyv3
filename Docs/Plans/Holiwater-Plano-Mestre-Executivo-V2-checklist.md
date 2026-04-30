# Checklist - Holiwater Plano Mestre Executivo V2

## Phase 1 - Docs de arquitetura e decomposicao

- [x] `Docs/Architecture/README.md` created
- [x] `Docs/Architecture/MODULES.md` created
- [x] `Docs/Architecture/MODULE-BOUNDARIES.md` created
- [x] `Docs/Architecture/BIG-FILES-DECOMPOSITION.md` created
- [x] `Docs/Architecture/PARITY-MATRIX.md` created
- [x] `Docs/Architecture/CODEX-EXECUTION-RULES.md` created
- [x] Annex citation rule is explicit for future module PRs
- [x] `Docs/Plans/README.md` updated to point at the new checklist bundle
- [x] Memory updated for the controlled-flow start
- [x] Phase 1 validations executed

## Phase 2 - Smoke LAB contra inventario

- [x] `Docs/Operations/LAB-SMOKE-INVENTORY-PARITY.md` created
- [x] Inventory-aligned flows listed with expected/obtained/status
- [x] Risks and bugs logged as backlog only
- [x] No product behavior changed
- [x] Phase 2 validations executed

## Phase 2.5 - Snapshot de schema e dados criticos

- [x] `Docs/Operations/LAB-SCHEMA-DATA-SNAPSHOT.md` created
- [x] Schema baseline recorded
- [x] Critical data baseline recorded
- [x] Migration baseline recorded
- [x] Guardian veto point recorded before Phase 3
- [x] Phase 2.5 validations executed

## Save protocol

- [x] Checklist saved
- [x] Docs saved
- [x] Memory saved
- [x] Memory JSON saved
- [x] PR opened or updated

## Phase 3 - Reducao controlada de `server/messaging/service.ts`

### Phase 3.1 - Core types and contracts

- [x] Branch `refactor/messaging-service-decomposition` created
- [x] `server/modules/messaging/README.md` scaffold created
- [x] `server/modules/messaging/core/` scaffold created
- [x] Shared messaging types and contracts moved to `server/modules/messaging/core/`
- [x] `server/messaging/service.ts` now imports the shared core facade
- [x] Compatibility exports for existing public messaging types preserved
- [x] Phase 3.1 validations executed

### Phase 3.2 - Contacts and identities

- [x] `server/modules/messaging/contacts/` scaffold created
- [x] Contact and identity logic moved out of `server/messaging/service.ts`
- [x] `server/messaging/service.ts` now imports the contacts facade
- [x] Phase 3.2 validations executed

### Phase 3.3 - Conversations

- [x] `server/modules/messaging/conversations/` scaffold created
- [x] Conversation list, detail, bundle and status logic moved out of `server/messaging/service.ts`
- [x] `server/messaging/service.ts` now imports the conversations facade
- [x] Phase 3.3 validations executed

### Phase 3.4 - Messages

- [x] `server/modules/messaging/messages/` scaffold created
- [x] Message persistence, dedupe and delivery-status logic moved out of `server/messaging/service.ts`
- [x] `server/messaging/service.ts` now imports the messages facade
- [x] Phase 3.4 validations executed

### Remaining slices

- [ ] handoff and preferences
- [ ] public chat and replies only if safe

## Stop point

- [x] Stop after Phase 3
- [x] Do not start Phase 4 without Architect authorization
