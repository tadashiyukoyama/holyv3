# Big Files Decomposition

## Current phase

- Phase 3.1 is complete on branch `refactor/messaging-service-decomposition`.
- Phase 3.2 is complete on the same branch with `server/modules/messaging/contacts/` extracted.
- Phase 3.3 is complete on the same branch with `server/modules/messaging/conversations/` extracted.
- Phase 3.4 is complete on the same branch with `server/modules/messaging/messages/` extracted.
- Phase 3.5 is complete on the same branch with `server/modules/messaging/handoff/` and `server/modules/messaging/preferences/` extracted.
- Phase 3.6 is complete on the same branch with `server/modules/messaging/public-chat/` and `server/modules/messaging/replies/` extracted.
- Phase 4 has started on branch `refactor/telegram-manager-decomposition`.
- The first safe slice for Phase 4 extracted pure formatting helpers into `server/modules/channels/telegram-manager/formatting/`.
- Phase 4.2 extracted alert formatting and manager notification boundaries into `server/modules/channels/telegram-manager/alerts/`.
- Phase 4.3 extracted approval and clarification boundaries into `server/modules/channels/telegram-manager/approvals/`.
- Phase 4.4 extracted manager task, document and contact boundaries into `server/modules/channels/telegram-manager/tasks/`, `server/modules/channels/telegram-manager/documents/` and `server/modules/channels/telegram-manager/contacts/`.
- Phase 4.5 extracted the remaining assistant, media, reports and webhook boundaries into `server/modules/channels/telegram-manager/assistant/`, `server/modules/channels/telegram-manager/media/`, `server/modules/channels/telegram-manager/reports/` and `server/modules/channels/telegram-manager/webhook/`.
- Shared messaging contracts and types now live in `server/modules/messaging/core/`.
- Shared contacts and identity resolution now live in `server/modules/messaging/contacts/`.
- Shared conversation list, detail, bundle and status logic now live in `server/modules/messaging/conversations/`.
- Shared message persistence, dedupe and delivery-status logic now live in `server/modules/messaging/messages/`.
- Shared handoff/status rules now live in `server/modules/messaging/handoff/`.
- Shared preference memory and draft cleanup now live in `server/modules/messaging/preferences/`.
- Shared public-chat metadata/session normalization now lives in `server/modules/messaging/public-chat/`.
- Shared quick replies, compound public leads and public intent mapping now live in `server/modules/messaging/replies/`.
- `server/messaging/service.ts` now acts as a thinner facade over core, contacts, conversations, messages, handoff, preferences, public-chat and replies.
- `server/messaging/telegramAssistant.ts` now imports formatting helpers from `server/modules/channels/telegram-manager/formatting/`.
- `server/messaging/telegramAssistant.ts` now imports alert helpers from `server/modules/channels/telegram-manager/alerts/`.
- `server/messaging/telegramAssistant.ts` now imports approval and clarification helpers from `server/modules/channels/telegram-manager/approvals/`.
- `server/messaging/telegramAssistant.ts` now imports assistant, media, reports and webhook helpers from the dedicated Telegram manager submodules, while the remaining facade residue is explicitly justified.
- `server/messaging/managerRecords.ts` now acts as a compatibility facade over the Telegram manager record modules.
- Phase 5.1 has started on branch `refactor/tables-module` with backend tables core/routes/schemas/service/repository extracted into `server/modules/tables/`, while `server/routes/tables.ts` is now a compatibility facade.
- Phase 5.2 has now extracted occupancy and movement into `server/modules/tables/occupancy.ts` and `server/modules/tables/movement.ts`, with `server/modules/tables/service.ts` delegating those flows and `server/routes/tables.ts` still serving as a compatibility facade.
- Phase 5.3 has now extracted merge, split and vacate into `server/modules/tables/merge.ts`, `server/modules/tables/split.ts` and `server/modules/tables/vacate.ts`, with `server/modules/tables/service.ts` delegating the remaining tables flows and `server/routes/tables.ts` still serving as a compatibility facade.
- Phase 5.4 has now extracted the frontend shell into `client/src/features/tables/TablesPage.tsx`, `client/src/features/tables/RoomSelector.tsx`, `client/src/features/tables/TableMap.tsx`, `client/src/features/tables/TableCard.tsx`, `client/src/features/tables/TableDetailsPanel.tsx`, `client/src/features/tables/DailyReservationsPanel.tsx`, `client/src/features/tables/AssignableItemsPanel.tsx`, `client/src/features/tables/PendingMergeNotice.tsx`, `client/src/features/tables/tableTimers.ts` and `client/src/features/tables/tableDragDrop.ts`, while `client/src/pages/Mesas.tsx` now acts as a thin wrapper for compatibility.
- Phase 5.5 closed the frontend tables phase by confirming that assignable items, daily reservations and the final page composition all live inside `client/src/features/tables/`, while `client/src/pages/Mesas.tsx` remains only a compatibility facade.
- `client/src/features/tables/README.md` now documents the extracted frontend feature, and `client/src/pages/Mesas.tsx` now stays only as a compatibility facade.
- Phase 6.1 has started on branch `refactor/reservations-module` with backend reservations core/routes/schemas/service/repository moved into `server/modules/reservations/`, while `server/routes/reservations.ts` and `server/reservations/service.ts` now act as compatibility facades and the rules/capacity/check-in/return-to-queue/cancel slices remain for later phases.
- Phase 6.2 has now extracted rules and capacity into `server/modules/reservations/rules.ts` and `server/modules/reservations/capacity.ts`, while the legacy `server/reservations/rules.ts` facade keeps compatibility for the remaining check-in/return-to-queue/cancel work.
- Phase 6.3 has now extracted check-in, cancel and return-to-queue into `server/modules/reservations/checkIn.ts`, `server/modules/reservations/cancel.ts` and `server/modules/reservations/returnToQueue.ts`, while `server/modules/reservations/routes.ts` keeps only HTTP orchestration and the legacy facades remain for compatibility.
- Phase 6.4 has now extracted reminders, alerts and concurrency into `server/modules/reservations/reminders.ts`, `server/modules/reservations/alerts.ts` and `server/modules/reservations/concurrency.ts`, while `server/modules/reservations/rules.ts` keeps the compatibility re-export for the day lock and the reminder worker stays behind the reservation facade.
- Phase 7.1 has started on branch `refactor/waitlist-assign-module` with the waitlist backend core/routes/schemas/service/repository moved into `server/modules/waitlist/`, while `server/routes/waitlist.ts` and `server/waitlist/service.ts` now act as compatibility facades and assign remains for the next slice.
- Phase 7.2 has now extracted assign into `server/modules/assign/`, while `server/routes/assign.ts` stays as a compatibility facade and the transitive transaction boundary remains explicit.
- Phase 7.3 has now extracted the frontend waitlist shell into `client/src/features/waitlist/`, while `client/src/pages/Fila.tsx` remains only a compatibility wrapper.
- Phase 7.4 has now closed the waitlist/assign branch by proving the transactional assign boundary and keeping `server/routes/waitlist.ts`, `server/routes/assign.ts`, `server/waitlist/service.ts` and `client/src/pages/Fila.tsx` as compatibility surfaces.
- The remaining orchestration in `server/messaging/service.ts` is intentional facade residue because it still binds conversation state, delivery persistence and approval/handoff branches.
- The remaining orchestration in `server/messaging/telegramAssistant.ts` is intentional facade residue because it now only keeps the justified hooks that still depend on the executive state machine and legacy compatibility.
- Telegram alert relay, inbox reports and executive alert summaries are now handled through the extracted alerts boundary, while approval and clarification flow now lives in the extracted approvals boundary.
- Telegram manager records now keep their own task, document and contact modules, while the legacy managerRecords facade preserves compatibility for older imports.
- On 2026-05-01 the controlled architecture flow completed Phase 8.1 on `refactor/settings-backend-boundary` with the backend settings boundary and secret redaction baseline extracted into `server/modules/settings/`, then completed Phase 8.2 on `refactor/settings-frontend-shell` with the frontend settings shell extracted into `client/src/features/settings/SettingsPage.tsx` while `client/src/pages/Configuracoes.tsx` became a compatibility wrapper and `server/routes/settings.ts` and `server/messaging/settings.ts` remained compatibility facades.

## Priority list

| File | Current responsibility | Target home | Extraction order | Validation | Risk | Reduced when |
| --- | --- | --- | --- | --- | --- | --- |
| `server/messaging/service.ts` | Central public messaging orchestration, inbox policy, conversation handling and legacy reply flow | `server/modules/messaging/*` | 1) core/types/contracts 2) contacts/identities 3) conversations 4) messages 5) handoff 6) preferences 7) service-sectors 8) public-chat 9) replies | Repo check/test/build plus messaging regression smoke | High | The file becomes a thin facade with only justified orchestration residue |
| `server/messaging/managerRecords.ts` | Telegram manager task/document/contact persistence and relay suppression | `server/modules/channels/telegram-manager/tasks/`, `server/modules/channels/telegram-manager/documents/`, `server/modules/channels/telegram-manager/contacts/` | 1) contacts 2) tasks 3) documents 4) facade cleanup | Repo check/test/build plus Telegram manager record regression | Medium | Legacy manager record imports become a compatibility facade |
| `server/messaging/telegramAssistant.ts` | Executive Telegram assistant, alerts, approvals, clarifications, media relay and manager flows | `server/modules/channels/telegram-manager/*` | 1) formatting 2) alerts 3) approvals 4) assistant 5) media 6) reports 7) webhook | Repo check/test/build plus Telegram regression smoke | High | Manager Telegram behavior moves into dedicated submodules |
| `client/src/pages/Configuracoes.tsx` | Thin compatibility wrapper for settings | `client/src/features/settings/SettingsPage.tsx` | 1) shell 2) cards 3) diagnostics 4) channel sections 5) secret redaction | Repo check/test/build plus settings UI smoke | Medium | UI shell lives in the feature folder and the page stays as wrapper |
| `client/src/pages/WhatsApp.tsx` | WhatsApp operational panel, status, send-test and diagnostics | `client/src/features/channels/whatsapp/*` | 1) status card 2) send-test 3) diagnostics 4) outbound hooks | Repo check/test/build plus WhatsApp smoke | Medium | The page only assembles feature cards |
| `client/src/pages/Mesas.tsx` | Tables shell, room selection, map, drag/drop and day reservations | `client/src/features/tables/TablesPage.tsx`, `client/src/features/tables/RoomSelector.tsx`, `client/src/features/tables/TableMap.tsx`, `client/src/features/tables/TableCard.tsx`, `client/src/features/tables/TableDetailsPanel.tsx`, `client/src/features/tables/DailyReservationsPanel.tsx`, `client/src/features/tables/AssignableItemsPanel.tsx`, `client/src/features/tables/tableTimers.ts`, `client/src/features/tables/tableDragDrop.ts` | `A`, `B`, `C`, `D`, `E`, `F`, `G`, `I` | Preserve room selection, map layout, drag-and-drop, table cards, details panel, daily reservations, assignable items, timers and payloads while `Mesas.tsx` becomes a thin wrapper | Repo check/test/build plus tables smoke | Medium | The page becomes mostly composition and routing |
| `client/src/pages/Reservas.tsx` | Reservations shell, room/date filters, reservation list, detail card and create/edit dialog | `client/src/pages/Reservas.tsx`, `client/src/features/reservations/ReservationsPage.tsx`, `client/src/features/reservations/ReservationForm.tsx`, `client/src/features/reservations/ReservationList.tsx`, `client/src/features/reservations/ReservationMetrics.tsx`, `client/src/features/reservations/ReservationStatusBadge.tsx` | `A`, `B`, `C`, `D`, `G`, `I` | Phase 6.5 has now extracted the frontend reservations shell into dedicated feature modules while `Reservas.tsx` remains a thin compatibility wrapper | Repo check/test/build plus reservations UI regression | Medium | The page becomes mostly composition and routing |
| `server/routes/tables.ts` | Tables API, occupancy, merge/split, vacate and motion routes | `server/modules/tables/*` | 1) schemas 2) service 3) repository 4) occupancy 5) movement 6) merge/split/vacate 7) policies | Repo check/test/build plus tables API regression | High | Route file shrinks to routing only |
| `server/routes/reservations.ts` | Reservations API, room resolution, validation, check-in, return-to-queue and cancellation routes | `server/routes/reservations.ts`, `server/reservations/service.ts`, `server/reservations/rules.ts`, `server/reservations/rooms.ts`, `server/modules/reservations/routes.ts`, `server/modules/reservations/schemas.ts`, `server/modules/reservations/service.ts`, `server/modules/reservations/repository.ts`, `server/modules/reservations/rules.ts`, `server/modules/reservations/capacity.ts`, `server/modules/reservations/concurrency.ts`, `server/modules/reservations/alerts.ts`, `server/modules/reservations/reminders.ts`, `server/modules/reservations/checkIn.ts`, `server/modules/reservations/cancel.ts`, `server/modules/reservations/returnToQueue.ts` | `A`, `B`, `C`, `D`, `G`, `I`, `J` | Phase 6.4 has extracted alerts, reminders and concurrency into dedicated module boundaries while the legacy route/service/rules facades keep compatibility | Repo check/test/build plus reservations API regression | High | The route and legacy service/rules wrappers shrink to compatibility-only shells |
| Waitlist | `waitlist` | `server/routes/waitlist.ts`, `server/waitlist/service.ts`, `server/modules/waitlist/` | `A`, `B`, `C`, `D`, `G`, `I` | Phase 7.1 has extracted waitlist backend core/routes/schemas/service/repository into the new module while the route and legacy service remain compatibility facades, and Phase 7.4 keeps those facades explicit in the final closure | Preserve waiting/contacted/seated/cancelled states, creation, update, cancel and reservation-reference recovery while the waitlist module boundary stays explicit |
| Assign | `assign` | `server/routes/assign.ts`, `server/modules/assign/` | `A`, `B`, `C`, `D`, `G`, `I` | Phase 7.2 extracted the assign orchestration into the new module while the route remained a compatibility facade, and Phase 7.4 proved the rollback/consistency boundary on top of the existing reservation-day lock | Preserve seated/conversion flows between waitlist, reservation, table and customer while the transacted boundary stays explicit |
| Fila / waitlist frontend | `waitlist` | `client/src/pages/Fila.tsx`, `client/src/features/waitlist/WaitlistPage.tsx`, `client/src/features/waitlist/WaitlistForm.tsx`, `client/src/features/waitlist/WaitlistList.tsx`, `client/src/features/waitlist/WaitlistStatusBadge.tsx` | `A`, `B`, `C`, `D`, `F`, `G`, `I` | Phase 7.3 extracted the frontend waitlist shell into dedicated feature modules while `Fila.tsx` remains a compatibility wrapper, and Phase 7.4 closes the branch with the wrapper still intact | Preserve manual queue creation, waiting/contacted/seated/cancelled states, mark contacted, cancel, seat, room filters, visual badges and API payloads while the waitlist page shell stays explicit |

## Annex legend

- `A` [API-ROUTE-MATRIX.md](API-ROUTE-MATRIX.md)
- `B` [RBAC-ACTION-MATRIX.md](RBAC-ACTION-MATRIX.md)
- `C` [DATA-FIELD-INVENTORY.md](DATA-FIELD-INVENTORY.md)
- `D` [STATE-MACHINES.md](STATE-MACHINES.md)
- `E` [ALERTS-CATALOG.md](ALERTS-CATALOG.md)
- `F` [FLOW-ACCEPTANCE-CRITERIA.md](FLOW-ACCEPTANCE-CRITERIA.md)
- `G` [FILE-TEST-TRACEABILITY.md](FILE-TEST-TRACEABILITY.md)
- `H` [PUBLIC-SITE-INVENTORY.md](PUBLIC-SITE-INVENTORY.md)
- `I` [CLASSIFICATION.md](CLASSIFICATION.md)
- `J` [PRODUCTION-RISK-REGISTER.md](PRODUCTION-RISK-REGISTER.md)

| Inventory area | Module target | Main files | Annexes | Parity note |
| --- | --- | --- | --- | --- |
| Central de atendimento | `messaging-core + contacts + conversations + messages + handoff + preferences` | `server/messaging/service.ts`, `server/modules/messaging/core/`, `server/modules/messaging/contacts/`, `server/modules/messaging/conversations/`, `server/modules/messaging/messages/`, `server/modules/messaging/handoff/`, `server/modules/messaging/preferences/` | `A`, `B`, `C`, `D`, `E`, `F`, `G` | Preserve inbox, search, unread, realtime, contact identity resolution, conversation listing, message persistence, handoff status transitions and preference memory while the facade keeps compatibility |
| Outbox | `outbox` | outbound queue and delivery code | `A`, `C`, `D`, `E`, `F`, `G`, `J` | Preserve retry and dedupe |
| WhatsApp | `whatsapp` | WhatsApp panel and webhook surface | `A`, `B`, `C`, `E`, `F`, `G`, `J` | Preserve status, send-test and diagnostics |
| Instagram | `instagram` | Instagram settings and webhook surface | `A`, `B`, `C`, `E`, `F`, `G`, `J` | Preserve multi-instance support |
| Telegram gerencial | `telegram-manager` | `server/messaging/telegramAssistant.ts`, `/menu-real/telegram/*` | `A`, `B`, `C`, `D`, `E`, `F`, `G`, `J` | Preserve manager approvals, clarifications, alerts and media |
| Site chat | `site-chat` | public chat bridge and site flow | `A`, `B`, `C`, `D`, `E`, `F`, `G`, `H`, `J` | Preserve public chat and routing |
| IA publica / concierge | `ai-concierge` | reply composer and AI routing | `A`, `B`, `D`, `E`, `F`, `G`, `J` | Preserve governed AI and handoff |
| Suporte interno | `support-agent` | `/api/support/*` and support UI | `A`, `B`, `C`, `D`, `E`, `F`, `G`, `J` | Preserve tools, scan and approvals |
| Site publico / snapshot | `public-site-api` | public site routes and snapshot APIs | `A`, `C`, `F`, `G`, `H` | Preserve public entrypoints |
| Conteudo publico | `content` | menus, media and public copy | `A`, `C`, `F`, `G`, `H` | Preserve content and media surfaces |
| Manutencao | `maintenance` | cleanup and maintenance routes | `A`, `B`, `C`, `E`, `F`, `G`, `J` | Preserve dry-run and protected cleanup |
