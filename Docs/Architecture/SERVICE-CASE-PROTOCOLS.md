# Service Case / Protocols

Service cases are durable records for operational journeys.
They are not just message text.

## Case types

- reservation
- complaint
- praise
- request
- event / budget
- work with us
- alteration / cancellation
- technical problem
- talk to manager

## Required fields

- friendly code
- customer
- conversation
- origin channel
- unit
- status
- priority
- current owner
- timeline
- last action
- next action
- resolution
- CRM link

## Suggested status model

- new
- in_progress
- waiting_customer
- waiting_manager
- resolved
- cancelled
- reopened

## Protocol rules

- the protocol must be a real entity
- the protocol must be searchable by code, name, or phone
- the protocol must be visible in the central inbox
- the protocol must be visible in Telegram for managers
- the protocol must feed CRM history
- the protocol must carry the channel and unit of origin

## Examples

- reservation protocol
- complaint protocol
- praise protocol
- event / budget protocol
- work application protocol
- cancellation protocol
- technical issue protocol

## Anti-patterns

- protocol as plain text only
- protocol hidden from the UI
- protocol without owner
- protocol without timeline
- protocol without CRM trace
