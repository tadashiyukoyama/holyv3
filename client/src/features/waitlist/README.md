# Waitlist Feature

Frontend feature for the operational waitlist page.

## Boundary

- Keeps the page shell for the queue in one place.
- Preserves the existing waitlist API calls and payloads.
- Keeps `client/src/pages/Fila.tsx` as a compatibility wrapper.

## Inventory parity

- Preserves manual queue creation.
- Preserves `waiting`, `contacted`, `seated` and `cancelled` states.
- Preserves mark contacted, cancel and seat actions.
- Preserves room filtering, list rendering and visual status badges.
