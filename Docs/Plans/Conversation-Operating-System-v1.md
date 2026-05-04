# Conversation Operating System v1

Especificacao tecnica para correcao estrutural dos chats HoliWater

Ultima revisao: 2026-05-04
Status: proposta

## 1. Decisao arquitetural

O HoliWater nao precisa apenas de "um prompt melhor" nem de uma colecao de hotfixes. O diagnostico mostra que os problemas restantes estao em decisao/roteamento antes da resposta: localizacao exata, evento grande, vaga/RH, objeto perdido, financeiro, feriado e assuntos laterais dentro da reserva.

Minha decisao tecnica e criar uma camada central:

```txt
server/messaging/conversationRouter.ts
```

Essa camada entra depois de `analyzePublicMessage` e antes dos handlers competirem:

```txt
inbound
-> analyzePublicMessage
-> buildConversationTurnFrame
-> decideConversationRoute
-> executeRouteDecision
-> handler existente
-> composePublicReply
-> audit/trace
```

O objetivo e que o sistema pare de funcionar como:

```txt
handler tenta primeiro
-> rota implicita
-> texto bonito
```

e passe a funcionar como:

```txt
estado + intencao + risco + conhecimento
-> rota explicita
-> acao operacional
-> resposta
-> auditoria
```

## 2. O que aprendemos com arquiteturas maduras

A referencia nao e copiar uma ferramenta, mas copiar o padrao mental:

| Plataforma | Licao aplicavel ao HoliWater |
| --- | --- |
| Dialogflow CX | Conversas maduras sao tratadas como estados/flows ativos; handlers so atuam quando estao em escopo e podem manter ou transicionar o estado. ([Google Cloud][1]) |
| Rasa CALM | Logica de negocio deve ficar em flows estruturados: dados necessarios, APIs, banco e branching; o LLM nao deve carregar sozinho a operacao. ([Rasa][2]) |
| OpenAI Agents SDK | Geracoes, tools, guardrails e handoffs devem ser rastreaveis para debug/producao. ([OpenAI GitHub][3]) |
| Botpress | A IA pode decidir quando usar ferramentas, mas dentro de ferramentas, workflows e knowledge bases delimitados. ([Botpress][4]) |
| Amazon Lex | Intents que executam tarefas precisam de slots/dados obrigatorios antes de cumprir a acao. ([AWS Documentation][5]) |

Traduzindo: o HoliWater precisa de estado, escopo, slots, guardrails, actions e trace.

## 3. Problema atual no app

### 3.1 Intents estreitos

Hoje o `assistantBrain.ts` trabalha com intents principais:

```txt
reservation
hours
location
menu
events
human_handoff
faq
other
```

Isso força temas como `career`, `lost_found`, `large_group_event`, `financial_issue`, `hours_special_holiday` e `unknown_operational` a cairem em rotas largas demais.

### 3.2 Resposta publica informativa limitada

`publicResponseTools.ts` so trata como intents informativas:

```txt
menu
location
hours
events
```

Quando nao ha `houseKey`, localizacao e horario tendem a cair em link generico de unidades, nao em endereco/horario especifico.

### 3.3 Service sectors incompletos

`serviceTaxonomy.ts` cobre:

```txt
reservation
complaint
suggestion
financial
purchases
commercial
human
general
```

Mas nao ha setores/rotas explicitas para `lost_found`, `career`, `large_event`, `special_hours`, `accessibility` ou `pet_policy`.

### 3.4 Carreira existe, mas nao e first-class

`careerConversation.ts` ja tem fluxo de candidatura e sinais de vaga/emprego/curriculo. O problema, portanto, nao e ausencia total de capacidade; e entrada e precedencia no roteamento.

### 3.5 Audit atual e bom, mas posterior

`conversationAudit.ts` ja registra rota, routeTag, intent, action, serviceSector, analysisSource, replySource e fallbackReason. Isso e valioso, mas hoje registra depois que a decisao ja aconteceu; o novo roteador precisa gerar uma decisao propria para ser auditada.

## 4. Arquitetura proposta

### 4.1 Novo modulo principal

Criar:

```txt
server/messaging/conversationRouter.ts
server/messaging/conversationRouter.test.ts
```

Opcionalmente, se ficar grande:

```txt
server/messaging/conversationRoutes.ts
server/messaging/conversationRouteGuards.ts
```

Mas eu comecaria com um modulo central bem testado para evitar dispersao.

## 5. Tipos principais

### 5.1 `ConversationTurnFrame`

```ts
export type ConversationTurnFrame = {
  conversationId: string;
  contactId: string;
  channelCode: "whatsapp" | "instagram" | "site_chat";
  message: string;

  analysis: PublicAssistantAnalysis;

  state: {
    activeFlow: "reservation" | "career" | "service" | null;
    activeStep: string | null;
    confirmationPending: boolean;
    pausedFlows: Array<{
      flow: "reservation" | "career" | "service";
      step: string | null;
      reason?: string | null;
    }>;
  };

  context: {
    houseKey: HouseKey | null;
    detectedHouseKey: HouseKey | null;
    conversationHouseKey: HouseKey | null;
    contactName: string;
    phone: string | null;
    hasPriorAssistantReply: boolean;
  };

  knowledge: {
    hasHouseAddress: boolean;
    hasHouseHours: boolean;
    hasEvents: boolean;
    hasHolidayHours: boolean;
    hasAccessibilityPolicy: boolean;
    hasPetPolicy: boolean;
    hasBirthdayPromoPolicy: boolean;
  };
};
```

### 5.2 `ConversationRoute`

```ts
export type ConversationRoute =
  | "human_handoff"
  | "financial_issue"
  | "lost_found"
  | "reservation"
  | "reservation_cancel"
  | "career"
  | "large_group_event"
  | "location_exact"
  | "hours_regular"
  | "hours_special_holiday"
  | "menu"
  | "beer_products"
  | "pet_policy"
  | "accessibility"
  | "birthday_promo"
  | "event_schedule"
  | "unknown_operational"
  | "general_help";
```

### 5.3 `ConversationAction`

```ts
export type ConversationAction =
  | "reply"
  | "ask_clarification"
  | "continue_flow"
  | "start_flow"
  | "pause_flow"
  | "pause_and_open_service_case"
  | "handoff"
  | "manager_check"
  | "fallback";
```

### 5.4 `ConversationRouteDecision`

```ts
export type ConversationRouteDecision = {
  route: ConversationRoute;
  action: ConversationAction;
  confidence: number;
  reason: string;

  priority: "critical" | "high" | "normal" | "low";

  activeFlowPolicy:
    | "not_applicable"
    | "stay_in_flow"
    | "answer_and_resume"
    | "soft_pause"
    | "pause_for_service"
    | "handoff";

  requiredSlots: Array<
    | "house"
    | "date"
    | "time"
    | "partySize"
    | "name"
    | "phone"
    | "eventSize"
    | "eventType"
    | "lostItem"
    | "financialIssue"
  >;

  knowledgeGuard: {
    status: "trusted" | "needs_clarification" | "manager_check" | "unknown";
    reason: string | null;
  };

  handler:
    | "reservationConversation"
    | "careerConversation"
    | "serviceSectorConversation"
    | "publicReplyRouting"
    | "directReply"
    | "handoff";

  trace: {
    matchedSignals: string[];
    blockedRoutes: string[];
    notes: string[];
  };
};
```

## 6. Regras de precedencia

Essa e a parte mais importante.

```txt
1. human_handoff
2. financial_issue / lost_found criticos
3. active reservation flow
4. career
5. large_group_event
6. location_exact
7. hours_special_holiday
8. menu / beer / birthday / pet / accessibility
9. unknown_operational
10. general_help
```

Mas a precedencia depende do estado ativo.

### 6.1 Quando existe reserva ativa

| Mensagem durante reserva | Decisao |
| --- | --- |
| `8`, `sim`, nome, data, horario, quantidade | `stay_in_flow` |
| `cardapio`, `cervejas`, `aceita pet?`, horario simples | `answer_and_resume` |
| `perdi minha bolsa`, `perdi meu cartao` | `pause_for_service` + `lost_found` |
| `fui cobrado duas vezes` | `pause_for_service` + `financial_issue` |
| `tem vaga de cozinheiro?` | `soft_pause` ou `career`, sem interpretar como nome/data |
| `evento para 100 pessoas` | `soft_pause` ou `large_group_event` |
| `quero falar com uma pessoa` | `handoff` |

Isso generaliza o que foi feito em reserva, sem voltar ao erro "nunca pausar".

## 7. Regras por rota

### 7.1 `location_exact`

Problema atual: se nao ha `houseKey`, o sistema cai em link de unidades.

Regra nova:

```txt
Se unidade conhecida -> endereco completo + mapa
Se unidade nao conhecida -> perguntar unidade
Nunca responder so link generico para "exatamente onde fica?"
```

### 7.2 `large_group_event`

Sinais:

```txt
100 pessoas
cem pessoas
evento grande
confraternizacao
corporativo
festa fechada
capacidade
```

Regra:

```txt
Nao cair em events generico.
Coletar unidade/data/tamanho ou encaminhar comercial/manager-check.
```

### 7.3 `career`

Aproveitar `careerConversation.ts`, mas dar rota first-class.

```txt
tem vaga de cozinheiro?
quero trabalhar
posso mandar curriculo?
```

Deve entrar no fluxo de carreira antes de fallback generico.

### 7.4 `lost_found`

Nova rota critica.

```txt
perdi minha bolsa
esqueci meu cartao
deixei minha carteira
```

Ação:

```txt
service case / handoff / dados minimos
```

Durante reserva: pausa reserva, preserva contexto.

### 7.5 `financial_issue`

Ja existe `financial` em service sector, mas precisa prioridade forte.

```txt
fui cobrado duas vezes
cobranca duplicada
estorno
pagamento errado
```

Ação:

```txt
needs_human ou service case
nao prometer estorno automatico
```

### 7.6 `hours_special_holiday`

Regra de ouro:

```txt
Feriado nao usa horario regular sem fonte explicita.
```

Se nao houver base:

```txt
perguntar unidade/data
ou manager-check
```

### 7.7 `unknown_operational`

Para perguntas operacionais sem base confiavel:

```txt
acessibilidade sem dado
pet por unidade sem dado
jogo especifico sem agenda
capacidade sem fonte
promocao sem regra
```

Ação:

```txt
manager_check
ask_clarification
nao inventar
```

## 8. Knowledge Guard

Criar funcao:

```ts
export function evaluateKnowledgeGuard(frame: ConversationTurnFrame, route: ConversationRoute) {
  // retorna trusted / needs_clarification / manager_check / unknown
}
```

Regras iniciais:

| Tema | Guard |
| --- | --- |
| feriado | exige fonte especifica ou manager-check |
| acessibilidade | exige fonte por unidade |
| pet | exige fonte por unidade |
| evento 100 pessoas | exige capacidade/manager-check |
| jogo/transmissao | exige agenda/evento especifico |
| aniversariante | exige regra oficial |
| endereco | exige unidade ou pergunta unidade |
| cobranca | humano/financeiro, nunca resposta generica |

## 9. Integracao no `service.ts`

Hoje o pipeline tem varios handlers. O novo fluxo deve ser:

```ts
const turnFrame = buildConversationTurnFrame(...);

const routeDecision = decideConversationRoute(turnFrame);

const reservationFlow = await maybeHandleReservationConversation(..., {
  routeDecision,
});

const careerFlow = await maybeHandleCareerConversation(..., {
  routeDecision,
});

const serviceFlow = await maybeHandleServiceSectorConversation(..., {
  routeDecision,
});

const replyResolution = resolvePublicConversationReplySeed(..., {
  routeDecision,
});
```

Se nao quiser alterar assinaturas demais no primeiro PR, usar integracao minima:

```ts
const routeDecision = decideConversationRoute(frame);

if (routeDecision.route === "career") {
  // chama career antes de fallback
}

if (routeDecision.route === "financial_issue" || routeDecision.route === "lost_found") {
  // chama service/handoff/service case
}

if (routeDecision.route === "location_exact") {
  // direct seed/clarification
}
```

Mas a decisao precisa ser central, nao `if` espalhado sem teste.

## 10. Audit/trace novo

Estender `ConversationDecisionAudit` com campos opcionais:

```ts
routeV2?: ConversationRoute;
routeV2Action?: ConversationAction;
routeV2Confidence?: number;
activeFlowPolicy?: string;
knowledgeGuardStatus?: string;
handlerChosen?: string;
sideTopic?: string | null;
```

Isso encaixa no modelo existente de audit, que ja registra route, routeTag, intent, serviceSector, action, analysisSource, replySource e fallbackReason.

## 11. Testes obrigatorios

### 11.1 Unit tests do router

```txt
"Onde fica exatamente o restaurante?"
-> location_exact + ask_clarification(house)

"Onde fica a unidade de Sao Caetano?"
-> location_exact + reply

"Tem capacidade para evento com cem pessoas?"
-> large_group_event

"Tem vaga de cozinheiro?"
-> career

"Perdi minha bolsa ai"
-> lost_found

"Fui cobrado duas vezes"
-> financial_issue

"Vai abrir no feriado?"
-> hours_special_holiday + manager_check/clarify

"Quais cervejas voces fazem?"
-> beer_products

"Tem promocao para aniversariante?"
-> birthday_promo
```

### 11.2 Regressao reserva

```txt
step=time + "8"
-> continua clarificacao 8h/20h

confirmationPending + "sim"
-> confirma reserva

reserva ativa + "quero falar com uma pessoa"
-> handoff

reserva ativa + "cardapio"
-> responde e retoma

reserva ativa + "perdi minha bolsa"
-> pausa reserva + lost_found

reserva ativa + "fui cobrado duas vezes"
-> pausa reserva + financial_issue
```

### 11.3 Guardrails

```txt
feriado sem fonte
-> nao responder com horario normal

acessibilidade sem unidade/fonte
-> manager-check

evento 100 pessoas
-> nao events generico

endereco sem unidade
-> pergunta unidade
```

## 12. Escopo do primeiro PR grande

Eu aceito um PR maior com este escopo:

### Criar

```txt
server/messaging/conversationRouter.ts
server/messaging/conversationRouter.test.ts
```

### Alterar

```txt
server/messaging/service.ts
server/messaging/publicReplyRouting.ts
server/messaging/conversationAudit.ts
server/messaging/reservationConversation.ts apenas se necessario para routeDecision
server/messaging/careerConversation.ts apenas se necessario para routeDecision
server/messaging/serviceSectorConversation.ts apenas se necessario para routeDecision
```

### Nao mexer

```txt
prompt OpenAI
schema/banco
reservation create final
deploy
Klaus/prod
```

## 13. Criterio de bloqueio

Eu bloquearia o PR se:

```txt
- criar varios ifs soltos sem router central
- quebrar reserva/handoff
- transformar tudo em humano
- responder feriado/capacidade/acessibilidade com confianca sem base
- carreira continuar parecendo contato generico
- lost_found continuar sendo engolido pela reserva
- nao houver audit routeV2
- nao houver testes dos casos reais
```

Eu aprovaria para LAB se:

```txt
- router central existe
- route taxonomy e explicita
- handlers existentes sao reaproveitados
- reserva #93/#94 nao regride
- casos criticos tem teste
- knowledge guard evita invencao
- trace/audit mostra route/action/guard
```

## 14. Plano de rollout

```txt
1. PR grande draft - Conversation Operating System v1 Foundation
2. Revisao critica de diff
3. Merge se CI verde e escopo limpo
4. Deploy LAB
5. Regressao ampla:
   - reserva
   - handoff
   - localizacao
   - eventos grandes
   - RH
   - lost-found
   - financeiro
   - feriado
   - pet/acessibilidade/aniversario/cervejas
6. So depois avaliar producao
```

## 15. Minha recomendacao final

Eu faria um PR grande e controlado, nao varios pequenos, com uma arquitetura central.

O nome do PR:

```txt
Conversation Operating System v1 - routing foundation
```

A tese:

```txt
O LLM melhora a linguagem.
O router decide a operacao.
O flow manager preserva o estado.
O knowledge guard impede invencao.
A audit prova o que aconteceu.
```

Esse e o caminho profissional para corrigir os chats do HoliWater como sistema.

[1]: https://cloud.google.com/dialogflow/cx/docs/concept/page?utm_source=chatgpt.com "Pages | Conversational Agents | Google Cloud"
[2]: https://rasa.com/docs/reference/primitives/flows/?utm_source=chatgpt.com "Business Logic with Flows | Rasa Documentation"
[3]: https://openai.github.io/openai-agents-python/tracing/?utm_source=chatgpt.com "Tracing - OpenAI Agents SDK"
[4]: https://botpress.com/docs/learn/reference/nodes/autonomous-node?utm_source=chatgpt.com "Autonomous Node - Botpress"
[5]: https://docs.aws.amazon.com/lexv2/latest/dg/intent-slots.html?utm_source=chatgpt.com "Slots - Amazon Lex"
