# Codex Execution Rules

These rules apply to every future PR that touches the HoliWater V2 architecture.

## Required shape of every PR

- Objective
- Allowed files
- Forbidden files
- Protected inventory functions
- Required tests
- Completion criteria
- Inventory parity report
- Guardian veto point
- Final report

## Hard rules

- Do not use "improve everything" as a PR scope.
- Do not change functional behavior without explicit approval.
- Do not refactor large files without a phase plan.
- Do not mix unrelated big goals in one PR.
- Do not use MCP as internal glue between modules.
- Do not do deploys without explicit authorization.
- Do not touch VPS assets unless the task explicitly asks for it.

## Validation rules

- If code changes exist, run the applicable validation commands.
- For this repository, the default code validation set is:
  - `npm.cmd run check`
  - `npm.cmd test`
  - `npm.cmd run build`
- If a command does not apply, state why in the final report.
- Documentation-only PRs still need `git diff --check` and a scope review.

## Inventory parity rule

- Every PR that touches inventoried functionality must include a parity report.
- The parity report must name the inventory capability, the target module, and the canonical A-J annex letters used to justify the move. The letters map to the file-based annex docs in `MODULES.md` and `README.md`, including `I` as `CLASSIFICATION.md`.
- If the PR changes behavior, the report must say whether the behavior is identical, intentionally adjusted, or blocked.

## Guardian veto rule

- The Guardian can veto before merge for any PR that touches inventoried functionality.
- If the PR changes behavior, the Guardian veto point is mandatory.
- If the PR conflicts with the Inventory Master or Patch 1, stop and report before merge.

## Phase rule

- Phase 1 creates the architecture docs.
- Phase 2 creates the smoke report against the inventory.
- Phase 2.5 creates the schema/data snapshot.
- Do not start Phase 3 without explicit Architect authorization.

