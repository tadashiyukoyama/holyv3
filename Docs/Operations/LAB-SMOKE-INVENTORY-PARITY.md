# LAB Smoke Inventory Parity

## Scope

- Controlled branch: `docs/architecture-master-plan`
- Mode: repo-level smoke baseline only
- No deploy
- No VPS access
- No product code changes
- No sensitive real data

## Method

This smoke was executed as a repository-controlled baseline:

- route and UI trace from source files
- inventory parity checks against the master inventory and Patch 1
- local validation commands from the repository scripts

## Validation commands

- `npm.cmd run check`
- `npm.cmd test`
- `npm.cmd run build`

## Results summary

The repository-level smoke baseline passed.
No divergence was found against the Inventory Master + Patch 1 for the flows listed below.

## Flow parity table

| Flow | Expected inventory capability | Evidence in repo | Status |
| --- | --- | --- | --- |
| Login | Protected access and redirect into the app shell | `client/src/App.tsx`, `server/_core/security.test.ts` | pass |
| Dashboard | Executive home route and dashboard shell | `client/src/App.tsx`, `client/src/pages/Dashboard.tsx` | pass |
| Mesas | Tables page, map and occupancy flows | `client/src/App.tsx`, `client/src/pages/Mesas.tsx`, `server/routes/tables.ts`, `server/routes/tables.test.ts` | pass |
| Reservas | Create, edit, cancel, check-in and return-to-queue | `client/src/App.tsx`, `server/routes/reservations.ts`, `server/routes/reservations.test.ts`, `server/reservations/rules.test.ts` | pass |
| Fila | Waiting list, contact and assign | `client/src/App.tsx`, `server/routes/waitlist.test.ts`, `server/routes/assign.test.ts` | pass |
| Clientes | CRM lookup and persistence | `client/src/App.tsx`, `server/routes/customers.test.ts` | pass |
| Eventos | Event surfaces and public-event linkage | `client/src/App.tsx`, `client/src/pages/Eventos.tsx` | pass |
| Cupons | Coupon rules and promo management | `client/src/App.tsx`, `client/src/pages/Cupons.tsx` | pass |
| Atendimento | Unifed inbox and channel routing | `client/src/App.tsx`, `client/src/pages/WhatsApp.tsx`, `server/messaging/service.test.ts`, `server/routes/whatsapp.test.ts` | pass |
| Configuracoes | Channel diagnostics and secret masking | `client/src/App.tsx`, `client/src/pages/Configuracoes.tsx`, `server/routes/settings.test.ts` | pass |
| Suporte | Support tools, scans and audit trail | `client/src/App.tsx`, `client/src/pages/Suporte.tsx`, `server/routes/support.test.ts` | pass |
| Health | App health endpoint | `server/_core/index.ts`, `server/routes/health.ts`, `server/routes/health.test.ts` | pass |
| Version | App version endpoint | `server/_core/index.ts` | pass |

## Patch 1 checks

| Patch 1 item | Evidence in repo | Status |
| --- | --- | --- |
| `GET /api/version` | `server/_core/index.ts` | pass |
| `/menu-real/telegram/*` | `server/content/menuMedia.ts`, `server/messaging/telegram.test.ts` | pass |
| `/whatsapp` alias | `client/src/App.tsx` redirects `/whatsapp` to `/atendimento` | pass |
| `dryRun` on cleanup | `server/routes/maintenance.ts` | pass |
| `preserveNames` on cleanup | `server/routes/maintenance.ts` | pass |
| Required settings keys | `client/src/pages/Configuracoes.tsx`, `server/shared/settingsSecrets.test.ts` | pass |
| Technical UI diagnostics/cards | `client/src/pages/Configuracoes.tsx` | pass |
| CI/deploy/script traceability | `Docs/Operations/CURRENT-STATE.md`, `Docs/Operations/DEPLOY-RUNBOOK.md`, `.github/workflows/deploy_vps.yml`, `scripts/deploy-vps.sh` | pass |

## Findings

- No feature behavior was changed during this phase.
- The inventory items required by Patch 1 are still traceable in the repo.
- The local validation suite is green.

## Risks

- This smoke is repository-local, not a live deploy smoke.
- The build emits a large-chunk warning, but the build still succeeds.
- Browser-level runtime behavior on a running LAB instance remains untested in this phase because deploy and VPS access are out of scope.

## Recommendation

Proceed to Phase 2.5.
Do not start Phase 3 without Architect authorization.

