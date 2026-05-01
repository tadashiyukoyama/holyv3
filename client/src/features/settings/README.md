# Settings Feature

Frontend shell for the settings screen.

## Responsibility

- Render the configuration page UI through a thin feature boundary.
- Keep the existing settings sections, save flow, diagnostics and Instagram multi-instance editor visible.
- Preserve the current redaction behavior by consuming the backend-safe settings payload as-is.

## Visible sections

- Operation
- Restaurant
- Channels
- Webhook security
- WhatsApp
- Instagram
- Telegram
- Site chat

## Non-goals

- Do not change `/api/settings` contracts.
- Do not expose full secrets in the UI.
- Do not change backend redaction or save behavior.
- Do not change `Configuracoes.tsx` behavior beyond making it a wrapper.
