# Contact Center Legacy Migration Map

This document defines how the current legacy contact-center surface migrates into the official Central Premium / AI Concierge Core without creating parallel systems.

## 1. Anti-legacy premise

- No future gate may create a second central.
- No future gate may create a second chat layer.
- No future gate may create a second runtime orchestrator.
- No future gate may create a second outbox.
- No future gate may create a second CRM.
- No new contract may exist without a migration destination.
- No legacy behavior may remain without a retirement criterion.

## 2. Future execution rule

Every future Central Premium PR must declare, explicitly:

- legacy touched
- legacy preserved
- legacy replaced
- legacy pending
- retirement criterion
- whether a temporary mapper / adapter was introduced
- when that mapper must be removed

If a temporary mapper exists, it must be treated as a bridge only. It is not a destination.

## 3. Legacy -> official destination matrix

| Current component | Current responsibility | Inconsistency risk | Official destination | Gate previsto | Can coexist temporarily? | Retirement criterion | Notes |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `server/messaging/service.ts` | Legacy messaging orchestration, channel routing, reply dispatch, state fan-out | High: can become a second orchestrator if left ungoverned | `Conversation Orchestrator` + `shared/contactCenterTrace.ts` + messaging core adapters | Gate 7 | Yes, only as facade while instrumented | When orchestration decisions, handoff, trace, and ownership are fully delegated to the official orchestrator | Must not evolve into a parallel brain |
| `assistantBrain` | Intent/response heuristics and reply selection | High: duplicate reasoning path | `Conversation Orchestrator` + AI hybrid response policy | Gate 7 | Yes, as temporary helper only | When intent, ownership, and next action come from the shared trace model | No hidden AI branch allowed |
| `responseComposer` | Assembles customer replies | Medium: can duplicate tone and policy logic | `AI Hybrid Response Policy` + official response composer | Gate 7 | Yes | When responses are composed through governed policy and trace labels | Must not invent business facts |
| `replyGeneration` | Produces outbound text | High: can become a second response engine | `AI Hybrid Response Policy` + tool executor | Gate 7 | Yes | When reply generation is traceable and policy-guarded | Human tone, not technical raw output |
| `reservationConversation` | Reservation-specific conversation flow | High: can fork the reservation brain | `Conversation Orchestrator` + reservation protocol + decision trace | Gate 4/6/7 | Yes | When reservation intent, fields, and state come from shared contracts | Must keep unit/date/time validation aligned |
| `publicOrchestrator` / `publicAnalysis` | Public chat analysis and branching | High: parallel public reasoning layer | `Conversation Orchestrator` for public channels | Gate 7 | Yes | When public channel decisions emit the same trace and intents as the official core | If missing, document the exact replacement plan |
| handoff/status current | Current handoff state, ownership, and status transitions | High: status drift between tools | `Conversation Orchestrator` + `DecisionTrace` + service-case protocol | Gate 3/7 | Yes | When the official trace becomes the source of truth for state transitions | Do not create a second status vocabulary |
| messaging action outbox | Message delivery scheduling and retry | High: duplicate delivery semantics | `Notification & Reminder Policy` + official outbox | Gate 5 | Yes | When all delivery states are driven by the official notification contract | Outbox is transport, not chat logic |
| public site chat | Visitor-facing concierge entrypoint | High: could become a second mini-chat | `Channel Adapter` + `Conversation Orchestrator` + operator inbox | Gate 7/10 | Yes | When visitor state, trace, and follow-up are handled by the official core | Must stay a public transport channel only |
| WhatsApp outbound/dispatch | Sending customer messages, confirmations, reminders | High: duplicate dispatch and delivery status | `Channel Adapter` + official outbox + delivery policy | Gate 5 | Yes | When send/delivery/viewed statuses come from the official contract | No WhatsApp sent without status |
| Instagram inbound/outbound | Instagram message handling for SCS/Jundiai | High: instance collision and wrong-unit replies | `Channel Adapter` + official channel identity linkage | Gate 5/9 | Yes | When instanceKey/houseKey identity is resolved by the official core | SCS and Jundiai must remain distinct |
| telegramAssistant | Manager-facing assistant flow | High: could become a second executive chat | `Telegram Manager Experience` + manager action contract | Gate 8 | Yes | When Telegram actions and approvals are driven by official manager actions | Telegram is executive, not public chat |
| Telegram approvals | Approval/rejection/governance actions | Medium: policy bypass risk | `Telegram Manager Experience` + governed action executor | Gate 8 | Yes | When approvals are traceable and linked to manager action IDs | Must keep audit and approval trail |
| Telegram alerts | Operational alerts and escalation notices | Medium: alert drift and duplication | `Notification & Reminder Policy` + Telegram manager experience | Gate 5/8 | Yes | When alerts use the official notification kinds and delivery states | Alert text must remain operational and human-readable |
| Telegram public_message | Publishing to Telegram-managed audience | High: publish without governance | `Telegram Manager Experience` + approval gate | Gate 8 | Yes | When public messages require approval and trace | Never publish directly from raw AI output |
| settings operacionais de canal | Channel enablement, status, instance config | High: configuration drift and hidden flags | `Operational config` + channel adapters | Gate 2/7 | Yes | When all operational settings are read from the official contract | No duplicate config source of truth |
| customer/contact/channel identity linkage | Merge customer identity across channels | Very high: second CRM identity graph | `CRM / Customer 360` | Gate 9 | Yes | When identity resolution is centralized and traceable | Do not split contact identity across modules |
| coupons in AI context | Coupon explanation and recommendation | Medium: AI invents promotions | `CRM / Customer 360` + AI policy + support/governance | Gate 9 | Yes | When coupon eligibility is driven by official CRM data | AI cannot invent coupons |
| waitlist/reservation conversational draft | Drafting reservation or queue conversations | High: duplicate draft logic | `Conversation Orchestrator` + reservation protocol | Gate 4/6/7 | Yes | When draft state is owned by official flow state and trace | Do not create a second reservation draft machine |
| support AI/governance current | Support reasoning, safety, and governance | High: hidden policy branch | `AI Hybrid Response Policy` + decision trace | Gate 3/7 | Yes | When support decisions emit trace and policy labels | Governance must stay visible |
| operator inbox current | Current inbox and resolution workflow | High: second operational inbox | `Operator Inbox Resolution UX` + decision trace + CRM | Gate 10 | Yes | When the premium inbox owns the final operational view | The old inbox must not become a parallel center |

## 4. Sources of truth

The following documents must gradually become the source of truth for the new architecture:

- `shared/contactCenter.ts`
- `shared/contactCenterTrace.ts`
- `Docs/Architecture/CONTACT-CENTER-COVERAGE-MATRIX.md`
- `Docs/Architecture/CONVERSATION-ORCHESTRATOR.md`
- `Docs/Architecture/TELEGRAM-MANAGER-EXPERIENCE.md`
- `Docs/Architecture/OPERATOR-INBOX-RESOLUTION-UX.md`

Supporting references:

- `Docs/Architecture/CONTACT-CENTER-PREMIUM-README.md`
- `Docs/Architecture/CONTACT-CENTER-PREMIUM-MASTERPLAN.md`
- `Docs/Architecture/CONTACT-CENTER-IMPLEMENTATION-GATES.md`
- `Docs/Architecture/CONTACT-CENTER-ANTI-GAMBIARRA-RULES.md`

## 5. Migration strategy

### A. New contract

- Create shared types, helpers, and documents.
- Do not change runtime behavior.
- Do not change routes, UI, or delivery paths.

### B. Legacy instrumentation

- Keep the legacy flow running.
- Start emitting and consuming official trace, coverageId, status, and labels.
- Do not duplicate behavior.
- Temporary mappers are allowed only as bridges.

### B1. Observational adapters (Gate 4B-1)

- Create pure adapters that map legacy signals into `DecisionTrace`, `ServiceCaseDraft`, timeline events, `coverageIds`, and legacy component links.
- Do not wire these adapters into the runtime yet.
- The legacy flow remains the only live behavior path until parity proof exists.
- These adapters are for traceability and migration planning, not for a second center or second orchestrator.

### B2. Safe observational runtime wiring (Gate 4B-2)

- Wire the observational adapters into a single safe ingress point only.
- The off switch must default to OFF.
- Do not change customer-facing replies, status transitions, persistence, or delivery behavior.
- The runtime call is observational only and must not become a second central brain.
- Gate 4B-3 can only proceed after smoke proves the hook is neutral and controlled.

### B3. Observational smoke / regression (Gate 4B-3)

- Execute smoke-only validation against the existing runtime hook.
- Keep `enabled=false` as the default operational posture.
- Prove that `safeRunContactCenterObservation` does not affect reply, outgoing message, conversation state, persistence, or delivery.
- Exercise the public-channel path for `whatsapp`, `instagram`, and `site_chat` without changing runtime behavior.
- Do not promote the observational output into the main flow.
- If the smoke fails, fix only validation/docs unless the Guardião explicitly authorizes a runtime correction.

### C. Official replacement

- The official module takes over the responsibility.
- The legacy path becomes a thin facade or is removed.
- Tests and smokes must prove parity before retirement.

## 6. Explicit prohibitions

- Do not duplicate channel enums.
- Do not duplicate conversation states.
- Do not duplicate protocol definitions.
- Do not duplicate reminder logic.
- Do not duplicate AI versus human decisions.
- Do not duplicate viewed/read semantics.
- Do not duplicate dispatch/outbox behavior.
- Do not duplicate customer profile / CRM graphs.
- Do not create a premium feature without a coverage matrix ID.
- Do not introduce a new center, new chat, new orchestrator, new outbox, or new CRM.

## 7. Practical retirement rule

Any legacy component mapped here must carry one of these end states:

- replaced by the official module
- kept as a thin facade only
- removed after parity proof

If the component cannot be placed into one of those states, the PR is not ready.
