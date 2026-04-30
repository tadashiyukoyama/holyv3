# Reservations Module

Backend module for reservations, room resolution, validation and route handling.

Phase 6.1:

- schemas
- repository
- service
- routes

Phase 6.2:

- rules
- capacity

Phase 6.3:

- checkIn
- cancel
- returnToQueue

Phase 6.4:

- reminders
- alerts
- concurrency

Phase 6.5:

- frontend reservations shell extracted into `client/src/features/reservations/`

Phase 6.6:

- facade closure documented
- `server/routes/reservations.ts` remains compatibility-only
- `server/reservations/service.ts` and `server/reservations/rules.ts` remain compatibility bridges where legacy imports still exist

Legacy check-in/return-to-queue/cancel flow remains in `server/reservations/*` for later slices, and the reminder worker continues to live in `server/messaging/reservationReminders.ts` behind the new reservation facade.

Annexes covered:

- A: routes/API
- B: data schema
- C: state/lifecycle
- D: policies and routing decisions
- G: persistence/repository behavior
- I: tooling and validation
- J: external integrations and side effects
