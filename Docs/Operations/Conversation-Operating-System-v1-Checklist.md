# Conversation Operating System v1 - Operational Checklist

Ultima revisao: 2026-05-04
Status: ativo
Base: [Conversation Operating System v1](../Plans/Conversation-Operating-System-v1.md)

## 1. Como usar

Este checklist deve ser atualizado entre as etapas do plano.

Regras:
- marcar evidencias reais, nao suposicoes;
- atualizar sempre que uma fase fechar;
- nao avancar de fase sem preencher os itens obrigatorios;
- manter o historico do que foi comprovado, nao so o que foi planejado.

## 2. Metadados da rodada atual

- Ambiente: `D:\Projetos\holyoficialcelso-laboratoriov2` / LAB de desenvolvimento local
- Branch: `codex/conversation-routing-foundation`
- Commit: `932ca133136701c7dc4d9886a628636a59dd2e07`
- PR: `#95`
- Fase atual: `5 - Regressoes e validacao LAB`
- Responsavel: `Codex`
- Data: `2026-05-04`
- Status: `implementacao em andamento`

## 3. Gates globais

- [x] Repositorio correto confirmado
- [x] Sem tocar em Klaus/prod
- [x] Sem deploy sem autorizacao
- [x] Sem migration nao aprovada
- [x] Sem alteracao de prompt/schema OpenAI sem gate
- [x] Arquivos sensiveis revisados sem expor segredo
- [x] `npm run check` executado quando aplicavel
- [x] `npm run test` executado quando aplicavel, mas bloqueado no host por `spawn EPERM`
- [x] `npm run build` executado quando aplicavel

## 4. Checklist por fase

### Fase 0 - Preflight e congelamento de escopo

- [x] Docs de referencia lidos
- [x] Escopo fechado
- [x] Riscos listados
- [x] Casos que nao podem regredir definidos
- [x] Criterios de aceite aprovados

### Fase 1 - Observabilidade e mapa do pipeline atual

- [x] Fluxo real de entrada e saida mapeado
- [x] Intents atuais inventariados
- [x] Service sectors atuais inventariados
- [x] Route tags atuais inventariados
- [x] Casos com rota errada documentados
- [x] Evidencias/links salvos

### Fase 2 - Fundacao do router central

- [x] `ConversationTurnFrame` definido
- [x] `ConversationRoute` definido
- [x] `ConversationAction` definido
- [x] `ConversationRouteDecision` definido
- [x] Router central criado
- [x] Testes unitarios do router criados
- [x] Casos base passam no build e nas validacoes direcionadas

### Fase 3 - Rotas criticas primeiro

- [x] `human_handoff` first-class
- [x] `financial_issue` first-class
- [x] `lost_found` first-class
- [x] `career` first-class
- [x] `large_group_event` first-class
- [x] `location_exact` first-class
- [x] `hours_special_holiday` first-class
- [x] Knowledge guard ativo para temas criticos
- [x] Audit/tracing atualizado

### Fase 4 - Policy de side topics e flow stack

- [x] Reserva ativa nao perde contexto sem motivo
- [x] Side topic leve responde e retoma
- [x] Side topic serio pausa ou abre service case
- [x] `confirmationPending` continua protegida
- [x] Handoff vence quando necessario
- [x] Cancelamento claro continua correto

### Fase 5 - Regressoes e validacao LAB

- [x] `npm run check`
- [x] `npm run test` tentado, mas bloqueado no host por `spawn EPERM`
- [x] `npm run build`
- [ ] Deploy LAB autorizado, se houver
- [ ] Smoke de health no LAB
- [ ] Regressao de reserva validada
- [ ] Regressao de handoff validada
- [ ] Regressao de localizacao validada
- [ ] Regressao de eventos/RH/financeiro/feriados validada

## 5. Tabela de status

| Fase | Item | Estado | Evidencia | Atualizado em | Observacoes |
| --- | --- | --- | --- | --- | --- |
| 0 | Preflight | concluida | docs lidos, escopo fechado, riscos mapeados | 2026-05-04 | gate inicial fechado |
| 1 | Observabilidade | concluida | mapa do pipeline e audit v2 implementados | 2026-05-04 | caminho real documentado |
| 2 | Router central | concluida | `conversationRouter.ts` + testes unitarios | 2026-05-04 | roteador central ativo |
| 3 | Rotas criticas | concluida | handoff/financial/lost_found/career/location/hours | 2026-05-04 | knowledge guard ativo |
| 4 | Side topics | concluida | active flow policy e retomada/suspensao | 2026-05-04 | reserva e side topics coexistem |
| 5 | LAB/regressao | parcial | `check` e `build` verdes; `test` bloqueado por `spawn EPERM`; PR #95 aberto | 2026-05-04 | aguarda validacao LAB |

## 6. Regra de atualizacao continua

Ao final de cada etapa, preencher:

- o que foi feito;
- o que passou;
- o que falhou;
- o que continua inconclusivo;
- o proximo gate;
- se existe bloqueio de produto, base ou policy.

## 7. Log de decisoes

| Data | Decisao | Motivo | Impacto |
| --- | --- | --- | --- |
| 2026-05-04 | Checklist criado | Suportar fluxo continuo de implementacao | Padroniza o acompanhamento entre fases |
| 2026-05-04 | Foundation tranche implementada | Router central e audit v2 entraram no pipeline | Fases 0-4 saem do papel; fase 5 fica em validacao |
| 2026-05-04 | PR #95 aberto | Foundation tranche publicada para review | Permite revisao critica e agendamento de LAB |
