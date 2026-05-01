# RBAC Action Matrix

This document is the permission annex of the Master Inventory Final.
It is documentation only and does not start Phase 8.

Use it together with:

- [FUNCTIONAL-FLOW-PARITY-MATRIX.md](FUNCTIONAL-FLOW-PARITY-MATRIX.md)
- [API-ROUTE-MATRIX.md](API-ROUTE-MATRIX.md)
- [DATA-FIELD-INVENTORY.md](DATA-FIELD-INVENTORY.md)
- [STATE-MACHINES.md](STATE-MACHINES.md)
- [FLOW-ACCEPTANCE-CRITERIA.md](FLOW-ACCEPTANCE-CRITERIA.md)
- [PRODUCTION-RISK-REGISTER.md](PRODUCTION-RISK-REGISTER.md)

## Role summary

The code defines these roles today:

- `admin`
- `manager`
- `attendant`
- `support`
- `viewer`

The inventory treats `public` as an access category, not a user role.

| Role | Main capabilities | Notes |
| --- | --- | --- |
| `admin` | Full access to settings, customers, reservations, tables, waitlist, support, maintenance and messaging | Highest privilege; all operational actions should remain auditable |
| `manager` | Settings read/write, customers, reservations, tables, waitlist, messaging read, support read, WhatsApp read, Telegram manager flows | Broad operator role for the executive console |
| `attendant` | Customers, reservations, tables, waitlist and assign flows | Floor staff role; should not receive destructive settings access |
| `support` | Read-only diagnostics plus support execution, WhatsApp diagnostics/test and messaging read | Can inspect and execute governed support tools |
| `viewer` | Read-only access to inventory pages that expose list/detail data | Present in code as a limited read role |
| `public` | Site, public reservations, public events, public chat and transport webhooks | No login; some transport routes use secret headers |

## Action matrix

| Action | Permission / access mode | Roles allowed | Route/file anchors | Risk | Status |
| --- | --- | --- | --- | --- | --- |
| Authenticate and read own session | public login + auth middleware | public login, then any authenticated role | `server/routes/auth.ts` | medium | active |
| Read settings | `settings:read` | admin, manager, support, viewer | `server/routes/settings.ts` | high | guarded |
| Write settings | `settings:write` | admin, manager | `server/routes/settings.ts` | high | guarded |
| Redacted channel config patch | `settings:write` | admin, manager | `server/routes/messaging.ts`, `server/routes/settings.ts` | high | guarded |
| Read customers | `customers:read` | admin, manager, attendant, support, viewer | `server/routes/customers.ts` | medium | active |
| Write customers | `customers:write` | admin, manager, attendant | `server/routes/customers.ts` | medium | active |
| Read reservations | `reservations:read` | admin, manager, attendant, support, viewer | `server/routes/reservations.ts` | high | active |
| Create / update reservation | `reservations:write` | admin, manager, attendant | `server/routes/reservations.ts` | high | active |
| Delete reservation | `reservations:delete` | admin, manager | `server/routes/reservations.ts` | high | guarded |
| Check-in reservation | `reservations:write` | admin, manager, attendant | `server/routes/reservations.ts` | high | active |
| Return reservation to queue | `reservations:write` | admin, manager, attendant | `server/routes/reservations.ts` | high | active |
| Cancel reservation | `reservations:write` | admin, manager, attendant | `server/routes/reservations.ts` | high | active |
| Read waitlist | `waitlist:read` | admin, manager, attendant, support, viewer | `server/routes/waitlist.ts` | medium | active |
| Write waitlist | `waitlist:write` | admin, manager, attendant | `server/routes/waitlist.ts` | medium | active |
| Mark contacted / cancel waitlist | `waitlist:write` | admin, manager, attendant | `server/routes/waitlist.ts` | medium | active |
| Seat waitlist into table | assign boundary, implicit operational access | admin, manager, attendant | `server/routes/assign.ts` | high | active |
| Read tables and rooms | `tables:read` | admin, manager, attendant, support, viewer | `server/routes/tables.ts`, `server/modules/tables/routes.ts` | medium | active |
| Write tables and rooms | `tables:write` | admin, manager, attendant | `server/modules/tables/routes.ts` | medium | guarded |
| Dangerous table actions | `tables:dangerous` | admin, manager | `server/modules/tables/routes.ts` | high | guarded |
| Read messaging inbox and diagnostics | `messaging:read` or inherited internal access | admin, manager, support, viewer | `server/routes/messaging.ts` | high | active |
| Write outbound / retry / conversation status | inherited internal access or operator-only contract | admin, manager, support | `server/routes/messaging.ts` | high | active |
| Create manager task / document / alert | manager executive boundary | admin, manager | `server/routes/messaging.ts`, `server/modules/channels/telegram-manager/*` | high | active |
| Telegram approvals and clarifications | executive manager flow | admin, manager | `server/modules/channels/telegram-manager/approvals/` | high | active |
| Telegram alerts | executive manager flow | admin, manager | `server/modules/channels/telegram-manager/alerts/` | high | active |
| Support scan / tools / chat | `support:read` and `support:execute` | admin, support, manager(read where allowed) | `server/routes/support.ts` | high | guarded |
| Maintenance cleanup | `maintenance:admin` | admin only | `server/routes/maintenance.ts` | high | guarded |
| Public site snapshot, events, reservations, site chat | public | public | `server/routes/public.ts`, `site/` | high | public |
| WhatsApp status | `whatsapp:read` | admin, manager, support | `server/routes/whatsapp.ts` | medium | guarded |
| WhatsApp send-test | `whatsapp:test` | admin, manager, support | `server/routes/whatsapp.ts` | medium | guarded |
| Telegram webhook intake | secret header / transport guard | public transport only | `server/routes/messaging-webhooks.ts` | high | guarded |
| Instagram / WhatsApp / site-chat provider webhook intake | secret header / transport guard | public transport only | `server/routes/messaging-webhooks.ts` | high | guarded |

## Notes

- The inventory still includes `viewer` as a read-only role even though the current user-facing gate discussion focuses on `admin`, `manager`, `attendant`, `support`, and `public`.
- `assign` is intentionally treated as an operational action rather than a normal CRUD route because it needs stronger integrity than a simple write permission label.
- Public webhooks must stay secret-header protected even when the rest of the public site is unauthenticated.
