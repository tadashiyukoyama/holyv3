# Waitlist Module

Phase 7.1 extracts the waitlist backend core into this module.

## Responsibilities

- list waitlist entries
- create waitlist entries
- load waitlist entries by id or reservation reference
- keep waitlist status and schema boundaries explicit

## Compatibility

- `server/routes/waitlist.ts` remains a thin facade over this module
- `server/waitlist/service.ts` re-exports the service boundary for legacy imports
- Assign remains out of scope for this slice and stays on the legacy route for now

## Inventario

- Anexo A: routes/API
- Anexo B: data schemas
- Anexo C: state and lifecycle
- Anexo D: policies and routing
- Anexo G: persistence and repository behavior
- Anexo I: validation and test coverage
