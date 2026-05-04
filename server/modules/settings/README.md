# Settings Module

Backend boundary for application settings, persistence, redaction and save-side syncs.

## Responsibilities

- Load settings for the client with safe redaction
- Persist settings updates without leaking raw secrets back to the UI
- Keep the existing save side effects that sync messaging channels and the Telegram webhook
- Warm and refresh the runtime OpenAI cache from the settings table so AI flows read the same source of truth as the admin UI
- Provide a thin compatibility surface for the legacy settings route and messaging readers

## Settings groups

- `publicSettings`: operational values safe to show in the UI, such as hours, branding and restaurant metadata
- `privateSettings`: token, secret and key values that must never be shown in full
- `channelSettings`: channel-specific config for WhatsApp, Instagram, Telegram and Site Chat

## Secret redaction

The module reuses the shared settings secret helpers so the client only receives masked markers for sensitive values and storage skips safe markers for unchanged secrets.

## Non-goals

- Do not expose full secret values to the UI
- Do not change routes, payloads or response shapes
- Do not move `Configuracoes.tsx` in this slice
- Do not start Phase 8
