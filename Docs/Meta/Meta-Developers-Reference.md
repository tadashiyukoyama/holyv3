# Meta Developers Reference

> Reference only. Production state and deploy decisions are tracked in:
> - [Docs/Operations/CURRENT-STATE.md](C:\HolywaterJundiai\Source\holywater-reservas\Docs\Operations\CURRENT-STATE.md)
> - [Docs/Operations/DEPLOY-RUNBOOK.md](C:\HolywaterJundiai\Source\holywater-reservas\Docs\Operations\DEPLOY-RUNBOOK.md)
> - [Docs/Operations/INSTAGRAM-MULTI-INSTANCE-PLAN.md](C:\HolywaterJundiai\Source\holywater-reservas\Docs\Operations\INSTAGRAM-MULTI-INSTANCE-PLAN.md)

## Endpoint map

| Channel | Holywater route | Auth | Payload shape | Notes |
| --- | --- | --- | --- | --- |
| WhatsApp | `GET/POST /webhooks/messaging/whatsapp` | `x-holywater-ingest-secret` for normalized payloads; Meta verify token for native payloads | Normalized public message or native Meta webhook | Native Meta payloads are normalized before persistence |
| Instagram | `GET/POST /webhooks/messaging/instagram` | `x-holywater-ingest-secret` for normalized payloads; Meta verify token for native payloads | Normalized public message or native Meta webhook | Native Meta payloads are normalized before persistence |
| Site chat | `POST /webhooks/messaging/site_chat` | `x-holywater-ingest-secret` | Normalized public message | Alias `site-chat` is also normalized; not a Meta product |
| Telegram | `POST /webhooks/messaging/telegram` | `x-holywater-ingest-secret` | Telegram manager event | Not a Meta product |

## Settings map

| Setting key | Purpose |
| --- | --- |
| `webhook_ingest_secret` | Shared secret for public ingress |
| `whatsapp_enabled` | Channel toggle |
| `whatsapp_phone_number` | Business phone number label / identifier in the UI |
| `whatsapp_access_token` | Meta access token placeholder in the UI |
| `whatsapp_business_account_id` | WABA identifier |
| `whatsapp_webhook_url` | Public webhook URL reference |
| `whatsapp_webhook_secret` | Channel-specific ingest secret override |
| `whatsapp_app_secret` | Optional signature validation secret for Meta webhooks |
| `whatsapp_prompt` | Automatic assistant prompt for WhatsApp |
| `instagram_enabled` | Channel toggle |
| `instagram_username` | Professional account handle |
| `instagram_access_token` | Meta access token placeholder in the UI |
| `instagram_business_account_id` | Instagram / business account identifier |
| `instagram_webhook_url` | Public webhook URL reference |
| `instagram_app_secret` | Optional signature validation secret for Meta webhooks |
| `instagram_prompt` | Automatic assistant prompt for Instagram |

## Shared secret resolution order
When Holywater receives a public webhook, it resolves the expected secret in this order:
1. `settings.<channel>_webhook_secret`
2. `settings.webhook_ingest_secret`
3. `WEBHOOK_INGEST_SECRET`

If no secret exists, the request fails with `503 webhook_secret_not_configured`.

## Public payload schema

Required fields:
- `externalId`
- `displayName`
- `message`

Optional fields:
- `phone`
- `email`
- `intent`
- `partySize`
- `metadata`
- `preferences`

Accepted `intent` values:
- `reservation`
- `faq`
- `event`
- `location`
- `hours`
- `chef`
- `other`

## Telegram payload schema

Required field:
- `type`

Supported values for `type`:
- `alert`
- `task`
- `document`
- `contact`
- `note`

Conditional requirements:
- `document` is required when `type` is `document`
- `contact` is required when `type` is `contact`

## Response codes

| Code | Meaning |
| --- | --- |
| `200` | Ingress accepted |
| `400 invalid_body` | The payload did not match the app schema |
| `400 invalid_meta_verification_request` | The Meta handshake request was missing required query params |
| `403 invalid_meta_verify_token` | The Meta verify token did not match |
| `401 invalid_meta_signature` | The native Meta payload signature did not match the configured app secret |
| `400 unsupported_channel` | The channel code is not supported |
| `400 telegram_uses_separate_endpoint` | Telegram was sent to the public-channel endpoint |
| `401 invalid_webhook_secret` | The shared secret did not match |
| `503 webhook_secret_not_configured` | No shared secret was configured |

## Readiness states

| State | Meaning |
| --- | --- |
| `ready` | Enabled and all required config keys are present |
| `needs_config` | Enabled but missing one or more required keys |
| `disabled` | Channel toggle is off |

## Relevant source files
- `Source/holywater-reservas/server/routes/messaging-webhooks.ts`
- `Source/holywater-reservas/server/messaging/service.ts`
- `Source/holywater-reservas/client/src/pages/Configuracoes.tsx`
- `Source/holywater-reservas/client/src/pages/WhatsApp.tsx`
- `Source/holywater-reservas/server/routes/whatsapp.ts`
