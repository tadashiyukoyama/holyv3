# Telegram Manager Assistant

Helpers puras do assistente executivo do Telegram ficam nesta fronteira.

Escopo desta fatia:

- `buildContentSummary`
- `buildTelegramAssistantSystemPrompt`
- `buildTelegramFallbackReply`

O orquestrador principal continua em `server/messaging/telegramAssistant.ts` para o fluxo completo de orquestracao, auditoria e execucao.
