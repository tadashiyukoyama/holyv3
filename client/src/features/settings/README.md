# Settings Feature

Frontend settings boundary for the configuration screen.

## Responsibility

- Keep `Configuracoes.tsx` as a thin wrapper and move the visible shell into `SettingsPage.tsx`.
- Split the shell into reusable cards while preserving the same behavior, layout and save flow.
- Consume the backend-safe settings payload as-is and keep secret redaction outside the UI boundary.

## Cards

- `OperationSettingsCard` - horarios, capacidade e bloqueios por unidade.
- `BrandingSettingsCard` - nome da marca, logo e cores.
- `RestaurantSettingsCard` - perfil, localizacao, eventos e observacoes do restaurante.
- `ChannelDiagnosticsCard` - diagnostico operacional e lista de canais.
- `WebhookSettingsCard` - segredo compartilhado de ingestao.
- `OpenAISettingsCard` - chave e modelo usados pelos fluxos de IA.
- `WhatsAppSettingsCard` - credenciais, webhook e prompt do WhatsApp.
- `InstagramSettingsCard` - editor multi-instancia, salvamento e legado compatibilizado.
- `TelegramSettingsCard` - credenciais, webhook e prompt do Telegram.
- `SiteChatSettingsCard` - widget, webhook e prompt do site chat.

## Non-goals

- Do not change `/api/settings` contracts.
- Do not expose full secrets in the UI.
- Do not change backend redaction or save behavior.
- Do not change `Configuracoes.tsx` behavior beyond keeping it as a wrapper.
