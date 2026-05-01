# Alerts Catalog

This document is the alert annex of the Master Inventory Final.
It is documentation only and does not start Phase 8.

Use it together with:

- [FUNCTIONAL-FLOW-PARITY-MATRIX.md](FUNCTIONAL-FLOW-PARITY-MATRIX.md)
- [API-ROUTE-MATRIX.md](API-ROUTE-MATRIX.md)
- [DATA-FIELD-INVENTORY.md](DATA-FIELD-INVENTORY.md)
- [STATE-MACHINES.md](STATE-MACHINES.md)
- [PRODUCTION-RISK-REGISTER.md](PRODUCTION-RISK-REGISTER.md)

## Alert catalog

| Alert | Trigger | Severity | Channel | Owner | Dedupe | Resolution | Source |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `large_reservation` | Reservation create or update exceeds the large-party threshold or needs managerial review | warn | telegram | reservations / manager | caller-level dedupe by reservation context | acknowledge after staff review | `server/modules/reservations/alerts.ts` |
| `capacity_warning` | Reservation or seating flow reaches a tight-capacity condition or cannot find a safe table | warn | telegram | reservations / tables | caller-level dedupe by reservation/date/room | resolve after manual seating or alternate capacity choice | `server/modules/reservations/alerts.ts` |
| `public_knowledge_gap` | Public question needs manager clarification because the knowledge base cannot answer safely | info | telegram | messaging / support | conversation-level dedupe | resolve after the missing answer is provided | `server/messaging/service.ts` |
| `complaint_urgent` | Urgent complaint arrives in the support/service sector | high | telegram | support / manager | conversation-level dedupe | resolve after human takeover and follow-up | `server/messaging/service.ts` |
| `career_application` | Career flow reaches a completed candidate submission | info | telegram | support / manager | application-level dedupe | resolve after the application is registered | `server/messaging/careerConversation.ts` |
| `telegram_executor_pending_preserved` | Telegram executive flow ends with a pending action still open | warn | telegram | telegram-manager | task-level dedupe | resolve when the pending step is completed or cleared | `server/messaging/telegramAssistant.ts` |
| `telegram_executor_reclarified` | A pending Telegram executive action needs another clarification after a failed execution attempt | warn | telegram | telegram-manager | task-level dedupe | resolve after the new clarification is answered | `server/messaging/telegramAssistant.ts` |
| `telegram_executor_error` | Telegram executive execution fails with an unexpected error | danger | telegram | telegram-manager | task-level dedupe | resolve after the error is investigated and retried safely | `server/messaging/telegramAssistant.ts` |
| `reservation_reminder_same_day` | Same-day reservation reminder is due | info | reminder worker / channel bridge | reservations | reminder job key and date window | resolve after the reminder is sent or cancelled | `server/messaging/reservationReminders.ts` |
| `reservation_reminder_one_hour_before` | One-hour-before reservation reminder is due | info | reminder worker / channel bridge | reservations | reminder job key and date window | resolve after the reminder is sent or cancelled | `server/messaging/reservationReminders.ts` |

## Notes

- The alerts table has no dedicated dedupe column in the schema. For alert rows, dedupe is handled by the caller or by the related outbox/job key when a relay is repeated.
- Reservation reminders are adjacent operational notifications and are included here because they are part of the Master Inventory Final, even though they are not stored as rows in `messaging_alerts`.
- Telegram manager alerts remain executive notifications, not customer-facing chat messages.
