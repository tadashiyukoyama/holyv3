# Instagram Module

This module owns the Instagram backend boundary for multi-instance resolution,
webhook inbound normalization, diagnostics helpers and settings persistence.
Instagram SCS and Instagram Jundiaí are the only official final instances;
Instagram legado is kept only as temporary compatibility fallback / historical
alias and must not be expanded.

## Responsibility

- normalize the current Instagram instance collection
- resolve instances by `instanceKey`, `houseKey`, sender and recipient hints
- preserve the official SCS and Jundiaí instances while keeping legacy only as
  temporary compatibility fallback / historical alias
- do not expand Instagram legado or add new features to it
- build legacy-safe external ids for inbound routing
- normalize webhook payloads without exposing sensitive config
- build public diagnostics snapshots without leaking tokens or secrets
- merge and persist Instagram channel settings without overwriting protected values
- keep token and secret handling out of the UI boundary

## Boundaries

- `messaging-core` still owns conversation and message persistence
- webhook intake and routing stay on the existing webhook route as a compatibility facade
- `server/messaging/instagramInstances.ts` remains a compatibility facade
- `server/routes/messaging-webhooks.ts` continues orchestrating the public callback contract
- `server/routes/messaging.ts` stays as the compatibility entrypoint for the Instagram save action
- this phase does not touch the frontend
- this phase does not expose token, secret, QR code, session or sensitive config material
- this module does not treat Instagram legado as a third official instance
- any definitive removal of legacy Instagram requires a later audited decision
