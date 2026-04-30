# Telegram Manager

Telegram permanece como capacidade obrigatoria do produto final, mas como canal gerencial e nao como inbox publico comum.

Fase 4.1 inicia a decomposicao com helpers puras de formatting extraidas para `formatting/`.
Fase 4.2 extrai alertas gerenciais e notificacoes para `alerts/`.
Fase 4.3 extrai aprovacoes, confirmacoes e clarificacoes pendentes para `approvals/`.
Fase 4.4 extrai tarefas, documentos e contatos gerenciais para `tasks/`, `documents/` e `contacts/`.
O orquestrador principal continua em `server/messaging/telegramAssistant.ts` ate as proximas fatias seguras.

Estrutura prevista:

- `assistant/`
- `approvals/`
- `alerts/`
- `tasks/`
- `documents/`
- `contacts/`
- `media/`
- `reports/`
- `webhook/`
- `formatting/`
