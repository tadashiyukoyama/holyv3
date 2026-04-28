# Meta Developers Checklist

## Before enabling Meta traffic
- [ ] Meta Business portfolio exists
- [ ] WhatsApp Business Account exists, if WhatsApp will be used
- [ ] Business phone number is registered, if WhatsApp will be used
- [ ] Instagram professional account is connected, if Instagram will be used
- [ ] The Meta app is created
- [ ] The required products are added in the Meta app
- [ ] The app has the necessary permissions and access level
- [ ] Business verification and app review are complete if the use case requires them
- [ ] The app is in Live mode when Meta needs to send webhooks
- [ ] The webhook URL is HTTPS and publicly reachable
- [ ] The public WhatsApp and Instagram webhook routes are reachable and verified
- [ ] Test WABA and test phone numbers were used before live traffic, when applicable

## Before enabling Holywater ingress
- [ ] `webhook_ingest_secret` is configured in `Configuracoes`
- [ ] Channel-specific webhook secrets are configured when needed
- [ ] `whatsapp_enabled` is set correctly
- [ ] `instagram_enabled` is set correctly
- [ ] `telegram_enabled` is set correctly if Telegram will be used
- [ ] `site_chat_enabled` is set correctly if site chat will be used
- [ ] The diagnostics in `Configuracoes` show `ready` for the channels that should go live
- [ ] The attendance page shows the expected ready-channel count

## Before first live test
- [ ] Send a synthetic WhatsApp payload through the bridge or adapter
- [ ] Send a synthetic Instagram payload through the bridge or adapter
- [ ] Confirm the contact is created or reused
- [ ] Confirm the conversation is created or reused
- [ ] Confirm the message appears in the thread
- [ ] Confirm the reply metadata is persisted
- [ ] Reload the page and confirm the same state remains

## Before sign-off
- [ ] `npm run check` passes
- [ ] `npm run build` passes
- [ ] The public ingress returns the expected errors for wrong secret and invalid payloads
- [ ] The settings diagnostics match the real channel state
- [ ] The documentation in `Docs/Meta` was reviewed by the team

## Do not go live if
- [ ] The webhook verify token is missing or the optional signature validation was not configured
- [ ] The secret is missing
- [ ] The webhook URL is not public HTTPS
- [ ] The channel diagnostics show `needs_config`
- [ ] The native Meta signature/verification flow has not been validated in the adapter
