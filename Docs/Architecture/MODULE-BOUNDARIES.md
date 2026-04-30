# Module Boundaries

The architecture target is a monolith modulare incremental.
Modules may be isolated, but they are not allowed to become hidden microservices or a new internal glue layer.

## Global rules

- `client/src/pages` must stay thin and only assemble features.
- `server/_core` may wire app startup, security, static hosting, sockets and route registration, but not domain rules.
- `server/modules/*` own domain behavior.
- adapters for external channels must stay outside business policy.
- `Docs/` and `Memory/` are never used as runtime dependencies.
- MCP is not an internal module bus.

## Dependency direction

- UI can depend on features, components, hooks and shared utilities.
- Features can depend on module APIs and shared UI primitives.
- Server modules can depend on shared utilities, db access, policies and explicit contracts.
- Channel adapters can depend on messaging contracts, outbox and their own diagnostics.
- Outbox can depend on delivery adapters and retry policy.
- Support and AI modules can depend on audit, approval and policy code.

## Forbidden couplings

- Page code importing deep domain logic from another module.
- Channel adapters reaching into UI state.
- Messaging policy importing a channel adapter directly.
- Support tooling writing to production state without approval.
- Hidden cross-module writes through static globals or ad hoc event passing.
- Any dependency on live secrets from docs or memory files.

## Special boundaries

### Messaging

- `messaging-core` owns conversation policy, normalization and orchestration.
- `outbox` owns retries and delivery state.
- `whatsapp`, `instagram`, `telegram-manager` and `site-chat` are adapters or managed surfaces, not the domain core.

### Tables and reservations

- `tables`, `reservations` and `waitlist` must preserve transaction boundaries.
- drag-and-drop can initiate assignment, but the assign operation itself must stay atomic.

### AI and support

- `ai-concierge` may propose actions, but critical actions need explicit policy approval.
- `support-agent` may inspect and propose, but dangerous actions require approval gates and audit.

## PR boundary rule

If a PR changes a function that exists in the Inventory Master, the Guardian veto point applies before merge.

