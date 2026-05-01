# Modules

Target architecture for HoliWater V2 is a monolith modulare incremental.
Each module below is a domain boundary, not a repo folder to fill randomly.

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

## Final module list

| Module | Responsibility | Legacy surface to reduce | Annexes to cite |
| --- | --- | --- | --- |
| `auth` | Authentication, session and access control | `server/auth`, auth routes, login/session flow | `A`, `B`, `G`, `J` |
| `settings` | Public/private/channel settings, secret masking and backend boundary | `server/routes/settings.ts`, `server/modules/settings/`, `server/messaging/settings.ts`, `client/src/pages/Configuracoes.tsx` | `A`, `B`, `C`, `F`, `G`, `J` |
| `customers` | CRM, customer capture and lookup | customer routes, reservation/customer linkage | `A`, `B`, `C`, `D`, `F`, `G` |
| `tables` | Tables, room map, merge/split, occupancy and motion | `server/routes/tables.ts`, `client/src/pages/Mesas.tsx` | `A`, `C`, `D`, `F`, `G` |
| `reservations` | Create/edit/cancel/check-in/return-to-queue | `server/routes/reservations.ts` | `A`, `C`, `D`, `E`, `F`, `G`, `J` |
| `waitlist` | Waiting list lifecycle and transaction-safe assign | waitlist routes, assign logic, Mesas drag/drop | `A`, `C`, `D`, `F`, `G` |
| `agenda` | Shared calendar, day summary and event/reservation overview | agenda UI and day aggregation | `A`, `C`, `D`, `F`, `G` |
| `events` | Events CRUD and public-event linkage | events routes and event panels | `A`, `C`, `E`, `F`, `G` |
| `coupons` | Promotional rules and birthday policy | coupon routes and coupon panels | `A`, `C`, `E`, `F`, `G` |
| `messaging-core` | Inbox, conversation policy, normalization and orchestration | `server/messaging/service.ts` | `A`, `B`, `C`, `D`, `E`, `F`, `G` |
| `outbox` | Reliable queued side effects and retries | messaging outbox and delivery workers | `A`, `C`, `D`, `E`, `F`, `G`, `J` |
| `whatsapp` | WhatsApp channel adapter, webhook, diagnostics and send-test | `client/src/pages/WhatsApp.tsx`, WhatsApp routes/webhooks | `A`, `B`, `C`, `E`, `F`, `G`, `J` |
| `instagram` | Instagram channel adapter and multi-instance config | Instagram settings and webhook surfaces | `A`, `B`, `C`, `E`, `F`, `G`, `J` |
| `telegram-manager` | Executive Telegram, approvals, alerts and media relay | `server/messaging/telegramAssistant.ts`, `/menu-real/telegram/*` | `A`, `B`, `C`, `D`, `E`, `F`, `G`, `J` |
| `site-chat` | Public chat bridge and site-facing conversational surface | public chat routes and site bridge | `A`, `B`, `C`, `D`, `E`, `F`, `G`, `H`, `J` |
| `ai-concierge` | Public AI routing, draft composition and safety policy | public AI orchestration and reply composition | `A`, `B`, `D`, `E`, `F`, `G`, `J` |
| `support-agent` | Internal support tools, scans, approvals and audit | `/api/support/*` and support UI | `A`, `B`, `C`, `D`, `E`, `F`, `G`, `J` |
| `public-site-api` | Public site data and public reservation/site snapshot APIs | site-facing public routes | `A`, `C`, `F`, `G`, `H` |
| `content` | Public content, media, menus and published copy | public content and media surfaces | `A`, `C`, `F`, `G`, `H` |
| `maintenance` | Cleanup, dry-run, preserve-names and operational housekeeping | maintenance routes and scripts | `A`, `B`, `C`, `E`, `F`, `G`, `J` |
| `audit` | Operational audit logs, review trail and guard rails | audit logs and review helpers | `A`, `B`, `C`, `E`, `F`, `G`, `I`, `J` |

## Rule for future PRs

Every module PR must cite the relevant annex letters explicitly in its report.
The annex mapping above is the default reference for those citations.

