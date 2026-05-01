# AI Prompts

This boundary owns the pure composition of prompt text for the public AI concierge.

## Responsibility

- build stable prompt sections without changing public behavior
- keep prompt wording, order and guardrails compatible with the current reply flow
- remain pure and testable

## Current integration points

- `server/messaging/replyGeneration.ts` delegates prompt assembly to this boundary
- `server/modules/ai/concierge/` keeps the policy and deterministic fallback boundary

## Out of scope

- prompt tuning by "better wording"
- settings changes, secrets or credential exposure
- frontend, schema, migration, deploy or VPS
- outbox, WhatsApp, Instagram, Telegram runtime and support runtime

## Safety

- no prompt or secret material should appear in UI, logs, docs or client payloads
- this boundary must remain compatible with the existing public reply contract
