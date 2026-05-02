# AI Concierge Boundary Inventory

## Phase status

- Phase 12.1 is a docs-only / inventory decision.
- Phase 12.2 created the first functional boundary in `server/modules/ai/concierge/`.
- Phase 12.3 created the first functional prompt boundary in `server/modules/ai/prompts/`.
- Phase 12.4 created the first functional tool-policy boundary in `server/modules/ai/tool-policy/`.
- Phase 12.5 completed the final parity closure for Phase 12.
- No public behavior changed.
- Phase 12 is formally closed.

## Decision summary

- The public AI can suggest, compose and classify.
- Critical actions require explicit confirmation, approved policy or human handoff.
- Deterministic fallback must remain active when `OPENAI_API_KEY` is absent.
- Prompts, settings and credentials must stay out of UI, logs, docs and client payloads.
- `server/messaging/service.ts` and the current helper modules remain compatibility facades for the public flow.
- The first functional concierge boundary now lives in `server/modules/ai/concierge/`, where pure policy, guardrail and deterministic fallback helpers are centralized.
- `server/messaging/replyGeneration.ts` now delegates the fallback-mode decision to the new concierge boundary helper.
- `server/modules/ai/prompts/` now owns the pure public-reply prompt composition boundary while `server/messaging/replyGeneration.ts` remains the compatibility facade.
- `server/modules/ai/tool-policy/` now owns the pure action/tool classification boundary while the concierge and prompt facades remain compatibility-safe.
- Phase 12.5 on `codex/ai-final-parity-closure` closed Phase 12 formally while keeping the remaining AI backlog limited to future-only candidates.

## Current public AI surface

### Orchestration and reply flow

- `server/messaging/service.ts`
- `server/messaging/assistantBrain.ts`
- `server/messaging/assistantKnowledge.ts`
- `server/messaging/replyGeneration.ts`
- `server/messaging/publicResponseTools.ts`
- `server/messaging/publicReplyRouting.ts`
- `server/messaging/publicConversationOrchestrator.ts`
- `server/messaging/conversationPolicy.ts`
- `server/messaging/conversationState.ts`
- `server/messaging/fallbackReplies.ts`
- `server/messaging/chatContract.ts`
- `server/messaging/conversationAudit.ts`
- `server/messaging/reservationConversation.ts`
- `server/messaging/reservationNormalization.ts`
- `server/messaging/responseComposer.ts`

### Module and guardrail dependencies

- `server/modules/messaging/*`
- `server/modules/messaging/handoff/*`
- `server/modules/channels/telegram-manager/approvals/*`
- `server/modules/channels/telegram-manager/alerts/*`
- `server/modules/channels/telegram-manager/assistant/*`
- `server/modules/channels/telegram-manager/reports/*`
- `server/modules/channels/telegram-manager/webhook/*`
- `server/modules/ai/README.md`
- `server/modules/ai/concierge/*`
- `server/modules/ai/prompts/*`
- `server/modules/ai/tool-policy/*`
- `server/shared/aiGovernance.test.ts` exists, but there is no production `server/shared/aiGovernance.ts` boundary yet.

### Existing test surface

- `server/messaging/assistantKnowledge.test.ts`
- `server/messaging/replyGeneration.test.ts`
- `server/messaging/publicResponseTools.test.ts`
- `server/messaging/publicReplyRouting.test.ts`
- `server/messaging/conversationPolicy.test.ts`
- `server/messaging/conversationState.test.ts`
- `server/messaging/fallbackReplies.test.ts`
- `server/messaging/reservationConversation.test.ts`
- `server/messaging/responseComposer.test.ts`
- `server/messaging/conversationAudit.test.ts`
- `server/messaging/channelContracts.test.ts`
- `server/messaging/chatContract.test.ts`
- `server/messaging/meta.test.ts`
- `server/modules/messaging/handoff/service.test.ts`
- `server/modules/channels/telegram-manager/approvals/service.test.ts`
- `server/modules/channels/telegram-manager/alerts/service.test.ts`
- `server/modules/channels/telegram-manager/assistant/service.test.ts`
- `server/modules/channels/telegram-manager/webhook/service.test.ts`
- `server/modules/messaging/public-chat/service.test.ts`
- `server/modules/messaging/replies/service.test.ts`
- `server/modules/ai/concierge/concierge.test.ts`
- `server/modules/ai/tool-policy/toolPolicy.test.ts`

## Future backlog candidates

- `server/modules/ai/safety/`
- `server/modules/ai/audit/`
- `server/modules/ai/reply-composer/`

## What stays out of the first functional slice

- no writes to reservation, support or handoff tables
- no outbox changes
- no prompt or configuration secret changes
- no frontend, schema, migration, deploy or VPS
- no direct execution of critical actions by AI
- no bypass of Telegram approvals or human handoff

## Criteria for a future functional slice

- The AI still only suggests, composes or classifies until a policy allows more.
- Critical actions still require explicit confirmation, approved policy or human handoff.
- Deterministic fallback still works without `OPENAI_API_KEY`.
- Prompt and secret material still stay hidden from UI, logs and client payloads.
- `server/messaging/service.ts` and the helper modules still work as compatibility facades.
- `server/modules/ai/concierge/` stays the first functional boundary and remains pure, testable and compatibility-safe.
- `server/modules/ai/prompts/` stays the pure prompt composition boundary and remains compatibility-safe.
- `server/modules/ai/tool-policy/` stays the pure tool-policy boundary and remains compatibility-safe.
- Phase 12 is formally closed; any future AI slice starts only from backlog candidates and still requires a new Guardiao gate.
