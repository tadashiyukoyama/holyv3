# State Machines

This document is the lifecycle annex of the Master Inventory Final.
It is documentation only and does not start Phase 8.

Use it together with:

- [FUNCTIONAL-FLOW-PARITY-MATRIX.md](FUNCTIONAL-FLOW-PARITY-MATRIX.md)
- [API-ROUTE-MATRIX.md](API-ROUTE-MATRIX.md)
- [DATA-FIELD-INVENTORY.md](DATA-FIELD-INVENTORY.md)
- [ALERTS-CATALOG.md](ALERTS-CATALOG.md)
- [FLOW-ACCEPTANCE-CRITERIA.md](FLOW-ACCEPTANCE-CRITERIA.md)

## 1. Reservations

The reservation lifecycle is a mix of persisted states and operational helper fields.

### States

- `pending`
- `confirmed`
- `checked_in`
- `completed`
- `cancelled`
- `no_show`

### Helper fields

- `reservationDate`
- `reservationTime`
- `partySize`
- `roomId`
- `tableId`
- `tableAssignedAt`
- `source`

### Allowed transitions

```mermaid
stateDiagram-v2
    [*] --> pending
    pending --> confirmed: schedule / confirm
    pending --> checked_in: direct arrival
    confirmed --> checked_in: guest arrives
    pending --> cancelled: cancel
    confirmed --> cancelled: cancel
    checked_in --> completed: service ended
    pending --> no_show: missed arrival
    confirmed --> no_show: missed arrival
    checked_in --> cancelled: administrative reversal
```

### Guardrails

- Check-in requires reservation identity and available table binding when the flow uses seating.
- Return-to-queue is a cross-domain transition that must keep the customer and the queue consistent.
- Reservation delete is separate from cancel and should be treated as destructive.

## 2. Waitlist

The waitlist lifecycle is simpler and exists to bridge seating and reservation handoff.

### States

- `waiting`
- `contacted`
- `seated`
- `cancelled`

### Allowed transitions

```mermaid
stateDiagram-v2
    [*] --> waiting
    waiting --> contacted: attendant marks contacted
    contacted --> seated: assign / seat to table
    waiting --> seated: direct seat
    waiting --> cancelled: cancel entry
    contacted --> cancelled: cancel entry
    seated --> [*]
    cancelled --> [*]
```

### Guardrails

- Marking `contacted` should be idempotent.
- Seating must not duplicate the customer across waitlist, reservation and table.
- `cancelled` is terminal in the queue.

## 3. Tables

Table state is partly explicit and partly derived from occupancy and reservation assignment.

### States

- `available`
- `blocked`
- `out_of_service`

### Merge roles

- `single`
- `anchor`
- `member`

### Derived occupancy

- Occupancy is derived from reservations, assign, table assignment time and active floor usage.
- `vacate` and `check-in` change the effective state, but table layout fields remain the source of truth for map geometry.

### Allowed transitions

```mermaid
stateDiagram-v2
    [*] --> available
    available --> blocked: manual block
    blocked --> available: unblock
    available --> out_of_service: maintenance
    out_of_service --> available: restore
```

### Guardrails

- Merge and split must preserve capacity and group lineage.
- Move must preserve the room, coordinates and visual placement.
- A table can be visually available even if occupancy logic says it is reserved for a specific flow.

## 4. Conversations

Conversation state tracks whether the inbox is self-service, needs human help or is resolved.

### States

- `open`
- `needs_human`
- `resolved`

### Related terminal labels observed in code

- `closed`
- `cancelled`
- `completed`
- `archived`

### Allowed transitions

```mermaid
stateDiagram-v2
    [*] --> open
    open --> needs_human: handoff
    open --> resolved: close or complete
    needs_human --> open: retake by AI
    needs_human --> resolved: human closes
    resolved --> [*]
```

### Guardrails

- Handoff must keep the current draft and history traceable.
- Retaking by AI must clear the volatile handoff residue without losing the customer context.
- Message persistence and conversation status should never drift from each other.

## 5. Outbox and delivery

The outbox is the durable side-effect queue for messaging.

### States

- `queued`
- `processing`
- `sent`
- `failed`
- `dead`

### Allowed transitions

```mermaid
stateDiagram-v2
    [*] --> queued
    queued --> processing: worker picks job
    processing --> sent: provider accepted
    processing --> failed: provider error
    failed --> queued: retry
    failed --> dead: max attempts reached
    sent --> [*]
    dead --> [*]
```

### Guardrails

- Dedupe must remain stable across retries.
- A failure should not duplicate a message that is already sent.

## 6. Alerts

Alerts are operational notifications and not generic chat messages.

### States

- `open`
- `acknowledged`
- `resolved`

### Allowed transitions

```mermaid
stateDiagram-v2
    [*] --> open
    open --> acknowledged: human sees alert
    acknowledged --> resolved: issue handled
    open --> resolved: auto-resolved or dismissed
    resolved --> [*]
```

### Guardrails

- Alerts must keep severity and delivery channel intact.
- Resolution must keep the audit trail intact.

## 7. Support governance

Support is a governed workflow rather than a single persisted table state.

### Workflow labels

- `scan`
- `review`
- `approval_pending`
- `approved`
- `rejected`
- `executed`
- `failed`

### Guardrails

- `db_scan` stays read-only.
- Dangerous tools require approval or an explicit policy gate.
- History and audit logs must preserve the before/after context.

## 8. Telegram approval / clarification

Telegram manager approvals are ephemeral but critical.

### Workflow labels

- `requires_approval`
- `pending_confirmation`
- `clarification_needed`
- `confirmed`
- `rejected`
- `executed`

### Guardrails

- Critical actions must stay blocked until approved.
- Ambiguous commands must keep asking for clarification instead of guessing.
- The facade can be thinner, but the approval state must remain explicit.

## Notes

- Some state machines are persisted in the database, while others are service-level workflows. The inventory cares about both.
- Any future settings refactor must preserve these states as runtime behavior, not only as module names.
