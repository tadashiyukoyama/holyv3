# Production Risk Register

This document is the production-risk annex of the Master Inventory Final.
It is documentation only and does not start Phase 8.

Use it together with:

- [FUNCTIONAL-FLOW-PARITY-MATRIX.md](FUNCTIONAL-FLOW-PARITY-MATRIX.md)
- [API-ROUTE-MATRIX.md](API-ROUTE-MATRIX.md)
- [DATA-FIELD-INVENTORY.md](DATA-FIELD-INVENTORY.md)
- [STATE-MACHINES.md](STATE-MACHINES.md)
- [ALERTS-CATALOG.md](ALERTS-CATALOG.md)
- [PUBLIC-SITE-INVENTORY.md](PUBLIC-SITE-INVENTORY.md)

| Risk | Vector | Impact | Guardrail | Owner | Status |
| --- | --- | --- | --- | --- | --- |
| LGPD / PII leakage | Raw customer, reservation or contact data exposed in UI, docs or logs | legal and trust damage | redact secrets, mask PII, keep docs inventory-only | architect + guardiao | active |
| Secret exposure | `settings.value`, channel configs, webhook secrets, tokens or passwords shown raw | account compromise | always redact before UI, docs and memory | architect + guardiao | active |
| Destructive deploy | `rsync --delete` or manual deploy path removes runtime data | production outage and data loss | runbook exclusions, backup first, approval gate | ops / guardiao | active |
| Backup / restore gap | Backup exists but restore is not validated | unrecoverable incident if restore fails | backup and restore smoke before release | ops | active |
| Rollback gap | Release cannot be reverted cleanly | prolonged outage | release manifest, rollback runbook, smoke | ops | active |
| Observability blind spot | Missing logs, metrics or delivery counters | silent failures | keep status, counters and audit trails visible | backend + ops | active |
| RBAC drift | Permission mismatch between routes and policy | privilege escalation or blocked staff | route matrix + RBAC matrix + tests | backend | active |
| Webhook abuse | Public provider callback reaches the app without a secret or challenge | spoofed inbound traffic | secret header / challenge verification | backend | active |
| Outbox duplication | Retry path sends a side effect twice | duplicate messages or alerts | dedupe key, retry tests, status tracking | messaging / outbox | active |
| Queue / table inconsistency | Assign or seating path loses atomicity | customers, tables and reservations diverge | transaction guards and parity tests | tables / assign / reservations | active |
| Public site leakage | Internal route, admin copy or draft data appears on public site | reputation and information disclosure | public-site inventory, snapshot smoke, SEO review | frontend + backend | active |
| Instagram / channel misconfig | Multi-instance or channel config collides | missed inbound or wrong sender identity | channel matrix, status diagnostics, config tests | messaging | active |
| Telegram manager drift | Assistant facade becomes a second hidden channel stack | executive alerts or approvals break silently | Telegram manager module boundaries and tests | messaging | active |
| Schema drift | Code assumes a field or constraint that the schema does not enforce | runtime failures or inconsistent data | data inventory, schema review, tests | backend + db | active |
| State-machine drift | Module names stay stable but allowed transitions change | silent behavior loss | state-machine matrix and acceptance criteria | architect + guardiao | active |

## Notes

- This register intentionally covers the biggest silent-failure surfaces first: LGPD, secrets, deploy, rollback, schema, state machines and queue consistency.
- Any future settings refactor must be blocked if it weakens redaction, route protection, backup/restore or the public-site boundaries.
- If a new risk appears during a later phase, append it here before the phase closes.
