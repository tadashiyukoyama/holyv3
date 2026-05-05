# Conversation Operating System v1 - Concierge Agent

Especificacao operacional para um agente Concierge com orquestracao segura, action executor e fallback controlado.

Ultima revisao: 2026-05-04
Status: proposta

## 1. Objetivo

Transformar a conversa publica em um fluxo orientado por agente, sem deixar a experiencia cair em fallback generico somente porque o planner AI demorou, falhou ou pediu mais contexto.

O principio e simples:

```txt
IA pode sugerir.
Orquestrador decide.
Policy bloqueia ou libera.
Action executor faz.
Composer conta apenas o que foi confirmado.
Audit prova.
```

## 2. Regra central de seguranca

O Concierge nao retorna texto direto ao cliente sem passar por estas etapas:

```txt
mensagem -> turn frame -> planner -> orquestrador -> policy -> action executor -> action result -> composer -> delivery -> audit
```

Se qualquer etapa falhar, a resposta deve degradar de forma segura e especifica. Falha de IA nao pode virar, por si so, fallback generico em massa.

## 3. Nao-goals

- nao reescrever o projeto inteiro;
- nao trocar stack;
- nao permitir que a IA execute acao operacional sozinha;
- nao permitir que o composer invente sucesso;
- nao transformar timeout do planner em resposta generica universal;
- nao perder o contexto do fluxo ativo por latencia.

## 4. Fluxo do turno

```txt
Inbound
-> TurnFrame Builder
-> AI Planner
-> Orchestrator
-> Policy / Guardrails
-> Action Executor
-> ActionResult
-> Composer
-> Delivery / Outbox
-> Audit / Trace
```

## 5. Regra de latencia

### 5.1 Planner com prazo

O planner AI deve ter prazo configurado por canal e por tipo de turno.

Regra:

- prazo curto para classificacao e slots simples;
- prazo maior para turnos com ferramenta ou recuperacao de contexto;
- prazo absoluto para evitar bloqueio do turno.

Se o prazo expirar:

```txt
nao usar fallback generico por reflexo
-> cair para deterministic planner ou safe route especifica
```

### 5.2 Late response nao pode sobrescrever o turno

Se a resposta da IA chegar depois que o turno ja foi resolvido:

- marcar como `stale`;
- descartar para efeito de resposta ao cliente;
- manter apenas para audit/observabilidade, se for seguro.

### 5.3 Timeouts sao por etapa

Timeout de planner, executor, composer e delivery sao eventos diferentes.

Nao misturar:

- planner lento;
- tool lenta;
- composer lento;
- delivery lento.

Cada um precisa de sua propria regra de degradacao.

## 6. Ladder de falha segura

### 6.1 Planner falhou

Causas:

- timeout;
- JSON invalido;
- schema invalido;
- resposta vazia;
- indisponibilidade.

Acoes:

- tentar deterministic planner;
- se ainda houver duvida, ask_clarification;
- nunca inventar rota;
- nunca cair em fallback generico sem motivo.

### 6.2 Policy bloqueou

Exemplos:

- feriado sem fonte;
- acessibilidade sem base por unidade;
- pet sem base por unidade;
- evento grande sem capacidade confirmada;
- cobranca sem evidencias.

Acoes:

- ask_clarification;
- manager_check;
- handoff;
- ou abrir service case.

### 6.3 Action falhou

Se a acao nao rodar:

- nao comunicar sucesso;
- nao prometer handoff;
- nao prometer reserva;
- nao prometer protocolo;
- usar `safeFallbackAction`.

### 6.4 Action parcial

Se uma parte funcionou e outra nao:

- comunicar apenas o que foi confirmado;
- explicitar o proximo passo seguro;
- nao exagerar o que nao aconteceu.

### 6.5 Composer falhou

Se o composer AI nao conseguir polir a resposta:

- usar Safe Composer deterministico;
- manter apenas fatos verificados;
- preservar status e proximo passo.

### 6.6 Delivery falhou

Se a entrega falhar:

- registrar falha de entrega;
- usar outbox/retry;
- nao marcar como entregue;
- nao disparar fallback generico por causa de provider lento.

## 7. Contratos

### 7.1 AgentPlan

```ts
type AgentPlan = {
  route:
    | "reservation"
    | "human_handoff"
    | "lost_found"
    | "financial_issue"
    | "career"
    | "large_group_event"
    | "location_exact"
    | "hours_special_holiday"
    | "pet_policy"
    | "accessibility"
    | "birthday_promo"
    | "beer_products"
    | "unknown_operational"
    | "general_help";

  action:
    | "reply"
    | "ask_clarification"
    | "call_tool"
    | "handoff"
    | "pause_flow"
    | "resume_flow"
    | "manager_check"
    | "create_service_case";

  confidence: number;
  reason: string;
  missingSlots?: string[];
  toolCalls?: Array<{ name: string; args: Record<string, unknown> }>;
  humanReplyDraft?: string;
  risk: "low" | "medium" | "high" | "critical";
};
```

### 7.2 PolicyResult

```ts
type PolicyResult = {
  allowed: boolean;
  decision:
    | "allow"
    | "block"
    | "ask_clarification"
    | "require_human"
    | "require_manager_check"
    | "require_confirmation";
  reason: string;
  knowledgeGuard: "trusted" | "needs_clarification" | "manager_check" | "unknown";
  blockedBecause?: string;
};
```

### 7.3 ActionResult

```ts
type ActionResult = {
  ok: boolean;
  action:
    | "none"
    | "handoff"
    | "pause_flow"
    | "resume_flow"
    | "create_reservation"
    | "update_reservation_draft"
    | "create_service_case"
    | "manager_check"
    | "reply_only";
  success: boolean;
  partial?: boolean;
  conversationStatus?: "open" | "needs_human" | "resolved";
  handoffRequested?: boolean;
  reservationCreated?: boolean;
  reservationCode?: string | null;
  serviceCaseCreated?: boolean;
  serviceCaseCode?: string | null;
  activeFlow?: string | null;
  activeFlowPaused?: boolean;
  errorCode?: string;
  safeFallbackAction?:
    | "ask_clarification"
    | "handoff"
    | "manager_check"
    | "retry_later"
    | "deterministic_reply";
  verifiedFacts: Array<{
    key: string;
    value: unknown;
    source: "database" | "policy" | "tool" | "static_knowledge" | "user";
  }>;
};
```

### 7.4 ComposerInput

```ts
type ComposerInput = {
  agentPlan: AgentPlan | null;
  policyResult: PolicyResult;
  actionResult: ActionResult;
  conversationState: {
    status: "open" | "needs_human" | "resolved";
    activeFlow: string | null;
    activeStep: string | null;
  };
  verifiedFacts: ActionResult["verifiedFacts"];
  language: "pt" | "en";
  aiSuggestion?: {
    replyDraft?: string | null;
    tone?: string | null;
    nextBestAction?: string | null;
  } | null;
};
```

### 7.5 ConversationTurnOutcome

```ts
type ConversationTurnOutcome = {
  ok: boolean;
  agentPlan: AgentPlan | null;
  policyResult: PolicyResult;
  actionResult: ActionResult;
  composerResult: {
    ok: boolean;
    source: "ai" | "safe_deterministic";
    reply: string;
    errorCode?: string;
  };
  deliveryResult?: {
    ok: boolean;
    status: "sent" | "queued" | "failed" | "not_applicable";
    provider?: string;
    errorCode?: string;
  };
  finalReply: string;
  userVisibleStatus:
    | "answered"
    | "clarification_needed"
    | "handoff_requested"
    | "manager_check_requested"
    | "action_completed"
    | "action_failed_safe"
    | "queued_for_delivery";
  audit: {
    plannerSource: "ai" | "deterministic" | "hybrid";
    actionExecuted: boolean;
    actionSuccess: boolean;
    fallbackUsed: boolean;
    fallbackReason: string | null;
    stalePlanDiscarded: boolean;
    timeoutStage?: "planner" | "policy" | "action" | "composer" | "delivery" | null;
  };
};
```

## 8. Composer rules

### 8.1 Composer depende do ActionResult

O composer pode usar a IA para tom e fluidez, mas a verdade operacional vem de `ActionResult`.

Regra:

- se `reservationCreated=true`, o composer pode falar que a reserva foi confirmada;
- se `handoffRequested=true`, o composer pode dizer que o atendimento foi encaminhado;
- se `serviceCaseCreated=true`, o composer pode mencionar o protocolo;
- se `ok=false`, o composer nao pode afirmar sucesso;
- se houver `safeFallbackAction`, o texto precisa seguir essa estrategia.

### 8.2 Sugestao da IA e nao fonte de verdade

A sugestao da IA pode orientar:

- tom;
- empatia;
- concisao;
- melhor forma de pedir esclarecimento.

Ela nao pode:

- contrariar o ActionResult;
- inventar conclusao;
- converter falha em sucesso.

## 9. Regras do executor

### 9.1 Handoff

Se a rota final for handoff:

- o executor deve setar `conversationStatus=needs_human`;
- deve setar `handoffRequested=true`;
- deve emitir evento de handoff;
- deve preservar contexto e draft quando existir;
- se falhar, devolver `ActionResult` com falha tipada.

Nao permitido:

```txt
responder que encaminhou
mas manter status open
```

### 9.2 Reserva

O executor so pode marcar reserva como confirmada quando:

- os dados obrigatorios estiverem completos;
- a policy permitir;
- a validacao tiver passado;
- a confirmacao do cliente estiver clara.

### 9.3 Side topics

Durante reserva ativa:

- cardapio / cervejas / pet / horario simples -> responder e retomar;
- lost-found -> pausar e abrir service case/handoff;
- financeiro -> pausar e abrir service case/handoff;
- carreira -> soft pause ou carreira;
- evento grande -> soft pause ou comercial/manager-check;
- humano -> handoff imediato.

## 10. No blanket fallback rule

Esta e a regra que evita o medo de "cair tudo em fallback" por demora da IA:

```txt
planner lento nao significa fallback generico
planner ausente nao significa resposta vazia
tool lento nao significa perder o turno
composer lento nao significa inventar sucesso
delivery lento nao significa dizer que entregou
```

O que acontece de verdade:

1. planner passa do prazo -> deterministic planner ou clarificacao;
2. se a acao for possivel -> executa;
3. se a acao nao for possivel -> safe fallback action especifica;
4. se a resposta nao puder ser polida -> safe composer;
5. se a entrega nao puder ocorrer -> outbox/retry;
6. em ultimo caso, resposta segura e auditada.

## 11. Bloqueio de tempo e stale responses

O sistema deve guardar um `turnId` por turno.

Se uma resposta tardia chegar depois de o turno ja estar fechado:

- nao sobrescrever a resposta entregue;
- nao disparar uma segunda resposta ao cliente;
- registrar o evento como `stalePlanDiscarded`.

Isso evita que uma IA lenta:

- gere duplicidade;
- desfaça uma decisao ja entregue;
- coloque o atendimento em loop.

## 12. Observabilidade

Cada turno deve registrar:

- `turnId`;
- `conversationId`;
- `plannerSource`;
- `agentRoute`;
- `agentAction`;
- `agentConfidence`;
- `policyDecision`;
- `knowledgeGuard`;
- `actionExecuted`;
- `actionSuccess`;
- `fallbackUsed`;
- `fallbackReason`;
- `timeoutStage`;
- `stalePlanDiscarded`;
- `deliveryStatus`.

## 13. Fases de implementacao

### Fase A - Spec lock

- fechar esta especificacao;
- alinhar nomenclatura;
- confirmar que a IA nao executa acao sozinha.

### Fase B - Contratos

- criar tipos;
- criar StepResult;
- criar testes puros.

### Fase C - Planner com fallback deterministico

- planner estruturado;
- timeout controlado;
- fallback para deterministic planner;
- stale response descartado.

### Fase D - Action executor

- handoff;
- pause/resume;
- manager_check;
- reply_only.

### Fase E - Safe composer

- composer depende de ActionResult;
- composer nunca afirma o que nao aconteceu;
- safe deterministic composer para falhas.

### Fase F - Integracao no service.ts

- integrar sem quebrar reservationConversation, careerConversation e serviceSectorConversation;
- manter compatibilidade com PRs anteriores;
- nao transformar o fluxo em ifs soltos.

### Fase G - LAB

- rodar regressao ampla;
- provar que timeout nao vira fallback generico;
- provar que side topic critico nao fica preso na reserva;
- provar que handoff real acontece.

## 14. Criterios de bloqueio

Bloquear se:

- o planner puder falhar e, por isso, todo o turno cair em fallback generico;
- o composer puder prometer sucesso sem ActionResult;
- `ActionResult` puder ser `null`;
- late responses puderem sobrescrever o turno;
- fallback de IA lenta destruir o contexto;
- handoff nao setar status real;
- side-topic critico continuar preso na reserva;
- feriado/capacidade/acessibilidade inventarem resposta;
- o audit nao mostrar planner/action/composer/delivery.

## 15. Criterios de aprovacao

Este desenho e aceitavel se:

- a IA participar por padrao;
- o planner tiver budget e fallback especifico;
- o executor devolver resultado tipado;
- o composer depender do resultado real;
- o fallback for seguro e nao genérico por reflexo;
- o audit provar a cadeia inteira.

## 16. Resumo final

```txt
A IA pensa junto.
O orquestrador decide.
A policy protege.
O executor faz.
O composer conta so o confirmado.
O fallback e especifico, nao um reflexo universal.
O audit prova.
```
