# Flow Acceptance Criteria

This document turns the functional-flow matrix into a concise acceptance checklist.
It is documentation only and does not start Phase 8.

Use it together with:

- [FUNCTIONAL-FLOW-PARITY-MATRIX.md](FUNCTIONAL-FLOW-PARITY-MATRIX.md)
- [API-ROUTE-MATRIX.md](API-ROUTE-MATRIX.md)
- [RBAC-ACTION-MATRIX.md](RBAC-ACTION-MATRIX.md)
- [DATA-FIELD-INVENTORY.md](DATA-FIELD-INVENTORY.md)
- [STATE-MACHINES.md](STATE-MACHINES.md)
- [FILE-TEST-TRACEABILITY.md](FILE-TEST-TRACEABILITY.md)

## Acceptance checklist by flow

| # | Flow | Acceptance criterion |
| --- | --- | --- |
| 1 | Create manual reservation | Customer, room, date, time, party size and source remain linked and capacity is still enforced. |
| 2 | Public reservation | Public site or chat can still create the reservation while preserving the conversation thread and the returned payload. |
| 3 | Reservation check-in | Check-in keeps the reservation status and table binding coherent. |
| 4 | Cancel reservation | Cancel still frees the flow without breaking the reservation record or customer linkage. |
| 5 | Return reservation to queue | Returning to the queue keeps reservation, waitlist and customer aligned. |
| 6 | Seat waitlist into table | Seating a queue entry stays consistent across waitlist, table, reservation and customer. |
| 7 | Merge tables | Merging still preserves capacity, group lineage and map behavior. |
| 8 | Split tables | Splitting still restores the original composition and visual layout. |
| 9 | Vacate table | Vacating still clears occupancy without losing the table record or layout. |
| 10 | Table timer | Elapsed time and average time remain visible and accurate enough for the attendant. |
| 11 | Unified agenda | Agenda keeps reservations and events together for the current day. |
| 12 | Event CRUD | Create/edit/delete event still updates the administrative and public surfaces correctly. |
| 13 | Publish event publicly | Public site or API can still surface the event snapshot. |
| 14 | Coupon CRUD | Coupon management still persists and remains available to the rest of the system. |
| 15 | Coupon in AI / auto replies | Responses still consider coupon availability when the flow requires it. |
| 16 | Publish menu/site via Telegram | Telegram manager still publishes menu/site content and keeps the executive format. |
| 17 | Receive Telegram media | Media ingestion still works for menu/site publication. |
| 18 | Publish site draft | A draft can still become a public snapshot without exposing internal state. |
| 19 | Read public snapshot | `/api/public/site/snapshot` still exposes the published item and nothing private. |
| 20 | Unified inbox | Inbox list, search, unread and realtime continue to work. |
| 21 | Human handoff | Handoff still moves the conversation to a human in an auditable way. |
| 22 | Resume AI | Retake by AI still clears volatile handoff residue. |
| 23 | Manual message send | Manual outbound still reaches the customer and records delivery state. |
| 24 | Outbox / retry | Retry still deduplicates and does not duplicate sent messages. |
| 25 | WhatsApp inbound/outbound | WhatsApp still ingests, answers and retries with the same public flow behavior. |
| 26 | Instagram multi-instance | Instagram still routes by instance without credential collisions. |
| 27 | Telegram alerts | Telegram manager alerting still looks executive and carries priority. |
| 28 | Telegram approvals | Critical Telegram actions still require approval or clarification. |
| 29 | Telegram tasks/documents/contacts | Manager records still persist and remain linked to source context when present. |
| 30 | Public site chat | Public chat still answers and keeps the same conversation continuity. |
| 31 | Internal support with approval | Support tools remain governed and auditable. |
| 32 | Maintenance dry-run | Cleanup remains dry-run safe and does not touch protected runtime paths. |
| 33 | Operation settings | Settings still save and load without breaking operational hours or house rules. |
| 34 | Branding settings | Branding still persists and renders across the UI. |
| 35 | Channel settings | Channel config still preserves WhatsApp, Instagram, Telegram and site chat. |
| 36 | Prompt settings | Prompt values still save and feed the AI runtime correctly. |
| 37 | Webhook settings | Webhook URLs and secrets still save and remain redacted. |
| 38 | Channel diagnostics | Diagnostics still report real health and do not hide failures. |
| 39 | Secret redaction | Secret values never come back to the UI raw. |
| 40 | Safe deploy | Deploy remains safe, with runtime exclusions preserved. |
| 41 | Login / Auth / RBAC | Login and permission boundaries still block what they should. |
| 42 | Executive dashboard | Dashboard metrics and alerts still reflect runtime reality. |
| 43 | Customers / CRM / export | CRM and export still work and keep history intact. |
| 44 | Create / edit / move table and room | Layout, position and room assignment remain stable. |
| 45 | Automatic occupancy / automatic status | Occupancy and status still match the live seating reality. |
| 46 | Event via Telegram manager | Telegram-created events still persist with the same executive flow. |
| 47 | Menu item via Telegram | Telegram menu changes still publish to the right surface. |
| 48 | Reservation reminders | Reminder scheduling and cancellation still work. |
| 49 | Small central notifications | Unread and inbound notifications remain in sync with realtime. |

## Notes

- This checklist is a compact acceptance annex; the detailed parity matrix is still the source of the flow-by-flow status and phase mapping.
- If one criterion fails, the Guardiao should veto the next phase even if the module boundary itself looks clean.
