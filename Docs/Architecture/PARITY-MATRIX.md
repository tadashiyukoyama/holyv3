# Parity Matrix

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

## Matrix

Phase 8 is blocked until `Docs/Architecture/FUNCTIONAL-FLOW-PARITY-MATRIX.md` is approved. The settings refactor cannot start with only module-level parity.

The final pre-gate inventory is now backed by the following annexes:

- [API-ROUTE-MATRIX.md](API-ROUTE-MATRIX.md)
- [RBAC-ACTION-MATRIX.md](RBAC-ACTION-MATRIX.md)
- [DATA-FIELD-INVENTORY.md](DATA-FIELD-INVENTORY.md)
- [STATE-MACHINES.md](STATE-MACHINES.md)
- [ALERTS-CATALOG.md](ALERTS-CATALOG.md)
- [FLOW-ACCEPTANCE-CRITERIA.md](FLOW-ACCEPTANCE-CRITERIA.md)
- [FILE-TEST-TRACEABILITY.md](FILE-TEST-TRACEABILITY.md)
- [PUBLIC-SITE-INVENTORY.md](PUBLIC-SITE-INVENTORY.md)
- [CLASSIFICATION.md](CLASSIFICATION.md)
- [PRODUCTION-RISK-REGISTER.md](PRODUCTION-RISK-REGISTER.md)

| Inventory area | Module target | Main files | Annexes | Parity note |
| --- | --- | --- | --- | --- |
| Central de atendimento | `messaging-core + contacts + conversations + messages + handoff + preferences + public-chat + replies` | `server/messaging/service.ts`, `server/modules/messaging/core/`, `server/modules/messaging/contacts/`, `server/modules/messaging/conversations/`, `server/modules/messaging/messages/`, `server/modules/messaging/handoff/`, `server/modules/messaging/preferences/`, `server/modules/messaging/public-chat/`, `server/modules/messaging/replies/` | `A`, `B`, `C`, `D`, `E`, `F`, `G` | Preserve inbox, search, unread, realtime, contact identity resolution, conversation listing, message persistence, handoff status transitions, preference memory, public-chat metadata/session normalization and public reply helpers while the facade keeps compatibility |
| Configuracoes / settings | `settings` | `client/src/pages/Configuracoes.tsx`, `client/src/features/settings/SettingsPage.tsx`, `server/routes/settings.ts`, `server/modules/settings/`, `server/messaging/settings.ts`, `shared/settingsSecrets.ts` | `A`, `B`, `C`, `D`, `F`, `G`, `I`, `J` | Phase 8.1 extracted the backend settings boundary and redaction baseline into `server/modules/settings/`; Phase 8.2 extracted the frontend shell into `client/src/features/settings/SettingsPage.tsx` while `client/src/pages/Configuracoes.tsx` remains a compatibility wrapper; Phase 8 remains blocked by the functional-flow parity matrix; preserve horarios, tempo medio, bloqueios por unidade, branding, logo, colors, restaurant/chef/location, channel diagnostics, prompts, webhooks, Instagram multi-instance, Telegram and Site Chat while secrets stay redacted |
| Outbox | `outbox` | outbound queue and delivery code | `A`, `C`, `D`, `E`, `F`, `G`, `J` | Preserve retry and dedupe |
| WhatsApp | `whatsapp` | WhatsApp panel and webhook surface | `A`, `B`, `C`, `E`, `F`, `G`, `J` | Preserve status, send-test and diagnostics |
| Instagram | `instagram` | Instagram settings and webhook surface | `A`, `B`, `C`, `E`, `F`, `G`, `J` | Preserve multi-instance support |
| Mesas / tables | `tables` | `server/routes/tables.ts`, `server/modules/tables/routes.ts`, `server/modules/tables/schemas.ts`, `server/modules/tables/service.ts`, `server/modules/tables/repository.ts`, `server/modules/tables/occupancy.ts`, `server/modules/tables/movement.ts`, `server/modules/tables/merge.ts`, `server/modules/tables/split.ts`, `server/modules/tables/vacate.ts`, `server/modules/tables/policies.ts`, `client/src/pages/Mesas.tsx`, `client/src/features/tables/TablesPage.tsx`, `client/src/features/tables/RoomSelector.tsx`, `client/src/features/tables/TableMap.tsx`, `client/src/features/tables/TableCard.tsx`, `client/src/features/tables/TableDetailsPanel.tsx`, `client/src/features/tables/DailyReservationsPanel.tsx`, `client/src/features/tables/AssignableItemsPanel.tsx`, `client/src/features/tables/tableTimers.ts`, `client/src/features/tables/tableDragDrop.ts` | `A`, `B`, `C`, `D`, `E`, `F`, `G`, `I` | Preserve rooms, map layout, drag-and-drop, merge/split, vacate, occupancy, table details, timers, daily reservations and payloads while `Mesas.tsx` is now a thin wrapper and the feature shell lives in dedicated frontend modules |
| Reservas / reservations | `reservations` | `server/routes/reservations.ts`, `server/reservations/service.ts`, `server/reservations/rules.ts`, `server/reservations/rooms.ts`, `server/modules/reservations/routes.ts`, `server/modules/reservations/schemas.ts`, `server/modules/reservations/service.ts`, `server/modules/reservations/repository.ts`, `server/modules/reservations/rules.ts`, `server/modules/reservations/capacity.ts`, `server/modules/reservations/concurrency.ts`, `server/modules/reservations/alerts.ts`, `server/modules/reservations/reminders.ts`, `server/modules/reservations/checkIn.ts`, `server/modules/reservations/cancel.ts`, `server/modules/reservations/returnToQueue.ts`, `client/src/pages/Reservas.tsx`, `client/src/features/reservations/ReservationsPage.tsx`, `client/src/features/reservations/ReservationForm.tsx`, `client/src/features/reservations/ReservationList.tsx`, `client/src/features/reservations/ReservationMetrics.tsx`, `client/src/features/reservations/ReservationStatusBadge.tsx` | `A`, `B`, `C`, `D`, `G`, `I`, `J` | Phase 6.4 has now extracted alerts, reminders and concurrency into dedicated boundaries while the legacy route/service/rules facades keep compatibility, and Phase 6.5 has now extracted the frontend reservations shell into dedicated feature modules while `Reservas.tsx` remains a thin wrapper | Preserve create/edit/delete/check-in/return-to-queue/origin-capacity-hour plus the tables/waitlist/customers/messaging contracts, reservation alerts, reminders and day-lock concurrency while the reservation module boundary and frontend shell become explicit |
| Waitlist | `waitlist` | `server/routes/waitlist.ts`, `server/waitlist/service.ts`, `server/modules/waitlist/` | `A`, `B`, `C`, `D`, `G`, `I` | Phase 7.1 has now extracted the waitlist backend core/routes/schemas/service/repository into `server/modules/waitlist/` while the legacy route and service facades keep compatibility, and Phase 7.4 keeps those facades explicit in the final closure | Preserve waiting/contacted/seated/cancelled, manual creation, mark contacted and cancel while waitlist remains a clear backend boundary |
| Assign | `assign` | `server/routes/assign.ts`, `server/modules/assign/` | `A`, `B`, `C`, `D`, `G`, `I` | Phase 7.2 extracted the assign orchestration into `server/modules/assign/` while the route facade keeps compatibility, and Phase 7.4 proved the rollback/consistency boundary on top of the existing reservation-day lock | Preserve seated conversion between waitlist, reservation, table and customer while assign remains transacted and compatible |
| Fila / waitlist frontend | `waitlist` | `client/src/pages/Fila.tsx`, `client/src/features/waitlist/WaitlistPage.tsx`, `client/src/features/waitlist/WaitlistForm.tsx`, `client/src/features/waitlist/WaitlistList.tsx`, `client/src/features/waitlist/WaitlistStatusBadge.tsx` | `A`, `B`, `C`, `D`, `F`, `G`, `I` | Phase 7.3 extracted the frontend waitlist shell into dedicated feature modules while `Fila.tsx` remains a compatibility wrapper, and Phase 7.4 closes the branch with the wrapper still intact | Preserve manual queue creation, waiting/contacted/seated/cancelled states, mark contacted, cancel, seat, room filters, visual badges and API payloads while the waitlist page shell stays explicit |
| Telegram manager records | `telegram-manager records` | `server/messaging/managerRecords.ts`, `server/modules/channels/telegram-manager/tasks/`, `server/modules/channels/telegram-manager/documents/`, `server/modules/channels/telegram-manager/contacts/` | `A`, `B`, `C`, `D`, `G`, `J` | Preserve manager task/document/contact persistence, relay suppression and facade compatibility while the new modules keep the inventory-aligned contracts |
| Telegram gerencial | `telegram-manager` | `server/messaging/telegramAssistant.ts`, `server/modules/channels/telegram-manager/formatting/`, `server/modules/channels/telegram-manager/alerts/`, `server/modules/channels/telegram-manager/approvals/`, `server/modules/channels/telegram-manager/assistant/`, `server/modules/channels/telegram-manager/media/`, `server/modules/channels/telegram-manager/reports/`, `server/modules/channels/telegram-manager/webhook/`, `/menu-real/telegram/*` | `A`, `B`, `C`, `D`, `E`, `F`, `G`, `J` | Preserve manager approvals, clarifications, alerts, assistant prompt/resolution, media ingestion, report generation and webhook parsing while the facade keeps orchestration compatibility |
| Site chat | `site-chat` | public chat bridge and site flow | `A`, `B`, `C`, `D`, `E`, `F`, `G`, `H`, `J` | Preserve public chat and routing |
| IA publica / concierge | `ai-concierge` | reply composer and AI routing | `A`, `B`, `D`, `E`, `F`, `G`, `J` | Preserve governed AI and handoff |
| Suporte interno | `support-agent` | `/api/support/*` and support UI | `A`, `B`, `C`, `D`, `E`, `F`, `G`, `J` | Preserve tools, scan and approvals |
| Site publico / snapshot | `public-site-api` | public site routes and snapshot APIs | `A`, `C`, `F`, `G`, `H` | Preserve public entrypoints |
| Conteudo publico | `content` | menus, media and public copy | `A`, `C`, `F`, `G`, `H` | Preserve content and media surfaces |
| Manutencao | `maintenance` | cleanup and maintenance routes | `A`, `B`, `C`, `E`, `F`, `G`, `J` | Preserve dry-run and protected cleanup |
