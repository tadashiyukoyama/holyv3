# Parity Matrix

## Annex legend

- `A` routes/API
- `B` data schemas and migrations
- `C` state and lifecycle
- `D` policies and routing decisions
- `E` realtime and events
- `F` UI and page shells
- `G` persistence and repository behavior
- `H` public site and content
- `I` tooling and validation
- `J` external integrations and side effects

## Matrix

| Inventory area | Module target | Main files | Annexes | Parity note |
| --- | --- | --- | --- | --- |
| Central de atendimento | `messaging-core + contacts + conversations + messages + handoff + preferences + public-chat + replies` | `server/messaging/service.ts`, `server/modules/messaging/core/`, `server/modules/messaging/contacts/`, `server/modules/messaging/conversations/`, `server/modules/messaging/messages/`, `server/modules/messaging/handoff/`, `server/modules/messaging/preferences/`, `server/modules/messaging/public-chat/`, `server/modules/messaging/replies/` | `A`, `B`, `C`, `D`, `E`, `F`, `G` | Preserve inbox, search, unread, realtime, contact identity resolution, conversation listing, message persistence, handoff status transitions, preference memory, public-chat metadata/session normalization and public reply helpers while the facade keeps compatibility |
| Outbox | `outbox` | outbound queue and delivery code | `A`, `C`, `D`, `E`, `F`, `G`, `J` | Preserve retry and dedupe |
| WhatsApp | `whatsapp` | WhatsApp panel and webhook surface | `A`, `B`, `C`, `E`, `F`, `G`, `J` | Preserve status, send-test and diagnostics |
| Instagram | `instagram` | Instagram settings and webhook surface | `A`, `B`, `C`, `E`, `F`, `G`, `J` | Preserve multi-instance support |
| Mesas / tables | `tables` | `server/routes/tables.ts`, `server/modules/tables/routes.ts`, `server/modules/tables/schemas.ts`, `server/modules/tables/service.ts`, `server/modules/tables/repository.ts`, `server/modules/tables/occupancy.ts`, `server/modules/tables/movement.ts`, `server/modules/tables/merge.ts`, `server/modules/tables/split.ts`, `server/modules/tables/vacate.ts`, `server/modules/tables/policies.ts`, `client/src/pages/Mesas.tsx`, `client/src/features/tables/TablesPage.tsx`, `client/src/features/tables/RoomSelector.tsx`, `client/src/features/tables/TableMap.tsx`, `client/src/features/tables/TableCard.tsx`, `client/src/features/tables/TableDetailsPanel.tsx`, `client/src/features/tables/DailyReservationsPanel.tsx`, `client/src/features/tables/AssignableItemsPanel.tsx`, `client/src/features/tables/tableTimers.ts`, `client/src/features/tables/tableDragDrop.ts` | `A`, `B`, `C`, `D`, `E`, `F`, `G`, `I` | Preserve rooms, map layout, drag-and-drop, merge/split, vacate, occupancy, table details, timers, daily reservations and payloads while `Mesas.tsx` is now a thin wrapper and the feature shell lives in dedicated frontend modules |
| Reservas / reservations | `reservations` | `server/routes/reservations.ts`, `server/reservations/service.ts`, `server/reservations/rules.ts`, `server/reservations/rooms.ts`, `server/modules/reservations/routes.ts`, `server/modules/reservations/schemas.ts`, `server/modules/reservations/service.ts`, `server/modules/reservations/repository.ts`, `server/modules/reservations/rules.ts`, `server/modules/reservations/capacity.ts`, `server/modules/reservations/concurrency.ts`, `server/modules/reservations/alerts.ts`, `server/modules/reservations/reminders.ts`, `server/modules/reservations/checkIn.ts`, `server/modules/reservations/cancel.ts`, `server/modules/reservations/returnToQueue.ts`, `client/src/pages/Reservas.tsx`, `client/src/features/reservations/ReservationsPage.tsx`, `client/src/features/reservations/ReservationForm.tsx`, `client/src/features/reservations/ReservationList.tsx`, `client/src/features/reservations/ReservationMetrics.tsx`, `client/src/features/reservations/ReservationStatusBadge.tsx` | `A`, `B`, `C`, `D`, `G`, `I`, `J` | Phase 6.4 has now extracted alerts, reminders and concurrency into dedicated boundaries while the legacy route/service/rules facades keep compatibility, and Phase 6.5 has now extracted the frontend reservations shell into dedicated feature modules while `Reservas.tsx` remains a thin wrapper | Preserve create/edit/delete/check-in/return-to-queue/origin-capacity-hour plus the tables/waitlist/customers/messaging contracts, reservation alerts, reminders and day-lock concurrency while the reservation module boundary and frontend shell become explicit |
| Telegram manager records | `telegram-manager records` | `server/messaging/managerRecords.ts`, `server/modules/channels/telegram-manager/tasks/`, `server/modules/channels/telegram-manager/documents/`, `server/modules/channels/telegram-manager/contacts/` | `A`, `B`, `C`, `D`, `G`, `J` | Preserve manager task/document/contact persistence, relay suppression and facade compatibility while the new modules keep the inventory-aligned contracts |
| Telegram gerencial | `telegram-manager` | `server/messaging/telegramAssistant.ts`, `server/modules/channels/telegram-manager/formatting/`, `server/modules/channels/telegram-manager/alerts/`, `server/modules/channels/telegram-manager/approvals/`, `server/modules/channels/telegram-manager/assistant/`, `server/modules/channels/telegram-manager/media/`, `server/modules/channels/telegram-manager/reports/`, `server/modules/channels/telegram-manager/webhook/`, `/menu-real/telegram/*` | `A`, `B`, `C`, `D`, `E`, `F`, `G`, `J` | Preserve manager approvals, clarifications, alerts, assistant prompt/resolution, media ingestion, report generation and webhook parsing while the facade keeps orchestration compatibility |
| Site chat | `site-chat` | public chat bridge and site flow | `A`, `B`, `C`, `D`, `E`, `F`, `G`, `H`, `J` | Preserve public chat and routing |
| IA publica / concierge | `ai-concierge` | reply composer and AI routing | `A`, `B`, `D`, `E`, `F`, `G`, `J` | Preserve governed AI and handoff |
| Suporte interno | `support-agent` | `/api/support/*` and support UI | `A`, `B`, `C`, `D`, `E`, `F`, `G`, `J` | Preserve tools, scan and approvals |
| Site publico / snapshot | `public-site-api` | public site routes and snapshot APIs | `A`, `C`, `F`, `G`, `H` | Preserve public entrypoints |
| Conteudo publico | `content` | menus, media and public copy | `A`, `C`, `F`, `G`, `H` | Preserve content and media surfaces |
| Manutencao | `maintenance` | cleanup and maintenance routes | `A`, `B`, `C`, `E`, `F`, `G`, `J` | Preserve dry-run and protected cleanup |
