# API Route Matrix

This document is the API annex of the Master Inventory Final.
It is documentation only and does not start Phase 8.

Use it together with:

- [FUNCTIONAL-FLOW-PARITY-MATRIX.md](FUNCTIONAL-FLOW-PARITY-MATRIX.md)
- [RBAC-ACTION-MATRIX.md](RBAC-ACTION-MATRIX.md)
- [DATA-FIELD-INVENTORY.md](DATA-FIELD-INVENTORY.md)
- [STATE-MACHINES.md](STATE-MACHINES.md)
- [ALERTS-CATALOG.md](ALERTS-CATALOG.md)
- [FLOW-ACCEPTANCE-CRITERIA.md](FLOW-ACCEPTANCE-CRITERIA.md)
- [FILE-TEST-TRACEABILITY.md](FILE-TEST-TRACEABILITY.md)
- [PUBLIC-SITE-INVENTORY.md](PUBLIC-SITE-INVENTORY.md)
- [PRODUCTION-RISK-REGISTER.md](PRODUCTION-RISK-REGISTER.md)

## Legend

- `Auth` means the explicit guard found in the route file or the access mode used by the route family.
- `Role` means the intended caller group in the inventory, even when the route file uses an internal bridge instead of a strict middleware check.
- `Status` is the runtime posture, not a phase label.
- `Risk` is the chance of silent loss or unexpected access if this route drifts.

| Method | Path | Auth / role | Body / query | Response | Risk | Status | Source |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `POST` | `/api/auth/login` | public | body: `email`, `password` | `{ token, user }` | medium | active | `server/routes/auth.ts` |
| `GET` | `/api/auth/me` | auth middleware | none | `{ user }` | low | active | `server/routes/auth.ts` |
| `GET` | `/api/settings` | `settings:read` -> admin, manager, support, viewer | none | `{ settings }` with redaction rules | high | guarded | `server/routes/settings.ts` |
| `POST` | `/api/settings` | `settings:write` -> admin, manager | body: record of setting keys/values | `{ ok: true }` | high | guarded | `server/routes/settings.ts` |
| `PATCH` | `/api/messaging/channels/instagram` | `settings:write` -> admin, manager | body: channel config patch | `{ ok: true }` | high | guarded | `server/routes/messaging.ts` |
| `GET/POST/PUT/DELETE` | `/api/customers` | `customers:read` / `customers:write` -> admin, manager, attendant, support, viewer(read) | GET query `q`; create/update body with `name`, `company`, `phone`, `notes` | `{ customers }`, `{ customer }`, `{ ok: true }` | medium | active | `server/routes/customers.ts` |
| `GET/POST/PUT/DELETE` | `/api/events` | auth middleware / authenticated roles | GET query `houseKey`; create/update body with `title`, `eventDate`, `houseKey`, `notes` | `{ events }`, `{ event }`, `{ ok: true }` | medium | guarded | `server/routes/events.ts` |
| `GET/POST/PUT` | `/api/coupons` | auth middleware / authenticated roles | body with `code`, `description`, `couponType`, `discountPercent`, `minimumPartySize`, `appliesToBirthday`, `active` | `{ coupons }`, `{ coupon }` | medium | guarded | `server/routes/coupons.ts` |
| `GET` | `/api/reservations` | `reservations:read` -> admin, manager, attendant, support, viewer | query `date`, `roomId` | `{ reservations }` | high | active | `server/routes/reservations.ts` |
| `POST/PUT` | `/api/reservations` and `/api/reservations/:id` | `reservations:write` -> admin, manager, attendant | create/update body with customer, room, date/time, party size, status, table info and source | `{ reservation }` / `{ reservations }` bundle depending on route | high | active | `server/routes/reservations.ts` |
| `POST` | `/api/reservations/:id/check-in`, `/api/reservations/:id/return-to-queue`, `/api/reservations/:id/cancel` | `reservations:write` -> admin, manager, attendant | action-only | updated reservation / queue result | high | active | `server/routes/reservations.ts` |
| `DELETE` | `/api/reservations/:id` | `reservations:delete` -> admin, manager | action-only | `{ ok: true, reservation }` | high | guarded | `server/routes/reservations.ts` |
| `GET/POST/PUT` | `/api/waitlist` | `waitlist:read` / `waitlist:write` -> admin, manager, attendant, support, viewer(read) | GET query `roomId`; create/update body with `customerName`, `customerPhone`, `roomId`, `partySize`, `status`, `notes` | `{ waitlist }`, `{ waitlistItem }` | medium | active | `server/routes/waitlist.ts` |
| `POST` | `/api/waitlist/:id/cancel` | `waitlist:write` -> admin, manager, attendant | action-only | updated waitlist row | medium | active | `server/routes/waitlist.ts` |
| `POST` | `/api/assign/table` | operational assign flow, route-level auth is inherited/implicit | body with `source_type`, `source_id`, `table_id`, `reservation_date`, `reservation_time` | seat / assign result | high | active | `server/routes/assign.ts` |
| `GET` | `/api/tables/rooms`, `/api/tables` | `tables:read` -> admin, manager, attendant, support, viewer | optional query `roomId` for tables | `{ rooms }`, `{ tables }` | medium | active | `server/routes/tables.ts`, `server/modules/tables/routes.ts` |
| `POST/PUT` | `/api/tables/rooms`, `/api/tables` | `tables:write` -> admin, manager, attendant | room/table create or update body | `{ room }`, `{ table }` | medium | guarded | `server/modules/tables/routes.ts` |
| `POST` | `/api/tables/:id/move`, `/merge`, `/split`, `/vacate` | `tables:dangerous` -> admin, manager | movement / merge / split / vacate body | `{ table }` or group result | high | guarded | `server/modules/tables/routes.ts` |
| `DELETE` | `/api/tables/:id` | `tables:dangerous` -> admin, manager | action-only | `{ ok: true }` | high | guarded | `server/modules/tables/routes.ts` |
| `GET` | `/api/occupancy` | public / read-only operational | query `date`, `time`, optional `roomId` | occupancy snapshot | medium | active | `server/routes/occupancy.ts` |
| `GET` | `/api/messaging/status`, `/api/messaging/channels` | `messaging:read` -> admin, manager, support, viewer | none | status payload, channels list | high | active | `server/routes/messaging.ts` |
| `GET` | `/api/messaging/contacts`, `/conversations`, `/conversations/:id`, `/alerts`, `/tasks`, `/documents`, `/manager-contacts` | route-family access is inherited; intended for admin/manager/support | list/detail queries, optional filters | list/detail bundles | high | active | `server/routes/messaging.ts` |
| `POST` | `/api/messaging/inbound`, `/outbound`, `/outbound/:id/retry`, `/conversations/:id/status`, `/manager/task`, `/manager/document`, `/manager/alert` | route-family access is inherited; intended for manager/support/automation | inbound/outbound payloads, status patch, manager record bodies | enqueue / persist result | high | active | `server/routes/messaging.ts` |
| `GET` | `/webhooks/messaging/:channelCode` | public challenge verification | query challenge params from Meta | challenge echo | high | guarded | `server/routes/messaging-webhooks.ts` |
| `POST` | `/webhooks/messaging/telegram` | secret header / telegram manager bridge | webhook payload | webhook ack | high | guarded | `server/routes/messaging-webhooks.ts` |
| `POST` | `/webhooks/messaging/:channelCode` | secret header / provider webhook bridge | inbound webhook payload | webhook ack | high | guarded | `server/routes/messaging-webhooks.ts` |
| `GET` | `/api/whatsapp/status` | `whatsapp:read` -> admin, manager, support | none | status / diagnostics | medium | guarded | `server/routes/whatsapp.ts` |
| `POST` | `/api/whatsapp/send-test` | `whatsapp:test` -> admin, manager, support | test body | send-test result | medium | guarded | `server/routes/whatsapp.ts` |
| `GET` | `/api/public/site/snapshot`, `/api/public/events`, `/api/public/reservations`, `/api/public/site-chat` | public | public site query/body shapes | public snapshot, events, reservation result, chat result | high | public | `server/routes/public.ts` |
| `GET/POST` | `/api/support/tools`, `/api/support/history`, `/api/support/scan`, `/api/support/tool`, `/api/support/chat` | `support:read` / `support:execute` -> admin, support, manager(read where allowed) | tool params, chat payload, scan args | tools, history, scan result, tool result, chat reply | high | guarded | `server/routes/support.ts` |
| `POST` | `/api/admin/maintenance/cleanup-test-data` | `maintenance:admin` -> admin only | cleanup params | cleanup result | high | guarded | `server/routes/maintenance.ts` |
| `GET` | `/api/health`, `/api/health/readiness`, `/api/health/liveness` | public | none | health snapshot | low | active | `server/routes/health.ts` |

## Notes

- The messaging route family has some handlers that rely on inherited or internal access instead of an explicit permission check in the file. This is recorded as an inventory risk until the boundary is tightened in a later phase.
- `server/_core/index.ts` mounts the auth-protected API family under `/api`, so `events` and `coupons` are authenticated routes even without route-level permission guards.
- Messaging webhooks are mounted at `/webhooks/messaging`, not under `/api/webhooks/messaging`.
- Public routes are intentionally separated from authenticated routes so the route matrix can be used as a smoke checklist before any future settings refactor.
- The tables, reservations and waitlist route families are the highest-risk API surfaces because they affect seat allocation, capacity, and customer-visible state.
