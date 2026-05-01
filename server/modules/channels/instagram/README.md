# Instagram Module

This module owns the initial backend boundary for Instagram multi-instance
resolution and compatibility helpers.

## Responsibility

- normalize the current Instagram instance collection
- resolve instances by `instanceKey`, `houseKey`, sender and recipient hints
- preserve the legacy SCS fallback
- build legacy-safe external ids for inbound/outbound routing
- keep token and secret handling out of the UI boundary

## Boundaries

- `messaging-core` still owns conversation and message persistence
- webhook intake and routing stay on the existing webhook route for now
- `server/messaging/instagramInstances.ts` remains a compatibility facade
- this phase does not touch the frontend
- this phase does not expose token, secret, QR code, session or sensitive config material
