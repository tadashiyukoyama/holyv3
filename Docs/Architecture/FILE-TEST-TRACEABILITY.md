# File / Test Traceability

This document connects flow, frontend, backend, tables/state, tests and smoke.
It is documentation only and does not start Phase 8.

Use it together with:

- [FUNCTIONAL-FLOW-PARITY-MATRIX.md](FUNCTIONAL-FLOW-PARITY-MATRIX.md)
- [API-ROUTE-MATRIX.md](API-ROUTE-MATRIX.md)
- [RBAC-ACTION-MATRIX.md](RBAC-ACTION-MATRIX.md)
- [DATA-FIELD-INVENTORY.md](DATA-FIELD-INVENTORY.md)
- [STATE-MACHINES.md](STATE-MACHINES.md)
- [FLOW-ACCEPTANCE-CRITERIA.md](FLOW-ACCEPTANCE-CRITERIA.md)

| Flow(s) | Frontend | Backend | Tables / state | Primary tests | Smoke |
| --- | --- | --- | --- | --- | --- |
| `1, 3, 4, 5, 6, 7, 8, 9, 10, 44, 45` | `client/src/pages/Mesas.tsx`, `client/src/features/tables/*` | `server/routes/tables.ts`, `server/modules/tables/*`, `server/routes/occupancy.ts`, `server/routes/assign.ts` | `tables`, `table_groups`, `dining_rooms`, `reservations`, occupancy state | `server/routes/tables.test.ts`, `server/routes/tables.atomicity.test.ts`, `server/routes/occupancy.test.ts`, `server/routes/assign.test.ts` | Tables page smoke: map, move, merge, split, vacate, occupancy, daily reservations |
| `2, 13, 18, 19, 30` | site pages, `site/client/src/components/*`, public chat widgets | `server/routes/public.ts`, `server/routes/messaging-webhooks.ts`, public site bridge | `restaurant_events`, public snapshot data, `messaging_conversations`, `messaging_messages` | `server/messaging/publicReplyRouting.test.ts`, `server/messaging/publicInboundQueue.test.ts`, `server/messaging/publicResponseTools.test.ts` | Public site smoke: home, menu, events, reservation form, site chat |
| `11, 12, 14, 15` | `client/src/pages/Agenda.tsx`, `client/src/pages/Eventos.tsx`, `client/src/pages/Cupons.tsx` | `server/routes/events.ts`, `server/routes/coupons.ts`, `server/routes/public.ts` | `restaurant_events`, `coupons` | route smoke + public content regression suites | Agenda / events / coupon smoke |
| `20, 21, 22, 23, 24` | `client/src/pages/WhatsApp.tsx` and the central messaging UI | `server/messaging/service.ts`, `server/modules/messaging/*`, `server/messaging/outbound.ts`, `server/messaging/actionOutbox.ts` | `messaging_conversations`, `messaging_messages`, `messaging_action_outbox`, `support_audit` | `server/messaging/service.test.ts`, `server/messaging/outbound.test.ts`, `server/messaging/actionOutbox.test.ts`, `server/messaging/conversationState.test.ts`, `server/messaging/messagingUiClientContract.test.ts` | Central inbox smoke: search, unread, handoff, send, retry |
| `25, 26` | `client/src/pages/WhatsApp.tsx`, `client/src/pages/Configuracoes.tsx` | `server/routes/whatsapp.ts`, `server/routes/messaging-webhooks.ts`, `server/messaging/instagramInstances.ts` | `messaging_channels`, `messaging_messages` | `server/routes/whatsapp.test.ts`, `server/routes/messaging-webhooks.test.ts`, `server/messaging/instagramInstances.test.ts` | WhatsApp / Instagram live channel smoke |
| `27, 28, 29, 46, 47` | Telegram manager UI / executive surfaces | `server/messaging/telegramAssistant.ts`, `server/modules/channels/telegram-manager/*`, `server/messaging/managerRecords.ts` | `messaging_alerts`, `manager_tasks`, `manager_documents`, `manager_contacts` | `server/modules/channels/telegram-manager/alerts/service.test.ts`, `approvals/service.test.ts`, `assistant/service.test.ts`, `tasks/service.test.ts`, `documents/service.test.ts`, `contacts/service.test.ts`, `media/service.test.ts`, `reports/service.test.ts`, `webhook/service.test.ts` | Telegram manager smoke: alerts, approvals, tasks, documents, media and reports |
| `31, 32` | `client/src/pages/Suporte.tsx` and operational support tooling | `server/routes/support.ts`, `server/routes/maintenance.ts` | `support_audit`, `support_messages` | `server/routes/support.test.ts`, `server/routes/maintenance.test.ts` | Support / dry-run smoke |
| `33, 34, 35, 36, 37, 38, 39` | `client/src/pages/Configuracoes.tsx` | `server/routes/settings.ts`, `server/shared/settingsSecrets.ts`, `server/routes/whatsapp.ts`, `server/routes/messaging.ts` | `settings`, `messaging_channels`, `messaging_channels.config` | `server/routes/settings.test.ts`, `server/shared/settingsSecrets.test.ts`, `server/routes/whatsapp.test.ts`, `server/messaging/messagingUiClientContract.test.ts` | Settings smoke: hours, branding, channels, prompts, webhooks, diagnostics, redaction |
| `41, 42, 43` | `client/src/pages/Login.tsx`, `client/src/pages/Dashboard.tsx`, `client/src/pages/Clientes.tsx` | `server/routes/auth.ts`, `server/routes/customers.ts`, dashboard data feeds | `users`, `customers`, dashboard snapshot data | `server/routes/auth.test.ts`, `server/auth/permissions.test.ts`, `server/routes/customers.test.ts` | Auth / dashboard / CRM smoke |
| `48` | Reservations page and reminder-related operational surfaces | `server/modules/reservations/reminders.ts`, `server/modules/reservations/service.ts`, `server/routes/reservations.ts` | `reservations`, reminder jobs, delivery state | `server/messaging/reservationReminders.test.ts`, `server/routes/reservations.test.ts`, `server/routes/reservations.returnToQueue.test.ts` | Reminder scheduling smoke |
| `49` | Central messaging UI and small badges / unread indicators | `server/messaging/service.ts`, `server/messaging/messagingUiClientContract.test.ts` | `messaging_messages`, unread counts, conversation snapshots | `server/messaging/messagingUiClientContract.test.ts`, `server/messaging/conversationState.test.ts` | Central notification smoke |

## Notes

- Traceability is intentionally grouped by flow family so it stays readable and still points to real files and real tests.
- Any new flow or module should add a new row here before the phase is considered closed.
- The `Smoke` column is the minimum manual or browser/API proof expected when a phase is about to close.
