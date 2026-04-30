# Parity Matrix

This matrix links the Inventory Master to the target module plan.
It is the annex citation map that future PRs must use.

## Phase 3.2 status

- Shared messaging types and contracts now live in `server/modules/messaging/core/`.
- Shared contact and identity ownership now live in `server/modules/messaging/contacts/`.
- Existing callers still resolve the public messaging symbols through `server/messaging/service.ts` while the split stays incremental.

## Phase 3.3 status

- Shared conversation list, detail, bundle and status logic now live in `server/modules/messaging/conversations/`.
- `server/messaging/service.ts` now keeps only a compatibility facade over core, contacts and conversations while the split remains incremental.

## Phase 3.4 status

- Shared message persistence, dedupe and delivery-status logic now live in `server/modules/messaging/messages/`.
- `server/messaging/service.ts` now keeps only a compatibility facade over core, contacts, conversations and messages while the split remains incremental.

## Annex legend

- `A` routes/API
- `B` RBAC
- `C` tables and fields
- `D` state machines
- `E` alerts and automations
- `F` acceptance criteria by flow
- `G` traceability by file/test
- `H` public site inventory
- `I` maintain/refactor/remove classification
- `J` production risks, LGPD, secrets and deploy

## Capability to module mapping

| Inventory capability | Target module | Legacy surface | Annex letters | Parity note |
| --- | --- | --- | --- | --- |
| Login, session and access | `auth` | auth routes and login/session flow | `A`, `B`, `G`, `J` | Keep auth/RBAC behavior identical |
| Settings and diagnostics | `settings` | settings UI, routes and schema | `A`, `B`, `C`, `F`, `G`, `J` | Keep secret masking strict |
| Mesas and salon | `tables` | `server/routes/tables.ts`, `client/src/pages/Mesas.tsx` | `A`, `C`, `D`, `F`, `G` | Preserve map, motion and occupancy |
| Reservations | `reservations` | `server/routes/reservations.ts` | `A`, `C`, `D`, `E`, `F`, `G`, `J` | Preserve create/edit/cancel/check-in/return-to-queue |
| Fila de espera | `waitlist` | waitlist routes and assign logic | `A`, `C`, `D`, `F`, `G` | Preserve transacted assign |
| Agenda | `agenda` | agenda screen and day summary | `A`, `C`, `D`, `F`, `G` | Preserve combined calendar view |
| Clientes / CRM | `customers` | CRM and reservation linkage | `A`, `B`, `C`, `D`, `F`, `G` | Preserve search and customer capture |
| Eventos | `events` | event routes and panels | `A`, `C`, `E`, `F`, `G` | Preserve event CRUD and public relation |
| Cupons | `coupons` | coupon routes and policy | `A`, `C`, `E`, `F`, `G` | Preserve birthday and promo rules |
| Central de atendimento | `messaging-core + contacts + conversations + messages` | `server/messaging/service.ts`, `server/modules/messaging/core/`, `server/modules/messaging/contacts/`, `server/modules/messaging/conversations/`, `server/modules/messaging/messages/` | `A`, `B`, `C`, `D`, `E`, `F`, `G` | Preserve inbox, search, unread, realtime, contact identity resolution, conversation listing, message persistence and delivery status updates while the facade keeps compatibility |
| Outbox | `outbox` | outbound queue and delivery code | `A`, `C`, `D`, `E`, `F`, `G`, `J` | Preserve retry and dedupe |
| WhatsApp | `whatsapp` | WhatsApp panel and webhook surface | `A`, `B`, `C`, `E`, `F`, `G`, `J` | Preserve status, send-test and diagnostics |
| Instagram | `instagram` | Instagram settings and webhook surface | `A`, `B`, `C`, `E`, `F`, `G`, `J` | Preserve multi-instance support |
| Telegram gerencial | `telegram-manager` | `server/messaging/telegramAssistant.ts`, `/menu-real/telegram/*` | `A`, `B`, `C`, `D`, `E`, `F`, `G`, `J` | Preserve manager approvals, alerts and media |
| Site chat | `site-chat` | public chat bridge and site flow | `A`, `B`, `C`, `D`, `E`, `F`, `G`, `H`, `J` | Preserve public chat and routing |
| IA publica / concierge | `ai-concierge` | reply composer and AI routing | `A`, `B`, `D`, `E`, `F`, `G`, `J` | Preserve governed AI and handoff |
| Suporte interno | `support-agent` | `/api/support/*` and support UI | `A`, `B`, `C`, `D`, `E`, `F`, `G`, `J` | Preserve tools, scan and approvals |
| Site publico / snapshot | `public-site-api` | public site routes and snapshot APIs | `A`, `C`, `F`, `G`, `H` | Preserve public entrypoints |
| Conteudo publico | `content` | menus, media and public copy | `A`, `C`, `F`, `G`, `H` | Preserve content and media surfaces |
| Manutencao | `maintenance` | cleanup and maintenance routes | `A`, `B`, `C`, `E`, `F`, `G`, `J` | Preserve dry-run and protected cleanup |
| Audit | `audit` | audit logs and review trail | `A`, `B`, `C`, `E`, `F`, `G`, `I`, `J` | Preserve reviewability and risk trail |

## Rule for module PRs

- Every module PR must say which annex letters it uses.
- Every module PR must reference the inventory capability it preserves.
- If the behavior changes, the PR must say so and the Architect must approve it.
- The Guardian veto point applies before merge for any PR touching inventoried functionality.
