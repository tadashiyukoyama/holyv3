# Conversation Orchestrator

The Conversation Orchestrator is the decision layer that turns raw messages into a controlled operational flow.

It does not replace business rules.
It coordinates:

- deterministic engine
- AI
- validation
- tools
- service cases
- handoff
- manager actions
- notifications
- CRM

## What it must know

- current intent
- confidence
- active flow
- collected data
- missing data
- unit
- channel
- current owner: AI, human, or manager
- allowed actions
- next best action
- risk
- resolution status

## Decision outputs

The orchestrator can decide to:

- answer directly
- ask for a missing field
- validate a reservation
- offer the queue
- open a protocol
- hand off to a human
- call the manager
- send a confirmation
- schedule a reminder
- close the case

## Ownership rules

- AI suggests and explains.
- The engine validates policy.
- The backend executes approved actions.
- The manager can take over when needed.
- Only one owner should actively answer at a time.

## Example decisions

- "SCS segunda as 20h" -> detect closed day, explain gently, offer valid alternatives.
- "Quero confirmar a reserva" -> verify the case, then send confirmation.
- "Tem mesa para 8?" -> validate against unit capacity before promising anything.
- "Quero falar com gerente" -> open handoff and notify Telegram.

## Resolution model

Resolution is not a single message.
It is a state:

- unresolved
- collecting data
- validating
- waiting on customer
- waiting on manager
- scheduled
- confirmed
- cancelled
- resolved

## Safety rules

- no critical action without validation
- no fake protocol text
- no duplicated reminders
- no human + AI concurrent reply
- no technical error strings exposed to the customer
