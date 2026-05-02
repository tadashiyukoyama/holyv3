# Support Agent Boundary Inventory

## Phase 13.1

- Branch: `refactor/support-agent-governance`
- Status: docs-only / inventory decision
- Goal: map and register the internal support surface before any functional extraction, keeping tools, history, scan, chat, audit and approvals under explicit policy and human control.

## Phase 13.2

- Branch: `refactor/support-tools-history-scan-boundary`
- Status: functional boundary created, draft PR open
- Goal: extract the read-only support tools, history and scan boundary while keeping the route facade compatible and leaving chat/audit/approval workflows for later slices.

## Current support surface

### Route and audit entrypoints

- `server/routes/support.ts`
  - exposes `/api/support/tools`, `/history`, `/scan`, `/tool` and `/chat`
  - remains the HTTP facade for support
  - wires `db_scan`, `run_checklist` and `fix_inconsistencies` through the shared governance table
- `server/modules/support/`
  - owns the new tools/history/scan boundary
  - keeps support tools read-only, history redacted and scan read-only
- `server/routes/support.test.ts`
  - covers auth, governance, read-only scan, approved fixes and redaction behavior
- `server/modules/support/tools.test.ts`
  - covers the governed support tool registry
- `server/modules/support/history.test.ts`
  - covers redacted support history
- `server/modules/support/scan.test.ts`
  - covers the read-only scan result and alerts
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
- `server/modules/support/tools.test.ts`
- `server/modules/support/history.test.ts`
- `server/modules/support/scan.test.ts`
- `server/modules/messaging/handoff/service.test.ts`
- `server/modules/channels/telegram-manager/approvals/service.test.ts`
- `server/modules/ai/tool-policy/toolPolicy.test.ts`
- `server/modules/ai/concierge/concierge.test.ts`

## Gaps

- `server/modules/support/` now exists only for tools/history/scan.
- Support chat, audit and approval execution are still centralized in the route layer plus the shared governance helper.
- `fix_inconsistencies` can mutate channel sync through `syncMessagingChannelsFromSettings()` and therefore must remain approval-gated.
- Support chat currently persists history inline and must keep redaction and audit mandatory.
- Future support/AI integration must remain governed, not automatic.

## Proposed Phase 13 split

1. `13.2` tools/history/scan boundary
   - completed on `refactor/support-tools-history-scan-boundary`
   - isolate read-only support tools, history and scan into `server/modules/support/`
2. `13.3` chat/audit boundary
   - isolate support chat, redaction and audit logging into `server/modules/support/`
3. `13.4` approvals/fix_inconsistencies boundary
   - keep the approval gate explicit for operational fixes
4. `13.5` final parity closure
   - prove the support boundary preserves read-only tools, history, audit and approval gates

## Acceptance criteria

- `server/modules/support/` exists for tools/history/scan
- `server/routes/support.ts` remains the compatibility facade
- `db_scan` remains read-only
- `run_checklist` remains safe
- `fix_inconsistencies` requires mandatory approval
- support history persists
- audit remains mandatory
- no secret is exposed in UI, logs, docs or payloads
- no arbitrary command execution is added
- no write is created without approval
- `server/modules/support/` remains the governed future target for later slices
- `Fase 13.2` is completed locally, and `Fase 13.3` is not started

## Safety note

- This inventory does not change behavior.
- Phase 13.2 creates the first functional support boundary without changing the public contract.
- `server/modules/ai/tool-policy/`, `server/modules/ai/concierge/` and `server/modules/messaging/handoff/` are listed only as governed dependencies for future slices.
