# Chat Audit - 2026-04-18

## Scope

This is a read-only audit. I did not change product code.

I inspected:

- chat routing and message ingestion in the app
- the live VPS database
- support chat history
- real conversation history for site chat, WhatsApp, and Instagram

## What I verified

- The app routes public site chat through `/api/public/site-chat`.
- WhatsApp and Instagram webhook traffic both land in the same public ingestion pipeline.
- The reservation flow uses a local draft/state machine stored in `messaging_preferences`.
- The house detection logic is currently influenced by global settings, including `brand_name` and `restaurant_location`.
- The live DB contains 539 messaging rows, 107 conversations, and 32 reservation drafts.

## Main Findings

### 1. Jundiai is leaking into every channel as the default house

The strongest root cause I found is that house detection is not channel-aware enough and is biased by the current settings.

Relevant code:

- `server/messaging/houseDirectory.ts:75` - `detectHouseFromMessage(...)`
- `server/messaging/service.ts:879` - `buildKeywordReply(...)`
- `server/messaging/service.ts:2072` - `buildReplyForPublicMessage(...)`

Why this matters:

- `detectHouseFromMessage(...)` checks metadata candidates first, but it also checks `settings.restaurant_name`, `settings.brand_name`, and `settings.restaurant_location`.
- On the VPS, the live settings are:
  - `brand_name = Holy Water Jundiaí`
  - `restaurant_name = Holy Water`
  - `restaurant_location = Dentro do Shopping Jundiaí, Av. 9 de Julho, 3333 - Anhangabaú, Jundiaí - SP`
- Because `buildKeywordReply(...)` calls `detectHouseFromMessage(message, null, settings)` on normal FAQ/greeting traffic, the Jundiai brand value acts like a global default house selector.

Evidence from live conversations:

- Instagram conversation `ce9c52a1-2ac3-4c77-802c-4db394e51f6e` answered a generic beer question with a Jundiai-specific reply.
- WhatsApp conversation `b9dc84de-4587-4fda-b952-5f8e4d82f04f` answered a generic hours/events question with `Holy Water Jundiaí`.
- Site chat conversation `761a1988-5100-42ab-89cc-032e1ee26011` responded to a user who only wrote `São Caetano` with a message that forced the discussion back to Jundiai.

DB distribution of `selectedHouseKey`:

- `site_chat`: 90 conversations with `null`, 13 with `jundiai`, 0 with `scs`, 0 with `brewery`
- `instagram`: 2 conversations with `null`
- `whatsapp`: 2 conversations with `null`

That means the only house that is being persisted in conversation metadata is Jundiai.

### 2. The reservation parser is too permissive and can misread user intent

Relevant code:

- `server/messaging/service.ts:444` - `parseReservationName(...)`
- `server/messaging/service.ts:563` - `parseReservationTime(...)`
- `server/messaging/service.ts:664` - `isReservationStepAnswerValid(...)`
- `server/messaging/service.ts:1716` - `buildReservationPromptReply(...)`
- `server/messaging/service.ts:1841` - `maybeHandleReservationConversation(...)`

What I found:

- `parseReservationName(...)` accepts almost any alphabetic text that does not contain reservation keywords.
- `parseReservationTime(..., true)` accepts bare numbers like `12` when the flow is on the time step.
- `parseReservationPartySize(..., true)` also accepts bare numbers.
- `parseReservationDate(...)` only understands:
  - ISO dates
  - `dd/mm/yyyy`
  - `hoje`, `amanha`, `depois de amanha`

This means the current flow does not really understand natural date language like `dia 12`, `12 de abril`, or weekday-style phrasing.

Evidence from live conversations:

- In conversation `c3340698-9b86-489b-b463-f559ad7a603d`, the user wrote `sao caetano`, and the bot accepted it as if it were a person name:
  - `Perfeito, sao caetano. Para qual dia voce quer reservar?`
- In conversation `ac08316e-cdfd-4d0e-83ba-bc5802b39f08`, the system handled `12:00` and then confirmed the reservation at `12h`.
- In conversation `caed89b6-c60a-444f-b4bf-5fb2a34b35a3`, the system handled `12`, `AMANHÃ`, and `19H` as part of the reservation flow and completed a reservation for 12 people.

Important note:

- I did not find the literal phrase `dia 12` in the rows I audited.
- However, the parser structure explains the reported problem: the date parser does not understand that phrase, while the time parser can accept bare numbers in the right step.

### 3. The bot is repetitive and can feel frozen, even when it is technically responding

What I saw in the history is not a hard freeze. It is more a loop of repeated templates and short clarifications.

Examples:

- Conversation `caed89b6-c60a-444f-b4bf-5fb2a34b35a3` repeated the same greeting several times:
  - `Olá! Seja bem-vindo ao Holy Water Jundiaí. Como posso ajudar você hoje?`
- Conversation `ac08316e-cdfd-4d0e-83ba-bc5802b39f08` repeated:
  - `Otimo. Qual horario voce prefere?`
  - `Claro, meio dia. Vou encaminhar para um atendente humano...`
- Conversation `c7d1b73b-87fa-40a7-8887-f83f9f870a28` moved from a generic reservation question to a unit-specific answer, then corrected itself later.

This is a sign that the bot is heavily template-driven and not yet behaving like a polished human front desk.

### 4. The support chat is separate and very minimal

Relevant code:

- `server/routes/support.ts:125` - `supportRouter()`
- `server/routes/support.ts:130` - `/history`
- `server/routes/support.ts:170` - `/chat`

What this means:

- The support area is not the same thing as the public customer inbox.
- The support prompt is short and generic.
- It is useful for internal assistance, but it is not the source of the customer-facing problems I saw in the real chat history.

### 5. There are operational smells that should be cleaned up

The live settings still contain test-labeled values:

- `site_chat_widget_key = test-site-chat-widget-key`
- `webhook_ingest_secret = test-webhook-ingest-secret`

This does not prove a bug by itself, but it does show that some production config still looks like test config.

## Route Map

Relevant entry points:

- `server/_core/index.ts:90` - `/api/public/site-chat`
- `server/_core/index.ts:92` - `publicRouter()`
- `server/_core/index.ts:93` - `/webhooks/messaging`
- `server/_core/index.ts:107` - `/api/support`
- `server/_core/index.ts:111` - `/api/whatsapp`

Webhook ingestion:

- `server/routes/messaging-webhooks.ts:99`
- `server/routes/messaging-webhooks.ts:113`
- `server/routes/messaging-webhooks.ts:129`

WhatsApp utilities:

- `server/routes/whatsapp.ts:4`
- `server/routes/whatsapp.ts:7`
- `server/routes/whatsapp.ts:20`

Public site chat:

- `server/routes/public.ts:145`
- `server/routes/public.ts:239`

## Bottom Line

The core problem is not one bug. It is a combination of:

- house detection that is biased toward Jundiai
- reservation parsing that is too permissive
- weak natural-language date handling
- repeated fallback templates that make the bot feel robotic
- no clear channel-specific routing policy for site, WhatsApp, and Instagram

## What I recommend next

1. Make house routing channel-aware.
   - Do not let `brand_name` or `restaurant_location` force Jundiai for every message.
   - Use explicit channel defaults and ask a clarifying question when the house is unclear.

2. Tighten the reservation state machine.
   - Reject unit names like `sao caetano` when the flow expects a personal name.
   - Only accept bare numbers when the bot explicitly asked for that exact field.
   - Expand date parsing or force structured input for ambiguous dates.

3. Build regression tests for ambiguous inputs.
   - `sao caetano`
   - `12`
   - `12h`
   - `12:00`
   - `amanha`
   - generic greetings like `ola`

4. Replace generic fallback replies with clearer operating rules.
   - When the bot is not sure, ask a short clarifying question.
   - Do not improvise house names or unit-specific details.

5. Improve the inbox behavior for human handoff.
   - Make `needs_human` feel like a real queue, not just a status flag.
   - Keep the operator view and the customer-facing auto reply aligned.

## Saved For Reference

This audit is stored in the repository at:

- `Docs/chat-audit-2026-04-18.md`
