# Meta Developers Guide for Holywater

Last updated: 2026-04-20

## Operational note
This document is technical reference material only. The current production state, deploy rules, and the Instagram multi-instance plan live in:

- [Docs/Operations/CURRENT-STATE.md](C:\HolywaterJundiai\Source\holywater-reservas\Docs\Operations\CURRENT-STATE.md)
- [Docs/Operations/DEPLOY-RUNBOOK.md](C:\HolywaterJundiai\Source\holywater-reservas\Docs\Operations\DEPLOY-RUNBOOK.md)
- [Docs/Operations/INSTAGRAM-MULTI-INSTANCE-PLAN.md](C:\HolywaterJundiai\Source\holywater-reservas\Docs\Operations\INSTAGRAM-MULTI-INSTANCE-PLAN.md)

## Goal
Document how Holywater integrates with Meta products, what the app already implements, and what must exist outside the app for a production-grade integration.

## What Holywater already does
- Stores the Meta-facing credentials and webhook URLs in `Configuracoes`.
- Synchronizes channel readiness into `messaging_channels`.
- Accepts Meta webhook verification on the public WhatsApp and Instagram routes and normalizes native inbound payloads before persistence.
- Accepts normalized inbound messages through the public ingress routes.
- Persists contacts, conversations, messages, preferences, alerts, tasks, and documents.
- Exposes operational diagnostics in the settings page and attendance page.
- Keeps Telegram and site chat on the same engine, but they are not Meta products.

## What Holywater does not do yet
- It does not provide a direct Meta delivery adapter in this repository.
- It does not replace Meta's own provider-side app setup, permissions, and review requirements.

## Recommended topology
1. Meta platform emits webhook events.
2. A Meta-facing adapter or bridge receives the native Meta request.
3. The adapter validates the Meta webhook handshake and signature rules.
4. The adapter normalizes the payload into Holywater's public ingress contract.
5. Holywater persists the conversation, contact, message, preferences, and alerts.

This separation keeps the app stable and avoids mixing Meta protocol details with the internal business model.

## Meta products in use

### WhatsApp Cloud API
Use this for business messaging with customers on WhatsApp.

Official Meta overview:
- https://meta-preview.mintlify.io/docs/whatsapp/cloud-api/overview

Key Meta requirements from the official docs:
- A business portfolio is required.
- A WhatsApp Business Account is required.
- A business phone number is required.
- Requests use Graph API over HTTP.
- Access tokens are sent in request headers.
- Typical permissions include `business_management`, `whatsapp_business_management`, and `whatsapp_business_messaging`.
- Webhooks carry JSON payloads to a public endpoint and should be treated as a core part of the integration.
- Meta provides test WABAs and test phone numbers for early validation.
- Meta documents webhook retry and throughput guidance, so the bridge should be load tested and kept fast.

Holywater settings used by this channel:
- `whatsapp_enabled`
- `whatsapp_phone_number`
- `whatsapp_access_token`
- `whatsapp_business_account_id`
- `whatsapp_webhook_url`
- `whatsapp_webhook_secret`
- `whatsapp_prompt`

Holywater ingress contract:
- `POST /webhooks/messaging/whatsapp`
- Header: `x-holywater-ingest-secret`
- Required body fields: `externalId`, `displayName`, `message`

### Instagram webhooks and messaging
Use this for Instagram professional accounts that receive messages and webhook events.

Official Meta webhook doc:
- https://developers.facebook.com/docs/instagram-platform/instagram-api-with-instagram-login/webhooks

Key Meta requirements from the official docs:
- The app must be subscribed to the relevant Instagram webhook fields.
- The app must be in Live mode for Meta to send webhook notifications.
- The endpoint must use HTTPS with a valid certificate.
- Verification requests use `hub.challenge`.
- Event payloads are delivered as POST requests.
- Validating `X-Hub-Signature-256` is recommended.
- Access level is Standard Access for accounts you own or manage, and Advanced Access for accounts you do not own or manage.
- `instagram_business_basic` is required for all webhook fields.
- Other permissions depend on the fields you subscribe to, such as `instagram_business_manage_messages` and `instagram_business_manage_comments`.
- Business verification and app review may be required depending on the permissions and use case.

Holywater settings used by this channel:
- `instagram_enabled`
- `instagram_username`
- `instagram_access_token`
- `instagram_business_account_id`
- `instagram_webhook_url`
- `instagram_prompt`

Holywater ingress contract:
- `POST /webhooks/messaging/instagram`
- Header: `x-holywater-ingest-secret`
- Required body fields: `externalId`, `displayName`, `message`

## Holywater public ingress contract

The app expects a normalized payload, not a native Meta webhook payload.

### Public channels
- `whatsapp`
- `instagram`
- `site_chat`

### Required fields
- `externalId`
- `displayName`
- `message`

### Optional fields
- `phone`
- `email`
- `intent`
- `partySize`
- `metadata`
- `preferences`

### Telegram
- Telegram uses `POST /webhooks/messaging/telegram`
- It is not a Meta product
- It has its own normalized schema and still uses the shared ingest secret

## Readiness model
Holywater calculates channel readiness from the enabled flag and the required config keys.

Channel states:
- `disabled`: the channel is turned off
- `needs_config`: the channel is on but missing required fields
- `ready`: the channel is on and all required fields exist

This is exposed in the settings page diagnostics and in the attendance summary.

## Diagnostics and operational meaning
- `ready` means the channel has enough configuration for the current app contract.
- `needs_config` means one or more required keys are missing.
- `disabled` means the toggle is off.
- For public channels, outbound delivery state is tracked locally as `sent` or `queued` depending on readiness.

## Test and validation flow
1. Fill the settings fields in `Configuracoes`.
2. Confirm the diagnostics section shows the expected channel state.
3. Send a synthetic payload to the Holywater ingress route.
4. Confirm the contact, conversation, and message are persisted.
5. Confirm outbound reply metadata is stored.
6. Reload and verify the thread state remains stable.
7. Confirm `npm run check` and `npm run build` still pass.

## Security notes
- Protect the Holywater ingress with `x-holywater-ingest-secret`.
- Keep Meta credentials in `Configuracoes`, not in code.
- If a Meta-facing adapter exists, validate the Meta-native handshake and signature before forwarding to Holywater.
- Do not expose raw webhooks without a secret or adapter in front of them.

## Operational cautions
- The compatibility route `/api/whatsapp/status` is only a smoke/compatibility endpoint.
- The compatibility route `/api/whatsapp/send-test` is only for local validation and does not replace provider delivery.
- Telegram and site chat share the engine but are not Meta products.
- Meta rate limits, verification steps, and permissions should always be checked again in the official docs before launch.

## Source files in this repo
- `Source/holywater-reservas/server/routes/messaging-webhooks.ts`
- `Source/holywater-reservas/server/messaging/service.ts`
- `Source/holywater-reservas/client/src/pages/Configuracoes.tsx`
- `Source/holywater-reservas/client/src/pages/WhatsApp.tsx`
- `Source/holywater-reservas/server/routes/whatsapp.ts`
