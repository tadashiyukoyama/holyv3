# Instagram Module

This module owns the Instagram backend boundary for multi-instance resolution
and webhook inbound normalization.

## Responsibility

- normalize the current Instagram instance collection
- resolve instances by `instanceKey`, `houseKey`, sender and recipient hints
- preserve the legacy SCS fallback
- build legacy-safe external ids for inbound routing
- normalize webhook payloads without exposing sensitive config
- keep token and secret handling out of the UI boundary

## Boundaries

- `messaging-core` still owns conversation and message persistence
- webhook intake and routing stay on the existing webhook route as a compatibility facade
- `server/messaging/instagramInstances.ts` remains a compatibility facade
- `server/routes/messaging-webhooks.ts` continues orchestrating the public callback contract
- this phase does not touch the frontend
- this phase does not expose token, secret, QR code, session or sensitive config material
