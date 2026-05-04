# Architecture Master Plan

This folder is the phase-1 architectural source for the HoliWater V2 executive plan.
It defines the target modular shape, the decomposition backlog, the dependency boundaries,
the inventory parity map, and the execution rules that future PRs must follow.

## What this folder is

- The architectural reference for controlled refactors.
- The place where module boundaries and parity rules are documented before code moves.
- A working doc set, not a product source of truth.

## What this folder is not

- It is not the app runtime.
- It is not a replacement for `Docs/Operations/`.
- It is not a license to refactor without approval or to change functional behavior.

## Reading order

1. [MODULES.md](MODULES.md)
2. [MODULE-BOUNDARIES.md](MODULE-BOUNDARIES.md)
3. [PARITY-MATRIX.md](PARITY-MATRIX.md)
4. [BIG-FILES-DECOMPOSITION.md](BIG-FILES-DECOMPOSITION.md)
5. [CODEX-EXECUTION-RULES.md](CODEX-EXECUTION-RULES.md)

## Master inventory annexes

- The canonical A-J annex legend is file-based and defined in [MODULES.md](MODULES.md); `I` maps to [CLASSIFICATION.md](CLASSIFICATION.md).
- [FUNCTIONAL-FLOW-PARITY-MATRIX.md](FUNCTIONAL-FLOW-PARITY-MATRIX.md)
- [API-ROUTE-MATRIX.md](API-ROUTE-MATRIX.md)
- [RBAC-ACTION-MATRIX.md](RBAC-ACTION-MATRIX.md)
- [DATA-FIELD-INVENTORY.md](DATA-FIELD-INVENTORY.md)
- [STATE-MACHINES.md](STATE-MACHINES.md)
- [ALERTS-CATALOG.md](ALERTS-CATALOG.md)
- [FLOW-ACCEPTANCE-CRITERIA.md](FLOW-ACCEPTANCE-CRITERIA.md)
- [FILE-TEST-TRACEABILITY.md](FILE-TEST-TRACEABILITY.md)
- [PUBLIC-SITE-INVENTORY.md](PUBLIC-SITE-INVENTORY.md)
- [CLASSIFICATION.md](CLASSIFICATION.md)
- [PRODUCTION-RISK-REGISTER.md](PRODUCTION-RISK-REGISTER.md)

## Contact Center Premium / AI Concierge Core

This block defines the premium contact-center master plan for the app.
It is the architecture gate for conversation -> intent -> state -> context -> protocol/action -> follow-up -> resolution.

- [CONTACT-CENTER-PREMIUM-README.md](CONTACT-CENTER-PREMIUM-README.md)
- [CONTACT-CENTER-PREMIUM-MASTERPLAN.md](CONTACT-CENTER-PREMIUM-MASTERPLAN.md)
- [CONTACT-CENTER-COVERAGE-MATRIX.md](CONTACT-CENTER-COVERAGE-MATRIX.md)
- [CONTACT-CENTER-SERVICE-CASE-PROTOCOL-SPEC.md](CONTACT-CENTER-SERVICE-CASE-PROTOCOL-SPEC.md)
- [CONTACT-CENTER-SERVICE-CASE-ENDPOINTS-SPEC.md](CONTACT-CENTER-SERVICE-CASE-ENDPOINTS-SPEC.md)
- Shared contract: [shared/contactCenter.ts](../../shared/contactCenter.ts)
- Decision trace contract: [shared/contactCenterTrace.ts](../../shared/contactCenterTrace.ts)
- Service case contract: [shared/contactCenterServiceCase.ts](../../shared/contactCenterServiceCase.ts)
- Pure read model / query adapter module: [server/modules/contactCenter/serviceCases/index.ts](../../server/modules/contactCenter/serviceCases/index.ts)
- Read-only endpoint adapter: [server/modules/contactCenter/serviceCases/endpointService.ts](../../server/modules/contactCenter/serviceCases/endpointService.ts)
- Observational instrumentation adapters: [server/modules/contactCenter/instrumentation/index.ts](../../server/modules/contactCenter/instrumentation/index.ts)
- Observational runtime wiring: [server/modules/contactCenter/instrumentation/observationalRuntime.ts](../../server/modules/contactCenter/instrumentation/observationalRuntime.ts)
- Legacy migration map: [CONTACT-CENTER-LEGACY-MIGRATION-MAP.md](CONTACT-CENTER-LEGACY-MIGRATION-MAP.md)
- [CONVERSATION-ORCHESTRATOR.md](CONVERSATION-ORCHESTRATOR.md)
- [SERVICE-CASE-PROTOCOLS.md](SERVICE-CASE-PROTOCOLS.md)
- [NOTIFICATION-REMINDER-POLICY.md](NOTIFICATION-REMINDER-POLICY.md)
- [FIELD-EXTRACTION-VALIDATION-CONFIRMATION.md](FIELD-EXTRACTION-VALIDATION-CONFIRMATION.md)
- [CHANNELS-WHATSAPP-INSTAGRAM-SITECHAT.md](CHANNELS-WHATSAPP-INSTAGRAM-SITECHAT.md)
- [TELEGRAM-MANAGER-EXPERIENCE.md](TELEGRAM-MANAGER-EXPERIENCE.md)
- [CRM-CUSTOMER-360.md](CRM-CUSTOMER-360.md)
- [OPERATOR-INBOX-RESOLUTION-UX.md](OPERATOR-INBOX-RESOLUTION-UX.md)
- [AI-HYBRID-RESPONSE-POLICY.md](AI-HYBRID-RESPONSE-POLICY.md)
- [CONTACT-CENTER-IMPLEMENTATION-GATES.md](CONTACT-CENTER-IMPLEMENTATION-GATES.md)
- [CONTACT-CENTER-ANTI-GAMBIARRA-RULES.md](CONTACT-CENTER-ANTI-GAMBIARRA-RULES.md)

## Phase 1 exit criteria

- Target modules are named.
- Module boundaries are explicit.
- Every target module carries annex references from the Inventory Master.
- The large-file decomposition backlog is documented.
- Codex execution rules are explicit enough to gate future PRs.

## Source of truth links

- [Current state](../Operations/CURRENT-STATE.md)
- [Deploy runbook](../Operations/DEPLOY-RUNBOOK.md)
- [Executive master plan](../Plans/Holiwater-Plano-Mestre-Executivo-V2.md)
