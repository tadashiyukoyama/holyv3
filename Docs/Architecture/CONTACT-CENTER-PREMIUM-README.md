# Contact Center Premium / AI Concierge Core

This macro-block defines the premium contact center for HoliWater V2.
It is the heart of the app and the place where conversations become resolved cases, reservations, reminders, and CRM signals.

The goal is not to build "a chat".
The goal is to build an operational nervous system where every message is understood, validated, tracked, answered with humanity, and connected to the CRM, reservations, queue, manager, and resolution.

## Core principles

- Channel is transport.
- Resolution is the center.
- WhatsApp is the main channel for confirmation, reminder, and relationship.
- Instagram must be separated by instance and unit.
- Site Chat is the public concierge.
- Telegram is the managerial and executive surface, not a public chat.
- The AI interprets, summarizes, suggests, and humanizes.
- The engine validates rules and policy.
- The backend executes actions with validation, policy, and audit.
- The manager gets a premium experience in Telegram and/or the panel.
- The customer should feel like they are talking to a smart digital receptionist, not a raw bot.

## What this block must feed

- reservations
- queue
- complaints
- praise
- coupons
- campaigns
- service cases
- CRM / Customer 360
- manager handoff
- resolution tracking

## What this block must avoid

- raw technical errors exposed to users
- fake protocol text with no entity behind it
- duplicate reminders
- invisible AI
- deterministic answers pretending to be AI
- human and AI answering at the same time without ownership
- ambiguous fields turning into reservations
- WhatsApp without outbox/status

## Product scope in one line

This layer turns every inbound message into a tracked operational journey, from intent extraction to final resolution.
