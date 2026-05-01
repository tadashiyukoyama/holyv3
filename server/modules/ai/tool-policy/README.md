# AI Tool Policy

This boundary classifies proposed AI actions before any real tool, write or escalation path can run.

## Responsibility

- classify actions into informational, reservation, cancellation, handoff, administrative or unknown
- mark which actions stay suggestion-only
- mark which actions require explicit confirmation
- mark which actions require human handoff or Telegram approval
- keep the policy pure and testable

## Out of scope

- executing tools or writes
- changing public behavior, routes or payloads
- prompts, settings, schema, migration, deploy or VPS
- outbox, WhatsApp, Instagram, Telegram runtime and support runtime

## Safety

- no critical action is executed by this boundary
- unknown actions stay blocked until policy or a human approves the path
- prompts, tokens, secrets and credentials stay out of UI, logs, docs and payloads
