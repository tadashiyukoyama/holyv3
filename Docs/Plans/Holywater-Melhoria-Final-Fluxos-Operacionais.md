# Holywater Melhoria Final Fluxos Operacionais

## Objective
Capture the remaining operational incoherences discovered during live review and consolidate them into a final improvement backlog based on the real app state.

## Real app baseline
This backlog is based on the current reservations and attendance screens in the real app:

- `client/src/pages/Reservas.tsx` shows the reservation detail, daily list, and edit/cancel/delete actions.
- `client/src/pages/Mesas.tsx` handles table allocation and the drag-and-drop operational map.
- Reservation states currently include `pending`, `confirmed`, `cancelled`, `completed`, and `no_show`.
- There is no explicit front-desk `chegou` or `arrival confirmation` button on the reservation detail card.

## Current incoherence
The attendant can open a reservation and see its current status, but there is no direct button on the main reservations screen to mark the guest as arrived at the counter or to perform the equivalent operational check-in. Today that action is only implicit through edit/API paths, which is slow for front-desk use.

## Success criteria
- The reservations screen exposes an explicit operational action for a guest who arrives at the counter.
- The attendant can change the reservation state without going through a hidden or indirect flow.
- The action is visible in the same list/detail view where the reservation is already being managed.
- The state transition is clear to the team and remains compatible with the rest of the reservation lifecycle.

## Stage 0 - Baseline and status map
- Confirm the current reservation statuses and where each one is used.
- Confirm where edit, cancel, delete and table assignment already happen.
- Confirm whether `arrived`, `checked_in`, or another explicit state is the best fit for the product language.
- Confirm how this new action should interact with table assignment and completion.

## Stage 1 - Operational action design
- Add an explicit button or action for front-desk arrival confirmation on the reservation detail card.
- Keep the action near the existing edit/cancel/delete controls.
- Make the label and state transition understandable for the attendant at a glance.
- Avoid introducing duplicate ways to do the same thing across multiple screens.

## Stage 2 - Status and flow rules
- Define how the arrival confirmation changes the reservation state.
- Preserve existing completed and cancelled behavior.
- Ensure the new action does not break the table occupancy logic or the daily list.
- Make sure the change is reflected consistently in the reservation summary and details.

## Stage 3 - Validation and closure
- Test the new arrival confirmation from the reservations screen.
- Confirm the state persists after refresh.
- Confirm the action is visible and usable for the attendant in the real flow.
- Update docs, memory, and the official validation report with the result.

## Guardrails
- Do not remove existing reservation actions.
- Do not repurpose cancel or delete as arrival confirmation.
- Do not change unrelated chat, queue, or channel flows in this backlog.

