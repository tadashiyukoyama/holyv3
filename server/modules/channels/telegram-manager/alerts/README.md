# Telegram Manager Alerts

Alertas gerenciais Telegram e notificacoes executivas ficam nesta fronteira.

Escopo desta fatia:

- formatacao de alertas gerenciais
- relay de alertas para Telegram
- resumo de alertas do inbox executivo
- texto executivo de notificacao

O orquestrador principal continua em `server/messaging/telegramAssistant.ts` e os facades legados seguem exportando os mesmos contratos.
