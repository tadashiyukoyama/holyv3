# Meta Developers

This folder documents the Meta-facing setup for Holywater and the exact contract that the app expects today.

## Scope
- WhatsApp Cloud API
- Instagram messaging and webhooks
- Holywater's normalized ingress contract for public channels
- Operational checklist for go-live and validation

## Important note
- Holywater accepts Meta webhook verification on the public WhatsApp and Instagram routes and normalizes native inbound payloads before persistence.
- A Meta-facing adapter or bridge is still useful when you need provider-specific outbound delivery or want an extra verification layer in front of Holywater.
- The normalized public ingress contract is still the internal shape used by the app and by any external bridge.

## Files
- `Meta-Developers-Guide.md`: full architecture and setup guide
- `Meta-Developers-Reference.md`: route, field, and payload reference
- `Meta-Developers-Checklist.md`: go-live and validation checklist

## Official references
- WhatsApp Cloud API overview: https://meta-preview.mintlify.io/docs/whatsapp/cloud-api/overview
- Instagram webhooks: https://developers.facebook.com/docs/instagram-platform/instagram-api-with-instagram-login/webhooks

## Suggested reading order
1. `Meta-Developers-Guide.md`
2. `Meta-Developers-Reference.md`
3. `Meta-Developers-Checklist.md`
