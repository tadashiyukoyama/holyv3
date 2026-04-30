# Big Files Decomposition

The files below are the current high-risk legacy surfaces for the architecture plan.
Do not add new product behavior to them. Move logic out in small slices only.

## Current phase

- Phase 3.2 is complete on branch `refactor/messaging-service-decomposition`.
- Phase 3.3 is complete on the same branch with `server/modules/messaging/conversations/` extracted.
- Phase 3.4 is complete on the same branch with `server/modules/messaging/messages/` extracted.
- Shared messaging contracts and types now live in `server/modules/messaging/core/`.
- Shared contacts and identity resolution now live in `server/modules/messaging/contacts/`.
- Shared conversation list/detail/status/bundle logic now lives in `server/modules/messaging/conversations/`.
- Shared message persistence, dedupe and delivery-status logic now live in `server/modules/messaging/messages/`.
- `server/messaging/service.ts` currently acts as a thinner facade for the extracted symbols.

## Priority list

| File | Current responsibility | Target home | Extraction order | Validation | Risk | Reduced when |
| --- | --- | --- | --- | --- | --- | --- |
| `server/messaging/service.ts` | Central public messaging orchestration, inbox policy, conversation handling and legacy reply flow | `server/modules/messaging/*` | 1) core/types/contracts 2) contacts/identities 3) conversations 4) messages 5) handoff 6) preferences 7) service-sectors 8) public-chat 9) replies | Repo check/test/build plus messaging regression smoke | High | The file becomes a thin facade or disappears |
| `server/messaging/telegramAssistant.ts` | Executive Telegram assistant, alerts, approvals, media relay and manager flows | `server/modules/channels/telegram-manager/*` | 1) assistant 2) approvals 3) alerts 4) tasks 5) documents 6) media 7) reports 8) webhook 9) formatting | Repo check/test/build plus Telegram regression smoke | High | Manager Telegram behavior moves into dedicated submodules |
| `client/src/pages/Configuracoes.tsx` | All settings UI, channel diagnostics and secret masking | `client/src/features/settings/*` | 1) shell 2) cards 3) diagnostics 4) channel sections 5) secret redaction | Repo check/test/build plus settings UI smoke | Medium | Page becomes a thin composition layer |
| `client/src/pages/WhatsApp.tsx` | WhatsApp operational panel, status, send-test and diagnostics | `client/src/features/channels/whatsapp/*` | 1) status card 2) send-test 3) diagnostics 4) outbound hooks | Repo check/test/build plus WhatsApp smoke | Medium | The page only assembles feature cards |
| `client/src/pages/Mesas.tsx` | Tables shell, room selection, map, drag/drop and day reservations | `client/src/features/tables/*` | 1) page shell 2) room selector 3) table map 4) table cards 5) details panel 6) drag/drop helpers | Repo check/test/build plus tables smoke | Medium | Page is mostly composition and routing |
| `server/routes/tables.ts` | Tables API, occupancy, merge/split, vacate and motion routes | `server/modules/tables/*` | 1) schemas 2) service 3) repository 4) occupancy 5) movement 6) merge/split/vacate 7) policies | Repo check/test/build plus tables API regression | High | Route file shrinks to routing only |
| `server/routes/reservations.ts` | Reservation API, rules, capacity, reminders and check-in flow | `server/modules/reservations/*` | 1) schemas 2) service 3) repository 4) rules 5) capacity 6) reminders 7) check-in 8) return-to-queue 9) policies | Repo check/test/build plus reservation regression | High | Route file shrinks to routing only |

## Reduced criteria

- Behavior stays identical unless the Architect approves a documented change.
- Existing tests keep passing.
- Routes keep the same public contract.
- Any extracted module gets its own focused README and parity note.
- The legacy file is reduced only after the target module is stable.
