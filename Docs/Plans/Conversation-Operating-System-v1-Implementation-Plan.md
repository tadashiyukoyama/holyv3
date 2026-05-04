# Conversation Operating System v1 - Implementation Plan

Ultima revisao: 2026-05-04
Status: active
Base: [Conversation Operating System v1](./Conversation-Operating-System-v1.md)

## 1. Objetivo

Transformar o desenho arquitetural em uma implementacao incremental, observavel e segura para o HoliWater, sem reescrever o projeto inteiro, sem trocar stack e sem quebrar o fluxo atual de reserva, handoff ou respostas publicas.

## 2. Modelo de trabalho em fluxo continuo

O plano deve ser executado em etapas curtas. Ao final de cada etapa:

1. atualizar o checklist operacional;
2. registrar o que foi comprovado;
3. registrar o que continua inconclusivo;
4. registrar o que ainda depende de base, policy ou produto;
5. so entao liberar a proxima etapa.

Regra principal:

```txt
sem evidencias atualizadas no checklist -> nao avancar a proxima etapa
```

## 3. Estado atual da tranche

Checkpoint atual:

- router central criado em `server/messaging/conversationRouter.ts`;
- roteamento integrado em `server/messaging/service.ts`;
- audit v2 registrado em `server/messaging/conversationAudit.ts`;
- roteamento publico e reserva agora consomem `routeDecision`;
- knowledge guard e policy de side topics ja estao ativos no codigo;
- `npm run check` e `npm run build` passaram;
- `npm run test` foi tentado, mas o host atual bloqueou o runner com `spawn EPERM`.
- branch publicada: `codex/conversation-routing-foundation`;
- PR draft aberto: `#95`.

Proximo gate:

```txt
validacao LAB -> regressao ampla -> review final do plano
```

## 4. Fases do plano

### Fase 0 - Preflight e congelamento de escopo

Objetivo:
- confirmar ambiente, branch, commit e docs de referencia;
- confirmar que nao ha deploy, migration ou troca de stack;
- definir o conjunto minimo de casos que nao pode regredir.

Entradas:
- diagnostico LAB atual;
- spec do router;
- checklist operacional.

Saidas esperadas:
- escopo fechado;
- riscos conhecidos listados;
- criterios de aceite definidos.

Exit criteria:
- repositorio limpo;
- comandos de validacao conhecidos;
- plano aprovado para seguir.

### Fase 1 - Observabilidade e mapa do pipeline atual

Objetivo:
- mapear o roteamento real antes de alterar comportamento;
- expor a decisao de rota, action, guard e handler.

Tarefas:
- identificar os pontos de entrada e saida do pipeline;
- registrar intents, service sectors e route tags atuais;
- adicionar audit/traces quando necessario;
- documentar os casos que hoje caem em rotas erradas.

Exit criteria:
- tabela de casos com rota atual e rota desejada;
- logs/trace suficientes para comparar antes/depois;
- sem alteracao funcional ainda.

### Fase 2 - Fundacao do router central

Objetivo:
- criar `conversationRouter.ts` com decisao central de rota;
- representar o turno de conversa como um frame unico.

Tarefas:
- criar `ConversationTurnFrame`;
- criar `ConversationRoute`;
- criar `ConversationAction`;
- criar `ConversationRouteDecision`;
- criar testes unitarios para o router.

Exit criteria:
- router roda em testes;
- casos base classificados corretamente;
- nao quebra reserva, handoff ou fallback.

### Fase 3 - Rotas criticas primeiro

Objetivo:
- cobrir as rotas de maior risco operacional.

Prioridade:
1. `human_handoff`
2. `financial_issue`
3. `lost_found`
4. `career`
5. `large_group_event`
6. `location_exact`
7. `hours_special_holiday`

Tarefas:
- integrar o router com os handlers existentes;
- dar precedencia clara para `careerConversation`, `serviceSectorConversation` e `reservationConversation`;
- adicionar knowledge guard para cada tema critico;
- impedir resposta confiante sem base.

Exit criteria:
- os casos criticos roteiam para a rota correta;
- a resposta nao inventa informacao operacional;
- o audit mostra route/action/guard.

### Fase 4 - Policy de side topics e flow stack

Objetivo:
- preservar fluxo ativo sem engolir assuntos laterais relevantes.

Tarefas:
- definir politicas para reserva ativa;
- decidir quando responder e retomar;
- decidir quando pausar suavemente;
- decidir quando abrir service case;
- decidir quando handoff vence imediatamente.

Exit criteria:
- reserva nao regride;
- side topics importantes sao tratados;
- confirmationPending continua protegida.

### Fase 5 - Regressoes e validacao LAB

Objetivo:
- provar que a arquitetura nova nao quebra o que ja funciona.

Tarefas:
- rodar `npm run check`;
- rodar `npm run test`;
- rodar `npm run build`;
- validar no LAB os casos de reserva, handoff, localizacao, eventos, RH, perdido/encontrado, financeiro e feriados;
- atualizar checklist com o resultado real.

Exit criteria:
- testes verdes;
- LAB validado;
- regressao ampla documentada;
- ready for review apenas se os gates estiverem verdes.

## 5. Entregaveis por fase

| Fase | Entregavel | Evidencia obrigatoria |
| --- | --- | --- |
| 0 | escopo e riscos | checklist inicial preenchido |
| 1 | mapa do pipeline atual | tabela de rotas reais |
| 2 | router central | testes unitarios do router |
| 3 | rotas criticas | guardrails e knowledge guard |
| 4 | policy de side topics | testes de reserva e handoff |
| 5 | validacao LAB | check/test/build + runtime |

## 6. Regras de continuidade

- nao avance com base em impressao subjetiva;
- nao considere concluido sem evidencia no checklist;
- nao misture correcoes estruturais com hotfixes fora do plano;
- nao tocar em prompt, schema ou deploy sem gate explicito;
- nao abrir PR grande sem revisao do mapa de rotas.

## 7. Riscos conhecidos

- regressao no fluxo de reserva;
- excesso de handoff;
- respostas conservadoras demais;
- conhecimento incompleto para feriado, acessibilidade, pet e eventos;
- handlers existentes competindo sem precedencia clara;
- roteamento novo virar apenas uma nova camada de ifs.

## 8. Critico de aprovacao

Para seguir para producao, o minimo esperado e:

- router central existindo;
- route taxonomy explicita;
- knowledge guard cobrindo os temas de alto risco;
- side topics tratados sem quebrar reserva;
- audit/traces atualizados;
- checklist operacional consistente com o que foi observado no LAB.

## 9. Proximo passo recomendado

Depois deste plano, o trabalho deve seguir esta ordem:

1. fechar o checklist de preflight;
2. implementar observabilidade;
3. construir o router central;
4. integrar handlers;
5. validar no LAB;
6. so depois discutir producao.
