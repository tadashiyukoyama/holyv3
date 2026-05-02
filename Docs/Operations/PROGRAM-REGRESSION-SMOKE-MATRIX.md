# Program Regression Smoke Matrix

## Phase 14.2 - Program regression smoke matrix

Docs-only / evidence verification. This matrix classifies the current program surfaces by regression risk and by the validation method that is actually required to answer: "already runs?", "changed behavior?" and "can approve?".

CI, build and unit tests are necessary but they do not prove production behavior by themselves. This matrix keeps deploy/manual smoke separate and does not execute any deployment, migration or real database access.

Phase 14.3 documents the migration scope plan for the first database candidate in [DATABASE-MIGRATION-SCOPE-PLAN.md](DATABASE-MIGRATION-SCOPE-PLAN.md), Phase 14.4 adds the read-only orphan-anchor audit helper in `server/modules/database-integrity/`, Phase 14.5 adds the read-only audit runner in the same module, and Phase 14.6 adds the operational authorization package in [../Operations/DATABASE-READONLY-AUDIT-AUTHORIZATION.md](../Operations/DATABASE-READONLY-AUDIT-AUTHORIZATION.md); none of them changes any runtime smoke classification or opens deploy work in this slice.

## Decision legend

- `automated-covered`: already protected by deterministic tests or proof docs in the repository.
- `manual-smoke-needed`: tests exist, but a browser/API/operator smoke is still needed before approval.
- `post-deploy-needed`: the surface needs a live smoke after a controlled deploy or external-provider validation.
- `blocked`: the slice must not be executed in this phase or needs a separate explicit gate first.

## Matrix

| Flow | Current class | Automated coverage today | Manual smoke needed | Post-deploy validation needed | Risk | Why / acceptance criterion |
| --- | --- | --- | --- | --- | --- | --- |
| Login / Auth / RBAC | `manual-smoke-needed` | `server/auth/permissions.test.ts` | Yes: real browser/login smoke for the auth entry flow and session persistence | After any auth or login UI change | medium | Permission gates are covered, but the full login/browser path still needs a real smoke before approval. |
| Settings / Configurações | `automated-covered` | `server/routes/settings.test.ts`, `server/shared/settingsSecrets.test.ts` | Optional UI smoke only if cards or redaction paths change | No | medium | Settings load/save/redaction still work and no secret can leak through payloads or UI. |
| Mesas | `manual-smoke-needed` | `server/routes/tables.test.ts`, `server/routes/tables.atomicity.test.ts` | Yes: browser smoke for map, drag/drop, merge, split and vacate | After any future UI or layout release | medium | Layout, capacity and occupancy must still match the floor map and visual interactions. |
| Reservas | `manual-smoke-needed` | `server/routes/reservations.test.ts`, `server/reservations/service.test.ts`, `server/routes/reservations.returnToQueue.test.ts`, `server/messaging/reservationReminders.test.ts` | Yes: browser/API smoke for create, edit, check-in, cancel and return-to-queue | After any live booking release | medium | Reservation lifecycle, room scoping and reminders must preserve the same business behavior. |
| Fila / Waitlist | `manual-smoke-needed` | `server/routes/waitlist.test.ts`, `server/modules/waitlist/*` tests | Yes: operator/browser smoke for queue, contacted, seated and cancelled states | After any queue release | medium | Queue state transitions and reservation handoff must stay consistent. |
| Assign | `automated-covered` | `server/routes/assign.test.ts`, `server/modules/assign/transaction.test.ts` | Optional operator smoke if seating rules change | No | medium | Transaction boundaries and rollback consistency remain intact. |
| WhatsApp | `post-deploy-needed` | `server/routes/whatsapp.test.ts`, `server/routes/messaging-webhooks.test.ts`, `server/messaging/outbound.test.ts`, `server/modules/channels/whatsapp/*` tests | Live channel smoke after deploy | Yes, live webhook and delivery ack | high | Cloud API, webhook signature and delivery ack are external; live validation is required. |
| Instagram | `post-deploy-needed` | `server/modules/channels/instagram/*` tests, `server/routes/messaging-webhooks.test.ts` | Live Meta smoke after deploy | Yes, with valid external credentials | high | External credentials and webhook behavior cannot be considered production-valid from CI alone. |
| Telegram / webhooks | `post-deploy-needed` | `server/modules/channels/telegram-manager/*` tests, `server/messaging/telegramExecutiveFlow.test.ts` | Live manager/webhook smoke after deploy | Yes, with the real Telegram manager flow | high | Approval, alert and webhook paths need live confirmation against the external channel. |
| IA publica | `post-deploy-needed` | `server/messaging/assistantKnowledge.test.ts`, `server/messaging/replyGeneration.test.ts`, `server/messaging/publicResponseTools.test.ts`, `server/messaging/publicReplyRouting.test.ts`, `server/messaging/conversationPolicy.test.ts`, `server/messaging/conversationState.test.ts`, `server/modules/ai/*` tests | Live public-chat smoke after deploy | Yes, to confirm fallback, handoff and response parity | high | Deterministic fallback and guarded AI behavior must be seen in the live reply path before approval. |
| Outbox | `automated-covered` | `server/modules/outbox/*` tests, `server/messaging/actionOutbox.test.ts`, `server/messaging/outbound.test.ts` | Optional retry smoke if provider behavior changes | No unless provider integration changes | medium | Enqueue, processor, retry and dedupe remain stable and do not duplicate or lose payloads. |
| Suporte interno | `manual-smoke-needed` | `server/routes/support.test.ts`, `server/modules/support/*` tests, `server/shared/aiGovernance.test.ts` | Yes: operator smoke for tools, history, scan, chat, approvals and redaction | After any operator or approval flow change | medium | Audit, history, redaction and approval gating need a human-operated smoke before approval. |
| Banco / integridade | `automated-covered` | `server/db/migrate.test.ts`, `server/db/migrationJournal.test.ts`, [DATABASE-BASELINE-PROOF.md](DATABASE-BASELINE-PROOF.md) | No runtime smoke in this slice | No | high | The proof doc and migration journal show the tracked baseline; no schema drift is allowed. |
| Site público | `post-deploy-needed` | Public route and snapshot coverage in the repo plus existing smoke references | Live public smoke after deploy | Yes, to confirm public content and URLs | high | Public pages and snapshots must be seen live to confirm no hidden/private content regression. |
| App interno | `manual-smoke-needed` | Browser/page-level coverage referenced by the repository | Yes: browser smoke for dashboard, messaging, tables and settings flows | After any shell/layout change | medium | The internal app must remain navigable and useful for operators. |
| Deploy / VPS | `blocked` | No runtime smoke in this slice | No | Only after a separate ops gate | high | This phase explicitly forbids deploy and VPS work; the matrix only records the future validation that will be required later. |

## Decision rules

### Sem regressao detectada

- All `automated-covered` rows are green in CI, and
- all `manual-smoke-needed` rows have a completed smoke on the candidate build, and
- no `blocked` row has been opened as work in this slice.

### Apto para homologacao

- `automated-covered` rows are green,
- `manual-smoke-needed` rows passed their required smoke,
- every `post-deploy-needed` row has an explicit live-validation plan, and
- the branch contains no unresolved high-risk regression note.

### Apto para venda

- all `automated-covered` and `manual-smoke-needed` rows are already verified,
- all `post-deploy-needed` rows passed a controlled live smoke in a gated deployment window,
- deploy/VPS validation was approved through the separate ops gate, and
- the production rollback/monitoring path is available if anything deviates.

## Guardrail

CI, build and automated tests are not the same as production validation. Deploy remains manual/gated and is not executed in this slice.
