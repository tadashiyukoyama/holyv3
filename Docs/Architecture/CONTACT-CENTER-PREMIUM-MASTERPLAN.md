# Contact Center Premium Masterplan

This document is the official architecture guide for the Central Premium / AI Concierge Core.
It defines the shape, the contracts, the guardrails, and the implementation order for all future PRs in this macro-block.

## Target architecture

```mermaid
flowchart LR
  A["Channel Adapters"] --> B["Messaging Core"]
  B --> C["Conversation Orchestrator"]
  C --> D["Field Extraction / Validation"]
  D --> E["Service Case / Protocol"]
  E --> F["Notification & Reminder Policy"]
  F --> G["AI Composer"]
  G --> H["Tool Executor"]
  H --> I["Outbox / Delivery"]
  I --> J["CRM / Customer 360"]
  J --> K["Operator Inbox / Telegram Manager"]
  K --> L["Analytics"]
```

## Layer responsibilities

### Channel Adapters

Normalize WhatsApp, Instagram, Site Chat, and Telegram events into a common internal event format.
Adapters transport data. They do not decide resolution.

### Messaging Core

Owns inbound/outbound message persistence, channel state, delivery tracking, and handoff state.

### Conversation Orchestrator

Decides intent, confidence, active flow, collected data, missing data, unit, owner, allowed actions, next best action, risk, and resolution status.

### Field Extraction / Validation

Extracts candidates, not truths.
Validates names, phone, date, time, party size, unit, and request type with confidence and evidence.

### Service Case / Protocol

Creates durable cases for reservations, complaints, praise, requests, events, work applications, and manager escalation.

### Notification & Reminder Policy

Controls confirmations, reminders, retries, delivery status, and deduplication.

### AI Composer

Produces human-friendly responses, summaries, and suggestions.
It does not bypass validation or critical policy.

### Tool Executor

Executes approved actions only after policy and validation.

### Outbox / Delivery

Stores delivery intent, channel target, retry state, and status evolution.

### CRM / Customer 360

Aggregates the full customer history across channels, reservations, queue, cases, campaigns, and coupons.

### Operator Inbox / Telegram Manager

Gives the manager premium cards, approvals, alerts, and takeover controls.

### Analytics

Measures resolution, handoff, delivery, retention, and campaign performance.

## Product objectives

The system must support:

- customer support and resolution
- reservations
- queue management
- service cases
- complaints
- praise
- coupon explanations
- unit, schedule, menu, and event answers
- work applications
- manager escalation
- confirmations and reminders
- CRM enrichment
- resolution metrics

## Expected customer experience

- human
- clear
- polite
- natural
- with moderate emoji usage
- without technical language
- with buttons / quick replies when possible
- without promising unvalidated actions

## Expected manager experience

- beautiful cards
- clear alerts
- simple action buttons
- useful summaries
- takeover from Telegram
- reply to the customer from Telegram
- activate / deactivate reservations by unit
- inspect protocol / name / phone
- send segmented campaigns

## Non-negotiable rules

- channel is transport
- resolution is the center
- AI never executes critical actions alone
- the engine validates the rule
- backend executes with policy and audit
- Telegram is managerial / executive
- WhatsApp is confirmation / reminder / relationship
- Site Chat is the public concierge
- Instagram must remain unit-aware

## Out of scope for this gate

- implementation code
- schema changes
- migrations
- runtime wiring
- deploy work
- VPS access

This gate is documentation only.
