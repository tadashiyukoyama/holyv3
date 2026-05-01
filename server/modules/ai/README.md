# AI Concierge

This module hosts the functional boundaries for the public AI concierge.

## Responsibility

- pure intent and action governance helpers
- confirmation and human-handoff decisions
- deterministic fallback mode selection
- guardrail catalog for the public AI surface

## Current integration points

- `server/modules/ai/prompts/` owns the pure prompt composition boundary for the public reply flow
- `server/modules/ai/tool-policy/` owns the pure tool/action classification boundary for the public AI flow
- `server/messaging/replyGeneration.ts` uses the deterministic fallback helper
- `server/messaging/service.ts` keeps the orchestration facade
- `server/messaging/assistantBrain.ts`, `assistantKnowledge.ts`, `publicResponseTools.ts` and `publicReplyRouting.ts` remain compatibility facades for the existing public flow

## Out of scope

- prompts or settings changes
- external model orchestration boundaries beyond the compatibility facade
- frontend, schema, migration, deploy or VPS
- outbox, WhatsApp, Instagram, Telegram runtime and support runtime changes
- real tool execution or writes of any kind

## Safety

- no critical action is executed automatically by this boundary
- fallback remains deterministic when OpenAI is unavailable
- prompts, tokens, secrets and credentials stay out of UI, logs, docs and payloads
