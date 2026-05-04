# Service Case / Protocol Spec Lock

Este documento e a fonte oficial do repo para o contrato de protocolo / service case da Central Premium / AI Concierge Core.

O objetivo deste gate e travar a planta antes de qualquer implementacao futura.

## 1. Definicao de protocolo / service case

Um protocolo e uma jornada operacional resolvivel.

Ele nao e texto solto, nao e apenas conversa, nao e apenas reserva e nao e apenas alerta.

Ele precisa ter:

- identidade
- tipo
- status
- prioridade
- origem
- responsavel
- timeline
- proximo passo
- ligacao com conversa, cliente, reserva, fila, gerente e alerta

Sem esses elementos, nao existe protocolo oficial.

## 2. Escopo do Gate 4C-0

Este gate e estritamente:

- docs-only
- sem implementacao
- sem endpoint
- sem runtime
- sem UI
- sem prompt final
- sem Telegram operacional
- sem Central do operador
- sem banco
- sem schema
- sem migration
- sem deploy

## 3. Derived vs Canonical

### Derived Service Case

- read-only
- nao persistido
- derivado de entidades existentes
- nao e fonte de verdade
- usado para validar shape, listagem, lookup futuro e preparacao de UI

### Canonical Service Case

- futuro
- persistido
- fonte de verdade
- lifecycle proprio
- timeline duravel
- exige schema e migration em gate posterior

## 4. Tipos oficiais

Neste gate, os tipos oficiais sao apenas:

- `reservation`
- `reservation_change`
- `reservation_cancel`
- `complaint`
- `praise`
- `general_request`
- `event_quote`
- `job_application`
- `technical_issue`
- `manager_request`

Nao criar tipos novos.

## 5. Prefixos oficiais

- `RES` = Reserva
- `REC` = Reclamação
- `ELO` = Elogio
- `SOL` = Solicitação
- `EVT` = Evento / orcamento
- `JOB` = Trabalhe Conosco
- `TEC` = Problema tecnico
- `GER` = Falar com gerente

## 6. Estados oficiais

| Status | Significado humano |
| --- | --- |
| `new` | protocolo criado, ainda sem andamento real |
| `in_progress` | protocolo em atendimento |
| `waiting_customer` | aguardando cliente |
| `waiting_human` | aguardando humano |
| `waiting_manager` | aguardando gerente |
| `resolved` | protocolo resolvido |
| `cancelled` | protocolo cancelado |
| `reopened` | protocolo reaberto |

Nao criar estado novo neste gate.

## 7. Prioridades oficiais

- `low`
- `normal`
- `high`
- `urgent`

Regras iniciais:

- reserva comum: `normal`
- reclamacao: `high`
- reclamacao agressiva ou risco reputacional: `urgent`
- falar com gerente: `high`
- problema tecnico operacional: `high`
- elogio: `low` ou `normal`
- evento / orcamento: `normal`, `high` se volume alto ou data proxima

## 8. Regra de `protocol.code`

`protocol.code` e deterministico e humano-interpretavel.

### Formato oficial

- Reserva com `reservation.code`: `RES-{reservation.code}`
- Reclamacao: `REC-{YYYYMMDD}-{shortConversationId}`
- Elogio: `ELO-{YYYYMMDD}-{shortConversationId}`
- Solicitacao geral: `SOL-{YYYYMMDD}-{shortConversationId}`
- Evento / orcamento: `EVT-{YYYYMMDD}-{shortConversationId}`
- Trabalhe conosco: `JOB-{YYYYMMDD}-{shortConversationId}`
- Problema tecnico: `TEC-{YYYYMMDD}-{shortConversationId}`
- Falar com gerente: `GER-{YYYYMMDD}-{shortConversationId}`

### Proibido para `protocol.code`

- telefone
- nome do cliente
- texto da mensagem
- numero aleatorio
- UUID puro como protocolo publico
- `conversationId` sem prefixo
- timestamp bruto incompreensivel

## 9. DTO oficial do read model derivado

O shape abaixo e o contrato conceitual do read model derivado.

```ts
export type ServiceCasePersistenceMode = "derived" | "canonical";

export type ServiceCaseSourceKind =
  | "conversation"
  | "reservation"
  | "waitlist"
  | "alert";

export interface DerivedServiceCaseReadModel {
  id: string;

  canonical: false;
  persistence: "derived";

  sourceKind: ServiceCaseSourceKind;
  sourceId: string;

  protocol: {
    code: string;
    prefix: "RES" | "REC" | "ELO" | "SOL" | "EVT" | "JOB" | "TEC" | "GER";
    humanLabel: string;
  };

  type:
    | "reservation"
    | "reservation_change"
    | "reservation_cancel"
    | "complaint"
    | "praise"
    | "general_request"
    | "event_quote"
    | "job_application"
    | "technical_issue"
    | "manager_request";

  status:
    | "new"
    | "in_progress"
    | "waiting_customer"
    | "waiting_human"
    | "waiting_manager"
    | "resolved"
    | "cancelled"
    | "reopened";

  priority: "low" | "normal" | "high" | "urgent";

  owner: "ai" | "human" | "manager" | "system";

  sourceChannel: "whatsapp" | "instagram" | "site_chat";
  channelInstanceKey?: string | null;
  houseKey?: "jundiai" | "scs" | null;

  customerId?: string | null;
  contactId?: string | null;
  conversationId?: string | null;
  reservationId?: string | null;
  waitlistEntryId?: string | null;

  title: string;
  summary?: string | null;

  coverageIds: string[];

  timeline: Array<{
    id: string;
    type:
      | "case_created"
      | "customer_message_received"
      | "reservation_linked"
      | "human_handoff_requested"
      | "manager_alerted"
      | "case_resolved";
    at: string;
    actor: "ai" | "human" | "manager" | "system" | "customer";
    summary: string;
    details?: string | null;
  }>;

  createdAt: string;
  updatedAt: string;

  metadata: {
    derivedFrom: ServiceCaseSourceKind;
    sourceId: string;
    readModelVersion: "4C-1";
  };
}
```

## 10. Status mapping

O read model derivado deve usar a seguinte traducao inicial:

| Fonte | Valor | Service case status |
| --- | --- | --- |
| `messaging_conversations.status` | `open` | `in_progress` |
| `messaging_conversations.status` | `needs_human` | `waiting_human` |
| `messaging_conversations.status` | `resolved` | `resolved` |
| `reservation.status` | `pending` | `waiting_customer` |
| `reservation.status` | `confirmed` | `resolved` |
| `reservation.status` | `cancelled` | `cancelled` |
| `messaging_alerts.status` | `open` | `waiting_manager` |
| `messaging_alerts.status` | `resolved` | `resolved` |

Fallback:

- `unknown` ou `null` -> `in_progress`

O fallback gera warning interno no read model futuro, nunca mensagem ao cliente.

### Regra adicional para `sourceKind = "alert"`

Quando a origem for `alert`, o read model futuro deve seguir esta ordem:

1. Se existir `reservationId` vinculado, usar `RES-{reservation.code}`.
2. Se existir `conversationId` vinculado, usar `{PREFIX}-{YYYYMMDD}-{shortConversationId}`.
3. Se nao existir nem `conversationId` nem `reservationId`, o read model futuro deve retornar `SPEC_GAP` ou excluir o alert da projecao inicial.

Neste estagio, nao usar `alertId` como `protocol.code` publico.

## 11. Type mapping

Ordem de prioridade para o tipo:

1. `conversation.reservationId != null` -> `reservation`
2. `conversation.metadata.intent = reservation` -> `reservation`
3. `conversation.metadata.intent = reservation_change` -> `reservation_change`
4. `conversation.metadata.intent = reservation_cancel` -> `reservation_cancel`
5. `conversation.metadata.intent = complaint` -> `complaint`
6. `conversation.metadata.intent = praise` -> `praise`
7. `conversation.metadata.intent = event_quote` -> `event_quote`
8. `conversation.metadata.intent = job_application` -> `job_application`
9. `conversation.metadata.intent = technical_issue` -> `technical_issue`
10. `conversation.metadata.intent = manager_request` -> `manager_request`
11. fallback -> `general_request`

Proibido neste estagio:

- inferir tipo por IA
- inferir tipo por regex solta
- inferir tipo por texto livre de mensagem
- inferir tipo por telefone ou nome

## 12. Timeline minima

Eventos permitidos no primeiro estagio:

- `case_created`
- `customer_message_received`
- `reservation_linked`
- `human_handoff_requested`
- `manager_alerted`
- `case_resolved`

Regras:

- nao inventar evento sem dado real
- nao criar timeline rica artificial
- cada evento precisa de `at`, `actor`, `summary` e `type`

## 13. Fontes permitidas no primeiro estagio

Permitidas:

- `messaging_conversations`
- `messaging_contacts`
- `messaging_messages` para timeline minima
- `reservations` quando vinculada por `conversation.reservationId`
- `messaging_alerts` quando vinculada por `conversationId` ou `reservationId`

Proibidas:

- `waitlist`
- `manager_tasks`
- `manager_documents`
- `support_messages`
- `support_audit`
- campanhas
- CRM 360
- Telegram takeover
- busca por nome
- busca por telefone

## 14. Endpoints futuros

Nenhum endpoint sera criado no Gate 4C-0 nem no Gate 4C-1.

Sequencia planejada:

- Gate 4C-0 - Spec Lock docs only
- Gate 4C-1 - modulo puro + testes, sem endpoint
- Gate 4C-2 - query adapter read-only
- Gate 4C-3 - endpoints read-only
- Gate 4C-4 - smoke / regression

Endpoints futuros, apenas quando autorizados:

- `GET /api/messaging/service-cases`
- `GET /api/messaging/service-cases/:id`
- `GET /api/messaging/service-cases/by-protocol/:protocolCode`

Autorizacao futura:

- roles: `admin`, `manager`, `support`, `attendant`
- sem endpoint publico
- sem acesso anonimo
- read-only

Paginação futura:

- limit default: `30`
- limit max: `100`
- sort default: `updatedAt desc`

## 15. Prompts proibidos neste gate

Nao criar:

- prompt de IA
- AI Composer
- resposta automatica
- mensagem ao cliente
- tom de voz novo
- fallback textual

O Prompt Catalog e um gate separado.

## 16. Exemplos obrigatorios de entrada / saida

### A) conversation open com intent complaint

```ts
{
  canonical: false,
  persistence: "derived",
  sourceKind: "conversation",
  sourceId: "conv_123",
  protocol: {
    code: "REC-20260503-conv123",
    prefix: "REC",
    humanLabel: "Reclamacao",
  },
  type: "complaint",
  status: "in_progress",
  priority: "high",
  owner: "ai",
}
```

### B) conversation needs_human com manager_request

```ts
{
  canonical: false,
  persistence: "derived",
  sourceKind: "conversation",
  sourceId: "conv_456",
  protocol: {
    code: "GER-20260503-conv456",
    prefix: "GER",
    humanLabel: "Falar com gerente",
  },
  type: "manager_request",
  status: "waiting_human",
  priority: "high",
  owner: "human",
}
```

### C) conversation com reservationId e reservation confirmed

```ts
{
  canonical: false,
  persistence: "derived",
  sourceKind: "conversation",
  sourceId: "conv_789",
  protocol: {
    code: "RES-ABC123",
    prefix: "RES",
    humanLabel: "Reserva",
  },
  type: "reservation",
  status: "resolved",
  priority: "normal",
  owner: "system",
}
```

### D) alert open vinculado a conversation

```ts
{
  canonical: false,
  persistence: "derived",
  sourceKind: "alert",
  sourceId: "alert_001",
  protocol: {
    code: "SOL-20260503-abc123",
    prefix: "SOL",
    humanLabel: "Solicitacao",
  },
  type: "general_request",
  status: "waiting_manager",
  priority: "normal",
  owner: "manager",
}
```

Os exemplos deixam claro:

- `canonical = false`
- `persistence = "derived"`
- `sourceKind` e `sourceId` preenchidos
- `protocol.code` deterministico

## 17. Anti-improviso

Codex nao pode decidir:

- tipo novo
- status novo
- prefixo novo
- protocolo aleatorio
- fonte nova
- endpoint novo
- prompt
- UI
- schema
- migration
- runtime
- regra de negocio

Se faltar decisao, Codex deve reportar:

`SPEC_GAP: decisao ausente`

## 18. Critérios de aceite do Gate 4C-0

- documento criado no caminho correto
- escopo docs-only respeitado
- nenhuma implementacao
- nenhum endpoint
- nenhum runtime
- nenhuma UI
- nenhum prompt final
- nenhum schema / migration / banco
- nenhuma alteracao em codigo de produto
- sem deploy
- sem VPS
- sem Klaus
- sem secrets
- documento deixa claro que o read model e `derived` e nao canonic
- documento fecha DTO, `protocol.code`, status, type, priority, timeline e fontes
