# Telegram Manager Media

Recebimento e normalizacao de mídia do Telegram ficam nesta fronteira.

Escopo desta fatia:

- download de anexos do Telegram
- transcricao de audio/voice quando houver chave OpenAI
- salvamento de mídia para uso no menu/site
- montagem de resposta visual de mídia para o gerente

O orquestrador principal continua em `server/messaging/telegramAssistant.ts` para a execucao completa e a auditoria do fluxo.
