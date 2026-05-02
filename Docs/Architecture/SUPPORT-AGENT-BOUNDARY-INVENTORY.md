# Support Agent Boundary Inventory

## Phase 13.1

- Branch: `refactor/support-agent-governance`
- Status: docs-only / inventory decision
- Goal: map and register the internal support surface before any functional extraction, keeping tools, history, scan, chat, audit and approvals under explicit policy and human control.

## Current support surface

### Route and audit entrypoints

- `server/routes/support.ts`
  - exposes `/api/support/tools`, `/history`, `/scan`, `/tool` and `/chat`
  - owns the route-level approval gates, audit logging and secret redaction
  - wires `db_scan`, `run_checklist` and `fix_inconsistencies` through the shared governance table
- `server/routes/support.test.ts`
  - covers auth, governance, read-only scan, approved fixes and redaction behavior
- `shared/aiGovernance.ts`
  - shared governance table for support tools and Telegram actions
  - redaction helpers for strings and nested payloads
- `server/shared/aiGovernance.test.ts`
  - validates support tool classification, Telegram action governance and redaction behavior
- `server/modules/messaging/handoff/`
  - human handoff release and bypass guardrails for conversation state
- `server/modules/ai/tool-policy/`
  - pure policy boundary that can be reused by future support tool classification if the support module is extracted
- `server/modules/ai/concierge/`
  - deterministic fallback and guardrail dependency for any future governed support chat integration
- `server/modules/channels/telegram-manager/approvals/`
  - approval helpers for dangerous manager-side actions that may align with support approvals later

### Current UI surface

- `client/src/pages/Suporte.tsx`
- `client/src/hooks/useApi.ts`
  - `useSupportTools`
  - `useSupportScan`
  - support tool and chat fetchers

## Governance table

| Tool | Current class | Permission | Approval | Audit | Boundary note |
| --- | --- | --- | --- | --- | --- |
| `db_scan` | read-only | `support:read` | no | yes | inspection-only, no writes |
| `run_checklist` | safe | `support:read` | no | yes | opening/closing checklist only |
| `fix_inconsistencies` | operational | `support:execute` | mandatory | yes | approval-gated, never arbitrary write |

## Tables and fields involved

- `support_audit`
  - `actor`
  - `action`
  - `payload`
  - `createdAt`
- `support_messages`
  - `sessionId`
  - `role`
  - `content`
  - `meta`
  - `createdAt`
- Support scan touches the current operational tables/read models:
  - `settings`
  - `messaging_channels`
  - `tables`
  - `reservations`
  - `waitlist`
  - `customers`

## Routes and API impacted

- `GET /api/support/tools`
- `GET /api/support/history`
- `POST /api/support/scan`
- `POST /api/support/tool`
- `POST /api/support/chat`

## Existing tests

- `server/routes/support.test.ts`
- `server/shared/aiGovernance.test.ts`
- `server/modules/messaging/handoff/service.test.ts`
- `server/modules/channels/telegram-manager/approvals/service.test.ts`
- `server/modules/ai/tool-policy/toolPolicy.test.ts`
- `server/modules/ai/concierge/concierge.test.ts`

## Gaps

- `server/modules/support/` does not exist yet.
- Support tools, history, scan, chat and audit are still centralized in the route layer plus the shared governance helper.
- `fix_inconsistencies` can mutate channel sync through `syncMessagingChannelsFromSettings()` and therefore must remain approval-gated.
- Support chat currently persists history inline and must keep redaction and audit mandatory.
- Future support/AI integration must remain governed, not automatic.

## Proposed Phase 13 split

1. `13.2` tools/history/scan boundary
   - isolate read-only support tools and history into `server/modules/support/`
2. `13.3` chat/audit boundary
   - isolate support chat, redaction and audit logging into `server/modules/support/`
3. `13.4` approvals/fix_inconsistencies boundary
   - keep the approval gate explicit for operational fixes
4. `13.5` final parity closure
   - prove the support boundary preserves read-only tools, history, audit and approval gates

## Acceptance criteria

- `db_scan` remains read-only
- `run_checklist` remains safe
- `fix_inconsistencies` requires mandatory approval
- support history persists
- audit remains mandatory
- no secret is exposed in UI, logs, docs or payloads
- no arbitrary command execution is added
- no write is created without approval
- `server/modules/support/` remains the future target only
- `Fase 13.2` is not started

## Safety note

- This inventory does not change behavior.
- No functional code was altered for Phase 13.1.
- `server/modules/ai/tool-policy/`, `server/modules/ai/concierge/` and `server/modules/messaging/handoff/` are listed only as governed dependencies for future slices.
