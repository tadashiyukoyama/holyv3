# Memory

## Objective
Keep the Holy Water Jundiai app organized in this hub, with the official code in `Source` and docs/memory separated from the app.

## Operational source of truth
- Current infrastructure, domains, deploy flow, and release status must be read from `Docs/Operations/`.
- Historical notes below may mention old domains such as `meugerenciador.pro` as the public site or old menu-link policies such as `/cardapio-jundiai`.
- Those historical notes are archival only and must not override the current operational state.

## Current focus
The new active objective for the public chats is `Holywater-Profissionalizacao-Chats-Enterprise-2026-04-23`: professionalize WhatsApp, site chat and Instagram with quality above speed, using channel adapters, safe webhook intake, inbound queue, IA-first orchestrator, isolated conversation state, real domain tools, premium response composer, reliable outbox, real-time central UI and regression transcripts. This plan supersedes any previous "completed" interpretation for chat enterprise readiness because the live WhatsApp incident on 2026-04-23 proved that duplicate webhook handling, state hygiene and operational observability still need hardening.
On 2026-05-03 the route-level RBAC audit was closed in LAB V2: PR #66 blocked viewer access to `GET /api/messaging/conversations` while keeping admin, manager, support and attendant allowed, the LAB was updated to `2c61c45dc43a0f4a27f2e5d07a4729e4a93059c3`, and the final smoke validated the `200/403/401` matrix with Klaus untouched.
On 2026-05-01 the controlled architecture flow opened Phase 12.1 on `codex/ai-concierge-inventory-governance` as a docs-only inventory decision for the public AI concierge, mapping the current reply orchestration, deterministic fallback, policy and handoff guardrails without creating a new runtime boundary yet. On 2026-05-01 the same flow completed Phase 12.2 on `refactor/ai-concierge-core-boundary`, creating the first functional boundary in `server/modules/ai/concierge/` with pure governance helpers and deterministic fallback wiring while `server/messaging/service.ts` and the current helper modules remain compatibility facades. On 2026-05-01 the same flow completed Phase 12.3 on `refactor/ai-prompts-boundary`, creating the pure prompt composition boundary in `server/modules/ai/prompts/` while `server/messaging/replyGeneration.ts` remains a compatibility facade. On 2026-05-01 the same flow completed Phase 12.4 on `refactor/ai-tool-policy-boundary`, creating the pure tool-policy boundary in `server/modules/ai/tool-policy/` while `server/modules/ai/concierge/` and `server/modules/ai/prompts/` remain compatibility facades. On 2026-05-01 the controlled architecture flow started Phase 13.1 on `refactor/support-agent-governance` as a docs-only inventory decision for the governed internal support surface, mapping `db_scan` as read-only, `run_checklist` as safe, `fix_inconsistencies` as approval mandatory, and preserving history, audit and approvals while leaving Phase 13.2 blocked.
On 2026-05-02 the same flow completed Phase 13.2 on `refactor/support-tools-history-scan-boundary`, creating the first functional support boundary in `server/modules/support/` for tools/history/scan while `server/routes/support.ts` remains the compatibility facade. On 2026-05-02 the same flow completed Phase 13.3 on `refactor/support-chat-audit-boundary`, extracting support chat, redaction and audit logging into `server/modules/support/` while `server/routes/support.ts` remains the compatibility facade for `fix_inconsistencies` and future slices. On 2026-05-02 the same flow completed Phase 13.4 on `refactor/support-approvals-fix-boundary`, extracting the approval gate and the existing `fix_inconsistencies` flow into `server/modules/support/` while `server/routes/support.ts` remains the compatibility facade for the approval-gated mutation and the sync-only repair limit. On 2026-05-02 the same flow completed Phase 13.5 on `codex/support-final-parity-closure`, formally closing Phase 13 while keeping `server/modules/support/` as the governed support boundary, `server/routes/support.ts` as the facade and `fix_inconsistencies` approval-gated and sync-only. On 2026-05-02 Phase 14.1 opened on `hardening/database-integrity-inventory` as a docs-only inventory decision for the database and migration baseline, mapping schema, migrations, protected tables, relations, indexes, constraints and fake-seed assumptions without touching the real database or changing schema. On 2026-05-02 the same flow started Phase 14.2 on `hardening/database-baseline-proof` as docs-only evidence verification against the versioned schema and migration files; Phase 14.3 now continues as the docs-only migration design gate on `hardening/database-migration-scope-plan`, naming `table_groups.anchorTableId` as the first recommended migration candidate and documenting rollback, backfill and validation without creating or running any migration; Phase 14.4 now covers the read-only orphan-anchor audit on `hardening/database-orphan-anchor-audit`, proving whether `table_groups.anchorTableId` has orphan anchors before any real migration is written.
On 2026-04-23 the same official plan was expanded to include the executive Telegram track and the premium operational-alert track. The approved additions are now part of the formal scope: executive inbox, approval mode, persistent draft per task, executive audit, safe undo, mandatory preview, operator mode, executive shortcuts, intelligent alerts, real operational memory, and a full rewrite of alerts/confirmations so the manager sees clear, premium, non-technical notices instead of poor or confusing system wording.
On 2026-04-30 the controlled architecture flow entered Phase 4 on `refactor/telegram-manager-decomposition`; the first safe slice extracted pure formatting helpers into `server/modules/channels/telegram-manager/formatting/`.
On 2026-04-30 the same flow completed the alerts slice: Telegram alert relay, inbox reports and executive alert summaries were moved into `server/modules/channels/telegram-manager/alerts/`, with manager notification text now shared from the same boundary.
On 2026-04-30 the same flow completed Phase 4.3: approval, confirmation and clarification helpers were moved into `server/modules/channels/telegram-manager/approvals/`, while `server/messaging/telegramAssistant.ts` kept only the remaining assistant, media, reports and webhook residue.
On 2026-04-30 the same flow completed Phase 4.4: Telegram manager task, document and contact records were moved into `server/modules/channels/telegram-manager/tasks/`, `server/modules/channels/telegram-manager/documents/` and `server/modules/channels/telegram-manager/contacts/`, while `server/messaging/managerRecords.ts` stayed as the compatibility facade.
On 2026-04-30 the same flow completed Phase 4.5: Telegram assistant, media, reports and webhook boundaries were moved into `server/modules/channels/telegram-manager/assistant/`, `server/modules/channels/telegram-manager/media/`, `server/modules/channels/telegram-manager/reports/` and `server/modules/channels/telegram-manager/webhook/`, leaving `server/messaging/telegramAssistant.ts` as a justified compatibility facade with residues only.
On 2026-04-30 the architecture flow started Phase 5.1 on `refactor/tables-module`, moving the backend tables core/routes/schemas/service/repository into `server/modules/tables/` while `server/routes/tables.ts` became a compatibility facade and `client/src/pages/Mesas.tsx` stayed intact for the next slice.
On 2026-04-30 the same flow continued into Phase 5.2, extracting occupancy and movement into `server/modules/tables/occupancy.ts` and `server/modules/tables/movement.ts` while `server/modules/tables/service.ts` delegated those routes and the page shell stayed intact.
On 2026-04-30 the same flow continued into Phase 5.3, extracting merge, split and vacate into `server/modules/tables/merge.ts`, `server/modules/tables/split.ts` and `server/modules/tables/vacate.ts` while `server/modules/tables/service.ts` delegated those routes and the page shell stayed intact.
On 2026-04-30 the same flow completed Phase 5.4, extracting the frontend tables shell into `client/src/features/tables/` while `client/src/pages/Mesas.tsx` became a compatibility wrapper and the map/status/drag-drop behavior stayed intact.
On 2026-04-30 the same flow completed Phase 5.5, closing the tables phase by keeping assignable items, daily reservations and the final page composition inside `client/src/features/tables/` while `client/src/pages/Mesas.tsx` remained only a compatibility wrapper.
On 2026-04-30 the controlled architecture flow started Phase 6.1 on `refactor/reservations-module`, moving backend reservations core/routes/schemas/service/repository into `server/modules/reservations/` while `server/routes/reservations.ts` and `server/reservations/service.ts` now act as compatibility facades and the rules/capacity/check-in/return-to-queue/cancel slices remain for later phases. The same branch then started Phase 6.2 with `server/modules/reservations/rules.ts` and `server/modules/reservations/capacity.ts` taking the rule and capacity boundaries while the legacy rules facade stayed in place for compatibility. The branch then started Phase 6.3 with `server/modules/reservations/checkIn.ts`, `server/modules/reservations/cancel.ts` and `server/modules/reservations/returnToQueue.ts` carrying the check-in, cancel and return-to-queue flows while `server/modules/reservations/routes.ts` stayed as HTTP orchestration.
On 2026-04-30 the same branch then continued into Phase 6.4 with `server/modules/reservations/alerts.ts`, `server/modules/reservations/reminders.ts` and `server/modules/reservations/concurrency.ts` carrying reservation alerts, reminder orchestration and day-lock concurrency while the legacy facades kept compatibility.
On 2026-04-30 the same branch completed Phase 6.5 with `client/src/features/reservations/ReservationsPage.tsx`, `client/src/features/reservations/ReservationForm.tsx`, `client/src/features/reservations/ReservationList.tsx`, `client/src/features/reservations/ReservationMetrics.tsx` and `client/src/features/reservations/ReservationStatusBadge.tsx` carrying the frontend reservations shell while `client/src/pages/Reservas.tsx` remained a compatibility wrapper.
On 2026-04-30 the same branch completed Phase 6.6 by documenting the final facade closure for reservations, keeping `server/routes/reservations.ts`, `server/reservations/service.ts`, `server/reservations/rules.ts` and `client/src/pages/Reservas.tsx` as compatibility facades while the modular boundaries were declared complete.
- On 2026-04-30 the controlled architecture flow started Phase 7.1 on `refactor/waitlist-assign-module`, moving the waitlist backend core into `server/modules/waitlist/` while `server/routes/waitlist.ts` and `server/waitlist/service.ts` now act as compatibility facades and assign remains for the next slice.
- On 2026-04-30 the same branch completed Phase 7.2 with `server/modules/assign/` carrying the transactional assign orchestration while `server/routes/assign.ts` remained a compatibility facade and the reservation-day lock stayed as the atomicity boundary.
- On 2026-04-30 the same branch completed Phase 7.3 with `client/src/features/waitlist/` carrying the frontend waitlist shell while `client/src/pages/Fila.tsx` remained a compatibility wrapper.
- On 2026-04-30 the same branch completed Phase 7.4 with rollback and consistency guards in `server/modules/assign/service.ts`, a direct transaction proof in `server/modules/assign/transaction.test.ts`, and the final compatibility facades for `server/routes/waitlist.ts`, `server/routes/assign.ts`, `server/waitlist/service.ts` and `client/src/pages/Fila.tsx` kept explicit.
- On 2026-04-30 PR #25 was merged and Phase 7 was formally closed; before Phase 8 the controlled architecture flow now requires `Docs/Architecture/FUNCTIONAL-FLOW-PARITY-MATRIX.md`, and Phase 8 stays blocked until Architect/Guardiao approval.
- On 2026-04-30 the master inventory final was completed with dedicated annexes for API routes, RBAC actions, data fields, state machines, alerts, acceptance criteria, file/test traceability, public site inventory and production risks; these docs close the pre-gate but do not start Phase 8.
- On 2026-04-30 the annex legend was standardized across architecture and inventory docs to use a file-based A-J mapping, with `Docs/Architecture/CLASSIFICATION.md` added as the canonical I annex.
- On 2026-05-01 the controlled architecture flow started Phase 8.1 on `refactor/settings-backend-boundary`, creating the backend settings boundary and secret redaction baseline in `server/modules/settings/` while keeping `server/routes/settings.ts` and `server/messaging/settings.ts` as compatibility facades and leaving `Configuracoes.tsx` untouched.
- On 2026-05-01 the same flow completed Phase 8.2 on `refactor/settings-frontend-shell`, moving the settings shell into `client/src/features/settings/SettingsPage.tsx` while `client/src/pages/Configuracoes.tsx` became a compatibility wrapper and the backend settings boundary remained unchanged.
- On 2026-05-01 the same flow entered Phase 8.3 on `refactor/settings-cards-decomposition`, splitting the settings shell into the internal cards in `client/src/features/settings/` while `client/src/features/settings/SettingsPage.tsx` stayed as the composition shell and `client/src/pages/Configuracoes.tsx` stayed as the wrapper facade. On 2026-05-01 the same flow closed Phase 8.4 on `refactor/settings-final-parity-closure`, confirming the final parity closure for settings with `client/src/pages/Configuracoes.tsx` still a thin wrapper, `client/src/features/settings/SettingsPage.tsx` still the composition shell, the internal cards separated and exported, the backend untouched, and Phase 8 now closed.
- On 2026-05-01 the controlled architecture flow started Phase 9.1 on `refactor/channel-whatsapp-backend-boundary`, extracting the initial backend WhatsApp boundary into `server/modules/channels/whatsapp/` while `server/routes/whatsapp.ts` remains a compatibility facade and the shared webhook/outbound helpers stay compatible.
- On 2026-05-01 the same flow started Phase 9.2 on `refactor/whatsapp-frontend-shell`, extracting the WhatsApp frontend shell into `client/src/features/channels/whatsapp/` while `client/src/pages/WhatsApp.tsx` remains a compatibility wrapper and the backend boundary stays untouched.
- On 2026-05-01 the same flow started Phase 9.3 on `refactor/whatsapp-frontend-cards`, splitting the remaining WhatsApp inner blocks into `WhatsAppLayout.tsx`, `WhatsAppMetricTile.tsx`, `WhatsAppConversationItem.tsx`, `WhatsAppOperationalPill.tsx` and `WhatsAppManagerItem.tsx` while `client/src/pages/WhatsApp.tsx` remains a compatibility wrapper and the backend boundary stays untouched.
- On 2026-05-01 the same flow completed Phase 9.4 on `refactor/whatsapp-final-parity-closure`, confirming the final parity closure for WhatsApp with `server/routes/whatsapp.ts` still a compatibility facade, `server/modules/channels/whatsapp/` still the backend boundary, `client/src/pages/WhatsApp.tsx` still a thin wrapper, `WhatsAppPage.tsx` still the composition shell, and the inner cards/helpers separated without changing contracts or exposing secrets.
- On 2026-05-01 the controlled architecture flow started Phase 10.1 on `refactor/channel-instagram-backend-boundary`, extracting the official SCS/Jundiai multi-instance baseline into `server/modules/channels/instagram/instances.ts` while `server/messaging/instagramInstances.ts` remains a compatibility facade and `server/routes/messaging-webhooks.ts` keeps the webhook orchestration compatible; the legacy Instagram record stays only as a temporary compatibility fallback, not as a third official instance.
- On 2026-05-01 the same flow completed Phase 10.2 on `refactor/channel-instagram-webhook-boundary`, extracting webhook and inbound normalization into `server/modules/channels/instagram/webhook.ts` while `server/routes/messaging-webhooks.ts` stayed as the compatibility/orchestration facade.
- On 2026-05-01 the same flow completed Phase 10.3 on `refactor/channel-instagram-diagnostics-settings`, extracting diagnostics and settings helpers into `server/modules/channels/instagram/diagnostics.ts` and `server/modules/channels/instagram/settings.ts` while the compatibility facades stayed explicit and the legacy Instagram record stayed only as a temporary compatibility fallback.
- On 2026-05-01 the same flow completed Phase 10.4 on `refactor/instagram-final-parity-closure`, closing Instagram with Instagram SCS and Instagram Jundiai as the only official final instances while Instagram legado stays only as a temporary compatibility fallback / historical alias that must not be expanded.
- On 2026-05-01 the controlled architecture flow added Phase 11.1 on `refactor/outbox-boundary-inventory`, mapping the current outbox, retry, dedupe and delivery-status boundaries and proposing the next slices `11.2` enqueue/boundary, `11.3` processor/retry/dedupe, `11.4` deliveryStatus/deadLetter and `11.5` final parity closure without changing behavior; the functional Fase 11 remained blocked until the final closure was completed.
- On 2026-05-01 the same flow started Phase 11.2 on `refactor/outbox-enqueue-boundary`, extracting the enqueue draft helper into `server/modules/outbox/enqueue.ts` while `server/messaging/actionOutbox.ts` remains the compatibility facade and processor/retry/dead-letter stay untouched.
On 2026-05-01 the same flow started Phase 11.3 on `refactor/outbox-processor-retry-dedupe`, extracting processor, retry and dedupe into `server/modules/outbox/` while `server/messaging/actionOutbox.ts` remains the compatibility facade, the enqueue boundary from Phase 11.2 stays intact, delivery adapters stay untouched, and Phase 11.4/Phase 12 are not started.
On 2026-05-01 the same flow recorded Phase 11.4 as a docs-only boundary decision: deadLetter remains covered in `server/modules/outbox/retry.ts`, deliveryStatus is not a real outbox boundary today, and future `deliveryStatus.ts` or `deadLetter.ts` helpers only make sense if a separable boundary emerges.
On 2026-05-01 the same flow completed Phase 11.5 on `refactor/outbox-final-parity-closure`, formally closing Phase 11 and confirming that enqueue, processor, retry and dedupe are the outbox boundaries while deadLetter stays in `retry.ts` and deliveryStatus remains outside the boundary unless a future separable boundary emerges.
On 2026-05-01 the `deploy_vps.yml` workflow was converted to manual/gated execution only, so a merge to `main` does not trigger an automatic VPS deploy.
The same plan now includes a handoff section for future sessions: operational goal, current starting point, continuation order, key files, validation commands and rules for updating the checklist. Any next agent should start from Fase 1 - Auditoria tecnica e mapa de risco, confirm `git status --short`, then mark only proven checklist items before implementing.
Fase 1 of `Holywater-Profissionalizacao-Chats-Enterprise-2026-04-23` is complete and saved in `Docs/Plans/Holywater-Profissionalizacao-Chats-Enterprise-2026-04-23-audit.md`. The audit confirmed that webhooks still process public messages directly, inbound has idempotency but not a dedicated queue, manager action outbox exists but public response outbox is not complete, and conversation state is still generic enough to allow stale context risk. Next implementation focus: formalize channel message contracts and isolate/clean public conversation state.
First implementation slice after the audit is complete locally: `server/messaging/channelContracts.ts` now defines normalized inbound/outbound contracts and channel capabilities, `ingestPublicMessage` uses the normalized inbound contract, outbound quick replies are constrained by channel capabilities, and closing a conversation clears volatile runtime metadata plus reservation/service/career drafts. Focused tests passed for channel contracts, conversation state, service and outbound.
Fase 2 is complete locally: Meta parsers now return the normalized inbound contract shape, inbound messages carry normalized attachments, channel capabilities constrain WhatsApp quick replies, and focused tests plus `tsc --noEmit` passed.
Fase 3 has started locally: Meta webhooks now enqueue normalized public inbound messages into the existing `messaging_action_outbox` with action type `public_inbound_message`, using provider/channel/message id as dedupe key. A worker drains the queue through `ingestPublicMessage`, retrying through the existing action outbox mechanism, and startup drains pending public inbound items after messaging channel sync.
Fase 4 has started locally: `conversationState` now supports per-intent state tracking, and public reply finalization no longer carries reservation step/date/time into non-reservation replies such as menu, hours, location or events. Closing the conversation still clears volatile metadata and drafts.
Fase 4 is now functionally covered locally: public replies update per-intent state for reservation, menu, hours, location, events, human handoff, service/general and jobs; career applications are tracked under `jobs`; non-reservation replies clear stale reservation step/date/time from dialog state.
Fase 5 audit hardening is complete locally: conversation decision audit now carries `fallbackTriggered` and `fallbackReason`, so deterministic analysis or seed replies are explicitly marked as technical fallback instead of being invisible normal behavior.
The current active work is the enterprise rebuild of the central attendance for site chat, WhatsApp and Instagram. The approved target is to move to one central orchestrator with thin channel adapters, premium AI-first replies, contextual and consultative tone, real-time central notifications, and outbox-based write actions. Telegram stays out of scope for this rebuild for now.
The new active plan is `Holywater-Central-Atendimento-Rebuild-Enterprise`, and the working rules require continuous flow, no improvisation, no minimum-only delivery, no midstream architecture drift, and escalation to WhatsApp or Telegram whenever the implementation needs a user decision or extra information.
The first implementation checkpoint for this rebuild is complete locally: public replies, channel voice guidance, and the AI rewrite prompt were adjusted to sound more consultative and premium, and the targeted messaging tests plus`npm run build` passed.
The fallback audit for the rebuild is now registered in `Docs/Plans/Holywater-Central-Atendimento-Rebuild-Enterprise-audit.md`, and the next step is to reduce and isolate the remaining deterministic surfaces without re-opening the tone pass.
The central operational UI for the rebuild now has auto-scroll for the active conversation, a tone for new inbound messages, and polling as a safety net; the change is validated locally and still needs VPS smoke after deploy.
The same central UI patch is now on the VPS after the deploy script fix, and the app/site services came back active with a green health check.
Fallback help and clarification strings were centralized in `server/messaging/fallbackReplies.ts` to reduce drift and keep one source of truth for the remaining safety fallback.
The conversation audit now records the planner contract fields `missingFields`,`needsClarification`, `confirmationRequired`, `responseSummary`, and `executionSummary`.
The public conversation policy now carries `confirmationRequired` explicitly and is covered by tests.
The confirmation rule for mutable actions is now centralized in `server/messaging/conversationPolicy.ts` and reused by the analyzer.
The active plan `Holywater-Central-Atendimento-IA-Principal-Humana` is complete and validated locally and on the VPS. The public reply now uses the AI as the primary voice for valid flows, with deterministic replies kept as technical fallback only. Reservation opening, house selection, context correction and the human handoff paths were refined so the chat behaves like a premium reception instead of a robot.
The enterprise architecture refactor `Holywater-Central-Atendimento-Arquitetura-Enterprise` is complete and validated on the VPS. It separated conversation state, normalization, policy, response composition, domain services, observability, and enterprise handoff while keeping the existing routes.
The public site professionalization plan `Holywater-Site-Profissionalizacao-SEO-Infra-Sociais` is complete for `holywaterbeer.com`.
Search Console indexing was intentionally deferred by user request, the decision is recorded, and no further work remains unless the user reactivates that stage.
Email DNS stays out of scope; do not touch `MX`, `TXT`, `DKIM`, `DMARC`, `mail`, `smtp`, `imap`, `pop`, or `webmail` while working the site.
The current audit thread is read-only: inspect the real app, point out inconsistencies one by one, and do not change code or config until the user explicitly approves each fix.
The public-flow remediation plan `Holywater-Remediacao-Fluxos-Publicos-Handoff-Dedupe-Suporte-Legado` is now implemented and validated in the workspace. It covers WhatsApp, Instagram, and site chat in the same public-flow design, and now also covers the three real houses served by the same WhatsApp number: Cervejaria Holy Water, Holy Water Jundiai, and Holy Water Sao Caetano do Sul. It uses only existing routes, includes the Portuguese-only Agenda copy cleanup, keeps the no-mock rule for live replies, and now separates reservation, waitlist, and table capacity by house room so Jundiai and Sao Caetano never share salon capacity.
Reservation step validation now falls through to AI when the customer's answer does not match the currently awaited reservation step, and partySize accepts written quantities as well as digits.
Reservation drafts now pause instead of being discarded on unrelated customer questions, so the IA can answer and the same draft can resume from the saved step afterward.
The public-site login/realtime bridge was corrected in the workspace so browser-facing app URLs resolve to the real app host instead of localhost, and the public cardapio image paths were restored locally from the backup into the old `wp-content/uploads` URLs. That fix is validated locally but not yet published because the session was interrupted before the deploy.

## Current state
- The enterprise rebuild is now the active working thread, and it should continue from the real app in `Source` with the new objective and rules already saved in Docs and Memory.
- Phase 12.1 is open as a docs-only inventory decision for AI concierge; Phase 12.2 is complete on `refactor/ai-concierge-core-boundary` with the first functional boundary in `server/modules/ai/concierge/`, Phase 12.3 is complete on `refactor/ai-prompts-boundary` with the prompt composition boundary in `server/modules/ai/prompts/`, Phase 12.4 is complete on `refactor/ai-tool-policy-boundary` with the tool-policy boundary in `server/modules/ai/tool-policy/`, and Phase 12.5 completed on codex/ai-final-parity-closure, formally closing Phase 12 while future safety/audit/reply-composer work (server/modules/ai/safety/, server/modules/ai/audit/, server/modules/ai/reply-composer/) stays backlog-only.
- The first premium tone checkpoint for the enterprise rebuild is done locally; the next step is to keep auditing and isolating deterministic fallbacks instead of changing the tone pass again.
- The fallback audit for the enterprise rebuild is saved and the next step is to reduce the remaining deterministic surfaces without touching the tone pass again.
- The generic fallback help and clarification strings are now centralized, and the next step is to keep shrinking deterministic voice surfaces without touching the tone pass again.
- Low-risk WhatsApp/site messages now bypass`needs_human` so simple questions keep getting premium bot replies instead of silence while the handoff timer is still running.
- Public replies now prefer the AI `draftReply` before the deterministic seed in the information, brewery and general fallback branches.
- Live smoke on `https://app.meugerenciador.pro/api/public/site-chat` returned `ok: true` and `deliveryState: sent` for `faq`, `reservation`, and `location`, confirming the public chat path is alive on the VPS.
- The last generic public help fallback was removed from the hours, location, menu, events, faq and other branches; those paths now fall back to premium help wording instead of the old robot-like public helper.
- The planner contract now exposes `missingFields`, `responseSummary` and `executionSummary`, and the audit consumes those fields before deriving fallback summaries.
- Large reservations are no longer blocked just for being large; if there is still some capacity in the house/hora/data, the reservation is saved and the manager is notified.
- The reply composer now receives the planner summaries too, so the final public answer stays aligned with the decision contract.
- The service-sector urgency classifier was tightened so common words like `agora` and `ja` no longer trigger false urgency by themselves.
- Human handoff detection was narrowed so bare nouns like `gerente` do not trigger Telegram alerts without an explicit request, and party-size wording like `somos 4 pessoas` no longer trips the handoff detector.
- The public handoff detector in `service.ts` was aligned with the analyzer so the bypass path no longer has broader triggers than the main decision path.
- The explicit human-handoff rule now lives in a shared helper so analyzer and public flow cannot drift again on that trigger set.
- Premium fallback wording was softened further so the last-resort text sounds less scripted and less robotic.
- Public fallback wording for hours and location was made more consultive so the last-resort info path still feels premium.
- The outbound delivery layer with retry and delivery-state normalization was validated in its own test suite.
- The latest rebuild patch is committed, pushed to GitHub main, and deployed to the live VPS with `api/health` green and the live domains answering 200.
- The conversation audit now exposes the planner contract fields, making the next contract-hardening stage easier to validate without touching the tone pass again.
- The public policy now exposes `confirmationRequired` explicitly, which is the next stepping stone toward a cleaner separation between orchestration, policy, and execution.
- The confirmation rule is now centralized in policy code and shared with the analyzer, which reduces drift between decision and execution.
- The live public domain already points to the VPS and the email boundary remains on UOL/UHServer.
- The house-scoped reservation deployment is now live on GitHub and on the VPS, with both app and site services active after the publish smoke.
- Stage 1: completed
- Stage 2: completed
- Stage 3: completed
- Stage 4: completed
- Stage 5: completed
- Current plan: Holywater-Central-Atendimento-IA-Principal-Humana
- Current status: completed and validated on the VPS
- Current plan for new work: Holywater-Central-Atendimento-Arquitetura-Enterprise
- Current status for new work: completed and validated on the VPS
- Next step: none for this plan unless the user requests a follow-up refinement

## Key decisions
- `Source` stores app source code.
- `Docs` stores operational docs, plans, and runbooks.
- `Memory` stores decisions, checkpoints, and active plan state.
- `Backups` stores ZIPs and snapshots.
- `Work` and `Temp` are drafts and transient files.
- Manual replies must reach the customer-facing conversation in real time.
- Audit and review passes are read-only unless the user explicitly asks for an implementation step.
- The active remediation plan stays read-only until approved and must not invent new routes or a second chat stack.
- The same remediation rules apply to WhatsApp, Instagram, and site chat; do not split them into separate automation designs without explicit user approval.
- The three public houses share one WhatsApp number but must keep separate factual menus, addresses, and hours.
- Reservation, waitlist, and table assignment must stay room-scoped by house; Jundiai and Sao Caetano are reservable and the brewery is contextual only.
- No mock, placeholder, or toy reply path is allowed in live customer-facing flows.
- The Agenda tab and related operational copy must stay in Portuguese; change text only, not behavior or routes.
- Reservations start without a table; the attendant chooses the table.
- `checked_in` is the explicit arrival/check-in state.
- `Agenda` is the global calendar overview, and its UI copy must stay in Portuguese.
- The remediation plan for handoff, conversation binding, site enrichment order, dedupe hygiene, support truth alignment, and Azure residue must not invent new routes.
- Broken accented text is treated as a source-truth problem.
- The cardapio da casa is the visual baseline for the other two menus.
- The three public menus now share a single premium toggle shell.
- No customer-facing cardapio action should point to the old site once the new menu family is live.

## Recent checkpoints
- The AI-led central was rebuilt so greetings, reservation routing and human handoff read like a premium reception instead of a generic bot; the final live smoke now returns `Boa noite, tudo bem? Sou da Holy Water e estou aqui para te ajudar.` on a fresh greeting and the reservation opener now asks for the unit in a human way.
- The reservation flow now continues with the right step order and the live smoke on the VPS confirmed house selection, name capture and the next reservation prompt in the same conversation.
- The site professionalization social presence stage is deployed on the VPS, with Instagram, Facebook, and WhatsApp links added in the footer, reservation/contact surfaces, and mobile menu, and live smoke confirmed the new bundle strings on `holywaterbeer.com`.
- The infra hygiene stage is validated on the live domain: the VPS returns the new public site for the root domain, `admin` and `404` emit `X-Robots-Tag: noindex, nofollow`, and `robots.txt` points to `sitemap.xml` without touching mail DNS.
- The site professionalization plan for `holywaterbeer.com` was saved with a checkpointed flow for SEO, Search Console, social presence, and site-boundary hygiene.
- The Search Console stage for the site professionalization plan was intentionally skipped by user request; the plan is closed with email DNS untouched.
- The site professionalization closure stage was completed in docs and memory, with Search Console kept deferred and no browser action required.
- The public-flow remediation plan for WhatsApp, Instagram, and site chat across the three houses was implemented, validated with check/build/site test/site build, and closed in docs and memory.
- Reservation capacity is now isolated by house room so Jundiai and Sao Caetano never consume each other's salon capacity, and the brewery does not reserve tables.
- The house-scoped reservation deployment was published to GitHub main and to the VPS; the public smoke returned 200 OK on the live domains and both systemd services are active.
- The new remediation plan for public chat handoff, active-thread history binding, site session enrichment timing, inbound dedupe hygiene, support truth alignment, and Azure residue was saved as the next active thread.
- Reservation pauses now preserve the draft and explicit continue/resume keeps the same reservation step instead of restarting the flow.
- The new remediation plan now also includes Portuguese-only copy cleanup for the Agenda surface and related labels.
- Realtime bus, outbound adapters, human override, live sync, reservation controls, Agenda, and surgical legacy sanitation are validated.
- `Docs/Plans` now separates active plans, completed plans, and superseded drafts.
- The public site and the app remain deployed and smoke-tested on the VPS.
- The public site/app port split was fixed on the VPS: `holyoficialcelso-site.service` now runs on `3001` while `holyoficialcelso-app.service` stays on `3000`, which restored `holywaterbeer.com` and made the restored menu assets serve as real images again.
- The Jundiai room name was corrected in the source page and on the live VPS dining-room row, so the panel no longer needs to expose `Sal?o principal` as the default room label.
- The access vault was consolidated in `E:\chaves` with local SSH material, the repository `.env`, the VPS `.env` files, TLS private keys, and the operator credential archive from the session.
- The `Docs` and `Memory` trees were mirrored into the repo root and published to GitHub main in commit `82c4c4f`.
- Security hardening was applied to the app and site boundaries with rate limiting, security headers, cookie tightening, origin restrictions, and webhook auditing.
- The public smoke after hardening now shows the security headers on `meugerenciador.pro`, `www.meugerenciador.pro`, and `app.meugerenciador.pro/login`.
- The app principal health endpoint is green again after restoring the VPS app environment from the backup pack.
- The admin login smoke on `app.meugerenciador.pro` returned a token and `/api/auth/me` replied correctly for `holy@adm`.
- The authenticated reservations list smoke on `app.meugerenciador.pro` returned the live reservation set after the app env restore.
- The final browser smoke on `app.meugerenciador.pro` completed on `Agenda`, `Cupons`, `Clientes`, `Eventos`, `Configuracoes`, `Atendimento`, and mobile `Mesas`.
- The last mojibake on the live panel was the persisted room name for `Mesas`; it was corrected at the source record and revalidated as `Sal?o principal`.
- Stage `7` is now complete and the master plan is closed.
- A new menu unification plan was started to bring the three public cardapios under the same premium visual standard.
- The unified three-way cardapio shell is now implemented and deployed on the VPS; only the image-quality pass remains.
- Stage 2 of the cardapios premium plan is complete: brewery beer cards now use original assets, Sao Caetano is normalized as the label, and the legacy brewery block was removed from the Home render.
- Stage 3 of the cardapios premium plan is complete: the premium shell is now uniform across the three menus, internal customer-facing labels were removed, and the visible menu text was cleaned up.
- Stage 4 of the cardapios premium plan is complete: public links to the old site were removed from the visible menu shell, and the new experience no longer exposes legacy navigation.
- The enterprise architecture plan was saved after the user explicitly requested the next step from the real VPS transcript that showed repeated greetings, house stickiness, and raw date persistence failure.
- The new plan names the missing enterprise pieces explicitly: state machine, canonical normalization, response composer, policy separation, isolated domain services, observability, handoff robustness, and idempotency.
- The local enterprise refactor now has the explicit conversation state, canonical reservation normalization, response composer, policy layer, and observability audit wired into the public chat path.
- Local validation for the enterprise refactor passed with`npm run check`,`npm test`, and`npm run build`; the only remaining step is live VPS smoke validation.
- The live VPS smoke for the enterprise refactor now passes: greeting stays opening-only, reservation flow keeps house context explicit, and the final turn `sera amanha ao meio dia 5 pessoas` now normalizes to tomorrow at `12:00` and confirms the reservation instead of falling back.

## Session checkpoint 2026-04-19
- The user asked to pause before starting the next plan so they can switch sessions safely.
- The last live transcript inspected came from the VPS site chat session `hw_1776545003039_o7yrv5w82`.
- That transcript showed the real failure pattern:
  - the bot repeated `Boa noite` on almost every turn
  - the house got pinned to `Holy Water Jundiai`
  - the reservation flow accepted `amanha` as a raw date value
  - the insert failed in MySQL with `Incorrect date value: 'amanha' for column 'reservation_date'`
  - the reservation did not complete because the date normalization step is not enterprise grade yet
- The bundle for that conversation showed:
  - conversation id `9bbfe0a6-3bde-4e6d-84d6-5388e7535f4b`
  - contact `cesar`
  - phone `11965656565`
  - selected house `jundiai`
  - reservation draft paused at `partySize` before the DB error
- The current architecture verdict is:
  - it works as a base
  - it is not yet enterprise grade
  - it still mixes dialogue, policy, state, and persistence too much in the same flow
- The missing enterprise pieces identified in the discussion are:
  - stronger separation of concerns between understanding, policy, response composition, and persistence
  - explicit conversation state machine for house, step, correction, and handoff
  - canonical normalization before hitting the database for dates and times
  - a response composer that stops repeating greetings every turn
  - a policy engine where AI decides first and rules only validate
  - isolated domain services for reservations, customers, complaints, suggestions, financial, purchases, commercial, and human handoff
  - real observability and replay of transcripts
  - more robust handoff and queue behavior for human transfer
  - idempotency and out-of-order event safety
- The user asked to save everything needed to switch sessions before the next plan starts.
- The latest live VPS audit was completed for conversation `24234f6f-46c2-41b1-9ab4-929497417930` and saved in `Docs/Plans/Holywater-Auditoria-Conversa-VPS-2026-04-19.md` plus `Docs/Plans/Holywater-Auditoria-Conversa-VPS-2026-04-19-checklist.md`.
- That audit confirmed the customer, contact, and reservation were created, with no alert or human handoff, but the stored reservation status is still `pending` even though the assistant phrased it as confirmed.
- The same audit also confirmed that the current transcript no longer repeats the greeting on every turn; the remaining gap is semantic alignment between user-facing confirmation text and the reservation state in the database.

## Working rules
- Keep one master plan only.
- Save between stages.
- Stop only on real product decisions.
- Revalidate with `check`, `build`, and smoke after each real change.

## Relevant paths
- Master plan: `D:\HolywaterJundiai\Docs\Plans\Holywater-Plano-Final-Tempo-Real-e-Fluxos-Operacionais.md`
- Checklist: `D:\HolywaterJundiai\Docs\Plans\Holywater-Plano-Final-Tempo-Real-e-Fluxos-Operacionais-checklist.md`
- Site professionalization plan: `D:\HolywaterJundiai\Docs\Plans\Holywater-Site-Profissionalizacao-SEO-Infra-Sociais.md`
- Site professionalization checklist: `D:\HolywaterJundiai\Docs\Plans\Holywater-Site-Profissionalizacao-SEO-Infra-Sociais-checklist.md`
- Plan index: `D:\HolywaterJundiai\Docs\Plans\README.md`

## Current Holywater rebuild checkpoint
- The enterprise rebuild plan is active for site chat, WhatsApp, and Instagram; Telegram remains out of scope.
- Premium tone work is in progress and the brand knowledge files were normalized to remove broken character sequences.
- The analysis contract now includes an explicit source flag so traces can distinguish OpenAI decisions from deterministic fallback.
- The public composer now has a direct instruction to rephrase repeated clarifications instead of echoing them.
- The conversation audit now records whether the final reply came from OpenAI or from the seed fallback.
- The public flow now adds a small contextual bridge when a clarification would otherwise repeat exactly.
- Brewery and house selection outputs now have regression coverage.
- Seed fallback conversations now emit a dedicated warning log line.
- The fallback helper file was rewritten cleanly to remove the last broken character artifact.
- The public reply pipeline now logs the source of both analysis and final response.
- The generic premium fallback now points to a clear next step instead of stopping at a generic help line.
- The known-house premium fallback now suggests concrete paths like cardapio, horarios or events.
- The generic fallback now ends with a clear follow-up question so the chat continues naturally.
- The generic fallback now ends with a consultive question that keeps the conversation active.
- The public planner now gets a second AI attempt before falling back to deterministic analysis.
- The public composer now gets a second AI attempt before using the seed reply.
- The public generic help reply now points to the best next step instead of a static help line.
- The generic public help reply now reuses the same premium fallback source of truth to avoid drift.
- The service final fallback now uses the shared public help source directly, removing a local wrapper.
- The public reply routing for site chat, WhatsApp and Instagram was extracted to `server/messaging/publicReplyRouting.ts`, reducing the coupling inside `service.ts` and moving the code closer to the orchestrator/policy split.
- The new reply routing helper has focused regression coverage for information, clarification, brewery, house-aware fallback and general fallback branches.
- `server/messaging/publicConversationOrchestrator.ts` now combines policy and reply routing into a single plan object, and `service.ts` delegates to it before composing the final reply.
- The live site-chat smoke on the VPS confirmed the public flow still answers and stores outgoing messages with `deliveryState: sent` for faq, reservation and location intents.
- The final composer now prefers the AI-planned intent over message-text inference, cutting one more deterministic surface from the public flow.
- `finalizeReply` now follows the AI-planned intent by default instead of inferring from raw message text.
- Conversation audit now records `routeTag` so the public decision trail is easier to debug and compare.
- The central messaging UI has validated realtime inbound updates, unread badges, auto-scroll and sound cues in the current build.
- Working rules now explicitly require continuous flow with checklist checkpoints, real VPS validation, and no reliance on the local snapshot as operational truth.
- The next focus is still the reduction and isolation of deterministic fallback surfaces in the public orchestration layer.
- Keep saving between stages and continue in one flow unless a real product decision or missing information blocks the work.
- The manager notification path now uses a persistent outbox table (`messaging_action_outbox`) so Telegram side effects are queued, processed and retried instead of being sent directly from the write path.

## Session checkpoint 2026-04-30
- PR #19 was merged.
- The current branch for the controlled architecture flow is `docs/architecture-master-plan`.
- Phase 1, Phase 2 and Phase 2.5 are the only authorized phases in this continuous run.
- Stop after Phase 2.5.
- Do not start Phase 3 without Architect authorization.
- No product code, deploy or VPS work is part of this flow.
- Phase 1 architecture docs, Phase 2 LAB smoke, and Phase 2.5 schema/data snapshot were saved for the controlled flow.
- The checklist and memory now reflect the stop-before-Phase-3 rule for the controlled architecture run.
- Phase 3.1 has now started on `refactor/messaging-service-decomposition` with the `server/modules/messaging/core/` scaffold and a thinner `server/messaging/service.ts` facade.
- Phase 3.1 validations passed locally with`npm.cmd run check`,`npm.cmd test` and`npm.cmd run build`.
- PR #21 is open as the draft bundle for the Phase 3.1 core types/contracts extraction.
- Phase 3.2 completed on `refactor/messaging-service-decomposition` with the `server/modules/messaging/contacts/` boundary extracted and `server/messaging/service.ts` trimmed further.
- Phase 3.2 validations passed locally with`npm.cmd run check`,`npm.cmd test` and`npm.cmd run build`.
- PR #21 now also carries the contacts and identities extraction bundle.
- Phase 3.3 completed on `refactor/messaging-service-decomposition` with the `server/modules/messaging/conversations/` boundary extracted and `server/messaging/service.ts` trimmed further.
- Phase 3.3 validations passed locally with`npm.cmd run check`,`npm.cmd test` and`npm.cmd run build`.
- PR #21 now also carries the conversations extraction bundle.
- Phase 3.4 completed on `refactor/messaging-service-decomposition` with the `server/modules/messaging/messages/` boundary extracted and `server/messaging/service.ts` trimmed further.
- Phase 3.4 validations passed locally with`npm.cmd run check`,`npm.cmd test` and`npm.cmd run build`.
- PR #21 now also carries the messages extraction bundle.
- Phase 3.5 completed on `refactor/messaging-service-decomposition` with the `server/modules/messaging/handoff/` and `server/modules/messaging/preferences/` boundaries extracted and `server/messaging/service.ts` trimmed further.
- Phase 3.5 validations passed locally with`npm.cmd run check`,`npm.cmd test` and`npm.cmd run build`.
- PR #21 now also carries the handoff and preferences extraction bundle.
- Phase 3.6 completed on `refactor/messaging-service-decomposition` with the `server/modules/messaging/public-chat/` and `server/modules/messaging/replies/` boundaries extracted, while the remaining public-chat orchestration stayed in `server/messaging/service.ts` as intentional facade residue.
- Phase 3.6 validations passed locally with`npm.cmd run check`,`npm.cmd test` and`npm.cmd run build`.
- PR #21 now also carries the public-chat and replies extraction bundle plus the final phase 3 closure report.
- Phase 3 is closed; later messaging slices remain blocked until the Architect explicitly authorizes a new phase.
- Settings loading for messaging was extracted into `server/messaging/settings.ts` and manager notifications now live in `server/messaging/managerNotifications.ts`.
- The messaging startup path now flushes the manager-notification outbox after channel sync so queued items also retry on boot.
- Shared conversation helpers, manager records, manager alerts, service context and service case handling were extracted into dedicated modules to keep `service.ts` thinner.
- Reservation reply text was extracted into `server/messaging/reservationReplies.ts` so the reservation conversation can reuse a single wording source.
- Service capture and handoff reply text was extracted into `server/messaging/serviceCaptureReplies.ts` so the service-sector flow reuses a single wording source.
- Service capture draft parsing and state helpers were moved into `server/messaging/serviceCaptureDraft.ts` as another step toward a thinner orchestrator.
- The service-sector conversation block was extracted into `server/messaging/serviceSectorConversation.ts`, leaving the reservation block as the remaining large coupled flow in `service.ts`.
- The reservation conversation block was extracted into `server/messaging/reservationConversation.ts`, leaving `service.ts` mostly as public orchestration and shared helper glue.
- The reservation bridge context parsing and rendering were extracted into `server/messaging/reservationBridgeContext.ts`, shrinking the last large bridge helper from `service.ts`.
- The production app bundle no longer imports the Vite config at runtime, which removes the startup dependency on `@tailwindcss/vite` in production.
- The VPS storage for Telegram uploads was recreated and chowned to `holywater:holywater`, resolving the site service `EACCES` boot loop.
- The live deploy restarted both app and site successfully, and the public `site_chat` smoke returned the cardápio link with `deliveryState: sent`.
- The hidden reservation bridge path in `site_chat` no longer breaks on foreign-key writes when the bridged reservation id does not exist in `reservations`; the sync now leaves `conversation.reservationId` null and keeps only `lastReservationBridgeId` in metadata.
- Live VPS smoke for the reservation bridge confirmation path now returns `ok: true` and a premium confirmation reply instead of falling back after `site_chat_ingest_failed`.
- The planner and the composer now receive a short recent-conversation summary and an explicit `shortConfirmationReply` flag for terse turns such as `sim`,`nao`, and `ok`.
- The shared menu dataset used by the public flow was normalized to remove mojibake from card, section and unit labels before the live smoke.
- Informational routes now preserve canonical system text in the final composer, which keeps factual menu/location/hours data intact instead of letting the rewrite collapse into a generic link-only answer.
- Live WhatsApp smoke on the VPS now returns a factual menu answer with `deliveryState: sent` and a real `deliveryAck`.
- The live WhatsApp reservation flow now asks for explicit confirmation before the write and only confirms the reservation after the final `sim`, with real `deliveryAck` on each turn.
- Live Instagram smoke now confirms ingestion and composition through the same public orchestrator, but outbound still fails with `transport_http_401`, leaving Instagram blocked on external Meta credentials.
- The current Instagram settings on the VPS are placeholders (`test-instagram-access-token`, `test-instagram-business-account-id`), so the remaining Instagram block is external configuration, not local routing.
- WhatsApp outbound now supports native interactive quick replies through Cloud API `interactive.button`, and live VPS smoke confirmed `deliveryAck` with quick replies persisted in the outbound payload.
- A close-conversation intent (`encerrar conversa`) now returns a clean closing reply on WhatsApp with real `deliveryAck`.
- Messaging channel diagnostics now treat placeholder credentials as pending config so Instagram no longer looks falsely ready in the panel.
- The full local test suite now passes again after isolating the Telegram helper test from the DB bootstrap requirement.
- A complete local HTTP smoke is still blocked by local DB credentials even with the SSH tunnel to the VPS active; the app reaches the forwarded MySQL port but fails with `Access denied for user 'holywater'@'localhost'`, so the decisive end-to-end validation remains the live VPS smoke.
- Reservation drafts now pause on explicit topic switches, and the public assistant no longer forces `reservation_continue` just because a draft exists.
- The reservation flow can now ask whether the customer wants to continue or cancel a paused request when they re-enter reservation without a direct step answer.
- 2026-04-23 enterprise chat rebuild checkpoint: Fase 6 completed locally. Public information routes now ignore unsafe AI draft text and use domain tools for official menu/hours/events/location answers, preventing WhatsApp button clicks like "Ver cardapio" from returning stale reservation prompts. Meta WhatsApp parser now reads both `button` and `interactive.button_reply` payloads and stores reply id/title metadata. This checkpoint originally locked menu links to unit-specific pages, but that policy was later superseded; the current policy lives in `Docs/Operations/CURRENT-STATE.md`. Career application flow already captures name, phone, email, vacancy and age and formats the Telegram alert. Confirmed large reservations now notify Telegram after successful reservation creation without blocking the reservation if capacity exists. Focused tests and `tsc --noEmit` are passing for the changed messaging modules.
- 2026-04-23 enterprise chat rebuild checkpoint: Fase 7 completed locally. WhatsApp and Instagram composer emoji prefixes were repaired from mojibake to real moderated emojis, factual routes still bypass AI rewriting, and response composer tests prevent duplicate emoji/greeting repetition. `site_chat` now supports dynamic quick replies end-to-end: channel contract, `/api/public/site-chat`, site server relay, tRPC response, and `ChatWidget` rendering/click handling. Compound reservation questions now preserve product/menu information before continuing the reservation prompt, with tests for beer and menu questions.
- 2026-04-23 enterprise chat rebuild checkpoint: Fase 8 completed locally. Outbound delivery now persists provider-facing errors in message payloads, classifies transient failures for retry backoff, blocks retry of already sent/delivered messages, caps retry attempts, and updates the same message on manual retry instead of creating duplicates. Channel diagnostics now include delivery counters and the last provider error so the panel can show real Meta/webhook failure details. Focused tests cover invalid WhatsApp token, permanent failure without loop, retry without duplicate insert, diagnostics and TypeScript.
- 2026-04-23 enterprise chat rebuild checkpoint: Fase 9 completed locally. The central messaging list now includes `lastIncomingAt` and `lastOutgoingAt`, computes unread inbound status reliably, and supports operational filters for new messages, human handoff, outbound errors and queued outbound. The WhatsApp/central page now has a persisted sound toggle, channel health cards with delivery counters and last provider error, and focused contract tests for unread/filter/sound behavior.
- 2026-04-23 enterprise chat rebuild checkpoint: Fase 10 local validation completed. Reservation drafts now expire after 6 hours unless completed, preventing old unfinished reservations from trapping later messages. Anonymized regression transcripts were saved at `Docs/Plans/Holywater-Profissionalizacao-Chats-Enterprise-2026-04-23-transcripts.md`. Full root validation passed with`npm test` (25 files, 164 tests),`npm run check`, and`npm run build`. Site package validation also passed with`npm run check` and`npm run build`; site build keeps the existing CSS import/chunk-size warnings. VPS smoke/deploy was not executed because this stage was local and deployment was not explicitly requested.
- 2026-04-23 deploy completed to GitHub and VPS. Commits `63d5be0` and `e47e022` were pushed to `origin/main` and synced to `/opt/holyoficialcelso/app` on `klaus-vps-01`, preserving `.env`, `site/.env`, `storage`, and node_modules. Deploy ran`npm ci`, migrations, runtime schema check and restarted `holyoficialcelso-app.service` and `holyoficialcelso-site.service`; both services are active and `/api/health` returns `ok:true, db:true`. Public smoke passed for `holywaterbeer.com`, `/links`, `/cardapio-hw`, `/cardapio-jundiai`, `app.meugerenciador.pro/login`, menu preview PNG assets, webhook verification routes with invalid token returning controlled `403`, and Telegram webhook route returning `200`.
- 2026-04-23 post-deploy chat correction: factual/public information replies now pass through the AI composer whenever OpenAI is available, while preserving the deterministic seed as fallback. Live site-chat smoke for `quero o cardapio` returned `replySource:"openai"` and quick replies. The menu-link target mentioned in this checkpoint was later superseded by the current `cardapio-hw` public-chat policy recorded in `Docs/Operations/CURRENT-STATE.md`. The planner can still use deterministic analysis for low-risk domain classification, but the final customer-facing answer is no longer forced to seed text for information routes.
- 2026-04-23 Telegram executive checkpoint: `menu_remove` guided flow now materializes a deterministic confirmation plan as soon as the manager selects the real item, instead of depending on planner inference. Clarification replies for `public_message` now rebuild the outbound action when the user sends only the message body, pending state is only cleared after real resolution, guided menu edit accepts photo-only updates, and Telegram large-reservation alerts were reformatted into a cleaner executive layout. Local validation passed with focused tests,`npm run check`, and`npm run build`.
- 2026-04-23 Telegram executive checkpoint: operator mode, executive inbox, executive shortcuts, persistent task drafts, content audit and safe undo were added locally. Telegram now persists per-chat execution drafts with `draftId`, supports `full` and `direct` operator modes, exposes `caixa executiva`, `atalhos`, `alertas`, `desfazer ultima` and `modo operador` in the operational menu, emits dedicated alerts when pending execution is preserved or reclarified, and records before/after content snapshots in `support_audit` so the last content mutation can be restored safely. Focused Telegram tests,`npm test -- server/messaging`,`npm run check`, and`npm run build` are green.
- 2026-04-23 Telegram executive checkpoint: guided Telegram flows now persist an explicit workflow state, sensitive actions move into an approval queue before execution, and the shared pending executor now actually sends `public_message` after approval instead of silently completing. A new integration suite `server/messaging/telegramExecutiveFlow.test.ts` covers guided menu remove, guided event remove, guided menu edit, and approval-gated outbound send. Local validation is green with`npm test -- --run server/messaging/telegram.test.ts server/messaging/telegramExecutiveFlow.test.ts server/messaging/reservationConversation.test.ts`, full`npm test -- server/messaging`,`npm run check`, and`npm run build`.
- 2026-04-23 deploy + UX checkpoint: Telegram executive hardening was deployed to GitHub/VPS in commit `d8d12c5`, health checks stayed green, and the checklist now treats deploy as validated. The central messaging UI was refined again with per-queue summary pills (novas/humano/erro/fila), realtime freshness warning when the socket stays online without recent events, clearer delivery-risk badges inside the selected conversation, conversation cards with activity/error/handoff context, and `Ctrl+Enter` for faster human replies. Validation passed with`npm run check` and`npm run build`. Remaining open work in this track is real operational validation: prolonged central usage without perceptible lag and fresh Telegram traces/alerts after the deploy.
- 2026-04-23 Telegram post-deploy validation found a real stale-clarification bug: a generic acknowledgment like `Ok` could fall into an old pending clarification and surface a false success reply even when no action executed. `server/messaging/telegramAssistant.ts` now reuses the actual pending prompt/keyboard whenever a pending state is preserved without resolution, and `server/messaging/telegramExecutiveFlow.test.ts` covers that exact regression. Local validation passed again with the focused Telegram flow suite,`npm run check`, and`npm run build`; next step is redeploy and confirm a fresh production trace no longer emits the false-success reply.
- 2026-04-23 public chat menu-link policy changed again: all menu links sent by WhatsApp, site chat and Instagram must now point to `https://holywaterbeer.com/cardapio-hw`, not to unit-specific pages. `server/messaging/publicResponseTools.ts` is the source of truth for these links, and the focused regression suite (`publicResponseTools`, `publicReplyRouting`, `responseComposer`, `service`) now asserts `cardapio-hw` end to end.
- 2026-04-25 operational canon reset: the primary operational source of truth is now `Docs/Operations/`. `Docs/Operations/CURRENT-STATE.md` holds current domains/VPS/services, `Docs/Operations/DEPLOY-RUNBOOK.md` holds the official deploy flow, and `Docs/Operations/RELEASE-LOG.md` summarizes recent production changes. Legacy `Docs/DEPLOYMENT.md`, `Docs/RUNBOOK.md` and `Docs/VPS.md` were reduced to compatibility pointers to stop stale operational guidance from reappearing in later sessions. Local sensitive notes now belong in `Ops/local-secrets.md`, which is ignored by Git.
- 2026-05-02 Phase 14.2 completed as docs-only evidence verification on `hardening/database-baseline-proof`: `Docs/Operations/DATABASE-BASELINE-PROOF.md` proved the versioned schema and migration baseline, `Docs/Operations/PROGRAM-REGRESSION-SMOKE-MATRIX.md` classified login, settings, mesas, reservas, fila/waitlist, assign, WhatsApp, Instagram, Telegram/webhooks, IA publica, outbox, suporte interno, banco/integridade, site publico, app interno and deploy/VPS into automated, manual, post-deploy and blocked tiers, Phase 14.3 now continues as the docs-only migration design gate on `hardening/database-migration-scope-plan`, naming `table_groups.anchorTableId` as the first recommended migration candidate and documenting rollback, backfill and validation without creating or running any migration, Phase 14.4 now covers the read-only orphan-anchor audit on `hardening/database-orphan-anchor-audit`, proving whether `table_groups.anchorTableId` has orphan anchors before any real migration is written, Phase 14.5 now adds the read-only audit runner on `hardening/database-readonly-audit-runner`, keeping the runner isolated from public routes and startup hooks while still requiring a separate Guardiao gate before any migration, and Phase 14.6 now adds the read-only execution authorization package on `hardening/database-readonly-audit-gate-package`, defining who can approve a future read-only run and how to interpret ok and blocked without executing anything.
- 2026-05-02 environment boundary reconciliation: `Docs/Operations/ENVIRONMENT-BOUNDARY.md` now canonically separates Klaus/producao/V1 (`klaus-vps-01`) from LAB V2 (`holywater-lab-v2`), `Docs/Operations/CURRENT-STATE.md` now points LAB V2 work to the boundary doc before any action, and the LAB runbooks plus the read-only audit authorization/runbook now reinforce that Klaus remains blocked for V2.
- 2026-05-02 Phase 14.7 read-only audit window plan prepared as docs-only: `Docs/Operations/DATABASE-READONLY-AUDIT-WINDOW-PLAN.md` and `Docs/Operations/DATABASE-READONLY-AUDIT-EVIDENCE-TEMPLATE.md` now define the future read-only evidence window, keep Klaus blocked, require `Docs/Operations/ENVIRONMENT-BOUNDARY.md`, and make it explicit that `ok` does not authorize migration automatically.
- 2026-05-02 PR #63 closed the Brazilian phone canonicalization bug across customers, reservations, waitlist, messaging and Telegram manager, PR #64 closed the remaining site-chat identity drift by preserving `input.phone` as authoritative, the LAB was updated to `b55a6b8ec0d6eafa3da73540b2b9d1a60219ea86`, and the final site-chat smoke passed with `+55`, sem `+` e formatacao local BR converging to the same customer/contact while legacy LAB duplicates were intentionally left untouched.









