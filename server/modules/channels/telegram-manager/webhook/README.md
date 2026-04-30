# Telegram Manager Webhook

Parsing and normalization of Telegram webhook payloads live here.

Escopo desta fatia:

- secret derivation for Telegram webhook setup
- webhook chat id resolution
- payload parsing into alert/task/note/document/contact events
- ack and notification text helpers

`server/messaging/telegram.ts` continues as the transport facade and reexports the public webhook helpers.
