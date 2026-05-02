# Support Agent Boundary Inventory

## Phase 13.1

- Branch: `refactor/support-agent-governance`
- Status: docs-only / inventory decision
- Goal: map and register the internal support surface before any functional extraction, keeping tools, history, scan, chat, audit and approvals under explicit policy and human control.

## Phase 13.2

- Branch: `refactor/support-tools-history-scan-boundary`
- Status: completed
- Goal: extract the read-only support tools, history and scan boundary while keeping the route facade compatible and leaving chat/audit/approval workflows for later slices.

## Phase 13.3

- Branch: `refactor/support-chat-audit-boundary`
- Status: completed
- Goal: extract support chat, redaction and audit logging while keeping the route facade compatible and leaving `fix_inconsistencies` for later slices.

## Phase 13.4

- Branch: `refactor/support-approvals-fix-boundary`
- Status: completed
- Goal: extract the approval gate and the existing `fix_inconsistencies` flow into `server/modules/support/` while keeping the route facade compatible and leaving Phase 13.5 as the final parity closure step.

## Phase 13.5

- Branch: `codex/support-final-parity-closure`
- Status: completed
- Goal: close Phase 13 formally with a docs-only final parity closure while keeping the support facade, the governed module and the approval rules intact.

## Current support surface

### Route and audit entrypoints

- `server/routes/support.ts`
  - exposes `/api/support/tools`, `/history`, `/scan`, `/tool` and `/chat`
  - remains the HTTP facade for support
  - wires `db_scan`, `run_checklist` and `fix_inconsistencies` through the shared governance table and the module approval/fix boundary
- `server/modules/support/`
  - owns the new tools/history/scan/chat/audit/approvals/fixes boundary
  - keeps support tools read-only, history redacted, scan read-only, chat/audit governed and approvals/fixes approval-gated
- `server/routes/support.test.ts`
  - covers auth, governance, read-only scan, approved fixes and redaction behavior
- `server/modules/support/tools.test.ts`
  - covers the governed support tool registry
- `server/modules/support/history.test.ts`
  - covers redacted support history
- `server/modules/support/scan.test.ts`
  - covers the read-only scan result and alerts
- `server/modules/support/chat.test.ts`
  - covers governed support chat, offline fallback and prompt redaction
- `server/modules/support/audit.test.ts`
  - covers support audit redaction and persistence
- `server/modules/support/approvals.test.ts`
  - covers the safe checklist flow and the support tool approval gate
- `server/modules/support/fixes.test.ts`
  - covers the existing approval-gated channel-sync repair path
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

- `server/modules/support/` now exists for tools/history/scan/chat/audit/approvals/fixes.
- `fix_inconsistencies` still remains approval-mandatory and the repair stays limited to channel sync.
- `fix_inconsistencies` can mutate channel sync through `syncMessagingChannelsFromSettings()` and therefore must remain approval-gated.
- Support chat persists history and audit through the boundary and must keep redaction mandatory.
- Future support/AI integration must remain governed, not automatic.

## Proposed Phase 13 split

1. `13.2` tools/history/scan boundary
   - completed on `refactor/support-tools-history-scan-boundary`
   - isolate read-only support tools, history and scan into `server/modules/support/`
2. `13.3` chat/audit boundary
   - completed on `refactor/support-chat-audit-boundary`
   - isolate support chat, redaction and audit logging into `server/modules/support/`
3. `13.4` approvals/fix_inconsistencies boundary
   - completed on `refactor/support-approvals-fix-boundary`
   - keep the approval gate explicit for operational fixes and preserve the existing channel-sync repair only
4. `13.5` final parity closure
   - completed on `codex/support-final-parity-closure`
   - formally close Phase 13 while keeping the route facade and governed support modules intact

## Acceptance criteria

- `server/modules/support/` exists for tools/history/scan/chat/audit/approvals/fixes
- `server/routes/support.ts` remains the compatibility facade
- `db_scan` remains read-only
- `run_checklist` remains safe
- `fix_inconsistencies` requires mandatory approval
- `fix_inconsistencies` stays limited to the existing channel-sync repair
- `POST /api/support/chat` remains compatible
- support history and audit persist
- audit remains mandatory
- no secret is exposed in UI, logs, docs or payloads
- no arbitrary command execution is added
- no write is created without approval, except the existing chat history and audit persistence
- `server/modules/support/` remains the governed future target for later slices
- `Fase 13.2`, `Fase 13.3`, `Fase 13.4` and `Fase 13.5` are completed locally, and `Fase 13` is formally closed

## Safety note

- This inventory does not change behavior.
- Phase 13.2 creates the first functional support boundary without changing the public contract, Phase 13.3 adds chat/audit governance without changing the public contract, and Phase 13.4 adds the approval/fix boundary without changing the public contract.
- `server/modules/ai/tool-policy/`, `server/modules/ai/concierge/` and `server/modules/messaging/handoff/` are listed only as governed dependencies for future slices.
> - Phase 13.5 completed as the final parity closure, so Phase 13 is formally closed.
