# Telegram Manager Approvals

Esta fronteira concentra aprovacoes, confirmacoes, negacoes e clarificacoes pendentes do Telegram gerencial.

Escopo desta fatia:

- deteccao de resposta de confirmacao/negacao
- perguntas de aprovacao e confirmacao
- clarificacoes de menu e evento
- aplicacao de contexto guiado
- merge de pendencias de clarificacao
- resumo de pending state
- resposta padrao quando nao ha pendencia

`server/messaging/telegramAssistant.ts` continua como fachada/orquestrador para os fluxos ainda nao extraidos.
