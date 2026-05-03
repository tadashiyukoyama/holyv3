# Plano Mestre Executivo HoliWater V2

Versao para revisao do Guardiao do Inventario

## 0. Premissa

Este plano usa como base:

- Inventario Mestre + Anexos A-J como contrato de paridade funcional, com legenda canonica file-based em `Docs/Architecture/MODULES.md` e `Docs/Architecture/README.md`. Ele define que o novo app deve preservar as capacidades uteis, mas sem copiar arquitetura ruim.
- Patch 1 do Inventario, que confirma que nao ha grande funcao perdida, apenas lacunas documentais pequenas.
- Snapshot real V2 `06ad7b3`, que mostra que o projeto ja tem estrutura modular parcial, mas ainda contem arquivos gigantes.
- A fronteira entre Klaus/producao/V1 e LAB V2 e canonica em `Docs/Operations/ENVIRONMENT-BOUNDARY.md` e deve ser consultada antes de qualquer trabalho V2.

## 1. Diagnostico arquitetural do V2 atual

### O que esta bom

O repo V2 ja tem separacao melhor que o V1:

- `client/`
- `server/`
- `shared/`
- `site/`
- `Docs/`
- `scripts/`
- `drizzle/`
- `.github/`

O backend ja tem areas separadas:

- `server/_core`
- `server/auth`
- `server/db`
- `server/routes`
- `server/messaging`
- `server/reservations`
- `server/waitlist`
- `server/content`
- `server/tables`
- `server/shared`

O arquivo central atual, `server/_core/index.ts`, esta relativamente controlado. Ele registra middlewares, rotas, Socket.IO, seguranca, Vite/static e worker de lembretes. Isso e aceitavel.

### O problema real

O problema nao e mais "um unico `server.js` gigante".

Agora o problema sao os subcentros gigantes:

- `server/messaging/service.ts` - ~3897 linhas
- `server/messaging/telegramAssistant.ts` - ~5015 linhas
- `client/src/pages/Configuracoes.tsx` - ~1433 linhas
- `client/src/pages/WhatsApp.tsx` - ~1085 linhas
- `client/src/pages/Mesas.tsx` - ~767 linhas
- `server/routes/tables.ts` - ~504 linhas
- `server/routes/reservations.ts` - ~408 linhas

### Veredito

O V2 e aproveitavel, mas ainda nao esta modular o suficiente para crescer sem virar remendo.

## 2. Decisao arquitetural oficial

### Arquitetura escolhida

Monolito modular incremental.

Nao microservicos agora.

### Regra principal

Cada modulo precisa ter responsabilidade clara:

- rotas
- schemas
- service
- repository
- policies
- events
- tests
- `README` curto do modulo

Nao vamos criar burocracia vazia. O objetivo e simples:

Tirar regra de negocio de arquivos gigantes e colocar cada coisa no seu dominio.

## 3. Estrutura alvo

### Backend alvo

```text
server/
  _core/
    index.ts
    env.ts
    security.ts
    startup.ts
  auth/
  db/
  shared/
  modules/
    settings/
    customers/
    tables/
    reservations/
    waitlist/
    agenda/
    events/
    coupons/
    messaging/
      core/
      conversations/
      contacts/
      messages/
      handoff/
      realtime/
      preferences/
    channels/
      whatsapp/
      instagram/
      telegram-manager/
      site-chat/
    outbox/
    ai/
      concierge/
      prompts/
      tool-policy/
    support/
    public/
    content/
    maintenance/
    audit/
```

### Frontend alvo

```text
client/src/
  app/
  components/
  features/
    auth/
    dashboard/
    settings/
    tables/
    reservations/
    waitlist/
    customers/
    events/
    coupons/
    agenda/
    messaging/
    channels/
      whatsapp/
      instagram/
      telegram/
      site-chat/
    support/
    public-site-admin/
  hooks/
  lib/
  pages/
```

`pages/` deve virar camada fina, so montando features.

## 4. Regra de execucao para Codex

Nenhum PR pode ser "melhorar geral".

Todo PR precisa ter:

- objetivo
- arquivos permitidos
- arquivos proibidos
- funcoes do inventario protegidas
- testes obrigatorios
- criterio de aceite
- relatorio final
- matriz da fase com objetivo, mudanca, teste, validacao, docs, memoria, criterio de conclusao, relatorio de paridade do inventario e ponto de veto do Guardiao
- todo PR deve ter Relatorio de Paridade do Inventario
- refatoracao nao pode mudar comportamento funcional sem aprovacao
- cada modulo deve linkar explicitamente com os Anexos A-J conforme a legenda canonica file-based
- o Guardiao tem veto antes do merge de qualquer PR que toque funcao inventariada

Comandos obrigatorios quando houver codigo:

- `npm.cmd run check`
- `npm.cmd test`
- `npm.cmd run build`

Se for so documentacao, explicar por que nao rodou.

## 5. Fases do plano completo

### Fase 0 - Fechamento documental atual

#### Status

Ja esta com o executor.

#### Nome

Patch 1 - Fechamento do Inventario + Consistencia Operacional

#### Objetivo

Alinhar:

- Inventario Mestre
- Patch 1
- docs de deploy
- `CURRENT-STATE`
- Telegram
- checklist
- riscos de `rsync --delete`

#### Criterio de aceite

- nenhum codigo de produto alterado
- nenhum deploy
- nenhuma VPS tocada
- Telegram classificado sem ambiguidade
- deploy sem contradicao destrutiva
- inventario atualizado com Patch 1

### Fase 1 - Plano arquitetural dentro do repo

#### Branch

`docs/architecture-master-plan`

#### Objetivo

Criar documentacao oficial para guiar todos os PRs seguintes.

#### Criar arquivos

- `Docs/Architecture/README.md`
- `Docs/Architecture/MODULES.md`
- `Docs/Architecture/BIG-FILES-DECOMPOSITION.md`
- `Docs/Architecture/MODULE-BOUNDARIES.md`
- `Docs/Architecture/PARITY-MATRIX.md`
- `Docs/Architecture/CODEX-EXECUTION-RULES.md`

#### Conteudo obrigatorio

`MODULES.md`

Listar modulos finais:

- `auth`
- `settings`
- `customers`
- `tables`
- `reservations`
- `waitlist`
- `events`
- `coupons`
- `agenda`
- `messaging-core`
- `outbox`
- `whatsapp`
- `instagram`
- `telegram-manager`
- `site-chat`
- `ai-concierge`
- `support-agent`
- `public-site-api`
- `content`
- `maintenance`
- `audit`

`BIG-FILES-DECOMPOSITION.md`

Mapear arquivos gigantes:

- `server/messaging/service.ts`
- `server/messaging/telegramAssistant.ts`
- `client/src/pages/Configuracoes.tsx`
- `client/src/pages/WhatsApp.tsx`
- `client/src/pages/Mesas.tsx`
- `server/routes/tables.ts`
- `server/routes/reservations.ts`

Para cada um:

- responsabilidades atuais
- destino modular
- ordem de extracao
- testes existentes
- risco
- criterio para considerar reduzido

`PARITY-MATRIX.md`

Ligar inventario e Anexos A-J a modulos, seguindo a legenda canonica file-based:

- Mesas -> `tables`
- Reservas -> `reservations`
- Fila -> `waitlist`
- Atendimento -> `messaging-core` + `channels` + `outbox`
- WhatsApp -> `channels/whatsapp`
- Instagram -> `channels/instagram`
- Telegram -> `channels/telegram-manager`
- IA publica -> `ai-concierge`
- Suporte -> `support-agent`
- Site publico -> `public-site-api` + `content`

Cada modulo deve citar explicitamente quais Anexos A-J o sustentam, segundo a legenda canonica file-based, e qual capacidade do inventario ele preserva.

#### Criterio de aceite

- documentacao clara
- nenhum codigo de produto
- plano aprovado pelo Guardiao antes de Codex modularizar

### Fase 2 - Smoke funcional do LAB contra o inventario

#### Branch

`validation/lab-smoke-inventory-parity`

#### Objetivo

Provar o que funciona hoje no V2 LAB antes de mexer em arquitetura.

#### Criar

- `Docs/Operations/LAB-SMOKE-INVENTORY-PARITY.md`

#### Fluxos a validar com dados fake

- login
- dashboard
- mesas
- reservas
- fila
- clientes
- eventos
- cupons
- atendimento
- configuracoes
- suporte
- health
- version

#### Para cada fluxo registrar

- passos
- resultado esperado
- resultado obtido
- status: passou / falhou / parcial
- risco
- bug
- link com inventario

#### Proibido

- implementar feature
- corrigir bug no mesmo PR
- fazer deploy
- tocar VPS

#### Criterio de aceite

- relatorio completo
- bugs viram backlog
- nenhuma funcionalidade removida

### Fase 2.5 - Snapshot de schema e dados criticos

#### Branch

`validation/schema-critical-snapshot`

#### Objetivo

Registrar um snapshot imutavel de schema, migracoes e dados criticos antes das grandes refatoracoes.

#### Criar

- `Docs/Operations/LAB-SCHEMA-DATA-SNAPSHOT.md`

#### O que muda

Congela a linha de base de tabelas, contagens, versoes de migration e contratos estruturais que as fases 3 em diante vao preservar.

#### Como testar

Comparar schema, contagens criticas, estado das migrations e referencias de integridade antes de entrar nas refatoracoes.

#### Como validar

Confirmar que o snapshot e completo, rastreavel, datado e aprovado pelo Guardiao antes da primeira grande extracao.

#### Docs a atualizar

`Docs/Operations/LAB-SCHEMA-DATA-SNAPSHOT.md`, `Docs/Plans/Holiwater-Plano-Mestre-Executivo-V2.md`, `Docs/Plans/Holiwater-Plano-Mestre-Executivo-V2-checklist.md`, `Memory/memory.md`, `Memory/memory.json`.

#### Memoria a atualizar

Registrar a data do snapshot, as contagens criticas e a liberacao formal para as refatoracoes maiores.

#### Criterio de conclusao

Snapshot de schema e dados criticos salvo, revisado e aceito antes da Fase 3.

#### Relatorio de Paridade do Inventario

Listar as tabelas, indices, migracoes e contagens criticas que formam a linha de base inventariada.

#### Ponto de veto do Guardiao

Bloqueia qualquer refatoracao grande se o snapshot nao existir, estiver incompleto ou nao cobrir os dados/tabelas inventariados.

### Fase 3 - Reducao controlada de `server/messaging/service.ts`

#### Branch

`refactor/messaging-service-decomposition`

#### Objetivo

Quebrar o maior subcentro do atendimento.

#### Arquivo alvo

- `server/messaging/service.ts`

#### Destinos

- `server/modules/messaging/core/`
- `server/modules/messaging/conversations/`
- `server/modules/messaging/contacts/`
- `server/modules/messaging/messages/`
- `server/modules/messaging/handoff/`
- `server/modules/messaging/preferences/`
- `server/modules/messaging/service-sectors/`
- `server/modules/messaging/public-chat/`
- `server/modules/messaging/replies/`

#### O que preservar

Do inventario:

- inbox unificado
- filtros por canal/status
- busca
- unread
- tempo real
- som de inbound
- handoff humano
- retomar IA
- envio manual
- retry
- diagnostico
- memoria/preferencias
- identidades por canal
- historico persistido

#### PRs internos recomendados

`PR 3.1 - Extrair tipos e contratos`

Criar:

- `server/modules/messaging/core/types.ts`
- `server/modules/messaging/core/contracts.ts`

Sem mudar comportamento.

`PR 3.2 - Extrair contatos e identidades`

Mover funcoes de:

- `messagingContacts`
- `messagingChannelIdentities`
- link com `customers`

Para:

- `server/modules/messaging/contacts/`

`PR 3.3 - Extrair conversas`

Mover:

- `listMessagingConversations`
- `getConversationBundle`
- `updateConversationStatus`

Para:

- `server/modules/messaging/conversations/`

`PR 3.4 - Extrair mensagens`

Mover:

- inbound
- outbound
- message persistence
- delivery status

Para:

- `server/modules/messaging/messages/`

`PR 3.5 - Extrair handoff/status`

Mover:

- `open`
- `needs_human`
- `resolved`
- `clearReservationDraft`

Para:

- `server/modules/messaging/handoff/`

`PR 3.6 - Reduzir service.ts`

O arquivo antigo deve virar fachada temporaria ou ser removido.

#### Criterio de aceite da fase

- testes existentes verdes
- rotas continuam respondendo igual
- nenhum fluxo de atendimento perdido
- `server/messaging/service.ts` reduzido drasticamente ou substituido por fachada fina

### Fase 4 - Reducao controlada de `telegramAssistant.ts`

#### Branch

`refactor/telegram-manager-decomposition`

#### Status

- Fase 4 iniciada no branch `refactor/telegram-manager-decomposition`
- Fatia 4.1 concluida: helpers puras de formatting extraidas para `server/modules/channels/telegram-manager/formatting/`
- Fatia 4.2 concluida: alertas gerenciais e notificacoes extraidos para `server/modules/channels/telegram-manager/alerts/`
- Fatia 4.3 concluida: aprovacoes e clarificacoes extraidas para `server/modules/channels/telegram-manager/approvals/`
- Fase 4.5 concluida: assistant, media, reports e webhook extraidos para modulos dedicados
- `server/messaging/telegramAssistant.ts` permanece como fachada/orquestrador apenas com residuos justificados
- `server/messaging/managerRecords.ts` permanece como facade de compatibilidade para tasks, documents e contacts

#### Objetivo

Separar Telegram como modulo gerencial, nao canal comum.

#### Arquivo alvo

- `server/messaging/telegramAssistant.ts`

#### Destino

- `server/modules/channels/telegram-manager/`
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

#### O que preservar

- alertas
- tarefas
- documentos
- contatos de apoio
- bot token/chat id/webhook
- assistente executivo
- menu/keyboard
- confirmacao/aprovacao
- relatorios
- recebimento de midia
- publicacao/uso de midia no menu/site

#### Decisao

Telegram e:

- obrigatorio no produto final
- gerencial
- nao publico comum
- nao foco de expansao imediata
- nao pode ser removido

#### Criterio de aceite

- testes Telegram verdes
- alertas continuam formatados
- aprovacao continua funcionando
- midia continua roteavel
- arquivo gigante reduzido
- nenhuma expansao de feature

#### 4.2 - Alerts and manager notifications

##### Objetivo

Extrair alertas gerenciais e notificacoes Telegram para um modulo dedicado sem alterar payloads, contratos ou formatacao publica.

##### O que muda

Relay de alertas, texto executivo de notificacao e resumos de alerta do inbox passam para `server/modules/channels/telegram-manager/alerts/`.

##### Como testar

Rodar os testes de Telegram, manager alerts e manager notifications, incluindo os novos testes de formatacao de alertas.

##### Como validar

Confirmar que os alertas grandes, de capacidade, de conhecimento incerto, de reclamacao urgente e comerciais continuam aparecendo com a mesma forma executiva e que `telegramAssistant.ts` ficou menor.

##### Docs a atualizar

`Docs/Architecture/BIG-FILES-DECOMPOSITION.md`, `Docs/Architecture/PARITY-MATRIX.md`, `Docs/Plans/Holiwater-Plano-Mestre-Executivo-V2-checklist.md`, `Docs/Plans/Holiwater-Plano-Mestre-Executivo-V2.md`, `Memory/memory.md`, `Memory/memory.json`.

##### Memoria a atualizar

Registrar a nova fronteira de alertas Telegram e a manutencao da compatibilidade via facade.

##### Criterio de conclusao

Testes verdes, build verde, alertas extraidos e compatibilidade preservada.

##### Relatorio de Paridade do Inventario

Demonstrar preservacao dos alertas gerenciais, da severidade/prioridade, do relay para Telegram, dos resumos executivos e da auditoriabilidade existente.

##### Ponto de veto do Guardiao

Bloqueia se algum alerta inventariado perder severidade, prioridade, relay, auditoria ou aparencia executiva.

#### 4.3 - Approvals and clarifications

##### Objetivo

Extrair aprovacoes, confirmacoes, negacoes e clarificacoes pendentes do Telegram gerencial sem alterar comportamento funcional, mensagens ou contratos existentes.

##### O que muda

Helpers de approval, clarification, guided context e confirmacao passam para `server/modules/channels/telegram-manager/approvals/`, enquanto `telegramAssistant.ts` fica com a fachada fina e o restante da orquestracao segura.

##### Como testar

Rodar os testes de Telegram executive flow, approvals, clarifications e formatting, cobrindo aprovacao, negacao, pending approval, pending clarification e apply guided context.

##### Como validar

Confirmar que comandos ambiguos continuam pedindo clarificacao, que a aprovacao continua obrigatoria para acoes criticas e que `telegramAssistant.ts` ficou menor sem mudar textos ou payloads.

##### Docs a atualizar

`Docs/Architecture/BIG-FILES-DECOMPOSITION.md`, `Docs/Architecture/PARITY-MATRIX.md`, `Docs/Plans/Holiwater-Plano-Mestre-Executivo-V2-checklist.md`, `Docs/Plans/Holiwater-Plano-Mestre-Executivo-V2.md`, `Memory/memory.md`, `Memory/memory.json`.

##### Memoria a atualizar

Registrar a nova fronteira de aprovacoes/clarificacoes, a manutencao da auditoria e o estado residual da fachada Telegram.

##### Criterio de conclusao

Testes verdes, build verde, aprovacoes criticas ainda obrigatorias e clarificacoes preservadas.

##### Relatorio de Paridade do Inventario

Demonstrar preservacao de requiresTelegramApproval, confirmacao/negacao, pending approval, pending clarification, apply guided context, textos de aprovacao e auditabilidade.

##### Ponto de veto do Guardiao

Bloqueia se a fase permitir acao critica sem aprovacao, se a clarificacao deixar de funcionar ou se um texto/contrato inventariado for alterado sem prova.

#### 4.4 - Tasks, documents and contacts

##### Objetivo

Extrair tarefas, documentos e contatos gerenciais para modulos dedicados e fechar a fronteira de manager records sem alterar comportamento funcional, payloads ou contratos existentes.

##### O que muda

`createManagerTask`, `createManagerDocument` e `createManagerContact` passam para `server/modules/channels/telegram-manager/tasks/`, `server/modules/channels/telegram-manager/documents/` e `server/modules/channels/telegram-manager/contacts/`, enquanto `server/messaging/managerRecords.ts` vira facade de compatibilidade.

##### Como testar

Rodar os testes de Telegram manager records, tasks, documents e contacts, alem do regression smoke para criacao de tarefas/documentos e supressao de relay quando a origem ja for Telegram.

##### Como validar

Confirmar que tarefas, documentos e contatos seguem persistindo, que o relay Telegram so ocorre quando deve e que `managerRecords.ts` e `telegramAssistant.ts` ficaram com residuo de facade justificado.

##### Docs a atualizar

`Docs/Architecture/BIG-FILES-DECOMPOSITION.md`, `Docs/Architecture/PARITY-MATRIX.md`, `Docs/Plans/Holiwater-Plano-Mestre-Executivo-V2-checklist.md`, `Docs/Plans/Holiwater-Plano-Mestre-Executivo-V2.md`, `Memory/memory.md`, `Memory/memory.json`.

##### Memoria a atualizar

Registrar a nova fronteira de manager records, a supressao de relay preservada e o estado residual das fachadas.

##### Criterio de conclusao

Testes verdes, build verde, registros preservados e facade reduzida sem mudanca de comportamento.

##### Relatorio de Paridade do Inventario

Demonstrar preservacao de tasks, documents e contacts, dos links com sourceAlertId/sourceConversationId/sourceReservationId quando existirem, do status/prioridade, do payload/metadata, do historico/auditoria e da supressao de relay Telegram.

##### Ponto de veto do Guardiao

Bloqueia se uma tarefa, documento ou contato inventariado perder persistencia, auditoria, vinculo ou compatibilidade de chamada.

#### 4.5 - Assistant, media, reports and webhook

##### Objetivo

Extrair assistant, media, reports e webhook para fechar a Fase 4 com fachada fina e residuos justificados, sem mudar comportamento funcional, payloads ou contratos existentes.

##### O que muda

Helpers de prompt/summary/fallback, ingestao de midia, relatorios gerenciais e parsing do webhook passam para `server/modules/channels/telegram-manager/assistant/`, `media/`, `reports/` e `webhook/`, enquanto `telegramAssistant.ts` fica apenas com a orquestracao e os pontos de resolucao que ainda dependem de estado pendente.

##### Como testar

Rodar os testes de Telegram assistant, media, reports e webhook, alem da regressao de executive flow, confirmando que a fachada segue compativel.

##### Como validar

Confirmar que o comportamento de assistente, midia, relatorios e webhook continua igual, que o arquivo gigante ficou menor ou passou a ter residuos justificados e que o Telegram gerencial segue obrigatorio.

##### Docs a atualizar

`Docs/Architecture/BIG-FILES-DECOMPOSITION.md`, `Docs/Architecture/PARITY-MATRIX.md`, `Docs/Plans/Holiwater-Plano-Mestre-Executivo-V2-checklist.md`, `Docs/Plans/Holiwater-Plano-Mestre-Executivo-V2.md`, `Memory/memory.md`, `Memory/memory.json`.

##### Memoria a atualizar

Registrar a fronteira final de assistant/media/reports/webhook e o estado residual justificado de `telegramAssistant.ts`.

##### Criterio de conclusao

Testes verdes, build verde, fachada final reduzida e capacidades inventariadas preservadas.

##### Relatorio de Paridade do Inventario

Demonstrar preservacao do assistente executivo, menu/keyboard, recebimento e uso de midia, relatorios gerenciais, parsing do webhook e compatibilidade de contratos.

##### Ponto de veto do Guardiao

Bloqueia se Telegram deixar de ser gerencial, se o webhook perder compatibilidade, se a midia nao continuar roteavel ou se um contrato/texto inventariado mudar sem prova.

### Fase 5 - Modularizar tables

#### Fase 5.1 - Backend core, routes, schemas, service and repository

- `refactor/tables-module` branch created from `origin/main`
- `server/modules/tables/README.md` scaffold created
- `server/modules/tables/routes.ts` created as a thin facade
- `server/modules/tables/schemas.ts` created
- `server/modules/tables/repository.ts` created
- `server/modules/tables/policies.ts` created
- `server/modules/tables/service.ts` created with the existing tables router logic
- `server/routes/tables.ts` now re-exports the module router
- Phase 5.1 validations executed

#### Branch

`refactor/tables-module`

#### Arquivos alvo

- `server/routes/tables.ts`
- `server/tables/*`
- `client/src/pages/Mesas.tsx`

#### Fase 8.3 - Settings cards decomposition

- Branch: `refactor/settings-cards-decomposition`
- Status: concluida e mergeada como PR #29
- Objetivo: decompor `client/src/features/settings/SettingsPage.tsx` em cards internos sem mudar contratos, redaction ou comportamento
- Arquivos alvo: `client/src/features/settings/SettingsPage.tsx`, `client/src/features/settings/OperationSettingsCard.tsx`, `client/src/features/settings/BrandingSettingsCard.tsx`, `client/src/features/settings/RestaurantSettingsCard.tsx`, `client/src/features/settings/ChannelDiagnosticsCard.tsx`, `client/src/features/settings/WebhookSettingsCard.tsx`, `client/src/features/settings/WhatsAppSettingsCard.tsx`, `client/src/features/settings/InstagramSettingsCard.tsx`, `client/src/features/settings/TelegramSettingsCard.tsx`, `client/src/features/settings/SiteChatSettingsCard.tsx`
- Guardrails: `Configuracoes.tsx` permaneceu wrapper fino, backend permaneceu intocado, Fase 8.4+ nao iniciada

#### Fase 8.4 - Settings final parity closure

- Branch: `refactor/settings-final-parity-closure`
- Status: concluida, aguardando revisao do PR draft
- Objetivo: fechar a Fase 8 provando que o shell, os cards, a redaction e os contratos de settings permanecem paritarios sem tocar backend nem mudar comportamento
- Arquivos alvo: `Docs/Architecture/BIG-FILES-DECOMPOSITION.md`, `Docs/Architecture/PARITY-MATRIX.md`, `Docs/Architecture/FUNCTIONAL-FLOW-PARITY-MATRIX.md`, `Docs/Plans/Holiwater-Plano-Mestre-Executivo-V2.md`, `Docs/Plans/Holiwater-Plano-Mestre-Executivo-V2-checklist.md`, `Memory/memory.md` e `Memory/memory.json`
- Guardrails: `Configuracoes.tsx` continua wrapper fino, `SettingsPage.tsx` continua composicao clara, cards permanecem separados/exportados, nenhum backend foi tocado e a Fase 8 pode ser considerada concluida quando a paridade final passar

#### Backend destino

- `server/modules/tables/routes.ts`
- `server/modules/tables/schemas.ts`
- `server/modules/tables/service.ts`
- `server/modules/tables/repository.ts`
- `server/modules/tables/occupancy.ts`
- `server/modules/tables/movement.ts`
- `server/modules/tables/merge.ts`
- `server/modules/tables/split.ts`
- `server/modules/tables/vacate.ts`
- `server/modules/tables/policies.ts`

#### Frontend destino

- `client/src/features/tables/TablesPage.tsx`
- `client/src/features/tables/RoomSelector.tsx`
- `client/src/features/tables/TableMap.tsx`
- `client/src/features/tables/TableCard.tsx`
- `client/src/features/tables/TableDetailsPanel.tsx`
- `client/src/features/tables/AssignableItemsPanel.tsx`
- `client/src/features/tables/DailyReservationsPanel.tsx`
- `client/src/features/tables/tableTimers.ts`
- `client/src/features/tables/tableDragDrop.ts`

#### Preservar

- saloes/unidades
- mapa visual
- mesa redonda/quadrada
- posicao X/Y
- status visual
- cronometro
- tempo medio
- drag-and-drop
- unir mesas
- separar mesas
- desocupar mesa
- ocupacao automatica
- reservas do dia
- itens para alocar

#### Criterio de aceite

- criar mesa
- mover mesa
- unir/separar
- desocupar
- drag/drop reserva/fila
- cronometro visivel
- testes verdes
- `Mesas.tsx` reduzido para pagina fina

#### Fase 5.2 - occupancy / movement

- `server/modules/tables/occupancy.ts` created
- `server/modules/tables/movement.ts` created
- `server/modules/tables/service.ts` now delegates movement and occupancy routes
- `server/modules/tables/index.ts` exports occupancy and movement boundaries
- Phase 5.2 validations executed

#### Branch

`refactor/tables-module`

#### Objetivo

Extrair a logica de ocupacao e movimentacao de mesas para modulos dedicados sem mudar rotas, payloads ou contrato com reservas/fila/assign.

#### O que muda

`/:id/move`, merge/split/vacate occupancy checks and reservation completion logic now live in `server/modules/tables/movement.ts` and `server/modules/tables/occupancy.ts`.

#### Como testar

Rodar a regressao de tables, especialmente move, merge, split e vacate, e confirmar que salas, mapa, posicao, status e ocupacao continuam iguais.

#### Como validar

`npm.cmd run check`, `npm.cmd test`, `npm.cmd run build`, `git diff --check`, `git diff --cached --check`, `Memory/memory.json` valid e `git status --short` limpo fora dos artefatos locais conhecidos.

#### Docs a atualizar

`Docs/Architecture/BIG-FILES-DECOMPOSITION.md`, `Docs/Architecture/PARITY-MATRIX.md`, `Docs/Plans/Holiwater-Plano-Mestre-Executivo-V2-checklist.md`, `Memory/memory.md`, `Memory/memory.json`.

#### Memoria a atualizar

Registrar a nova fronteira de occupancy/movement, a permanencia do facade em `server/routes/tables.ts` e o estado residual da pagina de Mesas.

#### Criterio de conclusao

Testes verdes, build verde, occupancy/movement com fronteira clara, contrato preservado, checklist e memoria sincronizados.

#### Ponto de veto do Guardiao

Bloqueia se ocupacao, status, cronometro, posicao, payloads ou compatibilidade com reservas/fila/assign mudarem sem prova.

#### Objetivo
Separar a regra de mesas em backend modular e pagina fina de frontend sem perder mapa visual, ocupacao e operacoes de mesa.

#### O que muda
Extrai routes, schemas, service, repository, occupancy, movement, merge, split, vacate e policies; a pagina `Mesas` vira apenas composicao de features.

#### Como testar
Rodar os testes de tables e validar criar, mover, unir, separar, desocupar e drag-and-drop com reservas ou fila.

#### Como validar
Confirmar que saloes, posicao X/Y, status visual, cronometro e itens para alocar continuam corretos e que a pagina ficou fina.

#### Docs a atualizar
`Docs/Architecture/BIG-FILES-DECOMPOSITION.md`, `Docs/Architecture/PARITY-MATRIX.md`, `Docs/Plans/Holiwater-Plano-Mestre-Executivo-V2.md`, `client/src/features/tables/README.md`, `Memory/memory.md`, `Memory/memory.json`.

#### Memoria a atualizar
Registrar a extracao das regras de mesa e qualquer ajuste de mapeamento visual preservado.

#### Criterio de conclusao
Testes verdes e fluxo de mesa sem regressao funcional ou visual.

#### Relatorio de Paridade do Inventario
Mapear mesa redonda/quadrada, posicao, status, cronometro, unir, separar, desocupar, ocupacao automatica e reservas do dia.

#### Ponto de veto do Guardiao
Bloqueia se a fase remover operacao de mesa, quebrar drag-and-drop ou perder a representacao visual inventariada.

#### Branch

`refactor/tables-module`

#### Arquivos alvo

- `server/routes/tables.ts`
- `server/tables/*`
- `client/src/pages/Mesas.tsx`

#### Backend destino

- `server/modules/tables/routes.ts`
- `server/modules/tables/schemas.ts`
- `server/modules/tables/service.ts`
- `server/modules/tables/repository.ts`
- `server/modules/tables/occupancy.ts`
- `server/modules/tables/movement.ts`
- `server/modules/tables/merge.ts`
- `server/modules/tables/split.ts`
- `server/modules/tables/vacate.ts`
- `server/modules/tables/policies.ts`

#### Frontend destino

- `client/src/features/tables/TablesPage.tsx`
- `client/src/features/tables/RoomSelector.tsx`
- `client/src/features/tables/TableMap.tsx`
- `client/src/features/tables/TableCard.tsx`
- `client/src/features/tables/TableDetailsPanel.tsx`
- `client/src/features/tables/AssignableItemsPanel.tsx`
- `client/src/features/tables/DailyReservationsPanel.tsx`
- `client/src/features/tables/tableTimers.ts`
- `client/src/features/tables/tableDragDrop.ts`

#### Preservar

- saloes/unidades
- mapa visual
- mesa redonda/quadrada
- posicao X/Y
- status visual
- cronometro
- tempo medio
- drag-and-drop
- unir mesas
- separar mesas
- desocupar mesa
- ocupacao automatica
- reservas do dia
- itens para alocar

#### Criterio de aceite

- criar mesa
- mover mesa
- unir/separar
- desocupar
- drag/drop reserva/fila
- cronometro visivel
- testes verdes
- `Mesas.tsx` reduzido para pagina fina

### Fase 6 - Modularizar reservations

#### Branch

`refactor/reservations-module`

#### Arquivos alvo

- `server/routes/reservations.ts`
- `server/reservations/*`
- `client/src/pages/Reservas.tsx`

#### Backend destino

- `server/modules/reservations/routes.ts`
- `server/modules/reservations/schemas.ts`
- `server/modules/reservations/service.ts`
- `server/modules/reservations/repository.ts`
- `server/modules/reservations/rules.ts`
- `server/modules/reservations/capacity.ts`
- `server/modules/reservations/reminders.ts`
- `server/modules/reservations/returnToQueue.ts`
- `server/modules/reservations/checkIn.ts`
- `server/modules/reservations/cancel.ts`
- `server/modules/reservations/policies.ts`

#### Frontend destino

- `client/src/features/reservations/ReservationsPage.tsx`
- `client/src/features/reservations/ReservationForm.tsx`
- `client/src/features/reservations/ReservationList.tsx`
- `client/src/features/reservations/ReservationMetrics.tsx`
- `client/src/features/reservations/ReservationStatusBadge.tsx`

#### Preservar

- criar
- editar
- cancelar
- apagar
- check-in
- retornar para fila
- origem/canal
- capacidade
- horario
- bloqueio por unidade
- SCS dias permitidos
- alerta reserva grande
- alerta capacidade
- lembretes
- lock/concurrency

#### Criterio de aceite

- testes de reservation rules verdes
- testes de return-to-queue verdes
- criar reserva valida horario/capacidade
- check-in nao quebra mesa
- retorno para fila preservado
- `routes/reservations.ts` reduzido

#### Fase 6.1 - backend core/routes/schemas/service/repository

##### Branch

`refactor/reservations-module`

##### Objetivo

Iniciar o modulo de reservas com as fronteiras de core, routes, schemas, service e repository, sem mudar comportamento funcional, rotas ou payloads.

##### O que muda

`server/modules/reservations/` passa a concentrar as schemas, o repository, o service e a rota principal, enquanto `server/routes/reservations.ts` e `server/reservations/service.ts` permanecem como fachadas de compatibilidade e as regras/capacity/check-in/return-to-queue/cancel ficam para a proxima fatia.

##### Como testar

Rodar os testes de reservations e os testes de rotas que dependem de `createReservationRecord`, `ReservationRouteError` e dos fluxos de listagem, criacao, edicao, check-in, retorno para fila e cancelamento.

##### Como validar

Confirmar que o comportamento e os payloads continuam iguais, que a rota antiga funciona como fachada e que o modulo novo carrega o contrato de reservas sem exigir deploy ou VPS.

##### Docs a atualizar

`Docs/Architecture/BIG-FILES-DECOMPOSITION.md`, `Docs/Architecture/PARITY-MATRIX.md`, `Docs/Plans/Holiwater-Plano-Mestre-Executivo-V2-checklist.md`, `Memory/memory.md`, `Memory/memory.json`.

##### Memoria a atualizar

Registrar que a Fase 6.1 iniciou, que o modulo de reservas recebeu as fronteiras basicas e que os slices de rules/capacity/check-in/return-to-queue/cancel seguem pendentes.

##### Criterio de conclusao

Check/test/build verdes, `server/routes/reservations.ts` como fachada documentada, modulo `server/modules/reservations/` iniciado e comportamento preservado.

##### Relatorio de Paridade do Inventario

Provar preservacao de criar, editar, cancelar, apagar, check-in, retornar para fila, origem/canal, capacidade, horario, bloqueio por unidade, SCS dias permitidos, alerta de reserva grande, alerta de capacidade, lembretes, lock/concurrency e compatibilidade com mesas, fila, customers e messaging.

##### Ponto de veto do Guardiao

Bloqueia se a fachada perder compatibilidade, se os payloads mudarem, se alguma capacidade inventariada sumir ou se a fase tentar avancar para rules/capacity/check-in/cancel sem validar a fronteira basica.

#### Fase 6.2 - rules/capacity

##### Branch

`refactor/reservations-module`

##### Objetivo

Extrair as regras de reserva e o calculo de capacidade para fronteiras dedicadas dentro de `server/modules/reservations/`, sem alterar comportamento funcional, rotas ou payloads.

##### O que muda

`server/modules/reservations/rules.ts` passa a concentrar horario, bloqueio por unidade, SCS dias permitidos, lock/concurrency e upsert de cliente, enquanto `server/modules/reservations/capacity.ts` passa a concentrar disponibilidade, seats e escolha de mesa. As fachadas legadas continuam por compatibilidade.

##### Como testar

Rodar os testes de regras, capacidade, reservations e as rotas que dependem de horario, capacidade, bloqueio por unidade e conflitos.

##### Como validar

Confirmar que horario, bloqueio, capacidade, conflitos e contratos de tables, waitlist, customers e settings continuam iguais sem deploy ou VPS.

##### Docs a atualizar

`Docs/Architecture/BIG-FILES-DECOMPOSITION.md`, `Docs/Architecture/PARITY-MATRIX.md`, `Docs/Plans/Holiwater-Plano-Mestre-Executivo-V2-checklist.md`, `Memory/memory.md`, `Memory/memory.json`.

##### Memoria a atualizar

Registrar que a Fase 6.2 extraiu as regras e a capacidade para `server/modules/reservations/rules.ts` e `server/modules/reservations/capacity.ts`, mantendo as fachadas legadas por compatibilidade.

##### Criterio de conclusao

Check/test/build verdes, `server/modules/reservations/service.ts` e `server/modules/reservations/routes.ts` consumindo as novas fronteiras, regras e capacidade preservadas e rotas/payloads iguais.

##### Relatorio de Paridade do Inventario

Provar que regras de horario, abertura/fechamento, duracao, bloqueio por unidade, SCS dias permitidos, disponibilidade, conflito, capacidade e compatibilidade com mesas, fila, customers e settings seguem preservados.

##### Ponto de veto do Guardiao

Bloqueia se o calculo de horario/capacidade mudar comportamento, se alguma regra inventariada sumir, se as fachadas perderem compatibilidade ou se a fase tentar avancar para check-in/cancel sem validar a fronteira de rules/capacity.

#### Fase 6.3 - check-in/cancel/return-to-queue

##### Branch

`refactor/reservations-module`

##### Objetivo

Extrair check-in, cancelamento e retorno para fila para fronteiras dedicadas dentro de `server/modules/reservations/`, sem alterar comportamento funcional, rotas ou payloads.

##### O que muda

`server/modules/reservations/checkIn.ts`, `server/modules/reservations/cancel.ts` e `server/modules/reservations/returnToQueue.ts` passam a concentrar os fluxos de status, mesa, waitlist e retorno para fila, enquanto `server/modules/reservations/routes.ts` apenas orquestra a resposta HTTP.

##### Como testar

Rodar os testes de check-in, cancelamento, retorno para fila, waitlist, mesas, customers e messaging que toquem esses fluxos.

##### Como validar

Confirmar que os codigos de erro, payloads e estados de reserva continuam iguais sem deploy ou VPS.

##### Docs a atualizar

`Docs/Architecture/BIG-FILES-DECOMPOSITION.md`, `Docs/Architecture/PARITY-MATRIX.md`, `Docs/Plans/Holiwater-Plano-Mestre-Executivo-V2-checklist.md`, `Memory/memory.md`, `Memory/memory.json`.

##### Memoria a atualizar

Registrar que a Fase 6.3 extraiu check-in, cancelamento e retorno para fila para modulos dedicados, mantendo a compatibilidade com mesas, fila, customers e messaging.

##### Criterio de conclusao

Check/test/build verdes, `server/modules/reservations/routes.ts` mais fino, check-in/cancel/return-to-queue preservados e contratos/payloads iguais.

##### Relatorio de Paridade do Inventario

Provar preservacao de check-in, cancelar reserva, apagar reserva, retornar para fila, estados atuais, vinculo com mesa, vinculo com cliente, compatibilidade com fila, mesas e atendimento/messaging.

##### Ponto de veto do Guardiao

Bloqueia se algum estado de reserva mudar, se o retorno para fila perder compatibilidade, se o cancelamento/check-in ficar diferente ou se a fase tentar avancar para a proxima extracao sem validar essas fronteiras.

#### Fase 6.4 - reminders / alerts / concurrency

##### Branch

`refactor/reservations-module`

##### Objetivo
Extrair lembretes, alertas e concorrencia de reservas para fronteiras dedicadas dentro de `server/modules/reservations/`, sem alterar comportamento funcional, rotas ou payloads.

##### O que muda
`server/modules/reservations/alerts.ts` concentra os alertas de reserva grande e capacidade, `server/modules/reservations/reminders.ts` encapsula a camada de lembretes de reserva e `server/modules/reservations/concurrency.ts` passa a carregar o lock de dia de reserva, enquanto `rules.ts` permanece como facade de compatibilidade para chamadas legadas.

##### Como testar
Rodar os testes de reservations, alerts, reminders e concurrency que toquem os fluxos de criacao, edicao, cancelamento e bloqueio.

##### Como validar
Confirmar que lembretes, alertas, lock e compatibilidade com Telegram/messaging/settings continuam iguais sem deploy ou VPS.

##### Docs a atualizar
`Docs/Architecture/BIG-FILES-DECOMPOSITION.md`, `Docs/Architecture/PARITY-MATRIX.md`, `Docs/Plans/Holiwater-Plano-Mestre-Executivo-V2-checklist.md`, `Memory/memory.md`, `Memory/memory.json`.

##### Memoria a atualizar
Registrar que lembretes, alertas e concorrencia passaram a viver em fronteiras dedicadas dentro do modulo de reservas, mantendo a compatibilidade com o fluxo existente.

##### Criterio de conclusao
Check/test/build verdes, `server/modules/reservations/service.ts` e `server/modules/reservations/routes.ts` usando as novas fronteiras e os fluxos de lembretes/alertas/lock preservados.

##### Relatorio de Paridade do Inventario
Provar preservacao de lembretes, alerta de reserva grande, alerta de capacidade, lock/concurrency, compatibilidade com Telegram gerencial e os contratos de reservas, messaging e settings.

##### Ponto de veto do Guardiao
Bloqueia se os alertas mudarem de texto/contrato, se os lembretes perderem compatibilidade, se o lock deixar de proteger o dia da reserva ou se a fase tentar avancar sem validar essas fronteiras.

### Fase 6.5 - frontend Reservations page/features

#### Branch

`refactor/reservations-module`

#### Objetivo

Extrair `client/src/pages/Reservas.tsx` para a feature de reservations, sem alterar comportamento funcional, rotas, payloads, chamadas API ou UX alem do minimo necessario para a extracao.

#### Arquivos alvo

- `client/src/pages/Reservas.tsx`
- `client/src/features/reservations/*`

#### Frontend destino

- `client/src/features/reservations/ReservationsPage.tsx`
- `client/src/features/reservations/ReservationForm.tsx`
- `client/src/features/reservations/ReservationList.tsx`
- `client/src/features/reservations/ReservationMetrics.tsx`
- `client/src/features/reservations/ReservationStatusBadge.tsx`

#### O que muda

`ReservationsPage.tsx` assume a composicao visual, `ReservationForm` cuida do dialog create/edit, `ReservationList` concentra o painel selecionado + lista, `ReservationMetrics` concentra os cards e `ReservationStatusBadge` padroniza a aparencia do status, enquanto `client/src/pages/Reservas.tsx` vira uma fachada fina de compatibilidade.

#### Como testar

Validar criar, editar, cancelar, apagar, check-in e retorno para fila na tela de Reservas, incluindo filtros por data e unidade, lista, badges, metrics e dialog de edicao.

#### Como validar

Rodar `npm.cmd run check`, `npm.cmd test`, `npm.cmd run build`, `git diff --check`, `git diff --cached --check`, conferir `Memory/memory.json` e confirmar que a pagina continua respondendo igual enquanto `Reservas.tsx` fica apenas como wrapper.

#### Docs a atualizar

`Docs/Architecture/BIG-FILES-DECOMPOSITION.md`, `Docs/Architecture/PARITY-MATRIX.md`, `Docs/Plans/Holiwater-Plano-Mestre-Executivo-V2-checklist.md`, `Memory/memory.md`, `Memory/memory.json`.

#### Memoria a atualizar

Registrar a extracao da fachada de Reservas e os novos componentes da feature.

#### Criterio de conclusao

Fase 6 fechada com a frontend shell extraida, a UX preservada e a pagina fina reduzida a compatibilidade.

#### Relatorio de Paridade do Inventario

Preservar criar/editar/cancelar/apagar/check-in/retornar para fila, filtros, metrics, status visual, chamadas API e payloads.

#### Ponto de veto do Guardiao

Bloqueia se a pagina perder compatibilidade, se o dialog/lista/metrics mudarem de comportamento ou se a UX inventariada quebrar sem necessidade.

### Fase 6.6 - fechamento da fachada final da Fase 6

#### Branch

`refactor/reservations-module`

#### Objetivo

Fechar a Fase 6 garantindo que o modulo de reservations esta modularizado, que as fachadas estao justificadas e que o Relatorio final de Paridade do Inventario esta completo, sem alterar comportamento funcional.

#### O que muda

Nenhuma capacidade de produto muda; esta etapa apenas documenta o estado final das fachadas de compatibilidade e consolida o encerramento da Fase 6.

#### Como testar

Revalidar os fluxos de criar, editar, cancelar, apagar, check-in e retornar para fila com os mesmos testes e a mesma chamada de API ja usados nas fatias anteriores.

#### Como validar

Rodar `npm.cmd run check`, `npm.cmd test`, `npm.cmd run build`, `git diff --check`, `git diff --cached --check`, conferir `Memory/memory.json`, revisar `git status --short` e confirmar que o PR continua em `CLEAN`.

#### Docs a atualizar

`Docs/Architecture/BIG-FILES-DECOMPOSITION.md`, `Docs/Architecture/PARITY-MATRIX.md`, `Docs/Plans/Holiwater-Plano-Mestre-Executivo-V2-checklist.md`, `Memory/memory.md`, `Memory/memory.json`.

#### Memoria a atualizar

Registrar o fechamento formal da Fase 6, as fachadas finais e o resumo do estado modularizado de reservations.

#### Criterio de conclusao

Fase 6 marcada como concluida, fachadas justificadas e paridade final publicada no PR.

#### Relatorio de Paridade do Inventario

Consolidar a preservacao de criar, editar, cancelar, apagar, check-in, retornar para fila, origem/canal, capacidade, horario, bloqueio por unidade, SCS dias permitidos, alerta de reserva grande, alerta de capacidade, lembretes, lock/concurrency e compatibilidade com mesas, fila, customers e messaging.

#### Ponto de veto do Guardiao

Bloqueia se alguma fachada ainda esconder comportamento nao documentado ou se o resumo final deixar de refletir uma capacidade inventariada.

### Fase 7 - Modularizar waitlist e assign

#### Branch

`refactor/waitlist-assign-module`

#### Destino

- `server/modules/waitlist/`
- `server/modules/assign/`
- `client/src/features/waitlist/`

#### Preservar

- waiting
- contacted
- seated
- cancelled
- criacao manual
- marcar contatado
- cancelar
- sentar em mesa
- conversao fila -> reserva/mesa

#### Regra critica

`assign` precisa ser transacional.

#### Criterio de aceite

- sentar fila nao cria inconsistencias
- fila aparece em Mesas
- drag/drop continua
- testes verdes

### Fase 7.1 - Backend waitlist core/routes/schemas/service/repository

#### Branch

`refactor/waitlist-assign-module`

#### Objetivo

Separar a fila de espera em um modulo backend claro, deixando assign para a proxima fatia segura.

#### O que muda

Extrai waitlist backend core/routes/schemas/service/repository, cria a fronteira `server/modules/waitlist/` e deixa `server/routes/waitlist.ts` e `server/waitlist/service.ts` como facades de compatibilidade.

#### Como testar

Executar os testes de waitlist e validar que criar, listar, atualizar e cancelar continuam respondendo com os mesmos payloads.

#### Como validar

Confirmar que `waitlist` continua com os mesmos estados e que `assign` nao foi mexido nesta subfase.

#### Docs a atualizar

`Docs/Architecture/BIG-FILES-DECOMPOSITION.md`, `Docs/Architecture/PARITY-MATRIX.md`, `Docs/Plans/Holiwater-Plano-Mestre-Executivo-V2-checklist.md`, `Docs/Plans/Holiwater-Plano-Mestre-Executivo-V2.md`, `Memory/memory.md`, `Memory/memory.json`.

#### Memoria a atualizar

Registrar a fronteira nova de waitlist e a regra de que `assign` fica para a subfase seguinte.

#### Criterio de conclusao

O backend de waitlist fica modularizado, as facades continuam justificadas e os testes seguem verdes sem alterar o contrato.

#### Relatorio de Paridade do Inventario

Demonstrar preservacao de waiting, contacted, seated, cancelled, criacao manual, atualizacao, cancelamento e recuperacao por referencia de reserva.

#### Ponto de veto do Guardiao

Bloqueia se a nova fronteira de waitlist alterar payloads, perder estados, esconder o caminho de compatibilidade ou tocar em assign antes da autorizacao.

### Fase 7.2 - Assign transacional

#### Branch

`refactor/waitlist-assign-module`

#### Objetivo

Separar a atribuicao/alocacao em um modulo dedicado com fronteira transacional explicita.

#### O que muda

Extrai `server/modules/assign/`, deixa `server/routes/assign.ts` como facade de compatibilidade e preserva a consistencia entre fila, mesa, reserva e cliente usando o lock de dia ja existente.

#### Como testar

Executar os testes de assign e validar sentar fila, atribuir reserva, retorno e validacao de estado.

#### Como validar

Confirmar que a operacao continua atomica com o lock de dia existente, sem mudar schema ou migration.

#### Docs a atualizar

`Docs/Architecture/BIG-FILES-DECOMPOSITION.md`, `Docs/Architecture/PARITY-MATRIX.md`, `Docs/Plans/Holiwater-Plano-Mestre-Executivo-V2-checklist.md`, `Docs/Plans/Holiwater-Plano-Mestre-Executivo-V2.md`, `Memory/memory.md`, `Memory/memory.json`.

#### Memoria a atualizar

Registrar o modulo `assign` como fronteira transacional do fluxo fila -> mesa/reserva.

#### Criterio de conclusao

`assign` fica modularizado, as rotas continuam iguais e a consistencia operacional nao muda.

#### Relatorio de Paridade do Inventario

Demonstrar preservacao de sentar cliente da fila, atribuir reserva, compatibilidade com Mesas/Reservas/Waitlist/Customers e conversao fila -> mesa/reserva.

#### Ponto de veto do Guardiao

Bloqueia se o assign perder atomicidade, quebrar estados, ou alterar payloads/rotas/contratos sem aprovacao.

### Fase 7.3 - Frontend Fila page/features

#### Branch

`refactor/waitlist-assign-module`

#### Objetivo

Extrair `client/src/pages/Fila.tsx` para componentes e feature dedicados, mantendo a pagina como fachada de compatibilidade.

#### O que muda

Cria `client/src/features/waitlist/` com shell, form, list e status badge, enquanto `Fila.tsx` passa a reexportar a pagina modular.

#### Como testar

Validar criacao manual, marcacao de contatado, cancelamento, filtragem por unidade, listagem e badges visuais sem alterar payloads ou chamadas API.

#### Como validar

Rodar `npm.cmd run check`, `npm.cmd test`, `npm.cmd run build`, `git diff --check`, `git diff --cached --check`, conferir `Memory/memory.json` e `git status --short`.

#### Docs a atualizar

`Docs/Architecture/BIG-FILES-DECOMPOSITION.md`, `Docs/Architecture/PARITY-MATRIX.md`, `Docs/Plans/Holiwater-Plano-Mestre-Executivo-V2-checklist.md`, `Memory/memory.md`, `Memory/memory.json`.

#### Memoria a atualizar

Registrar a nova fronteira frontend de waitlist e a permanencia de `Fila.tsx` como wrapper.

#### Criterio de conclusao

Fila fica fina, a feature de waitlist passa a concentrar a composicao e a paridade funcional continua intacta.

#### Relatorio de Paridade do Inventario

Demonstrar preservacao de criacao manual, waiting, contacted, seated, cancelled, marcar contatado, cancelar, sentar em mesa, filtros, status visual, payloads, chamadas API e UX atual.

#### Ponto de veto do Guardiao

Bloqueia se a pagina perder compatibilidade, se a composicao nova alterar UX/payloads ou se o wrapper deixar de preservar a rota.

### Fase 7.4 - Fechamento da fachada final e paridade

#### Objetivo

Fechar a Fase 7 com a prova de transacao do assign, o fechamento das fachadas de compatibilidade e o relatorio final de paridade do inventario.

#### O que muda

Documenta a consistencia entre fila, mesa, reserva e cliente, explicita o lock transacional do assign e registra que `server/routes/waitlist.ts`, `server/routes/assign.ts`, `server/waitlist/service.ts` e `client/src/pages/Fila.tsx` continuam como fachadas ou wrapper de compatibilidade.

#### Como testar

Rodar os testes de assign, a prova de rollback da conversao da fila e o teste unitario da fronteira transacional, alem da suite completa do repo.

#### Como validar

Confirmar que a transacao continua presa ao lock de dia da reserva, que uma falha intermediaria nao deixa reserva ou fila em estado parcial e que os payloads e rotas continuam iguais.

#### Docs a atualizar

`Docs/Architecture/BIG-FILES-DECOMPOSITION.md`, `Docs/Architecture/PARITY-MATRIX.md`, `Docs/Plans/Holiwater-Plano-Mestre-Executivo-V2-checklist.md`, `Memory/memory.md`, `Memory/memory.json`.

#### Memoria a atualizar

Registrar o fechamento da Fase 7, a prova de transacao do assign e a permanencia das fachadas de waitlist/assign/front-end fila.

#### Criterio de conclusao

Fase 7 fechada, prova transacional validada, fachadas documentadas e paridade final publicada.

#### Relatorio de Paridade do Inventario

Demonstrar preservacao de waiting, contacted, seated, cancelled, sentar em mesa, atribuir reserva, criacao manual, conversao fila -> mesa/reserva e compatibilidade com Mesas, Reservas e Customers.

#### Ponto de veto do Guardiao

Bloqueia se a prova de transacao falhar, se fila/mesa/reserva ficarem inconsistentes ou se qualquer fachada de compatibilidade for removida sem aprovacao.

### Fase 8.0 - Functional Flow Parity Matrix + proposta objetiva da Fase 8

#### Branch

`planning/functional-flow-parity-before-settings`

#### Objetivo

Formalizar a paridade funcional por fluxo antes da Fase 8, para que a refatoracao de settings preserve os fluxos reais do produto e nao apenas os modulos.

#### O que muda

Cria a matriz funcional por fluxo, registra a proposta objetiva da Fase 8 e bloqueia a execucao de settings ate a aprovacao do Guardiao.

#### Como testar

Revisar a cobertura documental dos 49 fluxos, confirmar os anexos, rotas, tabelas, telas, testes e smoke por fluxo e validar que o pre-gate nao altera produto.

#### Como validar

Confirmar que a Fase 8 continua bloqueada, que nenhum fluxo inventariado foi omitido e que settings nao comecou de forma real no runtime.

#### Docs a atualizar

`Docs/Architecture/FUNCTIONAL-FLOW-PARITY-MATRIX.md`, `Docs/Architecture/PARITY-MATRIX.md`, `Docs/Plans/Holiwater-Plano-Mestre-Executivo-V2.md`, `Docs/Plans/Holiwater-Plano-Mestre-Executivo-V2-checklist.md`, `Memory/memory.md`, `Memory/memory.json`.

#### Memoria a atualizar

Registrar que a Fase 7 foi concluida e mergeada, que a Fase 8 exige uma matriz funcional por fluxo antes de iniciar, e que o pre-gate permanece bloqueado sem aprovacao do Arquiteto/Guardiao.

#### Criterio de conclusao

Matriz publicada, proposta objetiva registrada e Fase 8 ainda bloqueada ate nova aprovacao.

#### Relatorio de Paridade do Inventario

Listar os 49 fluxos obrigatorios, a fase responsavel, o risco de perda silenciosa e o criterio de aceite do Guardiao para cada um.

#### Ponto de veto do Guardiao

Bloqueia se qualquer fluxo inventariado ficar sem mapeamento, se a Fase 8 tentar iniciar antes da matriz, ou se a proposta de settings esconder um risco de secret, canal, webhooks ou runtime.

### Inventario Mestre Final - anexos documentais

O inventario mestre final agora fecha com os anexos rastreaveis abaixo:

- `Docs/Architecture/API-ROUTE-MATRIX.md`
- `Docs/Architecture/RBAC-ACTION-MATRIX.md`
- `Docs/Architecture/DATA-FIELD-INVENTORY.md`
- `Docs/Architecture/STATE-MACHINES.md`
- `Docs/Architecture/ALERTS-CATALOG.md`
- `Docs/Architecture/FLOW-ACCEPTANCE-CRITERIA.md`
- `Docs/Architecture/FILE-TEST-TRACEABILITY.md`
- `Docs/Architecture/PUBLIC-SITE-INVENTORY.md`
- `Docs/Architecture/CLASSIFICATION.md`
- `Docs/Architecture/CLASSIFICATION.md`
- `Docs/Architecture/PRODUCTION-RISK-REGISTER.md`

Esses anexos fecham o pre-gate documental e nao iniciam a Fase 8.

### Fase 8.1 - Settings backend boundary / secret redaction baseline

#### Branch

`refactor/settings-backend-boundary`

#### Objetivo

Criar a fronteira backend de settings e fixar a linha de base de redaction de secrets, sem mudar contrato funcional, rotas, payloads ou comportamento do app.

#### Escopo autorizado

- backend boundary de settings
- redaction baseline
- testes de leitura, gravacao e redaction
- documentacao de arquitetura, plano, checklist e memoria

#### Arquivos autorizados

- `server/routes/settings.ts`
- `server/messaging/settings.ts`
- `shared/settingsSecrets.ts`
- `server/modules/settings/*`
- testes de settings e redaction existentes ou novos
- `Docs/Architecture/*`
- `Docs/Plans/Holiwater-Plano-Mestre-Executivo-V2.md`
- `Docs/Plans/Holiwater-Plano-Mestre-Executivo-V2-checklist.md`
- `Memory/memory.md`
- `Memory/memory.json`

#### Restricoes

- `Configuracoes.tsx` nao pode ser alterada nesta fatia
- nao iniciar Fase 8.2
- nao tocar em banco, migration, deploy ou VPS
- nao corrigir bugs fora do escopo

#### Criterio de conclusao

- `server/modules/settings/` fica como fronteira backend clara
- redaction baseline fica provada por teste
- `server/routes/settings.ts` e `server/messaging/settings.ts` seguem como compatibilidade
- Fase 8 continua bloqueada ate aprovacao explicita do Guardiao

### Fase 8.2 - Settings frontend shell / Configuracoes.tsx decomposition

#### Branch

`refactor/settings-frontend-shell`

#### Objetivo

Extrair o shell frontend de `Configuracoes.tsx` para `client/src/features/settings/` sem mudar comportamento funcional, contrato de API, nomes de chaves, payloads, permissoes ou redaction de secrets.

#### Escopo autorizado

- decomposicao da UI de Configuracoes em componentes/feature modules
- manter `Configuracoes.tsx` como pagina fina/wrapper
- preservar todas as secoes e comportamentos atuais
- reaproveitar a fronteira backend criada na Fase 8.1
- atualizar docs, checklist e memoria

#### Arquivos autorizados

- `client/src/pages/Configuracoes.tsx`
- `client/src/features/settings/*`
- testes de frontend/settings existentes ou novos, se aplicavel
- `Docs/Architecture/PARITY-MATRIX.md`
- `Docs/Architecture/BIG-FILES-DECOMPOSITION.md`
- `Docs/Architecture/FUNCTIONAL-FLOW-PARITY-MATRIX.md` se necessario
- `Docs/Plans/Holiwater-Plano-Mestre-Executivo-V2.md`
- `Docs/Plans/Holiwater-Plano-Mestre-Executivo-V2-checklist.md`
- `Memory/memory.md`
- `Memory/memory.json`

#### Restricoes

- `server/routes/settings.ts` nao pode ser alterado
- `server/modules/settings/*` nao pode ser alterado
- `server/shared/settingsSecrets.ts` nao pode ser alterado
- `server/messaging/settings.ts` nao pode ser alterado
- `server/messaging/service.ts` nao pode ser alterado
- nenhum banco, migration, deploy ou VPS
- Fase 8.3 foi concluida e mergeada

#### Criterio de conclusao

- `Configuracoes.tsx` vira pagina fina
- a shell de settings vive em `client/src/features/settings/`
- todas as secoes e campos continuam acessiveis
- nenhum secret completo aparece na UI por esta fatia
- docs e memoria refletem a extracao
- Fase 8.3+ foi concluida e a Fase 8.4 fechou a paridade final

### Fase 8 - Modularizar configuracoes

#### Branch

`refactor/settings-module-and-ui`

#### Status

Concluida em 2026-05-01 apos a Fase 8.4; a proposta abaixo permanece como historico documental.

#### Proposta objetiva da Fase 8

1. Objetivo: separar settings em modulo de dominio e frontend por features sem alterar comportamento funcional.
2. Arquivos permitidos: `client/src/pages/Configuracoes.tsx`, `client/src/features/settings/*`, `server/routes/settings.ts`, `server/modules/settings/*`, `Memory/memory.*` e docs de arquitetura/planos.
3. Arquivos proibidos: deploy, VPS, banco, migrations e qualquer ajuste de canal, Telegram, WhatsApp, Instagram ou IA fora de settings.
4. Funcoes protegidas: horarios, tempo medio, bloqueios por unidade, branding, logo, cores, restaurante/chef/localizacao, diagnostico de canais, prompts, webhooks e secret redaction.
5. Testes obrigatorios: `npm.cmd run check`, `npm.cmd test`, `npm.cmd run build`, `git diff --check`, `git diff --cached --check` e validacao de `Memory/memory.json`.
6. Prova contra segredo na UI: revisar respostas de `/api/settings/*`, snapshots de Configuracoes e testes de redaction para garantir mascaramento completo.
7. Prova de salvar/ler settings: round-trip de leitura e escrita por chave publica, privada e por canal, com teste de persistencia e leitura refletida na UI.
8. Preservacao: horarios, tempo medio, bloqueios por unidade, branding, logo, cores, restaurante/chef/localizacao, diagnostico de canais, prompts por canal, webhooks, Instagram multi-instance, Telegram e Site Chat.
9. Configuracoes.tsx fina: manter como fachada de pagina com composicao de cards/feature e sem mudar comportamento, rotas ou payloads.
10. Riscos conhecidos: vazamento de secret, regressao de diagnostico, perda de branding, quebra de canal e divergencia entre settings salva e runtime.
11. Aprovacao do Guardiao: somente se a matriz de fluxos estiver publicada, o mascaramento continuar completo, o round-trip de settings estiver provado e nenhuma capacidade inventariada sumir.

#### Arquivos alvo

- `client/src/pages/Configuracoes.tsx` (wrapper)
- `client/src/features/settings/SettingsPage.tsx`
- `server/routes/settings.ts`
- settings no banco

#### Backend destino

- `server/modules/settings/routes.ts`
- `server/modules/settings/service.ts`
- `server/modules/settings/repository.ts`
- `server/modules/settings/schemas.ts`
- `server/modules/settings/publicSettings.ts`
- `server/modules/settings/privateSettings.ts`
- `server/modules/settings/channelSettings.ts`
- `server/modules/settings/secretRedaction.ts`

#### Frontend destino

- `client/src/features/settings/SettingsPage.tsx`
- `client/src/features/settings/OperationSettingsCard.tsx`
- `client/src/features/settings/BrandingSettingsCard.tsx`
- `client/src/features/settings/RestaurantSettingsCard.tsx`
- `client/src/features/settings/ChannelDiagnosticsCard.tsx`
- `client/src/features/settings/WhatsAppSettingsCard.tsx`
- `client/src/features/settings/InstagramSettingsCard.tsx`
- `client/src/features/settings/TelegramSettingsCard.tsx`
- `client/src/features/settings/SiteChatSettingsCard.tsx`

#### Preservar

- horarios
- tempo medio
- bloqueios por unidade
- branding
- logo
- cores
- restaurante/chef/localizacao
- diagnostico de canais
- prompts por canal
- webhooks
- Instagram multi-instancia
- Telegram
- Site chat

#### Regra critica

Nenhum secret completo volta para UI.

#### Criterio de aceite

- settings salva
- secrets mascarados
- diagnostico funciona
- `Configuracoes.tsx` vira fina
- Patch 1 de chaves exatas respeitado

### Fase 9 - Modularizar WhatsApp

#### Branch

`refactor/channel-whatsapp-module`

#### Arquivos alvo

- `client/src/pages/WhatsApp.tsx`
- `server/routes/whatsapp.ts`
- `server/messaging/outbound.ts`
- `server/messaging/meta.ts`
- settings relacionadas

#### Destino backend

- `server/modules/channels/whatsapp/routes.ts`
- `server/modules/channels/whatsapp/service.ts`
- `server/modules/channels/whatsapp/webhook.ts`
- `server/modules/channels/whatsapp/delivery.ts`
- `server/modules/channels/whatsapp/diagnostics.ts`
- `server/modules/channels/whatsapp/schemas.ts`
- `server/modules/channels/whatsapp/prompts.ts`

#### Destino frontend

- `client/src/features/channels/whatsapp/WhatsAppPanel.tsx`
- `client/src/features/channels/whatsapp/WhatsAppStatusCard.tsx`
- `client/src/features/channels/whatsapp/WhatsAppSendTestCard.tsx`
- `client/src/features/channels/whatsapp/WhatsAppDiagnosticsCard.tsx`

#### Fluxos obrigatorios

- status
- send-test
- inbound webhook
- normalizacao inbound
- outbound manual
- retry
- diagnostico
- outbox
- erro provider

#### Comportamento

Meta webhook -> validar -> normalizar -> messaging-core -> conversa -> IA ou humano -> outbox -> delivery -> status

#### Prompts

Devem ficar em modulo proprio ou registry:

- `whatsapp.default`
- `whatsapp.reservation`
- `whatsapp.handoff`
- `whatsapp.menu`
- `whatsapp.hours`
- `whatsapp.events`
- `whatsapp.complaint`

#### Criterio de aceite

- status funciona
- send-test funciona
- retry funciona
- token nao aparece
- `WhatsApp.tsx` reduzido
- testes outbound/meta verdes

#### Fase 9.1 - Backend boundary and diagnostics baseline

- Branch: `refactor/channel-whatsapp-backend-boundary`
- Status: concluida localmente, PR draft aberto
- Escopo: `server/routes/whatsapp.ts`, `server/modules/channels/whatsapp/`, `server/routes/messaging-webhooks.ts`, `server/messaging/outbound.ts`
- Guardrails: sem frontend, sem banco, sem migration, sem deploy e sem VPS
- Prova de paridade: status, send-test, diagnostics, inbound/outbound e redaction permanecem compativeis
- Fase 9.2+ segue bloqueada
#### Fase 9.2 - Frontend shell decomposition

- Branch: `refactor/whatsapp-frontend-shell`
- Status: concluida localmente, PR draft aberto
- Escopo: `client/src/pages/WhatsApp.tsx`, `client/src/features/channels/whatsapp/`
- Guardrails: sem backend, sem banco, sem migration, sem deploy e sem VPS
- Prova de paridade: status, send-test, diagnostics, outbound/retry e redaction visual continuam compatíveis
- Fase 9.3+ segue bloqueada

#### Fase 9.3 - Frontend cards decomposition

- Branch: `refactor/whatsapp-frontend-cards`
- Status: concluida localmente, PR draft aberto
- Escopo: `client/src/pages/WhatsApp.tsx`, `client/src/features/channels/whatsapp/`
- Guardrails: sem backend, sem banco, sem migration, sem deploy e sem VPS
- Prova de paridade: `WhatsAppPage.tsx` continua a composição clara, `WhatsApp.tsx` continua wrapper fino, o layout e os blocos menores preservam status, send-test, diagnostics, outbound/retry e redaction visual

#### Fase 9.4 - Final parity closure

- Branch: `refactor/whatsapp-final-parity-closure`
- Status: concluida localmente, PR draft aberto
- Escopo: validacao final de paridade, documentacao final e fechamento de inventario sem mudar comportamento
- Guardrails: sem backend funcional, sem banco, sem migration, sem deploy e sem VPS
- Prova de paridade: `server/routes/whatsapp.ts` continua fachada compatível, `server/modules/channels/whatsapp/` concentra a fronteira backend, `client/src/pages/WhatsApp.tsx` continua wrapper fino, `WhatsAppPage.tsx` continua composicao clara, os componentes internos continuam separados e `status`, `send-test`, `diagnostics`, `outbound/retry` e `inbound/webhook` permanecem preservados
- Fase 9 fechada; Fase 10 continua bloqueada ate aprovacao explicita do Arquiteto

### Fase 10 - Modularizar Instagram

#### Fase 10.1 - Instagram backend boundary + multi-instance baseline

#### Branch

`refactor/channel-instagram-backend-boundary`

#### Destino

- `server/modules/channels/instagram/`
  - `instances.ts`
  - `index.ts`
  - `README.md`
- `server/messaging/instagramInstances.ts` permanece como fachada de compatibilidade
- `server/routes/messaging-webhooks.ts` segue como a orquestracao do webhook e consome a fronteira do modulo

#### Preservar

- multi-instancia
- SCS legado
- Jundiai
- `instanceKey`
- `houseKey`
- `username`
- `businessAccountId`
- webhook protegido
- normalizacao inbound
- inbox
- `messaging-core`
- outbound se ja suportado
- tokens protegidos

#### Criterio de aceite

- testes `instagramInstances` verdes
- webhook Meta compativel
- config nao expoe token
- Instagram legado preservado apenas como compatibilidade temporaria, nao como instancia oficial final
- Fase 10.2 concluida; Fase 10.3 concluida

#### Fase 10.2 - Instagram webhook boundary + inbound normalization

#### Branch

`refactor/channel-instagram-webhook-boundary`

#### Status

Concluida localmente, aguardando revisao do PR draft

#### Destino

- `server/modules/channels/instagram/`
  - `webhook.ts`
  - `types.ts`
  - `index.ts`
  - `README.md`
- `server/routes/messaging-webhooks.ts` permanece como fachada de compatibilidade e orquestracao
- `server/messaging/instagramInstances.ts` permanece como fachada de compatibilidade

#### Preservar
- Instagram legado como compatibilidade temporaria / fallback historico
- multi-instancia
- `instanceKey`
- `houseKey`
- `username`
- `businessAccountId`
- webhook protegido
- normalizacao inbound
- roteamento para `messaging-core` / inbox
- tokens protegidos
- compatibilidade com settings / canais

#### Criterio de aceite

- webhook continua com o mesmo contrato
- inbound continua roteando para `messaging-core` / inbox
- Instagram SCS e Jundiai continuam oficiais; Instagram legado continua apenas como compatibilidade temporaria / fallback historico
- nenhum token, secret, app secret, page access token ou config sensivel exposto
- Fase 10.3 concluida

#### Fase 10.3 - Instagram diagnostics/settings boundary

#### Branch

`refactor/channel-instagram-diagnostics-settings`

#### Status

Concluida localmente, aguardando revisao do PR draft

#### Destino

- `server/modules/channels/instagram/`
  - `diagnostics.ts`
  - `settings.ts`
  - `index.ts`
  - `README.md`
- `server/routes/messaging.ts` permanece como fachada de compatibilidade para o save de Instagram quando tocado
- `server/routes/settings.ts` permanece como fachada de compatibilidade para settings quando tocado

#### Preservar
- Instagram legado como compatibilidade temporaria / fallback historico
- multi-instancia
- `instanceKey`
- `houseKey`
- `username`
- `businessAccountId`
- compatibilidade com settings
- compatibilidade com canais / messaging
- diagnostico/status se existir
- tokens/config sensiveis protegidos
- nenhum token, secret, app secret, page access token ou config sensivel exposto
- inbound/webhook da Fase 10.2 preservado

#### Criterio de aceite

- settings e diagnostics continuam compativeis
- Instagram SCS e Jundiai continuam oficiais; Instagram legado continua apenas como compatibilidade temporaria / fallback historico
- nenhum token, secret, app secret, page access token ou config sensivel exposto
- Fase 11 continua bloqueada

#### Fase 10.4 - Instagram final parity closure + legacy compatibility note

#### Branch

`refactor/instagram-final-parity-closure`

#### Status

Concluida localmente, aguardando revisao do PR draft

#### O que muda

- apenas docs, checklist e memoria para fechar a Fase 10
- Instagram SCS e Instagram Jundiai passam a ficar documentados como as unicas instancias oficiais finais
- Instagram legado fica apenas como compatibilidade temporaria / fallback historico
- Instagram legado nao deve ser expandido nem receber feature nova
- a remocao definitiva do legado continua condicionada a auditoria de usos/configs/webhooks/instanceKey/houseKey e aprovacao do Arquiteto/Guardiao
- nenhuma migracao de dados ou alteracao funcional e feita nesta fatia

#### Preservar

- Instagram SCS
- Instagram Jundiai
- Instagram legado como compatibilidade temporaria / fallback historico
- `instanceKey`
- `houseKey`
- `username`
- `businessAccountId`
- webhook protegido
- normalizacao inbound
- roteamento para `messaging-core` / inbox
- compatibilidade com settings
- compatibilidade com canais / messaging
- diagnostico/status se existir
- tokens/config sensiveis protegidos
- nenhum token, secret, app secret, page access token ou config sensivel exposto
- frontend nao tocado

#### Criterio de aceite

- Fase 10 fechada
- Instagram SCS e Instagram Jundiai continuam oficiais finais
- Instagram legado continua apenas como compatibilidade temporaria / fallback historico
- Instagram legado nao pode receber feature nova nem aparecer como terceira instancia oficial
- nenhuma remocao definitiva do legado ocorre agora por risco
- Fase 11 continua bloqueada

#### Relatorio de Paridade do Inventario

- confirmar que o modulo de Instagram continua cobrindo a fronteira de instancias, webhook, inbound, diagnostics e settings sem vazar segredo
- confirmar que os contratos de webhook, settings e messaging continuam compativeis
- confirmar que SCS e Jundiai sao as unicas instancias oficiais finais
- confirmar que o legado continua apenas como fallback historico temporario

#### Ponto de veto do Guardiao

- bloqueia se o legado passar a ser tratado como canal oficial final
- bloqueia se alguma configuracao ou webhook antigo for perdido sem auditagem
- bloqueia se a remocao definitiva do legado for tentada sem a aprovacao formal do Arquiteto/Guardiao

### Fase 11.1 - Outbox inventory + boundary proposal

#### Branch

`refactor/outbox-boundary-inventory`

#### Objetivo

Mapear o estado atual do outbox, retry, dedupe, delivery status e side effects de messaging antes de extrair codigo funcional, sem mudar comportamento.

#### O que foi inventariado

- `server/messaging/actionOutbox.ts`
- `server/messaging/publicInboundQueue.ts`
- `server/messaging/outbound.ts`
- `server/messaging/service.ts`
- `server/routes/messaging.ts`
- `server/routes/messaging-webhooks.ts`
- `server/messaging/whatsappDelivery.ts`
- `server/modules/channels/whatsapp/delivery.ts`
- `messaging_action_outbox`
- `messaging_messages`
- `messaging_conversations`

#### Proposta de fatias

- `11.2` enqueue/boundary
- `11.3` processor/retry/dedupe
- `11.4` deliveryStatus/deadLetter
- `11.5` final parity closure

#### Como validar

Confirmar que a base atual preserva queued, processing, sent, failed, dead, dedupeKey, availableAt, attemptCount, lastError e processedAt sem alterar comportamento.

#### Docs a atualizar

`Docs/Architecture/BIG-FILES-DECOMPOSITION.md`, `Docs/Architecture/PARITY-MATRIX.md`, `Docs/Architecture/FUNCTIONAL-FLOW-PARITY-MATRIX.md`, `Memory/memory.md`, `Memory/memory.json`.

#### Memoria a atualizar

Registrar o inventario atual, os campos envolvidos e a proposta de fatias futuras.

#### Criterio de conclusao

Inventario fechado, proposta de fases registrada e nenhum codigo funcional alterado.

#### Relatorio de Paridade do Inventario

Listar arquivos, rotas, tabelas, testes, lacunas e a divisao proposta para 11.2 a 11.5.

#### Ponto de veto do Guardiao

Bloqueia se o inventario implicar mudanca funcional, se a deduplicacao ou retry forem alterados por engano, ou se a Fase 11 funcional for tratada como iniciada.

### Fase 11.1 - Outbox inventory + boundary proposal

#### Branch

`refactor/outbox-boundary-inventory`

#### Objetivo

Mapear o estado atual do outbox, retry, dedupe, delivery status e side effects de messaging antes de extrair codigo funcional, sem mudar comportamento.

#### O que foi inventariado

- `server/messaging/actionOutbox.ts`
- `server/messaging/publicInboundQueue.ts`
- `server/messaging/outbound.ts`
- `server/messaging/service.ts`
- `server/routes/messaging.ts`
- `server/routes/messaging-webhooks.ts`
- `server/messaging/whatsappDelivery.ts`
- `server/modules/channels/whatsapp/delivery.ts`
- `messaging_action_outbox`
- `messaging_messages`
- `messaging_conversations`

#### Proposta de fatias

- `11.2` enqueue/boundary
- `11.3` processor/retry/dedupe
- `11.4` deliveryStatus/deadLetter
- `11.5` final parity closure

#### Como validar

Confirmar que a base atual preserva queued, processing, sent, failed, dead, dedupeKey, availableAt, attemptCount, lastError e processedAt sem alterar comportamento.

#### Docs a atualizar

`Docs/Architecture/BIG-FILES-DECOMPOSITION.md`, `Docs/Architecture/PARITY-MATRIX.md`, `Docs/Architecture/FUNCTIONAL-FLOW-PARITY-MATRIX.md`, `Memory/memory.md`, `Memory/memory.json`.

#### Memoria a atualizar

Registrar o inventario atual, os campos envolvidos e a proposta de fatias futuras.

#### Criterio de conclusao

Inventario fechado, proposta de fases registrada e nenhum codigo funcional alterado.

#### Relatorio de Paridade do Inventario

Listar arquivos, rotas, tabelas, testes, lacunas e a divisao proposta para 11.2 a 11.5.

#### Ponto de veto do Guardiao

Bloqueia se o inventario implicar mudanca funcional, se a deduplicacao ou retry forem alterados por engano, ou se a Fase 11 funcional for tratada como iniciada.

### Fase 11.2 - Outbox enqueue boundary

#### Branch

`refactor/outbox-enqueue-boundary`

#### Objetivo

Extrair a montagem inicial do item de outbox para `server/modules/outbox/`, preservando queued, dedupeKey, payload, availableAt e defaults iniciais sem tocar processor, retry, dedupe ou dead-letter.

#### O que mudou

- `server/modules/outbox/enqueue.ts` agora monta o draft do item de outbox
- `server/modules/outbox/types.ts` define o contrato da fronteira de enqueue
- `server/modules/outbox/index.ts` expõe a nova fronteira
- `server/modules/outbox/README.md` documenta o que fica dentro e fora da fatia
- `server/messaging/actionOutbox.ts` continua como fachada compatível para a API pública

#### O que ficou fora

- processor
- retry controlado
- dedupe processing
- deliveryStatus
- deadLetter

#### Como validar

Confirmar que `enqueueMessagingActionOutbox` continua produzindo o mesmo shape inicial e que os testes existentes de outbox e outbound continuam verdes.

#### Docs a atualizar

`Docs/Architecture/OUTBOX-BOUNDARY-INVENTORY.md`, `Docs/Architecture/BIG-FILES-DECOMPOSITION.md`, `Docs/Architecture/PARITY-MATRIX.md`, `Docs/Architecture/FUNCTIONAL-FLOW-PARITY-MATRIX.md`, `Memory/memory.md`, `Memory/memory.json`.

#### Memoria a atualizar

Registrar a fronteira de enqueue, os campos preservados e o bloqueio das fases 11.3+.

#### Criterio de conclusao

Enqueue separado, shape preservado, processor/retry/dedupe/dead-letter intocados.

#### Relatorio de Paridade do Inventario

Listar status queued, dedupeKey, payload, availableAt, attemptCount, lastError e processedAt preservados sem quebrar compatibilidade.

#### Ponto de veto do Guardiao

Bloqueia se processor/retry/dead-letter forem tocados, se a fila mudar de shape ou se a compatibilidade com `actionOutbox` for perdida.

### Fase 11.3 - Outbox processor / retry / dedupe boundary

#### Branch

`refactor/outbox-processor-retry-dedupe`

#### Objetivo

Separar processor, retry e dedupe do outbox em `server/modules/outbox/`, preservando `queued`, `processing`, `sent`, `failed` e `dead`, preservando `dedupeKey`, `availableAt`, `attemptCount`, `lastError` e `processedAt`, sem alterar schema, migration, delivery adapters ou o comportamento funcional já existente.

#### O que mudou

- `server/modules/outbox/processor.ts` concentra a busca de itens devidos, claim, complete e drain
- `server/modules/outbox/retry.ts` concentra as transições de retry e dead-letter que já faziam parte do fluxo atual
- `server/modules/outbox/dedupe.ts` concentra a lookup por dedupe e a detecção de duplicate insert
- `server/modules/outbox/index.ts` expõe a nova fronteira funcional
- `server/modules/outbox/README.md` documenta enqueue e processor/retry/dedupe como fronteiras separadas
- `server/messaging/actionOutbox.ts` continua como fachada compatível para a API pública
- `server/modules/outbox/processor.test.ts`, `server/modules/outbox/retry.test.ts` e `server/modules/outbox/dedupe.test.ts` cobrem a nova fronteira

#### O que ficou fora

- deliveryStatus como boundary separado
- delivery adapters
- schema
- migration
- frontend
- banco
- deploy
- VPS

#### Como validar

Confirmar que `loadDueOutboxItems`, `claimOutboxItem`, `completeOutboxItem`, `failOutboxItem`, `deadLetterOutboxItem`, `recordOutboxFailure` e `drainOutbox` continuam compatíveis e que os testes novos e existentes de outbox/outbound continuam verdes.

#### Docs a atualizar

`Docs/Architecture/OUTBOX-BOUNDARY-INVENTORY.md`, `Docs/Architecture/BIG-FILES-DECOMPOSITION.md`, `Docs/Architecture/PARITY-MATRIX.md`, `Docs/Architecture/FUNCTIONAL-FLOW-PARITY-MATRIX.md`, `Docs/Plans/Holiwater-Plano-Mestre-Executivo-V2-checklist.md`, `Memory/memory.md`, `Memory/memory.json`.

#### Memoria a atualizar

Registrar a fronteira de processor/retry/dedupe, os estados preservados, a compatibilidade com `actionOutbox` e o bloqueio das fases 11.4+ e 12.

#### Criterio de conclusao

Processor, retry e dedupe separados, comportamento preservado, dead-letter sem boundary adicional e sem regressao funcional.

#### Relatorio de Paridade do Inventario

Listar `queued`, `processing`, `sent`, `failed`, `dead`, `dedupeKey`, `availableAt`, `attemptCount`, `lastError` e `processedAt` preservados sem quebrar compatibilidade.

#### Ponto de veto do Guardiao

Bloqueia se o processor/retry/dedupe alterar shape, se `actionOutbox` perder compatibilidade, se schema/migration forem tocados ou se deliveryStatus virar uma mudanca funcional prematura.

### Fase 11.4 - Delivery status / dead-letter decision

#### Branch

`refactor/outbox-deliverystatus-decision`

#### Objetivo

Registrar documentalmente se `deliveryStatus` precisa de boundary propria antes de qualquer nova extracao funcional, mantendo `deadLetter` coberto por `server/modules/outbox/retry.ts` e sem tocar `actionOutbox.ts`, `outbound.ts`, schema, migration, frontend, deploy ou VPS.

#### Decisao

- `deadLetter` permanece dentro de `server/modules/outbox/retry.ts`
- `deliveryStatus` nao aparece hoje como fronteira real do outbox
- `server/messaging/actionOutbox.ts` continua como fachada compativel
- `server/messaging/outbound.ts` continua como consumidor/fluxo de delivery provider sem alteracao funcional
- `queued`, `processing`, `sent`, `failed` e `dead` seguem intactos
- `dedupeKey`, `availableAt`, `attemptCount`, `lastError` e `processedAt` seguem preservados
- Fase 12 nao foi iniciada

#### O que muda

- apenas documentacao, checklist e memoria

#### O que fica fora

- `deliveryStatus.ts`
- `deadLetter.ts`
- qualquer codigo funcional novo
- schema
- migration
- frontend
- deploy
- VPS

#### Como validar

- `npm.cmd run check`
- `npm.cmd test`
- `npm.cmd run build`
- `git diff --check`
- `git diff --cached --check`
- `node -e "JSON.parse(require('fs').readFileSync('Memory/memory.json','utf8')); console.log('memory.json ok')"`
- `gh pr checks <PR> --watch`

### Fase 12.1 - IA publica / concierge - inventario e governanca

#### Branch

`codex/ai-concierge-inventory-governance`

#### Destino

- `Docs/Architecture/AI-CONCIERGE-BOUNDARY-INVENTORY.md`
- `Docs/Architecture/BIG-FILES-DECOMPOSITION.md`
- `Docs/Architecture/PARITY-MATRIX.md`
- `Docs/Architecture/FUNCTIONAL-FLOW-PARITY-MATRIX.md`
- `Docs/Plans/Holiwater-Plano-Mestre-Executivo-V2.md`
- `Docs/Plans/Holiwater-Plano-Mestre-Executivo-V2-checklist.md`
- `Memory/memory.md`
- `Memory/memory.json`

#### Preservar

- intents
- fallback deterministico
- OpenAI opcional
- reserva conversacional
- draft
- confirmacao antes de criar
- handoff humano
- nao chutar informacao
- perguntar gerente via Telegram
- PT/EN
- setores
- prompts, settings e credenciais fora de UI, docs, logs e payloads

#### Regra

IA so sugere, compoe e classifica; acoes criticas exigem confirmacao humana, politica aprovada ou handoff.

#### O que muda

- apenas documentacao, checklist e memoria

#### O que fica fora

- `server/modules/ai/`
- qualquer extracao funcional
- frontend, schema, migration, deploy e VPS

#### Criterio de aceite

- a superficie atual de IA ficou mapeada e documentada
- `server/messaging/service.ts` e helpers atuais continuam como facades compativeis
- fallback deterministico continua funcionando sem `OPENAI_API_KEY`
- handoff humano e Telegram approvals continuam como guardrails
- nenhuma acao critica pode ser executada automaticamente pela IA
- prompts/settings/credenciais seguem protegidos e fora de UI, logs e payloads
- Fase 12.2 concluida como primeira boundary funcional minima

### Fase 12.2 - IA publica / concierge - core boundary / governance helpers

#### Branch

`refactor/ai-concierge-core-boundary`

#### Destino

- `server/modules/ai/README.md`
- `server/modules/ai/concierge/`
- `server/modules/ai/prompts/`
- `server/messaging/replyGeneration.ts`
- `Docs/Architecture/AI-CONCIERGE-BOUNDARY-INVENTORY.md`
- `Docs/Architecture/BIG-FILES-DECOMPOSITION.md`
- `Docs/Architecture/PARITY-MATRIX.md`
- `Docs/Architecture/FUNCTIONAL-FLOW-PARITY-MATRIX.md`
- `Docs/Plans/Holiwater-Plano-Mestre-Executivo-V2.md`
- `Docs/Plans/Holiwater-Plano-Mestre-Executivo-V2-checklist.md`
- `Memory/memory.md`
- `Memory/memory.json`

#### Preservar

- intents
- fallback deterministico
- OpenAI opcional
- reserva conversacional
- draft
- confirmacao antes de criar
- handoff humano
- nao chutar informacao
- perguntar gerente via Telegram
- PT/EN
- setores
- prompts, settings e credenciais fora de UI, docs, logs e payloads
- `server/messaging/service.ts` e helpers atuais como facades compativeis
- `server/messaging/replyGeneration.ts`, `assistantKnowledge.ts`, `publicResponseTools.ts` e `publicReplyRouting.ts` compativeis

#### Regra

IA so sugere, compoe e classifica; acoes criticas exigem confirmacao explicita, politica aprovada ou handoff humano.

#### O que muda

- primeira boundary funcional minima
- tipos e helpers puros de governanca
- fallback deterministico wiring
- testes focados da boundary

#### O que fica fora

- frontend, schema, migration, deploy e VPS
- prompts reais ou settings sensiveis
- qualquer acao critica automatica
- backlog futuro limitado a server/modules/ai/safety/, server/modules/ai/audit/ e server/modules/ai/reply-composer/

#### Criterio de aceite

- boundary criada e testada
- nenhum comportamento publico muda
- fallback deterministico continua preservado
- nenhum prompt ou secret e exposto
- `server/messaging/service.ts` e helpers continuam como facades
- Fase 12.5 concluida como fechamento final da Fase 12

### Fase 12.3 - IA publica / concierge - prompts boundary

#### Branch

`refactor/ai-prompts-boundary`

#### Destino

- `server/modules/ai/prompts/`
- `server/modules/ai/README.md`
- `server/messaging/replyGeneration.ts`
- `Docs/Architecture/AI-CONCIERGE-BOUNDARY-INVENTORY.md`
- `Docs/Architecture/BIG-FILES-DECOMPOSITION.md`
- `Docs/Architecture/PARITY-MATRIX.md`
- `Docs/Architecture/FUNCTIONAL-FLOW-PARITY-MATRIX.md`
- `Docs/Plans/Holiwater-Plano-Mestre-Executivo-V2.md`
- `Docs/Plans/Holiwater-Plano-Mestre-Executivo-V2-checklist.md`
- `Memory/memory.md`
- `Memory/memory.json`

#### Preservar

- idioma, tom, URLs, links, horarios e endereco
- greeting, house knowledge, coupon policy e intent instructions
- bridgeContext, recentConversationSummary e shortConfirmationReply
- fallback deterministico sem `OPENAI_API_KEY`
- `server/messaging/replyGeneration.ts` como fachada compativel
- `server/messaging/assistantKnowledge.ts`, `server/messaging/publicResponseTools.ts` e `server/messaging/publicReplyRouting.ts` compativeis

#### Regra

IA continua limitada a sugerir, compor e classificar; acoes criticas seguem exigindo confirmacao explicita, politica aprovada ou handoff humano.

#### O que muda

- boundary pura de composicao de prompts
- helpers estaticos para montar o prompt publico
- testes focados da boundary

#### O que fica fora

- frontend, schema, migration, banco, deploy e VPS
- settings reais, prompts reais sensiveis, tokens e credenciais
- qualquer mudanca semantica no prompt
- qualquer acao critica automatica
- backlog futuro limitado a server/modules/ai/safety/, server/modules/ai/audit/ e server/modules/ai/reply-composer/

#### Criterio de aceite

- boundary criada e testada
- comportamento publico nao muda
- prompt semanticamente preservado
- fallback deterministico continua preservado
- nenhum prompt ou secret e exposto
- `server/messaging/replyGeneration.ts` e helpers continuam como facades
- Fase 12.5 concluida como fechamento final da Fase 12

#### Relatorio de Paridade do Inventario

Listar `server/modules/ai/prompts/`, `server/modules/ai/tool-policy/`, `server/messaging/replyGeneration.ts`, `server/modules/ai/concierge/`, `server/messaging/assistantKnowledge.ts`, `server/messaging/publicResponseTools.ts`, `server/messaging/publicReplyRouting.ts`, handoff humano, Telegram approvals, fallback deterministico e protecao de prompts/settings/credenciais.

#### Ponto de veto do Guardiao

Bloqueia se qualquer comportamento publico mudar, se o prompt sofrer alteracao semantica, se secrets/prompt settings aparecerem, se a tool-policy executar algo real, ou se uma nova fatia de IA for adiantada sem novo Guardiao gate.

### Fase 12.4 - IA publica / concierge - tool-policy boundary

#### Branch

`refactor/ai-tool-policy-boundary`

#### Destino

- `server/modules/ai/tool-policy/`
- `server/modules/ai/README.md`
- `Docs/Architecture/AI-CONCIERGE-BOUNDARY-INVENTORY.md`
- `Docs/Architecture/BIG-FILES-DECOMPOSITION.md`
- `Docs/Architecture/PARITY-MATRIX.md`
- `Docs/Architecture/FUNCTIONAL-FLOW-PARITY-MATRIX.md`
- `Docs/Plans/Holiwater-Plano-Mestre-Executivo-V2.md`
- `Docs/Plans/Holiwater-Plano-Mestre-Executivo-V2-checklist.md`
- `Memory/memory.md`
- `Memory/memory.json`

#### Preservar

- IA continua limitada a sugerir, compor e classificar
- acoes criticas exigem confirmacao explicita, politica aprovada ou handoff humano
- fallback deterministico sem `OPENAI_API_KEY`
- `server/modules/ai/concierge/` continua compativel
- `server/modules/ai/prompts/` continua compativel
- `server/messaging/service.ts` e helpers continuam como facades compativeis
- nenhuma ferramenta real, write ou integracao critica e executada

#### Regra

A tool-policy apenas classifica a acao/ferramenta proposta e decide se ela e sugestao, confirmacao, handoff, aprovacao ou bloqueio. Ela nao executa ferramentas nem faz writes.

#### O que muda

- boundary pura de classificacao de acoes e ferramentas
- helpers estaticos para sugerir, confirmar, pedir handoff, aprovar ou bloquear
- testes focados da nova policy

#### O que fica fora

- frontend, schema, migration, banco, deploy e VPS
- settings reais, prompts reais sensiveis, tokens e credenciais
- qualquer execucao real de ferramenta ou write
- backlog futuro limitado a server/modules/ai/safety/, server/modules/ai/audit/ e server/modules/ai/reply-composer/

#### Criterio de aceite

- boundary criada e testada
- comportamento publico nao muda
- fallback deterministico continua preservado
- nenhuma acao critica e executada
- nenhum prompt ou secret e exposto
- `server/modules/ai/concierge/` e `server/modules/ai/prompts/` continuam compativeis
- Fase 12.5 concluida como fechamento final da Fase 12

#### Relatorio de Paridade do Inventario

Listar `server/modules/ai/tool-policy/`, `server/modules/ai/concierge/`, `server/modules/ai/prompts/`, `server/messaging/service.ts`, `server/messaging/replyGeneration.ts`, `server/messaging/assistantKnowledge.ts`, `server/messaging/publicResponseTools.ts`, `server/messaging/publicReplyRouting.ts`, handoff humano, Telegram approvals, fallback deterministico e protecao de prompts/settings/credenciais.

#### Ponto de veto do Guardiao

Bloqueia se qualquer comportamento publico mudar, se uma ferramenta real for executada, se writes aparecerem, se secrets/prompt settings aparecerem, ou se uma nova fatia de IA for adiantada sem novo Guardiao gate.

### Fase 13.1 - Support agent inventory + governance boundary

#### Status

docs-only / inventory decision

#### Objetivo

Mapear e registrar a fronteira do suporte interno governado antes de qualquer extração funcional.

#### Branch

`refactor/support-agent-governance`

#### Destino

- `server/modules/support/`
  - `tools.ts`
  - `scan.ts`
  - `chat.ts`
  - `history.ts`
  - `audit.ts`
  - `approvals.ts`
  - `policies.ts`

#### Preservar

- tools
- history
- scan
- chat
- db_scan
- run_checklist
- fix_inconsistencies
- support_audit
- support_messages

#### Regra

- `db_scan` = leitura
- `run_checklist` = seguro
- `fix_inconsistencies` = aprovacao obrigatoria

#### Criterio de aceite

- suporte lista ferramentas
- scan funciona
- historico persiste
- acao perigosa nao roda livre
- testes de support verdes
- `db_scan` continua leitura
- `run_checklist` continua seguro
- `fix_inconsistencies` continua exigindo aprovacao obrigatoria
- historico e auditoria permanecem obrigatorios
- Fase 13.2 iniciada em `refactor/support-tools-history-scan-boundary`

### Fase 13.2 - Support tools/history/scan boundary

#### Status

boundary created

#### Objetivo

Criar a primeira boundary funcional de suporte em `server/modules/support/`, extraindo apenas ferramentas seguras/read-only, listagem de ferramentas, historico e scan read-only, mantendo `server/routes/support.ts` como fachada compatível e deixando chat/audit e `fix_inconsistencies` para as proximas fatias.

#### Branch

`refactor/support-tools-history-scan-boundary`

#### O que foi criado

- `server/modules/support/`
- `README.md`
- `index.ts`
- `types.ts`
- `tools.ts`
- `history.ts`
- `scan.ts`
- `tools.test.ts`
- `history.test.ts`
- `scan.test.ts`

#### Preservar

- `GET /api/support/tools`
- `GET /api/support/history`
- `POST /api/support/scan`
- `db_scan`
- `run_checklist`
- `support_audit`
- `support_messages`

#### Regra

- `db_scan` = leitura
- `run_checklist` = seguro
- `fix_inconsistencies` = aprovacao obrigatoria
- `fix_inconsistencies` nao entra nesta fatia

#### Criterio de aceite

- boundary tools/history/scan criada
- route facade compativel
- `db_scan` continua leitura
- `run_checklist` continua seguro
- redaction continua funcionando
- audit/historico continuam obrigatorios
### Fase 13.3 - Support chat/audit boundary

#### Status

boundary created

#### Branch

`refactor/support-chat-audit-boundary`

#### Objetivo

Extrair chat de suporte, redaction e audit logging para `server/modules/support/` sem alterar comportamento, fallback offline ou contratos.

#### O que muda

Move o fluxo de chat de suporte, a persistencia em `support_messages` e a auditoria em `support_audit` para a nova boundary, mantendo `server/routes/support.ts` como fachada compativel.

#### Criterio de aceite

- `POST /api/support/chat` preservado
  - `support_messages` preservado
  - `support_audit` preservado
  - fallback offline preservado
  - redaction preservada
  - `fix_inconsistencies` nao entrou nesta fatia
  - Fase 13.4 concluida em `refactor/support-approvals-fix-boundary`

### Fase 13.4 - Support approvals / fix_inconsistencies boundary

#### Status

completed

#### Branch

`refactor/support-approvals-fix-boundary`

#### Objetivo

Extrair a governanca de approval e o fluxo existente de `fix_inconsistencies` para `server/modules/support/`, mantendo o contrato atual de `POST /api/support/tool`, a exigencia de aprovacao obrigatoria, a auditoria, a redaction e o reparo existente limitado ao sync de channels.

#### O que muda

Move a regra de approval e o reparo existente para a boundary de suporte, mantendo `server/routes/support.ts` como fachada compativel, `db_scan` read-only, `run_checklist` safe e `fix_inconsistencies` approval-mandatory sem ampliar o tipo de reparo.

#### Criterio de aceite

- `POST /api/support/tool` preservado
- `db_scan` continua read-only
- `run_checklist` continua safe
- `fix_inconsistencies` continua approval mandatory
- `fix_inconsistencies` sem confirmacao continua retornando `409 approval_required`
- `fix_inconsistencies` com confirmacao continua executando somente o sync de channels existente
- auditoria de bloqueio e execucao preservada
- redaction preservada em args, result e decision
- nenhum write novo foi criado
- nenhum segredo, token ou credencial foi exposto
- Fase 13.5 concluida como fechamento final em `codex/support-final-parity-closure`

### Fase 13.5 - Support final parity closure

#### Branch

`codex/support-final-parity-closure`

#### Status

docs-only / final parity closure

#### Objetivo

Fechar formalmente a Fase 13, registrando paridade, escopo concluido, riscos restantes e criterios de seguranca do suporte interno governado sem alterar codigo funcional.

#### O que muda

Apenas documentacao, checklist e memoria. Nenhum codigo funcional, rota, payload, write ou ferramenta nova foi alterado nesta fatia.

#### Como testar

- `npm.cmd run check`
- `npm.cmd test`
- `npm.cmd run build`
- `git diff --check`
- `git diff --cached --check`
- `node -e "JSON.parse(require('fs').readFileSync('Memory/memory.json','utf8')); console.log('memory.json ok')"`
- `gh pr checks <PR> --watch`

#### Como validar

Confirmar que `server/modules/support/` cobre `tools`, `history`, `scan`, `chat`, `audit`, `approvals` e `fixes`; que `server/routes/support.ts` segue como fachada compatível; que `GET /api/support/tools`, `GET /api/support/history`, `POST /api/support/scan`, `POST /api/support/chat` e `POST /api/support/tool` foram preservados; que `db_scan` continua read-only; que `run_checklist` continua safe; que `fix_inconsistencies` continua approval mandatory e continua limitado ao sync de channels existente; que `support_audit` e `support_messages` seguem obrigatórios; e que nenhuma próxima fase foi iniciada.

#### Docs a atualizar

`Docs/Architecture/SUPPORT-AGENT-BOUNDARY-INVENTORY.md`, `Docs/Architecture/BIG-FILES-DECOMPOSITION.md`, `Docs/Architecture/PARITY-MATRIX.md`, `Docs/Architecture/FUNCTIONAL-FLOW-PARITY-MATRIX.md`, `Memory/memory.md`, `Memory/memory.json`

#### Memoria a atualizar

Registrar o fechamento formal da Fase 13, as boundaries de suporte e o backlog futuro apenas como risco, sem iniciar nova fase.

#### Criterio de conclusao

Fase 13 formalmente fechada, 13.1, 13.2, 13.3, 13.4 e 13.5 registradas como concluidas e nenhuma nova fase iniciada.

#### Relatorio de Paridade do Inventario

Listar `server/modules/support/`, `server/routes/support.ts`, `GET /api/support/tools`, `GET /api/support/history`, `POST /api/support/scan`, `POST /api/support/chat`, `POST /api/support/tool`, `db_scan`, `run_checklist`, `fix_inconsistencies`, `support_audit`, `support_messages`, auditoria, redaction e a exclusao de qualquer novo write.

#### Ponto de veto do Guardiao

Bloqueia se algum comportamento publico mudar, se `fix_inconsistencies` deixar de ser approval mandatory, se `db_scan` deixar de ser leitura, se auditoria/redaction perderem cobertura, ou se qualquer proxima fase for iniciada.

### Fase 14.2 - Database baseline proof / integrity verification

#### Branch
`hardening/database-baseline-proof`

#### Objetivo
Provar documentalmente que o inventario da Fase 14.1 corresponde aos arquivos versionados de schema e migrations e criar a primeira matriz formal de smoke/regressao do programa sem alterar estrutura, sem rodar migration, sem acessar banco real e sem executar deploy.

#### O que muda
Nada de funcional muda nesta fatia; apenas a prova documental do baseline, da ordem do journal, das relacoes FK-backed versus application-governed, das lacunas ainda sem correcao e da classificacao de smoke/regressao por superficie.

#### Como testar
Rodar `npm.cmd run check`, `npm.cmd test`, `npm.cmd run build` e `npm.cmd exec vitest run server/db/migrate.test.ts server/db/migrationJournal.test.ts` para manter o repo saudavel enquanto a prova documental e a matriz de smoke/regressao sao atualizadas.

#### Como validar
Confirmar que `server/db/schema.ts`, `server/db/migrate.ts`, `drizzle/*.sql` e `drizzle/meta/_journal.json` batem com o inventario, que a matriz de smoke/regressao cobre login, settings, mesas, reservas, fila, assign, WhatsApp, Instagram, Telegram/webhooks, IA publica, outbox, suporte, banco/integridade, site publico, app interno e deploy/VPS, que nenhuma migration foi criada ou rodada, que nenhum banco real foi tocado e que os dados reais nao foram acessados nem expostos.

#### Docs a atualizar
`Docs/Operations/DATABASE-BASELINE-PROOF.md`, `Docs/Operations/PROGRAM-REGRESSION-SMOKE-MATRIX.md`, `Docs/Architecture/DATABASE-INTEGRITY-INVENTORY.md`, `Docs/Architecture/DATA-FIELD-INVENTORY.md`, `Docs/Architecture/PARITY-MATRIX.md`, `Docs/Architecture/FUNCTIONAL-FLOW-PARITY-MATRIX.md`, `Docs/Architecture/BIG-FILES-DECOMPOSITION.md`, `Docs/Plans/Holiwater-Plano-Mestre-Executivo-V2-checklist.md`, `Memory/memory.md`, `Memory/memory.json`.

#### Memoria a atualizar
Registrar a Fase 14.2 como evidence verification docs-only, incluindo a prova do baseline, a matriz de smoke/regressao e os criterios para o migration design gate da Fase 14.3.

#### Relatorio de Paridade do Inventario
Provar a correspondencia entre o baseline documentado e os arquivos versionados, separar relacoes FK-backed de relations application-governed, registrar as lacunas sem correcao e classificar o programa por cobertura automatizada, smoke manual, validacao pos-deploy e bloqueio.

#### Ponto de veto do Guardiao
Bloqueia se schema ou migrations forem alterados nesta fatia, se o banco real for tocado, se dados reais forem expostos, se a prova nao corresponder aos arquivos versionados, se a matriz de smoke/regressao nao classificar os fluxos pedidos, se deploy for iniciado, ou se uma migration real for criada sem o plano de escopo aprovado.

### Fase 14.3 - Database migration scope / rollback-backfill plan

#### Branch

`hardening/database-migration-scope-plan`

#### Objetivo

Documentar a primeira migration candidata da Fase 14, com rollback, backfill, validacoes e riscos, sem criar migration, sem alterar schema e sem tocar banco real.

#### O que muda

Nada de funcional muda nesta fatia; apenas o plano documental da migration candidata, com `table_groups.anchorTableId` como primeira opcao recomendada e os criterios de aprovacao para a futura migration.

#### Como testar

Rodar `npm.cmd run check`, `npm.cmd test`, `npm.cmd run build` e `npm.cmd exec vitest run server/db/migrate.test.ts server/db/migrationJournal.test.ts` para manter o baseline e a matriz de smoke consistentes enquanto o plano documental e atualizado.

#### Como validar

Confirmar que `table_groups.anchorTableId` eh a primeira migration candidata recomendada, que o delta de schema esta descrito sem implementacao, que o impacto em `table_groups`, `tables`, merge/split/vacate, floor map, reservas e smoke de Mesas esta documentado, que o backfill e rollback estao definidos, e que nenhuma migration foi criada ou rodada, nenhum banco real foi tocado, nenhum seed real foi criado e nenhuma lacuna foi corrigida.

#### Docs a atualizar

`Docs/Operations/DATABASE-MIGRATION-SCOPE-PLAN.md`, `Docs/Operations/DATABASE-BASELINE-PROOF.md`, `Docs/Operations/PROGRAM-REGRESSION-SMOKE-MATRIX.md`, `Docs/Architecture/DATABASE-INTEGRITY-INVENTORY.md`, `Docs/Architecture/DATA-FIELD-INVENTORY.md`, `Docs/Architecture/PARITY-MATRIX.md`, `Docs/Architecture/FUNCTIONAL-FLOW-PARITY-MATRIX.md`, `Docs/Architecture/BIG-FILES-DECOMPOSITION.md`, `Docs/Plans/Holiwater-Plano-Mestre-Executivo-V2-checklist.md`, `Memory/memory.md`, `Memory/memory.json`.

#### Memoria a atualizar

Registrar a Fase 14.3 como docs-only migration design gate, incluindo `table_groups.anchorTableId` como primeira migration candidata, o delta de schema pretendido, rollback, backfill e criterios de validacao pre e pos migration.

#### Relatorio de Paridade do Inventario

Documentar a primeira migration candidata, o delta de schema sem implementacao, o risco de dados orfaos, o rollback esperado, o backfill necessario, as validacoes antes/depois e o smoke manual que ainda sera exigido para Mesas.

#### Ponto de veto do Guardiao

Bloqueia se schema ou migrations forem alterados nesta fatia, se o banco real for tocado, se dados reais forem expostos, se a migration scope plan nao documentar rollback/backfill e validacoes, ou se uma migracao real for criada sem a prova read-only do orphan-anchor audit.

### Fase 14.4 - Pre-migration read-only audit / orphan-anchor proof

#### Branch

`hardening/database-orphan-anchor-audit`

#### Objetivo

Criar uma auditoria read-only e testavel para provar se `table_groups.anchorTableId` possui anchors orfaos contra `tables.id`, sem criar migration, sem alterar schema, sem tocar banco real e sem corrigir dados.

#### O que muda

Adiciona o helper puro `server/modules/database-integrity/orphanAnchorAudit.ts`, o `index.ts`, o README de boundary e seus testes, mantendo o fluxo todo read-only. O helper recebe rows fake ou controladas, retorna `ok` quando nao ha orfaos e `blocked` quando ha orfaos, e expõe apenas contagens seguras e a lista segura de anchors orfaos.

#### Como testar

Rodar `npm.cmd run check`, `npm.cmd test`, `npm.cmd run build`, `npm.cmd exec vitest run server/modules/database-integrity/orphanAnchorAudit.test.ts server/db/migrate.test.ts server/db/migrationJournal.test.ts`, `git diff --check`, `git diff --cached --check`, a validacao de `Memory/memory.json` e `gh pr checks <PR> --watch`.

#### Como validar

Confirmar que a auditoria e read-only, que funciona com dados fake, que nenhum banco real foi tocado, que nenhum write foi criado, que `ok` aparece quando nao ha orfaos, que `blocked` aparece quando ha orfaos e que a migracao real continua bloqueada ate a auditoria ser aceita e a autorizacao seguinte ser concedida pelo Guardiao.

#### Docs a atualizar

`Docs/Operations/DATABASE-BASELINE-PROOF.md`, `Docs/Operations/DATABASE-MIGRATION-SCOPE-PLAN.md`, `Docs/Architecture/DATABASE-INTEGRITY-INVENTORY.md`, `Docs/Architecture/DATA-FIELD-INVENTORY.md`, `Docs/Architecture/PARITY-MATRIX.md`, `Docs/Architecture/FUNCTIONAL-FLOW-PARITY-MATRIX.md`, `Docs/Architecture/BIG-FILES-DECOMPOSITION.md`, `Docs/Plans/Holiwater-Plano-Mestre-Executivo-V2-checklist.md`, `Memory/memory.md`, `Memory/memory.json`

#### Memoria a atualizar

Registrar a auditoria read-only, a prova de anchors orfaos, a classificacao ok/blocked, o destino `server/modules/database-integrity/` e o fato de que a migracao real continua bloqueada ate novo gate do Guardiao.

#### Relatorio de Paridade do Inventario

Provar que a auditoria nao escreve, nao corrige dados e nao toca banco real; listar os totais de grupos, anchors validos e anchors orfaos; mostrar a lista segura de anchors orfaos; registrar os casos de nenhum grupo, todos anchors validos, anchors orfaos e duplicidades de edge case; e deixar claro que a prova e read-only e nao substitui a migracao aprovada.

#### Ponto de veto do Guardiao

Bloqueia se a auditoria deixar de ser read-only, se qualquer write ou conexao real for introduzida, se os testes nao cobrirem os casos fake e edge case, se a documentacao sugerir que a migracao real foi liberada, ou se a Fase 14.5 for iniciada sem novo gate.

### Fase 14.5 - Database read-only audit runner / operational gate

#### Branch

`hardening/database-readonly-audit-runner`

#### Objetivo

Criar um caminho operacional seguro para uma futura execucao read-only da auditoria de `table_groups.anchorTableId`, sem executar contra banco real agora, sem migration, sem schema change e sem correcao de dados.

#### O que muda

Adiciona o runner puro `server/modules/database-integrity/orphanAnchorAuditRunner.ts` e seu teste, junto com o runbook operacional `Docs/Operations/DATABASE-READONLY-AUDIT-RUNBOOK.md`. O runner coleta somente `table_groups.id`, `table_groups.anchorTableId` e `tables.id`, delega para o helper puro e retorna `ok` ou `blocked` sem criar rota, write, backfill ou startup hook.

#### Como testar

Rodar `npm.cmd run check`, `npm.cmd test`, `npm.cmd run build`, `npm.cmd exec vitest run server/modules/database-integrity/orphanAnchorAudit.test.ts server/modules/database-integrity/orphanAnchorAuditRunner.test.ts server/db/migrate.test.ts server/db/migrationJournal.test.ts`, `git diff --check`, `git diff --cached --check`, a validacao de `Memory/memory.json` e `gh pr checks <PR> --watch`.

#### Como validar

Confirmar que o runner e read-only, que ele coleta apenas os campos minimos, que ele chama o helper puro, que nenhum write foi executado, que nao existe rota publica nova, que nenhum banco real foi tocado, que `ok` nao autoriza migracao automaticamente e que `blocked` continua impedindo a migracao ate um novo gate separado do Guardiao.

#### Docs a atualizar

`Docs/Operations/DATABASE-READONLY-AUDIT-RUNBOOK.md`, `Docs/Operations/DATABASE-MIGRATION-SCOPE-PLAN.md`, `Docs/Operations/DATABASE-BASELINE-PROOF.md`, `Docs/Operations/PROGRAM-REGRESSION-SMOKE-MATRIX.md`, `Docs/Architecture/DATABASE-INTEGRITY-INVENTORY.md`, `Docs/Architecture/DATA-FIELD-INVENTORY.md`, `Docs/Architecture/PARITY-MATRIX.md`, `Docs/Architecture/FUNCTIONAL-FLOW-PARITY-MATRIX.md`, `Docs/Architecture/BIG-FILES-DECOMPOSITION.md`, `Docs/Plans/Holiwater-Plano-Mestre-Executivo-V2-checklist.md`, `Memory/memory.md`, `Memory/memory.json`

#### Memoria a atualizar

Registrar o runner read-only, o runbook operacional, o fato de que ele nao roda sozinho e o fato de que `ok` nao autoriza migracao automaticamente.

#### Relatorio de Paridade do Inventario

Provar que o runner nao escreve, nao corrige dados, nao toca banco real e nao cria rota publica; listar os campos minimos coletados; mostrar que o runner chama o helper puro; registrar que `blocked` continua bloqueando migracao e que `ok` nao substitui um gate separado do Guardiao.

#### Ponto de veto do Guardiao

Bloqueia se o runner deixar de ser read-only, se qualquer write ou conexao real for introduzida, se a documentacao sugerir que `ok` libera migracao automaticamente, se os testes nao cobrirem os casos de coleta minima e de retorno ok/blocked, ou se a Fase 14.6 for iniciada sem novo gate.

### Fase 14.6 - Read-only audit execution gate package

#### Branch

`hardening/database-readonly-audit-gate-package`

#### Objetivo

Criar o pacote documental de autorizacao e evidencia para uma futura execucao read-only da auditoria `table_groups.anchorTableId`, sem executar a auditoria real, sem conectar no banco, sem tocar VPS, sem migration e sem correcao de dados.

#### O que muda

Adiciona `Docs/Operations/DATABASE-READONLY-AUDIT-AUTHORIZATION.md`, que define quem autoriza, pre-condicoes, comandos futuros, registro de evidencia, interpretacao de `ok` e `blocked`, resposta a anchors orfaos e criterios minimos para liberar uma futura migration. O pacote reforca que `ok` nao autoriza migration automaticamente e que `blocked` mantem qualquer migration bloqueada ate um plano separado de data hygiene.

#### Como testar

Rodar `npm.cmd run check`, `npm.cmd test`, `npm.cmd run build`, `npm.cmd exec vitest run server/modules/database-integrity/orphanAnchorAudit.test.ts server/modules/database-integrity/orphanAnchorAuditRunner.test.ts server/db/migrate.test.ts server/db/migrationJournal.test.ts`, `git diff --check`, `git diff --cached --check`, a validacao de `Memory/memory.json` e `gh pr checks <PR> --watch`.

#### Como validar

Confirmar que o pacote e docs-only, que nenhum código funcional foi tocado, que nenhum schema foi alterado, que nenhuma migration foi criada ou rodada, que nenhum banco real foi tocado, que a auditoria real nao foi executada, que nenhum dado foi corrigido, que nenhuma rota publica foi criada, que nao houve deploy nem VPS, e que a Fase 14.7 nao foi iniciada.

#### Docs a atualizar

`Docs/Operations/DATABASE-READONLY-AUDIT-AUTHORIZATION.md`, `Docs/Operations/DATABASE-READONLY-AUDIT-RUNBOOK.md`, `Docs/Operations/DATABASE-MIGRATION-SCOPE-PLAN.md`, `Docs/Operations/DATABASE-BASELINE-PROOF.md`, `Docs/Operations/PROGRAM-REGRESSION-SMOKE-MATRIX.md`, `Docs/Architecture/DATABASE-INTEGRITY-INVENTORY.md`, `Docs/Architecture/DATA-FIELD-INVENTORY.md`, `Docs/Architecture/PARITY-MATRIX.md`, `Docs/Architecture/FUNCTIONAL-FLOW-PARITY-MATRIX.md`, `Docs/Architecture/BIG-FILES-DECOMPOSITION.md`, `Docs/Plans/Holiwater-Plano-Mestre-Executivo-V2-checklist.md`, `Memory/memory.md`, `Memory/memory.json`

#### Memoria a atualizar

Registrar o pacote de autorizacao, as pre-condicoes operacionais, a interpretacao de `ok` e `blocked` e o fato de que essa fatia nao executa nada.

#### Relatorio de Paridade do Inventario

Provar que o pacote nao executa a auditoria, nao abre rota publica, nao toca banco real, nao cria migration e nao libera execucao automaticamente; deixar claro que o pacote e apenas a autorizacao documental para uma futura janela read-only separada.

#### Ponto de veto do Guardiao

Bloqueia se a documentacao sugerir que `ok` autoriza migration automaticamente, se `blocked` nao mantiver a migration bloqueada, se a fatia deixar de ser docs-only, se houver qualquer execucao real da auditoria, ou se a Fase 14.7 for iniciada sem novo gate.

### Fase 14.7 - Read-only audit window plan

#### Branch

`docs/phase-14-7-readonly-audit-window-plan`

#### Objetivo

Preparar documentalmente a janela de execucao futura da auditoria read-only de `table_groups.anchorTableId` contra `tables.id`, sem executar a auditoria real, sem conectar no banco, sem tocar VPS, sem migration e sem correcao de dados.

#### O que muda

Adiciona `Docs/Operations/DATABASE-READONLY-AUDIT-WINDOW-PLAN.md` como plano canonico da janela futura e `Docs/Operations/DATABASE-READONLY-AUDIT-EVIDENCE-TEMPLATE.md` como template sanitizado de evidencia. O plano exige consulta da fronteira de ambiente, bloqueia Klaus, aceita apenas LAB V2 ou outra fonte read-only explicitamente aprovada e reforca que `ok` nao autoriza migration automaticamente.

#### Como testar

Rodar apenas validacoes de documentacao: `git diff --check`, `git diff --cached --check`, validacao de `Memory/memory.json` e revisao manual de escopo para confirmar que apenas docs/memory permitidos mudaram.

#### Como validar

Confirmar que a fatia e docs-only, que nenhuma auditoria real foi executada, que nenhum banco/VPS/deploy/migration/schema change aconteceu, que Klaus segue bloqueada para V2, que LAB V2 continua sendo `45.39.210.196 / holywater-lab-v2 / deploy / /opt/holiwater-lab` e que a execucao real permanece bloqueada ate autorizacao humana explicita.

#### Docs a atualizar

`Docs/Operations/DATABASE-READONLY-AUDIT-WINDOW-PLAN.md`, `Docs/Operations/DATABASE-READONLY-AUDIT-EVIDENCE-TEMPLATE.md`, `Docs/Operations/DATABASE-READONLY-AUDIT-RUNBOOK.md`, `Docs/Operations/DATABASE-READONLY-AUDIT-AUTHORIZATION.md`, `Docs/Operations/RELEASE-LOG.md`, `Docs/Plans/Holiwater-Plano-Mestre-Executivo-V2-checklist.md`, `Memory/memory.md`, `Memory/memory.json`

#### Memoria a atualizar

Registrar que a preparacao documental da janela Phase 14.7 foi feita, mas a execucao real continua bloqueada ate autorizacao humana explicita.

#### Relatorio de Paridade do Inventario

Demonstrar que o plano da janela futura guarda a fronteira Klaus/LAB, limita a coleta a `table_groups.id`, `table_groups.anchorTableId` e `tables.id`, define `ok` e `blocked`, referencia o template de evidencia sanitizado e nao autoriza migration automaticamente.

#### Ponto de veto do Guardiao

Bloqueia se a documentacao sugerir execucao real, se relaxar a fronteira Klaus/LAB, se `holywater-lab-v2` deixar de ser a grafia canonica, se `ok` passar a autorizar migration ou se o plano implicar correcao automatica de dados.

### Fechamento documental - normalizacao/dedupe de telefone BR

#### Status

completed

#### Objetivo

Registrar o fechamento do bug medio de identidade por telefone BR depois das correcoes em PR #63 e PR #64, junto com o deploy controlado do LAB e o smoke final aprovado em site-chat/messaging.

#### O que muda

Adiciona o fechamento documental da normalizacao BR de telefone: PR #63 centralizou a canonicalizacao em customers, reservations, waitlist, messaging e Telegram manager; PR #64 preservou `input.phone` como identidade autoritativa no site-chat/reservationConversation; o LAB foi atualizado para `b55a6b8ec0d6eafa3da73540b2b9d1a60219ea86`; o smoke final passou com `+5511987654321`, `5511987654321`, `11 98765-4321` e `11987654321` convergindo para o mesmo customer/contact; e os duplicados antigos do LAB foram mantidos intactos por decisao de escopo.

#### Como testar

Consultar a saida do smoke final, a branch de LAB atualizada, o release log e a memoria para confirmar o fechamento sem cleanup automatico.

#### Como validar

Confirmar que customers, public reservations, waitlist e messaging/site-chat convergem formatos BR equivalentes, que o telefone canônico permanece `5511987654321`, que o mesmo customerId/contactId sao reutilizados quando aplicavel, que mensagem com digitos irrelevantes nao sobrescreve `input.phone` e que nenhum dado LAB antigo foi limpo.

#### Docs a atualizar

`Docs/Operations/PHONE-DEDUPE-FIX-CLOSURE.md`, `Docs/Operations/RELEASE-LOG.md`, `Docs/Plans/Holiwater-Plano-Mestre-Executivo-V2-checklist.md`, `Memory/memory.md`, `Memory/memory.json`

#### Memoria a atualizar

Registrar o fechamento da normalizacao/dedupe de telefone BR, o LAB smoke final aprovado e a regra de que cleanup de duplicados antigos exige gate separado.

#### Relatorio de Paridade do Inventario

Demonstrar que customers, public reservations, waitlist e messaging/site-chat convergem para o mesmo customer/contact quando o telefone BR e equivalente, sem alterar schema, migration, deploy, VPS ou o acervo de dados historicos.

#### Ponto de veto do Guardiao

Bloqueia se a documentacao sugerir cleanup automatico, se a canonicalizacao BR nao for aplicada aos fluxos protegidos, se `input.phone` voltar a ser sobrescrito pelo parsing da mensagem, ou se o fechamento implicar schema, migration, deploy, VPS, banco real ou secrets.

### Fase 15 - Deploy seguro, TLS, backup e rollback

#### Branch

`ops/lab-deploy-hardening-backup-restore`

#### Objetivo

Transformar LAB em ambiente seguro, ainda nao producao.

#### Escopo

- reverse proxy
- TLS
- fechar porta 3000 publica
- backup MySQL
- restore testado
- rollback
- healthcheck
- deploy sem apagar runtime
- branch protection

#### Bloqueadores

Nenhum fluxo pode apagar:

- `storage/`
- `uploads/`
- `sessions/`
- `runtime/`
- `logs/`
- `backups/`
- `.env`

#### Criterio de aceite

- runbook atualizado
- backup testado
- restore testado
- rollback documentado
- healthcheck real
- sem VPS Klaus

### Fase 16 - UI profissional do painel

#### Branch

`ui/admin-professional-polish`

#### Regra de entrada

Somente depois de:

- smoke feito
- modulos principais estabilizados
- settings sem secrets
- deploy seguro
- backup/restore

#### Escopo

- layout
- dashboard
- mesas
- reservas
- fila
- clientes
- eventos
- cupons
- atendimento
- configuracao
- suporte
- loading/error states
- responsivo
- acessibilidade basica

#### Proibido

- mudar regra de negocio
- remover funcao
- mascarar bug de fluxo com visual

### Fase 17 - Site publico premium

#### Branch

`feature/public-site-premium`

#### Escopo

- home
- cardapio
- cervejaria/fabrica
- eventos
- reservas publicas
- chat publico
- mapas
- SEO
- WhatsApp publico
- login para app principal

#### Preservar

- snapshot publico
- eventos publicos
- reservas publicas
- site-chat
- menu/cardapio
- cervejaria
- SEO basico

#### Nao pode aparecer

- `/admin`
- mock
- Codex
- LAB V2
- documentacao tecnica
- painel restrito

### Fase 18 - Producao robusta

#### Pre-requisitos

- LAB validado
- TLS
- backup/restore
- rollback
- branch protection
- migrations
- RBAC
- secrets
- logs
- observabilidade
- smoke completo
- paridade aprovada pelo Guardiao

#### So entao

Preparar producao.

## 6. Ordem final resumida

0. Patch documental atual
1. Docs de arquitetura e decomposicao
2. Smoke LAB contra inventario
2.5 Snapshot de schema e dados criticos
3. Quebrar `messaging/service.ts`
4. Quebrar `telegramAssistant.ts`
5. Modularizar tables
6. Modularizar reservations
7. Modularizar waitlist/assign
8. Modularizar settings
9. Modularizar WhatsApp
10. Modularizar Instagram
11. Modularizar outbox
12. Modularizar IA concierge
13. Modularizar suporte governado
14. Banco/migrations/integridade
15. Deploy seguro/TLS/backup/rollback
16. UI profissional
17. Site publico premium
18. Producao robusta

## 7. Regra final de aprovacao

Cada fase precisa passar por tres aprovacoes:

1. Codex executa
2. Arquiteto revisa estrutura e seguranca
3. Guardiao valida paridade com Inventario

Se o Guardiao disser que perdeu funcao, volta.

Se o Arquiteto disser que virou remendo, volta.

## 8. Minha decisao final

Este plano nao joga o V2 fora.

Mas tambem nao aceita seguir empilhando feature em cima de arquivos gigantes.

A estrategia e:

- V2 continua
- inventario protege funcao
- arquitetura desmonta subcentros gigantes
- Codex executa PR pequeno
- Guardiao valida paridade
- Arquiteto valida estrutura

Esse e o caminho para o app virar profissional sem virar reescrita cega nem remendo.

## 9. Matriz de aderencia ao WORKFLOW por fase

Esta matriz e a versao operacional que completa o plano para leitura, aprovacao e execucao conforme `Docs/WORKFLOW.md`.

### Fase 0 - Fechamento documental atual

#### Objetivo
Fechar o inventario e a consistencia operacional sem alterar codigo, produto, deploy ou VPS.

#### O que muda
Atualiza a base documental oficial para que Telegram, deploy seguro, checklist e `CURRENT-STATE` nao fiquem ambigonos.

#### Como testar
Revisar os links, o Patch 1, o runbook e os registros de deploy para confirmar que nao existe contradicao entre documentos.

#### Como validar
Confirmar que nao houve alteracao de produto e que o deploy oficial continua sendo o fluxo por artefato + script remoto, com `rsync --delete` protegido.

#### Docs a atualizar
`Docs/Operations/CURRENT-STATE.md`, `Docs/Operations/DEPLOY-RUNBOOK.md`, `Docs/DEPLOYMENT.md`, `README.md`, `Docs/Plans/Holiwater-LAB-V2-Plano-Mestre.md`, `Docs/Plans/Holiwater-LAB-V2-Plano-Mestre-checklist.md`, `Memory/memory.md`, `Memory/memory.json`.

#### Memoria a atualizar
Registrar o Patch 1, a decisao Telegram e a regra de deploy seguro como estado oficial para execucao futura.

#### Criterio de conclusao
Documentacao alinhada, sem deploy, sem acesso a VPS e sem perda de funcao inventariada.

#### Relatorio de Paridade do Inventario
Listar os itens do Patch 1 e provar que `GET /api/version`, `/menu-real/telegram/*`, alias `/whatsapp`, query params por rota, cleanup e chaves de settings continuam rastreaveis.

#### Ponto de veto do Guardiao
Bloqueia se qualquer item inventariado ficar sem prova documental, se Telegram voltar a ficar ambigono ou se o deploy seguro voltar a expor runtime a `rsync --delete`.

### Fase 1 - Plano arquitetural dentro do repo

#### Objetivo
Publicar a arquitetura alvo e a matriz de paridade para orientar os proximos PRs sem mexer em codigo de produto.

#### O que muda
Cria a referencia oficial de modulos, limites, arquivos gigantes, paridade e regras de execucao do Codex.

#### Como testar
Revisar que os novos docs existem, se apontam para o estado real do repo e se cobrem os modulos e os arquivos gigantes listados.

#### Como validar
Confirmar que a leitura do plano arquitetural permite decidir um PR pequeno sem inventar escopo extra e sem contrariar o inventario.

#### Docs a atualizar
`Docs/Architecture/README.md`, `Docs/Architecture/MODULES.md`, `Docs/Architecture/BIG-FILES-DECOMPOSITION.md`, `Docs/Architecture/MODULE-BOUNDARIES.md`, `Docs/Architecture/PARITY-MATRIX.md`, `Docs/Architecture/CODEX-EXECUTION-RULES.md`, `Docs/Plans/Holiwater-Plano-Mestre-Executivo-V2.md`, `Docs/Plans/README.md`, `Memory/memory.md`, `Memory/memory.json`.

#### Memoria a atualizar
Registrar a decisao de arquitetura monolito modular incremental e a lista de modulos alvo como base de trabalho.

#### Criterio de conclusao
Docs de arquitetura claros, com paridade e limites suficientes para aprovar os proximos PRs.

#### Relatorio de Paridade do Inventario
Mapear inventario -> modulo e Anexos A-J, com a legenda canonica file-based, para mesas, reservas, fila, atendimento, WhatsApp, Instagram, Telegram, IA, suporte e site publico.

#### Ponto de veto do Guardiao
Bloqueia se algum modulo proposto apagar funcao existente, trocar stack sem prova tecnica ou introduzir microservicos sem aprovacao.

### Fase 2 - Smoke funcional do LAB contra o inventario

#### Objetivo
Medir o que o LAB realmente faz hoje com dados fake antes de qualquer decomposicao.

#### O que muda
Cria um relatorio factual de smoke para login, dashboard, mesas, reservas, fila, clientes, eventos, cupons, atendimento, configuracoes, suporte, health e version.

#### Como testar
Executar os fluxos do LAB com massa fake e registrar passos, resultado esperado, resultado obtido, status, risco, bug e link com o inventario.

#### Como validar
Confirmar que o relatorio distingue passou, falhou e parcial, e que bugs viram backlog sem tentar corrigi-los no mesmo PR.

#### Docs a atualizar
`Docs/Operations/LAB-SMOKE-INVENTORY-PARITY.md`, `Docs/Plans/Holiwater-Plano-Mestre-Executivo-V2.md`, `Docs/Plans/Holiwater-LAB-V2-Plano-Mestre-checklist.md`, `Memory/memory.md`, `Memory/memory.json`.

#### Memoria a atualizar
Guardar o baseline funcional do LAB e os gaps descobertos no smoke.

#### Criterio de conclusao
Relatorio completo, com cada fluxo inventariado e com bugs convertidos em backlog separado.

#### Relatorio de Paridade do Inventario
Marcar cada fluxo como mantido, parcial ou ausente, sempre citando a capacidade do inventario correspondente.

#### Ponto de veto do Guardiao
Bloqueia se a leitura do smoke tentar mascarar falha, remover funcao ou transformar correcao em implementacao no mesmo PR.

### Fase 2.5 - Snapshot de schema e dados criticos

#### Objetivo
Registrar um snapshot imutavel de schema, migracoes e dados criticos antes das grandes refatoracoes.

#### O que muda
Congela a linha de base de tabelas, contagens, versoes de migration e contratos estruturais que as fases 3 em diante vao preservar.

#### Como testar
Comparar schema, contagens criticas, estado das migrations e referencias de integridade antes de entrar nas refatoracoes.

#### Como validar
Confirmar que o snapshot e completo, rastreavel, datado e aprovado pelo Guardiao antes da primeira grande extracao.

#### Docs a atualizar
`Docs/Operations/LAB-SCHEMA-DATA-SNAPSHOT.md`, `Docs/Plans/Holiwater-Plano-Mestre-Executivo-V2.md`, `Docs/Plans/Holiwater-Plano-Mestre-Executivo-V2-checklist.md`, `Memory/memory.md`, `Memory/memory.json`.

#### Memoria a atualizar
Registrar a data do snapshot, as contagens criticas e a liberacao formal para as refatoracoes maiores.

#### Criterio de conclusao
Snapshot de schema e dados criticos salvo, revisado e aceito antes da Fase 3.

#### Relatorio de Paridade do Inventario
Listar as tabelas, indices, migracoes e contagens criticas que formam a linha de base inventariada.

#### Ponto de veto do Guardiao
Bloqueia qualquer refatoracao grande se o snapshot nao existir, estiver incompleto ou nao cobrir os dados/tabelas inventariados.

### Fase 3 - Reducao controlada de `server/messaging/service.ts`

#### Objetivo
Quebrar o maior subcentro de atendimento sem perder inbox, filtros, busca, realtime, handoff, retry, diagnostico e persistencia.

#### O que muda
Extrai tipos, contratos, contatos, conversas, mensagens, handoff e preferencias para modulos dedicados.

#### Como testar
Rodar os testes existentes do dominio de messaging, checar as rotas afetadas e validar os fluxos de inbox, resposta, handoff e persistencia.

#### Como validar
Confirmar que as rotas continuam respondendo igual e que `service.ts` vira fachada fina ou desaparece sem perda de comportamento.

#### Docs a atualizar
`server/modules/messaging/README.md`, `Docs/Architecture/BIG-FILES-DECOMPOSITION.md`, `Docs/Architecture/PARITY-MATRIX.md`, `Docs/Plans/Holiwater-Plano-Mestre-Executivo-V2.md`, `Memory/memory.md`, `Memory/memory.json`.

#### Memoria a atualizar
Registrar cada extracao aprovada e o estado residual do facade para continuidade segura.

#### Criterio de conclusao
Testes verdes, rotas paritarias e ausencia de perda de fluxo no atendimento.

#### Relatorio de Paridade do Inventario
Demonstrar que inbox unificado, filtros, unread, busca, realtime, som, handoff, retry, diagnostico, memoria, identidades e historico persistido continuam presentes.

#### Ponto de veto do Guardiao
Bloqueia se alguma capacidade inventariada do atendimento desaparecer, mudar sem prova ou ficar sem caminho de retorno.

### Fase 4 - Reducao controlada de `telegramAssistant.ts`

#### Objetivo
Separar Telegram como modulo gerencial, nao como canal publico comum, sem remover a capacidade do produto final.

#### O que muda
Extrai alertas, tarefas, documentos, media, reports, approvals, formatting e webhook para o modulo `telegram-manager`.

#### Como testar
Executar os testes de Telegram, validar alertas, confirmacao, aprovacao, media e menu/keyboard, e checar o roteamento do webhook.

#### Como validar
Confirmar que o arquivo gigante reduz, que o comportamento gerencial continua e que Telegram segue obrigatorio por paridade V1/V2.

#### Docs a atualizar
`Docs/Architecture/MODULES.md`, `Docs/Architecture/BIG-FILES-DECOMPOSITION.md`, `Docs/Architecture/PARITY-MATRIX.md`, `Docs/Plans/Holiwater-Plano-Mestre-Executivo-V2.md`, `Memory/memory.md`, `Memory/memory.json`.

#### Memoria a atualizar
Registrar a decisao de Telegram gerencial e os limites de uso aprovados pelo Guardiao.

#### Criterio de conclusao
Testes verdes, comportamento gerencial preservado e arquivo reduzido ou substituido por fachada.

#### Relatorio de Paridade do Inventario
Provar preservacao de alertas, tarefas, documentos, bot token/chat id/webhook, assistente executivo, menu/keyboard, aprovacao, relatorios e midia.

#### Ponto de veto do Guardiao
Bloqueia se Telegram perder obrigatoriedade no produto final, se o fluxo de aprovacao quebrar ou se a midia deixar de ser roteavel.

#### 4.3 - Approvals and clarifications

##### Objetivo

Extrair aprovacoes, confirmacoes, negacoes e clarificacoes pendentes do Telegram gerencial sem alterar comportamento funcional, mensagens ou contratos existentes.

##### O que muda

Helpers de approval, clarification, guided context e confirmacao passam para `server/modules/channels/telegram-manager/approvals/`, enquanto `telegramAssistant.ts` fica com a fachada fina e o restante da orquestracao segura.

##### Como testar

Rodar os testes de Telegram executive flow, approvals, clarifications e formatting, cobrindo aprovacao, negacao, pending approval, pending clarification e apply guided context.

##### Como validar

Confirmar que comandos ambiguos continuam pedindo clarificacao, que a aprovacao continua obrigatoria para acoes criticas e que `telegramAssistant.ts` ficou menor sem mudar textos ou payloads.

##### Docs a atualizar

`Docs/Architecture/BIG-FILES-DECOMPOSITION.md`, `Docs/Architecture/PARITY-MATRIX.md`, `Docs/Plans/Holiwater-Plano-Mestre-Executivo-V2-checklist.md`, `Docs/Plans/Holiwater-Plano-Mestre-Executivo-V2.md`, `Memory/memory.md`, `Memory/memory.json`.

##### Memoria a atualizar

Registrar a nova fronteira de aprovacoes/clarificacoes, a manutencao da auditoria e o estado residual da fachada Telegram.

##### Criterio de conclusao

Testes verdes, build verde, aprovacoes criticas ainda obrigatorias e clarificacoes preservadas.

##### Relatorio de Paridade do Inventario

Demonstrar preservacao de requiresTelegramApproval, confirmacao/negacao, pending approval, pending clarification, apply guided context, textos de aprovacao e auditabilidade.

##### Ponto de veto do Guardiao

Bloqueia se a fase permitir acao critica sem aprovacao, se a clarificacao deixar de funcionar ou se um texto/contrato inventariado for alterado sem prova.

#### 4.4 - Tasks, documents and contacts

##### Objetivo

Extrair tarefas, documentos e contatos gerenciais para modulos dedicados e fechar a fronteira de manager records sem alterar comportamento funcional, payloads ou contratos existentes.

##### O que muda

`createManagerTask`, `createManagerDocument` e `createManagerContact` passam para `server/modules/channels/telegram-manager/tasks/`, `server/modules/channels/telegram-manager/documents/` e `server/modules/channels/telegram-manager/contacts/`, enquanto `server/messaging/managerRecords.ts` vira facade de compatibilidade.

##### Como testar

Rodar os testes de Telegram manager records, tasks, documents e contacts, alem do regression smoke para criacao de tarefas/documentos e supressao de relay quando a origem ja for Telegram.

##### Como validar

Confirmar que tarefas, documentos e contatos seguem persistindo, que o relay Telegram so ocorre quando deve e que `managerRecords.ts` e `telegramAssistant.ts` ficaram com residuo de facade justificado.

##### Docs a atualizar

`Docs/Architecture/BIG-FILES-DECOMPOSITION.md`, `Docs/Architecture/PARITY-MATRIX.md`, `Docs/Plans/Holiwater-Plano-Mestre-Executivo-V2-checklist.md`, `Docs/Plans/Holiwater-Plano-Mestre-Executivo-V2.md`, `Memory/memory.md`, `Memory/memory.json`.

##### Memoria a atualizar

Registrar a nova fronteira de manager records, a supressao de relay preservada e o estado residual das fachadas.

##### Criterio de conclusao

Testes verdes, build verde, registros preservados e facade reduzida sem mudanca de comportamento.

##### Relatorio de Paridade do Inventario

Demonstrar preservacao de tasks, documents e contacts, dos links com sourceAlertId/sourceConversationId/sourceReservationId quando existirem, do status/prioridade, do payload/metadata, do historico/auditoria e da supressao de relay Telegram.

##### Ponto de veto do Guardiao

Bloqueia se uma tarefa, documento ou contato inventariado perder persistencia, auditoria, vinculo ou compatibilidade de chamada.

#### 4.5 - Assistant, media, reports and webhook

##### Objetivo

Extrair assistant, media, reports e webhook para fechar a Fase 4 com fachada fina e residuos justificados, sem mudar comportamento funcional, payloads ou contratos existentes.

##### O que muda

Helpers de prompt/summary/fallback, ingestao de midia, relatorios gerenciais e parsing do webhook passam para `server/modules/channels/telegram-manager/assistant/`, `media/`, `reports/` e `webhook/`, enquanto `telegramAssistant.ts` fica apenas com a orquestracao e os pontos de resolucao que ainda dependem de estado pendente.

##### Como testar

Rodar os testes de Telegram assistant, media, reports e webhook, alem da regressao de executive flow, confirmando que a fachada segue compativel.

##### Como validar

Confirmar que o comportamento de assistente, midia, relatorios e webhook continua igual, que o arquivo gigante ficou menor ou passou a ter residuos justificados e que o Telegram gerencial segue obrigatorio.

##### Docs a atualizar

`Docs/Architecture/BIG-FILES-DECOMPOSITION.md`, `Docs/Architecture/PARITY-MATRIX.md`, `Docs/Plans/Holiwater-Plano-Mestre-Executivo-V2-checklist.md`, `Docs/Plans/Holiwater-Plano-Mestre-Executivo-V2.md`, `Memory/memory.md`, `Memory/memory.json`.

##### Memoria a atualizar

Registrar a fronteira final de assistant/media/reports/webhook e o estado residual justificado de `telegramAssistant.ts`.

##### Criterio de conclusao

Testes verdes, build verde, fachada final reduzida e capacidades inventariadas preservadas.

##### Relatorio de Paridade do Inventario

Demonstrar preservacao do assistente executivo, menu/keyboard, recebimento e uso de midia, relatorios gerenciais, parsing do webhook e compatibilidade de contratos.

##### Ponto de veto do Guardiao

Bloqueia se Telegram deixar de ser gerencial, se o webhook perder compatibilidade, se a midia nao continuar roteavel ou se um contrato/texto inventariado mudar sem prova.

### Fase 5 - Modularizar tables

#### Fase 5.1 - Backend core, routes, schemas, service and repository

- `refactor/tables-module` branch created from `origin/main`
- `server/modules/tables/README.md` scaffold created
- `server/modules/tables/routes.ts` created as a thin facade
- `server/modules/tables/schemas.ts` created
- `server/modules/tables/repository.ts` created
- `server/modules/tables/policies.ts` created
- `server/modules/tables/service.ts` created with the existing tables router logic
- `server/routes/tables.ts` now re-exports the module router
- Phase 5.1 validations executed

#### Branch

`refactor/tables-module`

#### Arquivos alvo

- `server/routes/tables.ts`
- `server/tables/*`
- `client/src/pages/Mesas.tsx`

#### Backend destino

- `server/modules/tables/routes.ts`
- `server/modules/tables/schemas.ts`
- `server/modules/tables/service.ts`
- `server/modules/tables/repository.ts`
- `server/modules/tables/occupancy.ts`
- `server/modules/tables/movement.ts`
- `server/modules/tables/merge.ts`
- `server/modules/tables/split.ts`
- `server/modules/tables/vacate.ts`
- `server/modules/tables/policies.ts`

#### Frontend destino

- `client/src/features/tables/TablesPage.tsx`
- `client/src/features/tables/RoomSelector.tsx`
- `client/src/features/tables/TableMap.tsx`
- `client/src/features/tables/TableCard.tsx`
- `client/src/features/tables/TableDetailsPanel.tsx`
- `client/src/features/tables/AssignableItemsPanel.tsx`
- `client/src/features/tables/DailyReservationsPanel.tsx`
- `client/src/features/tables/tableTimers.ts`
- `client/src/features/tables/tableDragDrop.ts`

#### Preservar

- saloes/unidades
- mapa visual
- mesa redonda/quadrada
- posicao X/Y
- status visual
- cronometro
- tempo medio
- drag-and-drop
- unir mesas
- separar mesas
- desocupar mesa
- ocupacao automatica
- reservas do dia
- itens para alocar

#### Criterio de aceite

- criar mesa
- mover mesa
- unir/separar
- desocupar
- drag/drop reserva/fila
- cronometro visivel
- testes verdes
- `Mesas.tsx` reduzido para pagina fina

#### Objetivo
Separar a regra de mesas em backend modular e pagina fina de frontend sem perder mapa visual, ocupacao e operacoes de mesa.

#### O que muda
Extrai routes, schemas, service, repository, occupancy, movement, merge, split, vacate e policies; a pagina `Mesas` vira apenas composicao de features.

#### Como testar
Rodar os testes de tables e validar criar, mover, unir, separar, desocupar e drag-and-drop com reservas ou fila.

#### Como validar
Confirmar que saloes, posicao X/Y, status visual, cronometro e itens para alocar continuam corretos e que a pagina ficou fina.

#### Docs a atualizar
`Docs/Architecture/BIG-FILES-DECOMPOSITION.md`, `Docs/Architecture/PARITY-MATRIX.md`, `Docs/Plans/Holiwater-Plano-Mestre-Executivo-V2.md`, `client/src/features/tables/README.md`, `Memory/memory.md`, `Memory/memory.json`.

#### Memoria a atualizar
Registrar a extracao das regras de mesa e qualquer ajuste de mapeamento visual preservado.

#### Criterio de conclusao
Testes verdes e fluxo de mesa sem regressao funcional ou visual.

#### Relatorio de Paridade do Inventario
Mapear mesa redonda/quadrada, posicao, status, cronometro, unir, separar, desocupar, ocupacao automatica e reservas do dia.

#### Ponto de veto do Guardiao
Bloqueia se a fase remover operacao de mesa, quebrar drag-and-drop ou perder a representacao visual inventariada.

#### Objetivo
Separar a regra de mesas em backend modular e pagina fina de frontend sem perder mapa visual, ocupacao e operacoes de mesa.

#### O que muda
Extrai routes, schemas, service, repository, occupancy, movement, merge, split, vacate e policies; a pagina `Mesas` vira apenas composicao de features.

#### Como testar
Rodar os testes de tables e validar criar, mover, unir, separar, desocupar e drag-and-drop com reservas ou fila.

#### Como validar
Confirmar que saloes, posicao X/Y, status visual, cronometro e itens para alocar continuam corretos e que a pagina ficou fina.

#### Docs a atualizar
`Docs/Architecture/BIG-FILES-DECOMPOSITION.md`, `Docs/Architecture/PARITY-MATRIX.md`, `Docs/Plans/Holiwater-Plano-Mestre-Executivo-V2.md`, `client/src/features/tables/README.md`, `Memory/memory.md`, `Memory/memory.json`.

#### Memoria a atualizar
Registrar a extracao das regras de mesa e qualquer ajuste de mapeamento visual preservado.

#### Criterio de conclusao
Testes verdes e fluxo de mesa sem regressao funcional ou visual.

#### Relatorio de Paridade do Inventario
Mapear mesa redonda/quadrada, posicao, status, cronometro, unir, separar, desocupar, ocupacao automatica e reservas do dia.

#### Ponto de veto do Guardiao
Bloqueia se a fase remover operacao de mesa, quebrar drag-and-drop ou perder a representacao visual inventariada.

#### Fase 5.2 - occupancy / movement

- `server/modules/tables/occupancy.ts` created
- `server/modules/tables/movement.ts` created
- `server/modules/tables/service.ts` now delegates movement and occupancy routes
- `server/modules/tables/index.ts` exports occupancy and movement boundaries
- Phase 5.2 validations executed

#### Branch

`refactor/tables-module`

#### Objetivo

Extrair a logica de ocupacao e movimentacao de mesas para modulos dedicados sem mudar rotas, payloads ou contrato com reservas/fila/assign.

#### O que muda

`/:id/move`, merge/split/vacate occupancy checks and reservation completion logic now live in `server/modules/tables/movement.ts` and `server/modules/tables/occupancy.ts`.

#### Como testar

Rodar a regressao de tables, especialmente move, merge, split e vacate, e confirmar que salas, mapa, posicao, status e ocupacao continuam iguais.

#### Como validar

`npm.cmd run check`, `npm.cmd test`, `npm.cmd run build`, `git diff --check`, `git diff --cached --check`, `Memory/memory.json` valid e `git status --short` limpo fora dos artefatos locais conhecidos.

#### Docs a atualizar

`Docs/Architecture/BIG-FILES-DECOMPOSITION.md`, `Docs/Architecture/PARITY-MATRIX.md`, `Docs/Plans/Holiwater-Plano-Mestre-Executivo-V2-checklist.md`, `Memory/memory.md`, `Memory/memory.json`.

#### Memoria a atualizar

Registrar a nova fronteira de occupancy/movement, a permanencia do facade em `server/routes/tables.ts` e o estado residual da pagina de Mesas.

#### Criterio de conclusao

Testes verdes, build verde, occupancy/movement com fronteira clara, contrato preservado, checklist e memoria sincronizados.

#### Ponto de veto do Guardiao

Bloqueia se ocupacao, status, cronometro, posicao, payloads ou compatibilidade com reservas/fila/assign mudarem sem prova.

#### Fase 5.3 - merge / split / vacate

- `server/modules/tables/merge.ts` created
- `server/modules/tables/split.ts` created
- `server/modules/tables/vacate.ts` created
- `server/modules/tables/service.ts` now delegates merge, split and vacate routes
- `server/modules/tables/index.ts` exports merge, split and vacate boundaries
- Phase 5.3 validations executed

#### Branch

`refactor/tables-module`

#### Objetivo

Extrair a logica de unir mesas, separar grupos e desocupar mesa para modulos dedicados sem mudar rotas, payloads ou contrato com reservas/fila/assign.

#### O que muda

`/:id/merge`, `/:id/split` e `/:id/vacate` passam a viver em `server/modules/tables/merge.ts`, `server/modules/tables/split.ts` e `server/modules/tables/vacate.ts`, enquanto o facade preserva os contratos existentes.

#### Como testar

Rodar a regressao de tables, especialmente merge, split, vacate e ocupacao relacionada, e confirmar que mesas ocupadas continuam protegidas.

#### Como validar

`npm.cmd run check`, `npm.cmd test`, `npm.cmd run build`, `git diff --check`, `git diff --cached --check`, `Memory/memory.json` valido e `git status --short` limpo fora dos artefatos locais conhecidos.

#### Docs a atualizar

`Docs/Architecture/BIG-FILES-DECOMPOSITION.md`, `Docs/Architecture/PARITY-MATRIX.md`, `Docs/Plans/Holiwater-Plano-Mestre-Executivo-V2-checklist.md`, `Memory/memory.md`, `Memory/memory.json`.

#### Memoria a atualizar

Registrar a fronteira de merge/split/vacate, a permanencia do facade em `server/routes/tables.ts` e o estado residual das operacoes de mesa.

#### Criterio de conclusao

Testes verdes, build verde, merge/split/vacate com fronteira clara, contrato preservado, checklist e memoria sincronizados.

#### Relatorio de Paridade do Inventario

Demonstrar preservacao de unir mesas, separar mesas, desocupar mesa, capacidade, status visual e compatibilidade com reservas ativas e fila/assign.

#### Ponto de veto do Guardiao

Bloqueia se merge, split ou vacate perderem capacidade, status, protecao de ocupacao ou compatibilidade inventariada.

### Fase 5.4 - frontend table map/components

#### Branch

`refactor/tables-module`

#### Objetivo

Extrair `client/src/pages/Mesas.tsx` para `client/src/features/tables/` sem mudar comportamento funcional, rotas, payloads ou UX alem do minimo necessario para a extracao.

#### O que muda

`Mesas.tsx` vira uma fachada fina e a composicao visual real passa para `TablesPage.tsx`, `RoomSelector.tsx`, `TableMap.tsx`, `TableCard.tsx`, `TableDetailsPanel.tsx`, `DailyReservationsPanel.tsx`, `AssignableItemsPanel.tsx`, `PendingMergeNotice.tsx`, `tableTimers.ts` e `tableDragDrop.ts`.

#### Como testar

Validar selecao de salao, mapa visual, drag-and-drop, detalhes de mesa, reservas do dia e itens arrastaveis sem alterar o comportamento existente.

#### Como validar

Rodar `npm.cmd run check`, `npm.cmd test`, `npm.cmd run build`, `git diff --check`, `git diff --cached --check`, conferir `Memory/memory.json` e confirmar `git status --short` limpo fora dos artefatos locais conhecidos.

#### Docs a atualizar

`Docs/Architecture/BIG-FILES-DECOMPOSITION.md`, `Docs/Architecture/PARITY-MATRIX.md`, `Docs/Plans/Holiwater-Plano-Mestre-Executivo-V2-checklist.md`, `Memory/memory.md`, `Memory/memory.json`.

#### Memoria a atualizar

Registrar a nova fronteira de frontend tables, a fachada de compatibilidade em `client/src/pages/Mesas.tsx` e os helpers puros extraidos para timers e drag/drop.

#### Criterio de conclusao

Page shell reduzido a fachada, componentes principais extraidos, comportamento visual preservado e checklist/memoria sincronizados.

#### Relatorio de Paridade do Inventario

Demonstrar preservacao de mapa visual, mesa redonda/quadrada, posicao X/Y, status visual, cronometro, tempo medio, drag-and-drop, selecao de salao, detalhes da mesa, reservas do dia e itens para alocar.

#### Ponto de veto do Guardiao

Bloqueia se a pagina perder qualquer capacidade inventariada, mudar UX sem necessidade ou quebrar os payloads e chamadas existentes.

### Fase 5.5 - assignable items / daily reservations / fechamento da pagina fina

#### Branch

`refactor/tables-module`

#### Objetivo

Fechar a Fase 5 garantindo que os itens para alocar, as reservas do dia e a composicao final da pagina de Mesas fiquem dentro de `client/src/features/tables/`, com `Mesas.tsx` apenas como fachada fina.

#### O que muda

`AssignableItemsPanel.tsx`, `DailyReservationsPanel.tsx` e a composicao final de `TablesPage.tsx` ficam explicitamente consolidadas na feature de tables, enquanto `Mesas.tsx` permanece apenas como wrapper de compatibilidade.

#### Como testar

Validar o mapa, a selecao de salao, o drag-and-drop, os itens para alocar, as reservas do dia e a selecao/detalhe de mesa sem alterar payloads, chamadas API ou UX.

#### Como validar

Rodar `npm.cmd run check`, `npm.cmd test`, `npm.cmd run build`, `git diff --check`, `git diff --cached --check`, conferir `Memory/memory.json` e confirmar `git status --short` limpo fora dos artefatos locais conhecidos.

#### Docs a atualizar

`Docs/Architecture/BIG-FILES-DECOMPOSITION.md`, `Docs/Architecture/PARITY-MATRIX.md`, `Docs/Plans/Holiwater-Plano-Mestre-Executivo-V2-checklist.md`, `Memory/memory.md`, `Memory/memory.json`.

#### Memoria a atualizar

Registrar o fechamento da Fase 5, a permanencia de `Mesas.tsx` como fachada e a consolidacao final da composicao em `client/src/features/tables/`.

#### Criterio de conclusao

Fase 5 fechada, fachada fina preservada, assignable items e reservas do dia dentro da feature e docs/memoria sincronizados.

#### Relatorio de Paridade do Inventario

Demonstrar preservacao de itens para alocar, reservas do dia, drag-and-drop, selecao de mesa, mapa visual, status visual, cronometro, tempo medio, selecao de salao e chamadas API existentes.

#### Ponto de veto do Guardiao

Bloqueia se a fachada de Mesas perder compatibilidade, se itens/reservas do dia sairem da feature ou se a UX/payloads mudarem sem necessidade.

### Fase 6 - Modularizar reservations

#### Objetivo
Separar reservas em modulo de dominio com regras, capacidade, check-in, retorno para fila e cancelamento.

#### O que muda
Extrai routes, schemas, service, repository, rules, capacity, reminders, returnToQueue, checkIn, cancel e policies.

#### Como testar
Rodar testes de reservation rules e return-to-queue, alem de validar criacao, edicao, cancelamento, check-in e bloqueio por capacidade/horario.

#### Como validar
Confirmar que a reserva continua coerente com mesa e fila, sem quebrar o fluxo de chegada nem a disponibilidade por unidade.

#### Docs a atualizar
`Docs/Architecture/BIG-FILES-DECOMPOSITION.md`, `Docs/Architecture/PARITY-MATRIX.md`, `Docs/Plans/Holiwater-Plano-Mestre-Executivo-V2.md`, `Memory/memory.md`, `Memory/memory.json`.

#### Memoria a atualizar
Registrar regras de capacidade, bloqueio e retorno para fila como contrato do modulo.

#### Criterio de conclusao
Testes verdes e comportamento de reserva preservado, inclusive retorno para fila.

#### Relatorio de Paridade do Inventario
Provar preservacao de criar, editar, cancelar, pagar, check-in, retornar para fila, origem/canal, capacidade, horarios, bloqueios e lembretes.

#### Ponto de veto do Guardiao
Bloqueia se check-in, retorno para fila ou regra de capacidade perderem a paridade inventariada.

### Fase 6.4 - reminders / alerts / concurrency

#### Branch

`refactor/reservations-module`

#### Objetivo
Extrair lembretes, alertas e concorrencia de reservas para fronteiras dedicadas dentro de `server/modules/reservations/`, sem alterar comportamento funcional, rotas ou payloads.

#### O que muda
`server/modules/reservations/alerts.ts` concentra os alertas de reserva grande e capacidade, `server/modules/reservations/reminders.ts` encapsula a camada de lembretes de reserva e `server/modules/reservations/concurrency.ts` passa a carregar o lock de dia de reserva, enquanto `rules.ts` permanece como facade de compatibilidade para chamadas legadas.

#### Como testar
Rodar os testes de reservations, alerts, reminders e concurrency que toquem os fluxos de criacao, edicao, cancelamento e bloqueio.

#### Como validar
Confirmar que lembretes, alertas, lock e compatibilidade com Telegram/messaging/settings continuam iguais sem deploy ou VPS.

#### Docs a atualizar
`Docs/Architecture/BIG-FILES-DECOMPOSITION.md`, `Docs/Architecture/PARITY-MATRIX.md`, `Docs/Plans/Holiwater-Plano-Mestre-Executivo-V2-checklist.md`, `Memory/memory.md`, `Memory/memory.json`.

#### Memoria a atualizar
Registrar que lembretes, alertas e concorrencia passaram a viver em fronteiras dedicadas dentro do modulo de reservas, mantendo a compatibilidade com o fluxo existente.

#### Criterio de conclusao
Check/test/build verdes, `server/modules/reservations/service.ts` e `server/modules/reservations/routes.ts` usando as novas fronteiras e os fluxos de lembretes/alertas/lock preservados.

#### Relatorio de Paridade do Inventario
Provar preservacao de lembretes, alerta de reserva grande, alerta de capacidade, lock/concurrency, compatibilidade com Telegram gerencial e os contratos de reservas, messaging e settings.

#### Ponto de veto do Guardiao
Bloqueia se os alertas mudarem de texto/contrato, se os lembretes perderem compatibilidade, se o lock deixar de proteger o dia da reserva ou se a fase tentar avancar sem validar essas fronteiras.

### Fase 7 - Modularizar waitlist e assign

#### Objetivo
Separar fila e atribuicao com transacao obrigatoria para evitar inconsistencias entre fila, mesa e reserva.

#### O que muda
Extrai waitlist, assign e o fluxo de conversao fila -> mesa/reserva para modulos controlados.

#### Como testar
Executar testes de assign e simular sentar fila, contato, cancelamento e conversao em mesa.

#### Como validar
Confirmar que a transacao nao deixa estados inconsistentes e que a fila continua aparecendo em Mesas.

#### Docs a atualizar
`Docs/Architecture/BIG-FILES-DECOMPOSITION.md`, `Docs/Architecture/PARITY-MATRIX.md`, `Docs/Plans/Holiwater-Plano-Mestre-Executivo-V2.md`, `Memory/memory.md`, `Memory/memory.json`.

#### Memoria a atualizar
Registrar a regra transacional como requisito permanente do modulo.

#### Criterio de conclusao
Fila e mesa continuam coerentes e os testes de assign permanecem verdes.

#### Relatorio de Paridade do Inventario
Demonstrar preservacao de waiting, contacted, seated, cancelled, criacao manual e conversao para mesa/reserva.

#### Ponto de veto do Guardiao
Bloqueia se o assign deixar inconsistencias, perder transacao ou ocultar quebra de fila/mesa.

### Fase 8 - Modularizar configuracoes

#### Objetivo
Separar settings, diagnostico de canais e UI de configuracoes sem expor secrets completos.

#### O que muda
Extrai backend de settings, separa public/private/channel settings e cria frontend por cards de dominio.

#### Como testar
Rodar testes de settings, validar salvamento, mascaramento de secrets e diagnostico por canal.

#### Como validar
Confirmar que nenhum secret completo volta para a UI e que `Configuracoes.tsx` vira pagina fina.

#### Docs a atualizar
`Docs/Architecture/BIG-FILES-DECOMPOSITION.md`, `Docs/Architecture/PARITY-MATRIX.md`, `Docs/Plans/Holiwater-Plano-Mestre-Executivo-V2.md`, `Memory/memory.md`, `Memory/memory.json`.

#### Memoria a atualizar
Registrar os campos publicos, privados e por canal que o painel pode exibir ou mascarar.

#### Criterio de conclusao
Settings salva, diagnostico funciona e nenhum secret sensivel e exposto.

#### Relatorio de Paridade do Inventario
Listar horarios, tempo medio, branding, restaurante, diagnostico de canais, prompts e webhooks preservados.

#### Ponto de veto do Guardiao
Bloqueia se qualquer secret completo voltar para a UI ou se a chave exata do inventario for perdida.

### Fase 9 - Modularizar WhatsApp

#### Objetivo
Extrair o canal WhatsApp com webhook, delivery, diagnostico, retry e prompts sem perder status, send-test ou outbound.

#### O que muda
Cria modulo de canal WhatsApp no backend e painel de canal no frontend.

#### Como testar
Rodar testes de outbound e webhook Meta, validar status, send-test, retry e normalizacao inbound/outbound.

#### Como validar
Confirmar que token nao aparece, que o fluxo de outbox entrega o status correto e que `WhatsApp.tsx` ficou fino.

#### Docs a atualizar
`Docs/Architecture/BIG-FILES-DECOMPOSITION.md`, `Docs/Architecture/PARITY-MATRIX.md`, `Docs/Plans/Holiwater-Plano-Mestre-Executivo-V2.md`, `Memory/memory.md`, `Memory/memory.json`.

#### Memoria a atualizar
Registrar os prompts e o contrato de webhook/delivery do canal.

#### Criterio de conclusao
Status, send-test, retry e diagnostico continuam funcionando sem exposicao de token.

#### Relatorio de Paridade do Inventario
Provar preservacao de status, send-test, inbound webhook, outbound manual, retry, erro provider e prompts por contexto.

#### Ponto de veto do Guardiao
Bloqueia se o canal perder normalizacao, expor token ou deixar o erro externo derrubar a API.

### Fase 10 - Modularizar Instagram

#### Objetivo
Separar Instagram como modulo multi-instancia com webhook assinado e inbound normalization, com tokens protegidos e sem mudar comportamento funcional.

#### O que muda
Extrai instances, webhook/inbound normalization e diagnostics/settings de Instagram para modulo proprio, mantendo as rotas como compatibilidade quando necessario.

#### Como testar
Rodar testes de `instagramInstances`, `messaging-webhooks`, `webhook`, `diagnostics` e `settings` de Instagram, validar webhook Meta e confirmar que a configuracao nao expoe token.

#### Como validar
Confirmar que o Instagram legado continua apenas como compatibilidade temporaria / fallback historico, que SCS e Jundiai seguem como instancias oficiais, que a configuracao multi-instancia continua deterministica, que o inbound continua roteando para `messaging-core` / inbox e que diagnostics/settings continuam compativeis sem expor segredo.

#### Docs a atualizar
`Docs/Architecture/BIG-FILES-DECOMPOSITION.md`, `Docs/Architecture/PARITY-MATRIX.md`, `Docs/Plans/Holiwater-Plano-Mestre-Executivo-V2.md`, `Memory/memory.md`, `Memory/memory.json`, `server/modules/channels/instagram/README.md`.

#### Memoria a atualizar
Registrar a resolucao de instancia por `instanceKey`, `houseKey`, `recipientId`, `entryId` e `senderUsername`, alem da fronteira de diagnostics/settings e da preservacao de tokens protegidos.

#### Criterio de conclusao
Testes verdes, webhook Meta valido, configuracao protegida e diagnostics/settings compativeis.

#### Relatorio de Paridade do Inventario
Listar multi-instancia, SCS legado, Jundiai, webhook assinado, normalizacao inbound, inbox, diagnostics, settings, outbound e tokens protegidos.

#### Ponto de veto do Guardiao
Bloqueia se multi-instancia for perdida, se token aparecer ou se o legado deixar de ser preservado.

### Fase 11 - Modularizar outbox

#### Objetivo
Fechar formalmente a modularizacao do outbox para garantir fila, retry, dedupe e status de entrega sem acoplar a falha externa.

#### O que muda
A fase 11 agora está fechada com 11.1 inventário, 11.2 enqueue, 11.3 processor/retry/dedupe, 11.4 decisão docs-only e 11.5 final parity closure; `deadLetter` segue coberto por `retry.ts` e `deliveryStatus` continua fora da fronteira real enquanto não surgir uma boundary separável.

#### Como testar
Rodar testes de outbox e validar enqueue, processamento, retry, dedupe e falha controlada.

#### Como validar
Confirmar que a API nao cai quando o provider falha e que a entrega nao duplica.

#### Docs a atualizar
`Docs/Architecture/BIG-FILES-DECOMPOSITION.md`, `Docs/Architecture/PARITY-MATRIX.md`, `Docs/Plans/Holiwater-Plano-Mestre-Executivo-V2.md`, `Memory/memory.md`, `Memory/memory.json`.

#### Memoria a atualizar
Registrar as regras de `availableAt`, `attemptCount`, `lastError` e `processedAt`.

#### Criterio de conclusao
Testes verdes, retry controlado, nenhuma duplicacao indevida e Fase 11 formalmente fechada.

#### Relatorio de Paridade do Inventario
Provar preservacao de queued, processing, sent, failed, dead, dedupeKey e status de entrega.

#### Ponto de veto do Guardiao
Bloqueia se falha externa puder derrubar a API ou se a deduplicacao desaparecer.

### Fase 11.5 - Final parity closure

#### Branch

`refactor/outbox-final-parity-closure`

#### Objetivo

Fechar formalmente a Fase 11, confirmando que o outbox agora cobre enqueue, processor, retry e dedupe, enquanto `deadLetter` permanece em `server/modules/outbox/retry.ts` e `deliveryStatus` segue fora da fronteira real.

#### Decisao

- Fase 11 fica formalmente fechada com 11.1, 11.2, 11.3, 11.4 e 11.5
- `server/modules/outbox/` cobre enqueue, processor, retry e dedupe
- `deadLetter` permanece dentro de `server/modules/outbox/retry.ts`
- `deliveryStatus` nao virou boundary separada nesta fase
- `server/messaging/actionOutbox.ts` continua como fachada compativel
- `server/messaging/outbound.ts` continua como consumidor/fluxo de delivery provider sem alteracao funcional
- `queued`, `processing`, `sent`, `failed` e `dead` seguem intactos
- `dedupeKey`, `availableAt`, `attemptCount`, `lastError` e `processedAt` seguem preservados
- Fase 12 nao foi iniciada

#### O que muda

- apenas documentacao, checklist e memoria para registrar o fechamento final

#### O que fica fora

- `deliveryStatus.ts`
- `deadLetter.ts`
- qualquer codigo funcional novo
- schema
- migration
- frontend
- deploy
- VPS

#### Como validar

- `npm.cmd run check`
- `npm.cmd test`
- `npm.cmd run build`
- `git diff --check`
- `git diff --cached --check`
- `node -e "JSON.parse(require('fs').readFileSync('Memory/memory.json','utf8')); console.log('memory.json ok')"`
- `gh pr checks <PR> --watch`

#### Docs a atualizar

`Docs/Architecture/BIG-FILES-DECOMPOSITION.md`, `Docs/Architecture/PARITY-MATRIX.md`, `Docs/Architecture/FUNCTIONAL-FLOW-PARITY-MATRIX.md`, `Docs/Plans/Holiwater-Plano-Mestre-Executivo-V2.md`, `Docs/Plans/Holiwater-Plano-Mestre-Executivo-V2-checklist.md`, `Memory/memory.md`, `Memory/memory.json`.

#### Memoria a atualizar

Registrar o fechamento formal da Fase 11 e a permanencia de `deadLetter` em `retry.ts` com `deliveryStatus` fora da fronteira real.

#### Criterio de conclusao

Fase 11 fechada formalmente, sem mudanca funcional, com Fase 12 ainda bloqueada.

#### Relatorio de Paridade do Inventario

Provar preservacao de `queued`, `processing`, `sent`, `failed`, `dead`, `dedupeKey`, `availableAt`, `attemptCount`, `lastError` e `processedAt`, alem da continuidade de `actionOutbox.ts` e `outbound.ts` como compatibilidades.

#### Ponto de veto do Guardiao

Bloqueia se o fechamento final introduzir qualquer `deliveryStatus.ts`/`deadLetter.ts`, se mudar comportamento funcional, ou se a Fase 12 for adiantada.

### Fase 12.5 - IA publica / concierge - final parity closure

#### Objetivo
Fechar formalmente a Fase 12, registrando que 12.1, 12.2, 12.3, 12.4 e 12.5 ficaram concluidas, sem alterar comportamento funcional.

#### O que muda
Apenas documentacao, checklist e memoria. Nenhum helper funcional novo foi criado nesta fatia.

#### Como testar
Rodar `npm.cmd run check`, `npm.cmd test`, `npm.cmd run build`, `git diff --check`, `git diff --cached --check`, a validacao de `Memory/memory.json` e `gh pr checks <PR> --watch` quando houver PR.

#### Como validar
Confirmar que a IA publica continua limitada a sugerir, compor e classificar; que acoes criticas seguem exigindo confirmacao explicita, politica aprovada, Telegram approval ou handoff humano; que fallback deterministico sem `OPENAI_API_KEY` continua ativo; que prompts/settings/credenciais seguem fora de UI, docs, logs e payloads; e que nenhum comportamento publico mudou.

#### Docs a atualizar
`Docs/Architecture/AI-CONCIERGE-BOUNDARY-INVENTORY.md`, `Docs/Architecture/BIG-FILES-DECOMPOSITION.md`, `Docs/Architecture/PARITY-MATRIX.md`, `Docs/Architecture/FUNCTIONAL-FLOW-PARITY-MATRIX.md`, `Docs/Plans/Holiwater-Plano-Mestre-Executivo-V2.md`, `Docs/Plans/Holiwater-Plano-Mestre-Executivo-V2-checklist.md`, `Memory/memory.md`, `Memory/memory.json`.

#### Memoria a atualizar
Registrar a superficie atual de IA, as politicas de safety/audit/confirmacao humana, o fechamento formal da Fase 12 e os candidatos futuros apenas como backlog.

#### Criterio de conclusao
Fase 12 formalmente fechada, 12.1-12.5 concluidas, `server/modules/ai/concierge/`, `server/modules/ai/prompts/` e `server/modules/ai/tool-policy/` permanecem boundaries puras e testaveis, `server/messaging/replyGeneration.ts` continua compativel, fallback deterministico continua ativo e a IA nao executa acao critica sem confirmacao humana, politica aprovada ou handoff.

#### Relatorio de Paridade do Inventario
Listar `server/modules/ai/concierge/`, `server/modules/ai/prompts/`, `server/modules/ai/tool-policy/`, `server/messaging/replyGeneration.ts`, `server/messaging/service.ts`, `server/messaging/assistantKnowledge.ts`, `server/messaging/publicResponseTools.ts`, `server/messaging/publicReplyRouting.ts`, handoff humano, Telegram approvals, fallback deterministico, protecao de prompts/settings/credenciais e os futuros candidatos backlog-only `server/modules/ai/safety/`, `server/modules/ai/audit/` e `server/modules/ai/reply-composer/`.

#### Ponto de veto do Guardiao
Bloqueia se qualquer comportamento publico mudar, se uma acao critica for habilitada, se uma ferramenta real executar, se prompts/settings/credenciais aparecerem ou se alguma futura fatia de IA iniciar sem novo gate do Guardiao.

### Fase 13.1 - Support agent inventory + governance boundary

#### Status

docs-only / inventory decision

#### Objetivo
Separar suporte interno com scan, chat, tools, history, audit, approvals e policies.

#### O que muda
Cria um modulo de suporte que respeita leitura segura, aprovacao para acao perigosa e historico auditavel.

#### Como testar
Rodar testes de support e validar listagem de ferramentas, scan, historico, approvals e policies.

#### Como validar
Confirmar que `db_scan` fica somente leitura, que `run_checklist` segue a regra de seguro e que `fix_inconsistencies` continua exigindo aprovacao obrigatoria.

#### Docs a atualizar
`Docs/Architecture/SUPPORT-AGENT-BOUNDARY-INVENTORY.md`, `Docs/Architecture/BIG-FILES-DECOMPOSITION.md`, `Docs/Architecture/PARITY-MATRIX.md`, `Docs/Architecture/FUNCTIONAL-FLOW-PARITY-MATRIX.md`, `Docs/Plans/Holiwater-Plano-Mestre-Executivo-V2.md`, `Docs/Plans/Holiwater-Plano-Mestre-Executivo-V2-checklist.md`, `Memory/memory.md`, `Memory/memory.json`.

#### Memoria a atualizar
Registrar o conjunto de ferramentas de suporte e as regras de aprovacao.

#### Criterio de conclusao
Suporte lista ferramentas, persiste historico e nao executa acao perigosa sem controle.
- `db_scan` continua leitura
- `run_checklist` continua seguro
- `fix_inconsistencies` continua exigindo aprovacao obrigatoria
- historico e auditoria permanecem obrigatorios
- Fase 13.2 iniciada em `refactor/support-tools-history-scan-boundary`

### Fase 13.2 - Support tools/history/scan boundary

#### Status

boundary created

#### Objetivo

Criar a primeira boundary funcional de suporte em `server/modules/support/`, extraindo apenas ferramentas seguras/read-only, listagem de ferramentas, historico e scan read-only, mantendo `server/routes/support.ts` como fachada compatível e deixando chat/audit e `fix_inconsistencies` para as proximas fatias.

#### Branch

`refactor/support-tools-history-scan-boundary`

#### O que foi criado

- `server/modules/support/`
- `README.md`
- `index.ts`
- `types.ts`
- `tools.ts`
- `history.ts`
- `scan.ts`
- `tools.test.ts`
- `history.test.ts`
- `scan.test.ts`

#### Preservar

- `GET /api/support/tools`
- `GET /api/support/history`
- `POST /api/support/scan`
- `db_scan`
- `run_checklist`
- `support_audit`
- `support_messages`

#### Regra

- `db_scan` = leitura
- `run_checklist` = seguro
- `fix_inconsistencies` = aprovacao obrigatoria
- `fix_inconsistencies` nao entra nesta fatia

#### Criterio de aceite

- boundary tools/history/scan criada
- route facade compativel
- `db_scan` continua leitura
- `run_checklist` continua seguro
- redaction continua funcionando
- audit/historico continuam obrigatorios
### Fase 13.3 - Support chat/audit boundary

#### Status

boundary created

#### Branch

`refactor/support-chat-audit-boundary`

#### Objetivo

Extrair chat de suporte, redaction e audit logging para `server/modules/support/` sem alterar comportamento, fallback offline ou contratos.

#### O que muda

Move o fluxo de chat de suporte, a persistencia em `support_messages` e a auditoria em `support_audit` para a nova boundary, mantendo `server/routes/support.ts` como fachada compativel.

#### Criterio de aceite

- `POST /api/support/chat` preservado
- `support_messages` preservado
- `support_audit` preservado
- fallback offline preservado
- redaction preservada
- `fix_inconsistencies` nao entrou nesta fatia
  - Fase 13.4 concluida em `refactor/support-approvals-fix-boundary`

### Fase 13.4 - Support approvals / fix_inconsistencies boundary

#### Status

completed

#### Branch

`refactor/support-approvals-fix-boundary`

#### Objetivo

Extrair a governanca de approval e o fluxo existente de `fix_inconsistencies` para `server/modules/support/`, mantendo o contrato atual de `POST /api/support/tool`, a exigencia de aprovacao obrigatoria, a auditoria, a redaction e o reparo existente limitado ao sync de channels.

#### O que muda

Move a regra de approval e o reparo existente para a boundary de suporte, mantendo `server/routes/support.ts` como fachada compativel, `db_scan` read-only, `run_checklist` safe e `fix_inconsistencies` approval-mandatory sem ampliar o tipo de reparo.

#### Criterio de aceite

- `POST /api/support/tool` preservado
- `db_scan` continua read-only
- `run_checklist` continua safe
- `fix_inconsistencies` continua approval mandatory
- `fix_inconsistencies` sem confirmacao continua retornando `409 approval_required`
- `fix_inconsistencies` com confirmacao continua executando somente o sync de channels existente
- auditoria de bloqueio e execucao preservada
- redaction preservada em args, result e decision
- nenhum write novo foi criado
- nenhum segredo, token ou credencial foi exposto
- Fase 13.5 concluida como fechamento final em `codex/support-final-parity-closure`

### Fase 14.1 - Database integrity inventory + migration baseline

#### Branch
`hardening/database-integrity-inventory`

#### Objetivo
Inventariar schema, migrations, indices, constraints, fake seed, runtime schema e relacoes criticas sem alterar schema, migrations ou banco real.

#### O que muda
Nada de funcional muda nesta fatia; apenas o inventario documentado do baseline, das lacunas e do que precisa ser provado antes da Fase 14.2.

#### Como testar
Rodar `npm.cmd run check`, `npm.cmd test` e `npm.cmd run build` para manter o repo saudavel enquanto os docs do inventario sao atualizados.

#### Como validar
Confirmar que nenhum schema foi alterado, que nenhuma migration foi criada, que nenhum banco real foi tocado e que os dados reais nao foram acessados nem expostos.

#### Docs a atualizar
`Docs/Architecture/DATABASE-INTEGRITY-INVENTORY.md`, `Docs/Architecture/DATA-FIELD-INVENTORY.md`, `Docs/Architecture/PARITY-MATRIX.md`, `Docs/Architecture/FUNCTIONAL-FLOW-PARITY-MATRIX.md`, `Docs/Architecture/BIG-FILES-DECOMPOSITION.md`, `Docs/Plans/Holiwater-Plano-Mestre-Executivo-V2-checklist.md`, `Memory/memory.md`, `Memory/memory.json`.

#### Memoria a atualizar
Registrar a abertura da Fase 14.1 como inventory decision e as lacunas que precisam ser provadas antes da Fase 14.2.

#### Relatorio de Paridade do Inventario
Documentar as tabelas protegidas, as relacoes criticas e as lacunas sem corrigir.

#### Ponto de veto do Guardiao
Bloqueia se schema ou migrations forem alterados nesta fatia, se o banco real for tocado, se dados reais forem expostos, se as relacoes criticas nao forem documentadas, ou se a Fase 14.2 for adiantada sem prova do baseline.

### Fase 15 - Deploy seguro, TLS, backup e rollback

#### Objetivo
Tornar o LAB seguro para operacao sem tocar em VPS Klaus e sem expor runtime a destrucao por deploy.

#### O que muda
Formaliza reverse proxy, TLS, backup, restore, rollback, healthcheck e branch protection com exclusoes de runtime.

#### Como testar
Simular backup, restore e rollback no LAB, validando que os diretorios protegidos continuam intactos.

#### Como validar
Confirmar que o runbook, o workflow e o script remoto descrevem o mesmo fluxo seguro e que o healthcheck e real.

#### Docs a atualizar
`Docs/Operations/DEPLOY-RUNBOOK.md`, `.github/workflows/deploy_vps.yml`, `scripts/deploy-vps.sh`, `Docs/DEPLOYMENT.md`, `Docs/Operations/CURRENT-STATE.md`, `Memory/memory.md`, `Memory/memory.json`.

#### Memoria a atualizar
Registrar a regra de deploy seguro, o backup testado e o rollback documentado.

#### Criterio de conclusao
Runbook atualizado, backup/restore testados, rollback documentado e sem risco de apagar runtime.

#### Relatorio de Paridade do Inventario
Listar explicitamente `storage/`, `uploads/`, `sessions/`, `runtime/`, `logs/`, `backups/` e `.env` como protegidos contra `rsync --delete`.

#### Ponto de veto do Guardiao
Bloqueia qualquer fluxo que possa apagar runtime ou que tente transformar o LAB em deploy destrutivo.

### Fase 16 - UI profissional do painel

#### Objetivo
Polir a interface do painel depois que o smoke e os modulos principais estiverem estabilizados.

#### O que muda
Melhora layout, dashboard, telas operacionais, loading/error states, responsividade e acessibilidade basica.

#### Como testar
Executar as rotinas de frontend com foco visual e de fluxo, conferindo que nenhuma regra de negocio mudou.

#### Como validar
Confirmar que o visual melhora sem mascarar bug funcional e sem alterar comportamento inventariado.

#### Docs a atualizar
`Docs/Plans/Holiwater-Plano-Mestre-Executivo-V2.md`, `Docs/Plans/README.md`, `Memory/memory.md`, `Memory/memory.json`.

#### Memoria a atualizar
Registrar a decisao visual aprovada e o que ficou fora de escopo para nao virar remendo.

#### Criterio de conclusao
Painel mais profissional, responsivo e acessivel, sem alterar regra de negocio.

#### Relatorio de Paridade do Inventario
Confirmar que o polimento nao remove dashboard, mesas, reservas, fila, atendimento, configuracoes ou suporte.

#### Ponto de veto do Guardiao
Bloqueia se o visual passar a esconder regressao, mascarar fluxo ou apagar uma funcao do inventario.

### Fase 17 - Site publico premium

#### Objetivo
Evoluir o site publico para uma experiencia premium sem expor painel, docs tecnicas ou referencias internas.

#### O que muda
Fortalece home, cardapio, eventos, reservas publicas, chat publico, mapas, SEO e WhatsApp publico.

#### Como testar
Validar as paginas publicas e o login do app principal, garantindo que nada interno apareca no site.

#### Como validar
Confirmar que o dominio publico continua o ponto de entrada do cliente e que o painel restrito segue escondido.

#### Docs a atualizar
`site/`, `Docs/Plans/Holiwater-Plano-Mestre-Executivo-V2.md`, `Docs/Plans/README.md`, `Memory/memory.md`, `Memory/memory.json`.

#### Memoria a atualizar
Registrar a decisao de superficie publica e os textos ou links que podem aparecer externamente.

#### Criterio de conclusao
Site premium sem vazamento de rota interna, sem `LAB V2` visivel e sem painel exposto.

#### Relatorio de Paridade do Inventario
Marcar como preservados home, cardapio, cervejaria/fabrica, eventos, reservas publicas, chat publico, mapas, SEO e WhatsApp publico.

#### Ponto de veto do Guardiao
Bloqueia se qualquer rota interna, doc tecnica ou painel restrito aparecer no site.

### Fase 18 - Producao robusta

#### Objetivo
Somente preparar producao depois que LAB, paridade, seguranca e operacao estiverem fechados.

#### O que muda
Formaliza a passagem de LAB para producao robusta com pre-requisitos estritos.

#### Como testar
Reexecutar smoke completo, validar backup/restore, branch protection, migrations, RBAC, secrets, logs e observabilidade.

#### Como validar
Confirmar que o Guardiao aprovou a paridade, que o Arquiteto aprovou a estrutura e que nao restam gaps operacionais abertos.

#### Docs a atualizar
`Docs/Operations/CURRENT-STATE.md`, `Docs/Operations/DEPLOY-RUNBOOK.md`, `Docs/Operations/RELEASE-LOG.md`, `Docs/Plans/Holiwater-Plano-Mestre-Executivo-V2.md`, `Memory/memory.md`, `Memory/memory.json`.

#### Memoria a atualizar
Registrar a aprovacao final da cadeia Codex -> Arquiteto -> Guardiao e o estado que autoriza producao.

#### Criterio de conclusao
LAB validado, producao robusta documentada e paridade aprovada pelo Guardiao.

#### Relatorio de Paridade do Inventario
Consolidar a lista final de capacidades preservadas e os itens que seguem fora da primeira fase tecnica.

#### Ponto de veto do Guardiao
Bloqueia qualquer precoce saida para producao se faltar paridade, backup, rollback, observabilidade ou seguranca.
