# Notification and Reminder Policy

This policy defines how confirmations, reminders, retries, and delivery status must behave.

## Mandatory behavior

- reservation created -> confirmation
- reservation created -> reminder scheduled
- reservation updated -> reminder updated
- reservation cancelled -> reminder cancelled
- complaint opened -> confirmation and protocol
- request opened -> confirmation and protocol
- work with us -> confirmation, protocol, and Telegram manager notification
- failed delivery -> visible failure and retry path

## Preferred channel

- WhatsApp is the preferred channel when a phone number exists.
- If no phone exists, confirm through the source channel.

## Delivery status

- pending
- queued
- sent
- delivered
- viewed
- failed
- cancelled
- dead

## Rules

- do not duplicate reminders
- do not send a reminder for a cancelled reservation
- do not hide delivery failure
- do not fake visualized state
- do not invent a follow-up message without an outbox record
- show status in the central UI
- register outcomes in CRM

## Reminder semantics

- reminders are tied to the reservation identity
- reminders must be cancelable
- reminders must be rescheduled when the reservation changes
- reminders must be idempotent
