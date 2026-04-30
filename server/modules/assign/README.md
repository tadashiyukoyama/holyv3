# Assign Module

Phase 7.2 extracts the assign flow into a dedicated backend module.

## Responsibilities

- assign waitlist entries to tables
- assign reservations to tables
- validate source state and room compatibility
- preserve the existing atomicity boundary through the reservation-day lock

## Compatibility

- `server/routes/assign.ts` remains a thin facade over this module
- The atomicity boundary is implemented with the existing reservation-day lock helper from reservations rules
- No schema or migration changes are introduced in this slice

## Inventario

- Anexo A: routes/API
- Anexo B: data schemas
- Anexo C: state and lifecycle
- Anexo D: policies and routing decisions
- Anexo G: persistence and repository behavior
- Anexo I: validation and test coverage
