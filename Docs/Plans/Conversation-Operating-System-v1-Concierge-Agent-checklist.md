# Conversation Operating System v1 - Concierge Agent Checklist

Ultima revisao: 2026-05-04
Status: ativo
Base: [Conversation Operating System v1 - Concierge Agent](./Conversation-Operating-System-v1-Concierge-Agent.md)

## 1. Como usar

Este checklist deve ser atualizado entre as fases.

Regras:

- registrar evidencias reais;
- nao avancar sem cumprir os gates da fase;
- diferenciar falha de planner, policy, executor, composer e delivery;
- manter o historico de timeout e fallback, para nao virar "fallback generico por reflexo".

## 2. Metadados da rodada atual

- Ambiente: `D:\Projetos\holyoficialcelso-laboratoriov2`
- Branch: `codex/concierge-agent-progress-acks`
- Responsavel: `Codex`
- Data: `2026-05-04`
- Status: `implementacao em branch`

## 3. Gates globais

- [x] Repositorio correto confirmado
- [x] Nao tocar em Klaus/prod
- [x] Nao fazer deploy sem autorizacao
- [x] Nao alterar prompt/schema OpenAI sem gate
- [x] Nao remover testes para fazer passar
- [x] Nao transformar tudo em fallback generico

## 4. Checklist por fase

### Fase A - Spec lock

- [ ] Plano final revisado
- [ ] Termos alinhados: planner, orchestrator, policy, executor, composer
- [ ] Regra de timeout nao vira fallback generico
- [ ] Regra de stale response descartada

### Fase B - Contratos

- [ ] `AgentPlan` fechado
- [ ] `PolicyResult` fechado
- [ ] `ActionResult` fechado
- [ ] `ComposerInput` fechado
- [ ] `ConversationTurnOutcome` fechado
- [ ] `StepResult<T>` definido
- [ ] Testes puros de contrato criados

### Fase C - Planner com fallback deterministico

- [ ] Planner AI estruturado
- [ ] Soft deadline definido por canal
- [ ] Hard timeout definido por etapa
- [ ] Deterministic planner de fallback
- [ ] Invalid JSON nao quebra turno
- [ ] Late response descartada como stale

### Fase D - Action executor

- [ ] Handoff executa status real
- [ ] Side topic pode pausar flow
- [ ] Manager check gera resultado tipado
- [ ] Reply only nao promete acao operacional
- [ ] Falha de executor nao vira sucesso falso

### Fase E - Safe composer

- [ ] Composer depende de `ActionResult`
- [ ] Composer nao afirma sucesso sem confirmacao
- [ ] Safe composer deterministico existe
- [ ] Falha do composer nao quebra turno

### Fase F - Integracao no `service.ts`

- [ ] Fluxo integrado sem quebrar reserva
- [ ] Fluxo integrado sem quebrar handoff
- [ ] `confirmationPending` continua protegida
- [ ] Side topics criticos continuam saindo do fluxo quando necessario

### Fase G - LAB

- [ ] `confirmationPending + sim` validado
- [ ] handoff standalone validado
- [ ] lost-found em reserva validado
- [ ] financeiro em reserva validado
- [ ] carreira em reserva validado
- [ ] localizacao exata validada
- [ ] feriado validado
- [ ] timeout do planner validado sem fallback generico
- [ ] audit mostra planner/action/composer/delivery

## 5. Tabela de status

| Fase | Item | Estado | Evidencia | Atualizado em | Observacoes |
| --- | --- | --- | --- | --- | --- |
| A | Spec lock | concluido | `Conversation-Operating-System-v1-Concierge-Agent.md` | 2026-05-04 | spec consolidada para o concierge |
| B | Contratos | concluido | `server/messaging/conciergeAgent.ts` | 2026-05-04 | contratos tipados + stale discard |
| C | Planner com fallback deterministico | concluido | `server/messaging/conciergeAgent.test.ts` | 2026-05-04 | timeout cai para deterministic planner |
| D | Action executor | concluido | `server/messaging/service.ts` | 2026-05-04 | action result guarnece handoff, service case e pausa |
| E | Safe composer | concluido | `server/messaging/responseComposer.ts` | 2026-05-04 | composer obedece `ActionResult` |
| F | Integracao no service.ts | concluido | `server/messaging/service.ts` | 2026-05-04 | pipeline ligado com feature flags e shadow audit |
| G | LAB | pendente | - | - | aguarda merge/deploy controlado e Gate R1 |

## 6. Regras de continuidade

- nao considerar concluido enquanto timeout estiver virando fallback generico;
- nao aceitar null solto nos contratos principais;
- nao permitir stale response sobrescrever turno;
- nao comunicar sucesso sem ActionResult;
- nao abrir PR de implementacao sem checklist com fases A-G.

## 7. Log de decisoes

| Data | Decisao | Motivo | Impacto |
| --- | --- | --- | --- |
| 2026-05-04 | Concierge Agent spec criado | Responder ao risco de fallback generico por latencia da IA | Separa planner, executor e composer |
| 2026-05-04 | Checklist criado | Permitir implementacao em fluxo continuo | Cria gates para timeout, stale response e safe fallback |
| 2026-05-04 | Concierge Agent implementado em branch | Fechar a tranche com planner, executor, composer e audit tipados | Pronto para merge/review e Gate R1 no LAB |
