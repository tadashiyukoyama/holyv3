# Field Extraction / Validation / Confirmation

The system extracts candidate values, not absolute truth.
Every critical field must carry confidence and evidence.

## Candidate model

Each extracted field should track:

- value
- confidence
- evidence
- source
- needsConfirmation
- validationStatus

## Critical fields

- name
- phone
- unit
- date
- time
- party size
- request type

## Rules

- ambiguous fields must ask for confirmation
- name must not become time
- time must not become people count
- a bare "8" must be confirmed
- unit + date + time must be validated as soon as they are known
- never wait until the end to reject a closed day or invalid time
- if the unit does not accept the reservation, say so immediately and offer alternatives

## Example

Customer: "Quero SCS segunda as 20h"

Expected answer:

"Na SCS nao trabalhamos com reservas na segunda. Posso te sugerir quinta, sexta, sabado ou domingo dentro do horario?"

## Confirmation flow

- collect candidate
- validate against policy
- if valid, confirm
- if invalid, explain and propose the next best option
