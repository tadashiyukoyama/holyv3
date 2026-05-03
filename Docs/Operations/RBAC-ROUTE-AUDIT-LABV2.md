# RBAC Route Audit - LAB V2

Last reviewed: `2026-05-03`

## Scope

This audit closes the route-level RBAC coverage for the LAB V2 app using the temporary real users created in the LAB.

It covers:

- authenticated identity checks
- read-only route coverage
- negative checks with no token / invalid token
- admin / manager / attendant / support / viewer role behavior
- public routes that must remain public

## Environment

- LAB V2 host: `holywater-lab-v2`
- LAB V2 IP: `45.39.210.196`
- LAB root: `/opt/holiwater-lab`
- LAB commit validated in this audit: `b55a6b8ec0d6eafa3da73540b2b9d1a60219ea86`
- `app`: healthy
- `db`: healthy
- LAB host git status: clean
- Klaus: not involved

## Users Validated

Existing temporary users already present in the LAB:

- `master@holiwater.local` -> `admin`
- `gerente@holiwater.local` -> `manager`
- `atende@holiwater.local` -> `attendant`

Additional temporary users created/updated safely in the LAB for this audit:

- `support@holiwater.local` -> `support`
- `viewer@holiwater.local` -> `viewer`

Passwords were generated and handled only in memory. They were not printed, saved to disk, or committed.

## Validation Summary

### Identity

- all 5 users logged in successfully
- `/api/auth/me` returned the correct role for all 5 users

### RBAC passes

- `settings`: admin, manager, support -> `200`; attendant, viewer -> `403`
- `customers`: all roles -> `200`
- `tables`: all roles -> `200`
- `reservations`: all roles -> `200`
- `waitlist`: all roles -> `200`
- `messaging/channels`: admin, manager, support -> `200`; attendant, viewer -> `403`
- `support/tools`: admin, manager, support -> `200`; attendant, viewer -> `403`
- `support/history`: admin, manager, support -> `200`; attendant, viewer -> `403`
- public routes `site/snapshot` and `events` remained public

### RBAC failure found

- `GET /api/messaging/conversations` is reachable by authenticated `attendant` and `viewer` users with status `200`
- Expected result for those roles was `403`
- This is a real RBAC gap in the messaging route surface

## Route Matrix

| rota | metodo | admin | manager | attendant | support | viewer | sem token | token invalido | esperado | obtido | status |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `/api/public/site/snapshot` | `GET` | `200` | `200` | `200` | `200` | `200` | `200` | `200` | public `200` | `200` | `pass` |
| `/api/public/events` | `GET` | `200` | `200` | `200` | `200` | `200` | `200` | `200` | public `200` | `200` | `pass` |
| `/api/auth/me` | `GET` | `200` | `200` | `200` | `200` | `200` | `401` | `401` | auth required | `200/401` | `pass` |
| `/api/settings` | `GET` | `200` | `200` | `403` | `200` | `403` | `401` | `401` | settings read guard | `200/403/401` | `pass` |
| `/api/customers` | `GET` | `200` | `200` | `200` | `200` | `200` | `401` | `401` | customers read guard | `200/401` | `pass` |
| `/api/tables` | `GET` | `200` | `200` | `200` | `200` | `200` | `401` | `401` | tables read guard | `200/401` | `pass` |
| `/api/tables/rooms` | `GET` | `200` | `200` | `200` | `200` | `200` | `401` | `401` | tables read guard | `200/401` | `pass` |
| `/api/reservations?date=2026-05-03` | `GET` | `200` | `200` | `200` | `200` | `200` | `401` | `401` | reservations read guard | `200/401` | `pass` |
| `/api/waitlist` | `GET` | `200` | `200` | `200` | `200` | `200` | `401` | `401` | waitlist read guard | `200/401` | `pass` |
| `/api/messaging/conversations?limit=1` | `GET` | `200` | `200` | `200` | `200` | `200` | `401` | `401` | attendant/viewer should be `403` | `200/401` | `fail` |
| `/api/messaging/channels` | `GET` | `200` | `200` | `403` | `200` | `403` | `401` | `401` | messaging read guard | `200/403/401` | `pass` |
| `/api/support/tools` | `GET` | `200` | `200` | `403` | `200` | `403` | `401` | `401` | support read guard | `200/403/401` | `pass` |
| `/api/support/history?sessionId=rbac-audit` | `GET` | `200` | `200` | `403` | `200` | `403` | `401` | `401` | support read guard | `200/403/401` | `pass` |
| `/api/admin/maintenance/cleanup-test-data` | `POST` | `400` | `403` | `403` | `403` | `403` | `401` | `401` | admin-only, safe invalid body | `400/403/401` | `pass` |

## Routes Not Exposed As GET APIs

The following paths are not exposed as GET JSON APIs in the current LAB route surface:

- `GET /api/support/scan`
- `GET /api/admin/maintenance/status`

Notes:

- unauthenticated requests to these paths return `401` because the global `/api` auth middleware runs first
- authenticated requests fall through to the SPA fallback and return HTML, not a dedicated JSON route
- they should be treated as absent GET APIs for the purposes of this audit

## Findings

1. The messaging conversations route is the only RBAC failure found in this pass.
2. The other tested protected routes match the expected role matrix.
3. Public snapshot/events endpoints remain public.
4. Temporary support/viewer users were created/updated safely and validated successfully.

## Risk

- `GET /api/messaging/conversations` being reachable by `attendant` and `viewer` widens read access beyond the intended permission model.
- If messaging conversations contain customer or operational details, this is a real data exposure risk.

## Recommendation

Open a focused fix for the messaging route surface so that `GET /api/messaging/conversations` and any equivalent messaging read endpoints require the intended permission guard, then rerun this matrix in the LAB.

## Closure after PR #66

The RBAC gap documented above was closed in PR #66 (`fix(rbac): block viewer from messaging conversations`).

- `main` / LAB updated to `2c61c45dc43a0f4a27f2e5d07a4729e4a93059c3`
- `app`: healthy
- `db`: healthy
- `startup.migrationMode`: `disabled`
- `RUN_MIGRATIONS`: `false`
- `admin`, `manager`, `support`, `attendant` -> `200` on `GET /api/messaging/conversations?limit=1`
- `viewer` -> `403`
- `sem token` -> `401`
- `token invalido` -> `401`
- Klaus, migration, schema, database reset and secrets remained untouched

The original route matrix above is preserved as historical evidence of the gap that was found before the fix.
