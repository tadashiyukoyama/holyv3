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

