# WhatsApp Module

This module owns the backend boundary for WhatsApp status, send-test and webhook-facing helpers.

## Responsibility

- expose WhatsApp diagnostics without leaking secrets
- validate and process the `send-test` action
- provide compatibility helpers for Meta webhook challenge, signature and payload parsing
- keep delivery-related config helpers at the WhatsApp boundary

## Boundaries

- `messaging-core` still owns conversation and message persistence
- `outbox` still owns retry and delivery orchestration
- this module must not expose tokens, secrets, QR codes or session material to the UI
- this phase does not touch the frontend
- Phase 9.4 closed the final parity review; the backend boundary stays compatible and the facade remains justified
