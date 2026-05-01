# Classification

This annex defines the inventory disposition labels used across the architecture and inventory docs.
It is documentation only and does not start Phase 8.

## Labels

| Label | PT | Meaning | Use case |
| --- | --- | --- | --- |
| `maintain` | `manter` | Keep the current implementation as the source of truth | The behavior is already correct and the file should stay in place |
| `refactor` | `refatorar` | Keep behavior, change structure | The code is correct but the boundary or file shape needs cleanup |
| `rebuild` | `refazer` | Recreate the surface with a new implementation | The current surface is too coupled to reduce safely in place |
| `remove` | `remover` | Delete the surface or obsolete path | The surface has no live consumer or is fully superseded |

## Guardrail

- Use this annex when a PR needs an explicit inventory disposition in the `manter-refatorar-refazer-remover` sense.
- Do not use it to justify behavior changes without approval.
- If a flow or file is classified as `rebuild` or `remove`, the PR must explain why the current shape is not safe to keep.
