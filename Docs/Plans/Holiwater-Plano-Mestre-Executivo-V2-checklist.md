# Holiwater Plano Mestre Executivo V2 - Checklist

## Fase 0 - Fechamento documental atual

- [x] Inventario Mestre alinhado com o Patch 1
- [x] Docs de deploy alinhados com a estrategia segura
- [x] Telegram classificado sem ambiguidade
- [x] Risco de `rsync --delete` documentado e bloqueado para runtime sensivel

## Fase 1 - Plano arquitetural dentro do repo

- [x] `Docs/Architecture/README.md` criado
- [x] `Docs/Architecture/MODULES.md` criado
- [x] `Docs/Architecture/BIG-FILES-DECOMPOSITION.md` criado
- [x] `Docs/Architecture/MODULE-BOUNDARIES.md` criado
- [x] `Docs/Architecture/PARITY-MATRIX.md` criado
- [x] `Docs/Architecture/CODEX-EXECUTION-RULES.md` criado

## Fase 2 - Smoke LAB contra inventario

- [x] `Docs/Operations/LAB-SMOKE-INVENTORY-PARITY.md` criado
- [x] Fluxos principais validados com dados fake
- [x] Bugs convertidos em backlog

## Fase 2.5 - Snapshot de schema e dados criticos

- [x] `Docs/Operations/LAB-SCHEMA-DATA-SNAPSHOT.md` criado
- [x] Baseline de schema e dados criticos registrado
- [x] Snapshot sem dados reais sensiveis

## Fase 3 - Reducao controlada de `server/messaging/service.ts`

### Phase 3.1 - Core types and contracts

- [x] Branch `refactor/messaging-service-decomposition` criada
- [x] `server/modules/messaging/README.md` scaffold criada
- [x] `server/modules/messaging/core/` scaffold criado
- [x] Shared messaging types and contracts moved to `server/modules/messaging/core/`
- [x] `server/messaging/service.ts` now imports the shared core facade
- [x] Phase 3.1 validations executed

### Phase 3.2 - Contacts and identities

- [x] `server/modules/messaging/contacts/` scaffold criado
- [x] Contact and identity logic moved out of `server/messaging/service.ts`
- [x] `server/messaging/service.ts` now imports the contacts facade
- [x] Phase 3.2 validations executed

### Phase 3.3 - Conversations

- [x] `server/modules/messaging/conversations/` scaffold criado
- [x] Conversation list, detail, bundle and status logic moved out of `server/messaging/service.ts`
- [x] `server/messaging/service.ts` now imports the conversations facade
- [x] Phase 3.3 validations executed

### Phase 3.4 - Messages

- [x] `server/modules/messaging/messages/` scaffold created
- [x] Message persistence, dedupe and delivery-status logic moved out of `server/messaging/service.ts`
- [x] `server/messaging/service.ts` now imports the messages facade
- [x] Phase 3.4 validations executed

### Phase 3.5 - Handoff and preferences

- [x] `server/modules/messaging/handoff/` scaffold created
- [x] Handoff/status logic moved out of `server/messaging/service.ts`
- [x] `server/modules/messaging/preferences/` scaffold created
- [x] Preference/memory logic moved out of `server/messaging/service.ts`
- [x] `server/messaging/service.ts` now imports the handoff and preferences facades
- [x] Phase 3.5 validations executed

### Phase 3.6 - Public chat, replies and facade closure

- [x] `server/modules/messaging/public-chat/` scaffold created
- [x] `server/modules/messaging/replies/` scaffold created
- [x] Public-chat metadata/session normalization moved out of `server/messaging/service.ts`
- [x] Reply helpers and public intent mapping moved out of `server/messaging/service.ts`
- [x] Remaining public-chat orchestration kept in the facade and documented
- [x] `server/messaging/service.ts` now imports the public-chat and replies facades
- [x] Phase 3.6 validations executed

## Fase 4 - Reducao controlada de `telegramAssistant.ts`

### Phase 4.1 - Formatting and safe boundaries

- [x] Branch `refactor/telegram-manager-decomposition` criada
- [x] `server/modules/channels/telegram-manager/` scaffold criado
- [x] `server/modules/channels/telegram-manager/formatting/` extraido com helpers puras
- [x] `server/messaging/telegramAssistant.ts` agora importa formatting do novo modulo
- [x] Phase 4.1 validations executed
- [x] Phase 4.1 left alerts pending for the next slice

### Phase 4.2 - Alerts and manager notifications

- [x] `server/modules/channels/telegram-manager/alerts/` scaffold criado
- [x] Alert relay and inbox formatting moved to `server/modules/channels/telegram-manager/alerts/`
- [x] `server/messaging/telegramAssistant.ts` now imports alert helpers from the new module
- [x] Phase 4.2 validations executed

### Phase 4.3 - Approvals and clarifications

- [x] `server/modules/channels/telegram-manager/approvals/` scaffold criado
- [x] Approval, confirmation and clarification logic moved to `server/modules/channels/telegram-manager/approvals/`
- [x] `server/messaging/telegramAssistant.ts` now imports approvals helpers from the new module
- [x] Phase 4.3 validations executed

### Phase 4.4 - Tasks, documents and contacts

- [x] `server/modules/channels/telegram-manager/tasks/` scaffold created
- [x] `server/modules/channels/telegram-manager/documents/` scaffold created
- [x] `server/modules/channels/telegram-manager/contacts/` scaffold created
- [x] Manager task, document and contact logic moved into dedicated modules
- [x] `server/messaging/managerRecords.ts` now imports the new facades
- [x] Phase 4.4 validations executed

### Phase 4.5 - Assistant, media, reports and webhook

- [x] `server/modules/channels/telegram-manager/assistant/` scaffold created
- [x] `server/modules/channels/telegram-manager/media/` scaffold created
- [x] `server/modules/channels/telegram-manager/reports/` scaffold created
- [x] `server/modules/channels/telegram-manager/webhook/` scaffold created
- [x] Assistant, media, reports and webhook boundaries moved to dedicated modules where safe
- [x] `server/messaging/telegramAssistant.ts` now keeps only justified facade residue
- [x] Phase 4.5 validations executed

## Stop point

- [x] Stop after Phase 4
- [x] Do not advance to Phase 5 without Architect approval

## Fase 5 - Modularizar tables

### Phase 5.1 - Backend core, routes, schemas, service and repository

- [x] `refactor/tables-module` branch created from `origin/main`
- [x] `server/modules/tables/README.md` created
- [x] `server/modules/tables/routes.ts` created as a thin facade
- [x] `server/modules/tables/schemas.ts` created
- [x] `server/modules/tables/repository.ts` created
- [x] `server/modules/tables/policies.ts` created
- [x] `server/modules/tables/service.ts` created with the existing tables router logic
- [x] `server/routes/tables.ts` now re-exports the module router
- [x] `client/src/features/tables/README.md` created as the frontend scaffold
- [x] Phase 5.1 validations executed

- [x] Stop after Phase 5.1
- [x] Do not advance to Phase 5.2 without Architect approval

### Phase 5.2 - occupancy / movement

- [x] `server/modules/tables/occupancy.ts` created
- [x] `server/modules/tables/movement.ts` created
- [x] `server/modules/tables/service.ts` delegates move and occupancy routes
- [x] `server/modules/tables/index.ts` exports occupancy and movement boundaries
- [x] Phase 5.2 validations executed

- [x] Stop after Phase 5.2
- [x] Do not advance to Phase 5.3 without Architect approval

### Phase 5.3 - merge / split / vacate

- [x] `server/modules/tables/merge.ts` created
- [x] `server/modules/tables/split.ts` created
- [x] `server/modules/tables/vacate.ts` created
- [x] `server/modules/tables/service.ts` delegates merge, split and vacate routes
- [x] `server/modules/tables/index.ts` exports merge, split and vacate boundaries
- [x] Phase 5.3 validations executed

- [x] Stop after Phase 5.3
- [x] Do not advance to Phase 5.4 without Architect approval

### Phase 5.4 - frontend table map/components

- [x] `client/src/features/tables/TablesPage.tsx` created
- [x] `client/src/features/tables/RoomSelector.tsx` created
- [x] `client/src/features/tables/TableMap.tsx` created
- [x] `client/src/features/tables/TableCard.tsx` created
- [x] `client/src/features/tables/TableDetailsPanel.tsx` created
- [x] `client/src/features/tables/DailyReservationsPanel.tsx` created
- [x] `client/src/features/tables/AssignableItemsPanel.tsx` created
- [x] `client/src/features/tables/PendingMergeNotice.tsx` created
- [x] `client/src/features/tables/tableTimers.ts` created
- [x] `client/src/features/tables/tableDragDrop.ts` created
- [x] `client/src/pages/Mesas.tsx` now re-exports the feature page as a thin facade
- [x] Phase 5.4 validations executed

- [x] Stop after Phase 5.4
- [x] Do not advance to Phase 5.5 without Architect approval

### Phase 5.5 - assignable items / daily reservations / page closeout

- [x] `client/src/features/tables/AssignableItemsPanel.tsx` created
- [x] `client/src/features/tables/DailyReservationsPanel.tsx` created
- [x] `client/src/features/tables/TablesPage.tsx` keeps the final composition inside the feature folder
- [x] `client/src/pages/Mesas.tsx` remains a thin compatibility facade
- [x] Phase 5.5 validations executed

- [x] Stop after Phase 5.5
- [x] Do not advance to Phase 6 without Architect approval

### Phase 6.1 - Backend core, routes, schemas, service and repository

- [x] `refactor/reservations-module` branch created from `origin/main`
- [x] `server/modules/reservations/README.md` created
- [x] `server/modules/reservations/routes.ts` created as the backend route boundary
- [x] `server/modules/reservations/schemas.ts` created
- [x] `server/modules/reservations/repository.ts` created
- [x] `server/modules/reservations/service.ts` created with the reservations core logic
- [x] `server/routes/reservations.ts` now re-exports the module router
- [x] `server/reservations/service.ts` now re-exports the module service and schemas
- [x] Phase 6.1 validations executed

- [x] Stop after Phase 6.1
- [x] Do not advance to Phase 6.2 without Architect approval

### Phase 6.2 - Rules and capacity

- [x] `server/modules/reservations/rules.ts` created for operating-hours and reservation rules
- [x] `server/modules/reservations/capacity.ts` created for availability and capacity
- [x] `server/modules/reservations/service.ts` now consumes the new rules/capacity boundaries
- [x] `server/modules/reservations/routes.ts` now consumes the new rules/capacity boundaries
- [x] `server/reservations/rules.ts` now re-exports the module rules and capacity boundaries
- [x] Phase 6.2 validations executed

- [x] Stop after Phase 6.2
- [x] Do not advance to Phase 6.3 without Architect approval

### Phase 6.3 - Check-in, cancel and return-to-queue

- [x] `server/modules/reservations/checkIn.ts` created
- [x] `server/modules/reservations/cancel.ts` created
- [x] `server/modules/reservations/returnToQueue.ts` created
- [x] `server/modules/reservations/routes.ts` now delegates check-in, cancel and return-to-queue
- [x] `server/reservations/rules.ts` still acts as a compatibility facade for remaining legacy imports
- [x] Phase 6.3 validations executed

- [x] Stop after Phase 6.3
- [x] Do not advance to Phase 6.4 without Architect approval

### Phase 6.4 - Reminders, alerts and concurrency

- [x] `server/modules/reservations/concurrency.ts` created
- [x] `server/modules/reservations/alerts.ts` created
- [x] `server/modules/reservations/reminders.ts` created
- [x] `server/modules/reservations/service.ts` now delegates reminders and creation alerts to dedicated boundaries
- [x] `server/modules/reservations/routes.ts` now delegates update alerts to dedicated boundaries
- [x] `server/modules/reservations/rules.ts` still re-exports the concurrency facade for legacy imports
- [x] Phase 6.4 validations executed

- [x] Stop after Phase 6.4
- [x] Do not advance to Phase 6.5 without Architect approval

### Phase 6.5 - Frontend Reservations page/features

- [x] `client/src/features/reservations/ReservationsPage.tsx` created
- [x] `client/src/features/reservations/ReservationForm.tsx` created
- [x] `client/src/features/reservations/ReservationList.tsx` created
- [x] `client/src/features/reservations/ReservationMetrics.tsx` created
- [x] `client/src/features/reservations/ReservationStatusBadge.tsx` created
- [x] `client/src/pages/Reservas.tsx` now re-exports the feature page as a thin facade
- [x] Phase 6.5 validations executed

- [x] Stop after Phase 6.5
- [x] Do not advance to Phase 7 without Architect approval

### Phase 6.6 - Final facade closure

- [x] `server/routes/reservations.ts` remains a compatibility facade
- [x] `server/reservations/service.ts` remains a compatibility bridge
- [x] `server/reservations/rules.ts` remains a compatibility facade where legacy imports still exist
- [x] `client/src/pages/Reservas.tsx` remains a thin facade
- [x] Final reservation module boundaries documented as complete
- [x] Final inventory parity report published
- [x] Phase 6 validations executed and preserved

- [x] Stop after Phase 6.6
- [x] Do not advance to Phase 7 without Architect approval

## Fase 7 - Modularizar waitlist e assign

### Phase 7.1 - Backend waitlist core/routes/schemas/service/repository

- [x] `refactor/waitlist-assign-module` branch created from `origin/main`
- [x] `server/modules/waitlist/README.md` created
- [x] `server/modules/waitlist/routes.ts` created as the backend waitlist boundary
- [x] `server/modules/waitlist/schemas.ts` created
- [x] `server/modules/waitlist/status.ts` created
- [x] `server/modules/waitlist/policies.ts` created
- [x] `server/modules/waitlist/repository.ts` created
- [x] `server/modules/waitlist/service.ts` created with the existing waitlist logic
- [x] `server/routes/waitlist.ts` now re-exports the module router
- [x] `server/waitlist/service.ts` now re-exports the module service and repository facade
- [x] Phase 7.1 validations executed

- [x] Stop after Phase 7.1
- [x] Do not advance to Phase 7.2 without Architect approval

### Phase 7.2 - Assign transacional

- [x] `server/modules/assign/README.md` created
- [x] `server/modules/assign/routes.ts` created as the assign boundary
- [x] `server/modules/assign/schemas.ts` created
- [x] `server/modules/assign/service.ts` created
- [x] `server/modules/assign/transaction.ts` created
- [x] `server/modules/assign/policies.ts` created
- [x] `server/routes/assign.ts` now re-exports the module router
- [x] Phase 7.2 validations executed

- [x] Stop after Phase 7.2
- [x] Do not advance to Phase 7.3 without Architect approval

### Phase 7.3 - Frontend Fila page/features

- [x] `client/src/features/waitlist/README.md` created
- [x] `client/src/features/waitlist/index.ts` created
- [x] `client/src/features/waitlist/types.ts` created
- [x] `client/src/features/waitlist/WaitlistPage.tsx` created
- [x] `client/src/features/waitlist/WaitlistForm.tsx` created
- [x] `client/src/features/waitlist/WaitlistList.tsx` created
- [x] `client/src/features/waitlist/WaitlistStatusBadge.tsx` created
- [x] `client/src/pages/Fila.tsx` now re-exports the feature page
- [x] Phase 7.3 validations executed

- [x] Stop after Phase 7.3
- [x] Do not advance to Phase 7.4 without Architect approval

### Phase 7.4 - Facade closure, transaction proof and final parity

- [x] `server/modules/assign/service.ts` now carries rollback and consistency guards for waitlist assignment
- [x] `server/modules/assign/transaction.ts` explicitly delegates to the reservation-day lock helper
- [x] `server/routes/waitlist.ts`, `server/routes/assign.ts` and `server/waitlist/service.ts` remain compatibility facades
- [x] `client/src/pages/Fila.tsx` remains a thin compatibility wrapper
- [x] Final Phase 7 parity report published
- [x] Phase 7 validations executed and preserved

- [x] Stop after Phase 7
- [x] Do not advance to Phase 8 without Architect approval

## Fase 8.0 - Functional Flow Parity Matrix + proposta objetiva da Fase 8

- [x] `Docs/Architecture/FUNCTIONAL-FLOW-PARITY-MATRIX.md` criado
- [x] Proposta objetiva da Fase 8 registrada no plano mestre
- [x] 49 fluxos obrigatorios mapeados com capacidade, modulos, rotas, tabelas, UI, testes, smoke, status, fase, risco e criterio do Guardiao
- [x] Fase 8 continua bloqueada ate aprovacao do Arquiteto/Guardiao

- [x] Stop after Phase 8.0
- [x] Do not advance to Phase 8 without Architect/Guardiao approval

## Fase 8.1 - Settings backend boundary / secret redaction baseline

- [x] `server/modules/settings/` boundary created
- [x] `server/routes/settings.ts` remains compatibility-only or delegates to the module boundary
- [x] Redaction baseline proven by tests
- [x] `server/messaging/settings.ts` remains compatible for legacy messaging reads
- [x] Docs, checklist and memory updated for the new boundary

- [x] Stop after Phase 8.1
- [x] Do not advance to Phase 8.2 without Architect approval

## Fase 8.2 - Settings frontend shell / Configuracoes.tsx decomposition

- [x] `client/src/features/settings/SettingsPage.tsx` created as the extracted settings shell
- [x] `client/src/pages/Configuracoes.tsx` now acts as a thin compatibility wrapper
- [x] Visible settings sections preserved in the feature shell
- [x] Docs, checklist and memory updated for the frontend shell extraction

- [x] Stop after Phase 8.2
- [x] Do not advance to Phase 8.3 without Architect approval

## Fase 8.3 - Settings cards decomposition

- [x] Internal cards extracted from `client/src/features/settings/SettingsPage.tsx`
- [x] `client/src/features/settings/SettingsPage.tsx` remains the composition shell
- [x] `client/src/pages/Configuracoes.tsx` remains a thin compatibility wrapper
- [x] Visible settings sections preserved in the feature shell
- [x] Docs, checklist and memory updated for the cards decomposition

- [x] Stop after Phase 8.3
- [x] Do not advance to Phase 8.4 without Architect approval

## Fase 8.4 - Settings final parity closure

- [x] `client/src/pages/Configuracoes.tsx` stays a thin wrapper
- [x] `client/src/features/settings/SettingsPage.tsx` stays the composition shell
- [x] Internal cards remain separated and exported from the feature boundary
- [x] Prompts by channel remain visible
- [x] Webhooks remain visible
- [x] Channel diagnostics remain visible
- [x] No full secret is exposed in the UI
- [x] `GET /api/settings` and `POST /api/settings` contracts remain unchanged
- [x] Backend remains untouched in this slice
- [x] Docs and memory updated for the final parity closure
- [x] Phase 8 can be considered closed after this slice

- [x] Stop after Phase 8.4
- [x] Do not advance to Phase 8.5 without Architect approval

## Inventario Mestre Final - anexos documentais

- [x] `Docs/Architecture/API-ROUTE-MATRIX.md` criado
- [x] `Docs/Architecture/RBAC-ACTION-MATRIX.md` criado
- [x] `Docs/Architecture/DATA-FIELD-INVENTORY.md` criado
- [x] `Docs/Architecture/STATE-MACHINES.md` criado
- [x] `Docs/Architecture/ALERTS-CATALOG.md` criado
- [x] `Docs/Architecture/FLOW-ACCEPTANCE-CRITERIA.md` criado
- [x] `Docs/Architecture/FILE-TEST-TRACEABILITY.md` criado
- [x] `Docs/Architecture/PUBLIC-SITE-INVENTORY.md` criado
- [x] `Docs/Architecture/CLASSIFICATION.md` criado
- [x] `Docs/Architecture/PRODUCTION-RISK-REGISTER.md` criado
- [x] `Docs/Architecture/FUNCTIONAL-FLOW-PARITY-MATRIX.md` linkado aos anexos e com legenda canonica file-based
- [x] Fase 8 continua bloqueada

## Fase 9.1 - WhatsApp backend boundary / diagnostics baseline

- [x] `server/modules/channels/whatsapp/` criado
- [x] `server/routes/whatsapp.ts` virou fachada fina
- [x] `server/routes/messaging-webhooks.ts` passou a usar os helpers de WhatsApp para challenge/signature/payload
- [x] `server/messaging/outbound.ts` passou a usar a fronteira compartilhada de delivery de WhatsApp
- [x] Status, send-test, diagnostics, inbound webhook e outbound continuaram compativeis
- [x] Docs, checklist e memoria atualizados para a fatia 9.1
- [x] Fase 9.2 permanece bloqueada ate aprovacao do Arquiteto

## Fase 9.2 - WhatsApp frontend shell decomposition

- [x] `client/src/features/channels/whatsapp/` criado
- [x] `client/src/pages/WhatsApp.tsx` virou wrapper fino
- [x] `client/src/features/channels/whatsapp/WhatsAppPage.tsx` concentra a composicao da tela
- [x] Hero, conversas, restaurante, conversa selecionada, resposta, canais e gerente continuam renderizados
- [x] Status, send-test, diagnostics, outbound/retry e redaction visual continuaram compativeis
- [x] Docs, checklist e memoria atualizados para a fatia 9.2
- [x] Fase 9.3 permanece bloqueada ate aprovacao do Arquiteto

## Fase 9.3 - WhatsApp frontend cards decomposition

- [x] client/src/features/channels/whatsapp/WhatsAppLayout.tsx criado para centralizar a composicao
- [x] client/src/features/channels/whatsapp/WhatsAppMetricTile.tsx extraido do hero
- [x] client/src/features/channels/whatsapp/WhatsAppConversationItem.tsx extraido da lista de conversas
- [x] client/src/features/channels/whatsapp/WhatsAppOperationalPill.tsx extraido da lista de conversas
- [x] client/src/features/channels/whatsapp/WhatsAppManagerItem.tsx extraido do painel do gerente
- [x] client/src/pages/WhatsApp.tsx continua wrapper fino
- [x] client/src/features/channels/whatsapp/WhatsAppPage.tsx continua composicao clara dos cards
- [x] Hero, conversas, restaurante, conversa selecionada, resposta, canais e gerente continuam renderizados
- [x] Status, send-test, diagnostics, outbound/retry e redaction visual continuaram compativeis
- [x] Docs, checklist e memoria atualizados para a fatia 9.3

## Fase 9.4 - WhatsApp final parity closure

- [x] `server/routes/whatsapp.ts` continua fachada compatível
- [x] `server/modules/channels/whatsapp/` continua a fronteira backend da fase 9.1
- [x] `client/src/pages/WhatsApp.tsx` continua wrapper fino
- [x] `client/src/features/channels/whatsapp/WhatsAppPage.tsx` continua composicao clara dos cards
- [x] Os componentes internos continuam separados e exportados
- [x] Status, send-test, diagnostics, outbound/retry e inbound/webhook continuam compativeis
- [x] Nenhum token, secret, QR, sessao ou config sensivel foi exposto pela UI
- [x] Docs, checklist e memoria atualizados para o fechamento final da fase 9
- [x] Fase 9 fechada; Fase 10 continua bloqueada ate aprovacao explicita do Arquiteto

## Fase 10.1 - Instagram backend boundary + multi-instance baseline

- [x] `server/modules/channels/instagram/instances.ts` criado para normalizacao e resolucao multi-instancia
- [x] `server/modules/channels/instagram/index.ts` e `server/modules/channels/instagram/README.md` criados para a fronteira inicial
- [x] `server/messaging/instagramInstances.ts` permanece como fachada de compatibilidade
- [x] `server/routes/messaging-webhooks.ts` passou a consumir o modulo de Instagram
- [x] Instagram SCS/Jundiai continuam oficiais; Instagram legado continua apenas como compatibilidade temporaria / fallback historico
- [x] Nenhum token, secret, QR, sessao ou config sensivel foi exposto
- [x] Docs, checklist e memoria atualizados para a fatia 10.1

## Fase 10.2 - Instagram webhook boundary + inbound normalization

- [x] Fase 10.2 executada na branch `refactor/channel-instagram-webhook-boundary`
- [x] `server/modules/channels/instagram/webhook.ts` criado para normalizacao e inbound
- [x] `server/modules/channels/instagram/index.ts` e `server/modules/channels/instagram/README.md` atualizados para a fronteira nova
- [x] `server/routes/messaging-webhooks.ts` continua compatível e consome o modulo de Instagram
- [x] Instagram SCS/Jundiai continuam oficiais; Instagram legado continua apenas como compatibilidade temporaria / fallback historico
- [x] Nenhum token, secret, QR, sessao ou config sensivel foi exposto
- [x] Docs, checklist e memoria atualizados para a fatia 10.2

## Fase 10.3 - Instagram diagnostics/settings boundary

- [x] Fase 10.3 executada na branch `refactor/channel-instagram-diagnostics-settings`
- [x] `server/modules/channels/instagram/diagnostics.ts` criado para o snapshot publico de diagnostics
- [x] `server/modules/channels/instagram/settings.ts` criado para merge e persistencia de settings sem sobrescrever secrets protegidos
- [x] `server/modules/channels/instagram/index.ts` e `server/modules/channels/instagram/README.md` atualizados para a fronteira nova
- [x] `server/routes/messaging.ts` continua compatível e usa a fronteira nova do modulo para o save de Instagram
- [x] Instagram SCS/Jundiai continuam oficiais; Instagram legado continua apenas como compatibilidade temporaria / fallback historico
- [x] Nenhum token, secret, QR, sessao ou config sensivel foi exposto
- [x] Docs, checklist e memoria atualizados para a fatia 10.3
- [x] Fase 11 continua bloqueada ate aprovacao explicita do Arquiteto

## Fase 10.4 - Instagram final parity closure + legacy compatibility note

- [x] Fase 10.4 executada na branch `refactor/instagram-final-parity-closure`
- [x] Fase 10 fechada como 10.1 + 10.2 + 10.3 + 10.4
- [x] `server/modules/channels/instagram/README.md` atualizado com a classificacao final
- [x] `Docs/Architecture/PARITY-MATRIX.md`, `Docs/Architecture/BIG-FILES-DECOMPOSITION.md` e `Docs/Architecture/FUNCTIONAL-FLOW-PARITY-MATRIX.md` atualizados para a classificacao final
- [x] `Memory/memory.md` e `Memory/memory.json` atualizados com a nota final de compatibilidade temporaria do legado
- [x] Instagram SCS/Jundiai continuam oficiais; Instagram legado continua apenas como compatibilidade temporaria / fallback historico
- [x] Instagram legado nao foi expandido nem recebeu feature nova
- [x] Nenhum token, secret, QR, sessao ou config sensivel foi exposto
- [x] Nenhuma remocao definitiva do legado foi feita agora por risco
- [x] Fase 11 continua bloqueada ate aprovacao explicita do Arquiteto

## Fase 11.1 - Outbox inventory + boundary proposal

- [x] `Docs/Architecture/OUTBOX-BOUNDARY-INVENTORY.md` criado
- [x] Arquivos atuais de outbox/retry/delivery inventariados
- [x] Estados `queued`, `processing`, `sent`, `failed` e `dead` mapeados com `dedupeKey`, `availableAt`, `attemptCount`, `lastError` e `processedAt`
- [x] Integracao com WhatsApp, Instagram, messaging-core e delivery adapters mapeada
- [x] Rotas/API impactadas listadas
- [x] Tabelas e campos envolvidos listados
- [x] Testes existentes e lacunas identificados
- [x] Proposta de fatias `11.2`, `11.3`, `11.4` e `11.5` registrada
- [x] Nenhum codigo funcional foi alterado
- [x] Fase 12 continua bloqueada

## Fase 11.2 - Outbox enqueue boundary

- [x] `server/modules/outbox/` criado para a fronteira inicial de enqueue
- [x] `server/modules/outbox/enqueue.ts` extraiu a montagem do draft de outbox
- [x] `server/modules/outbox/index.ts` e `server/modules/outbox/types.ts` criados para a fronteira nova
- [x] `server/modules/outbox/README.md` criado explicando o que fica dentro e fora da fatia
- [x] `server/messaging/actionOutbox.ts` continua compatível e usa a nova fronteira de enqueue
- [x] Status queued, dedupeKey, payload, availableAt, attemptCount, lastError e processedAt preservados
- [x] Processor, retry, dedupe e dead-letter nao foram alterados
- [x] Nenhum schema, migration, frontend, banco, deploy ou VPS foi tocado
- [x] `Docs/Architecture/OUTBOX-BOUNDARY-INVENTORY.md`, `Docs/Architecture/BIG-FILES-DECOMPOSITION.md`, `Docs/Architecture/PARITY-MATRIX.md`, `Docs/Architecture/FUNCTIONAL-FLOW-PARITY-MATRIX.md`, `Docs/Plans/Holiwater-Plano-Mestre-Executivo-V2.md`, `Memory/memory.md` e `Memory/memory.json` atualizados
- [x] Fase 11.3 continua bloqueada

## Fase 11.3 - Outbox processor / retry / dedupe boundary

- [x] `server/modules/outbox/processor.ts` criado para a busca e orchestracao do processamento
- [x] `server/modules/outbox/retry.ts` criado para as transicoes de retry e dead-letter do fluxo atual
- [x] `server/modules/outbox/dedupe.ts` criado para lookup por dedupe e deteccao de duplicate insert
- [x] `server/modules/outbox/index.ts` exporta enqueue, processor, retry e dedupe boundaries
- [x] `server/modules/outbox/README.md` atualizado para separar enqueue e processor/retry/dedupe
- [x] `server/messaging/actionOutbox.ts` continua compatível como fachada publica
- [x] Estados queued, processing, sent, failed e dead preservados
- [x] dedupeKey, availableAt, attemptCount, lastError e processedAt preservados
- [x] Processor, retry e dedupe extraidos sem alterar schema, migration, frontend, banco, deploy ou VPS
- [x] Dead-letter continua dentro da fronteira de retry; deliveryStatus separado ficou para fase futura
- [x] `server/modules/outbox/processor.test.ts`, `server/modules/outbox/retry.test.ts` e `server/modules/outbox/dedupe.test.ts` adicionados
- [x] `server/messaging/actionOutbox.test.ts` e `server/messaging/outbound.test.ts` continuam verdes
- [x] `Docs/Architecture/OUTBOX-BOUNDARY-INVENTORY.md`, `Docs/Architecture/BIG-FILES-DECOMPOSITION.md`, `Docs/Architecture/PARITY-MATRIX.md`, `Docs/Architecture/FUNCTIONAL-FLOW-PARITY-MATRIX.md`, `Docs/Plans/Holiwater-Plano-Mestre-Executivo-V2.md`, `Memory/memory.md` e `Memory/memory.json` atualizados
- [x] Fase 11.4 nao iniciada
- [x] Fase 12.5 concluida como fechamento final da Fase 12

## Fase 11.4 - Delivery status / dead-letter decision

- [x] Decisao documental registrada: `deadLetter` continua coberto por `server/modules/outbox/retry.ts`
- [x] Decisao documental registrada: `deliveryStatus` nao aparece hoje como fronteira real do outbox
- [x] `server/messaging/actionOutbox.ts` continua como fachada compativel
- [x] `server/messaging/outbound.ts` continua como consumidor/fluxo de delivery provider sem alteracao funcional
- [x] Estados `queued`, `processing`, `sent`, `failed` e `dead` seguem intactos
- [x] `dedupeKey`, `availableAt`, `attemptCount`, `lastError` e `processedAt` seguem preservados
- [x] Nenhum `deliveryStatus.ts` ou `deadLetter.ts` foi criado nesta fatia
- [x] Nenhum codigo funcional foi alterado
- [x] Nenhum schema, migration, frontend, banco, deploy ou VPS foi tocado
- [x] `Docs/Architecture/OUTBOX-BOUNDARY-INVENTORY.md`, `Docs/Architecture/BIG-FILES-DECOMPOSITION.md`, `Docs/Architecture/PARITY-MATRIX.md`, `Docs/Architecture/FUNCTIONAL-FLOW-PARITY-MATRIX.md`, `Docs/Plans/Holiwater-Plano-Mestre-Executivo-V2.md`, `Memory/memory.md` e `Memory/memory.json` atualizados
- [x] Fase 12.5 concluida como fechamento final da Fase 12

## Fase 11.5 - Final parity closure

- [x] Fase 11 formalmente fechada com 11.1, 11.2, 11.3, 11.4 e 11.5
- [x] Outbox boundary agora cobre enqueue, processor, retry e dedupe
- [x] `deadLetter` permanece em `server/modules/outbox/retry.ts`
- [x] `deliveryStatus` nao virou boundary separada nesta fase
- [x] Estados `queued`, `processing`, `sent`, `failed` e `dead` seguem intactos
- [x] `dedupeKey`, `availableAt`, `attemptCount`, `lastError` e `processedAt` seguem preservados
- [x] Nenhum `deliveryStatus.ts` ou `deadLetter.ts` foi criado nesta fase
- [x] Nenhum codigo funcional foi alterado
- [x] Nenhum schema, migration, frontend, banco, deploy ou VPS foi tocado
- [x] Docs, checklist e memoria atualizados para o fechamento final
- [x] Fase 12.5 concluida como fechamento final da Fase 12

## Fase 12.1 - IA publica / concierge - inventario e governanca

- [x] `Docs/Architecture/AI-CONCIERGE-BOUNDARY-INVENTORY.md` criado
- [x] Superficie atual de IA publica mapeada
- [x] `server/messaging/service.ts` e helpers relacionados registrados como facades compativeis da superficie atual
- [x] IA so sugere, compoe e classifica; acoes criticas exigem confirmacao, politica aprovada ou handoff humano
- [x] Fallback deterministico continua ativo sem `OPENAI_API_KEY`
- [x] Prompts, settings e credenciais mantidos fora de UI, docs, logs e payloads
- [x] Nenhum codigo funcional foi alterado
- [x] `Docs/Architecture/BIG-FILES-DECOMPOSITION.md`, `Docs/Architecture/PARITY-MATRIX.md`, `Docs/Architecture/FUNCTIONAL-FLOW-PARITY-MATRIX.md`, `Docs/Plans/Holiwater-Plano-Mestre-Executivo-V2.md`, `Memory/memory.md` e `Memory/memory.json` atualizados
- [x] Fase 12.2 concluida como primeira boundary funcional minima

## Fase 12.2 - IA publica / concierge - core boundary / governance helpers

- [x] `server/modules/ai/README.md` criado para documentar a boundary do concierge
- [x] `server/modules/ai/concierge/` criado com tipos, policy, guardrails e fallback deterministico
- [x] `server/messaging/replyGeneration.ts` continua compativel e usa o helper deterministico da nova boundary
- [x] `server/modules/ai/concierge/concierge.test.ts` criado e a boundary nova foi validada com testes focados
- [x] `server/messaging/service.ts` e helpers relacionados continuam como facades compativeis
- [x] IA continua limitada a sugerir, compor e classificar; acoes criticas seguem exigindo confirmacao explicita, politica aprovada ou handoff humano
- [x] Fallback deterministico continua ativo sem `OPENAI_API_KEY`
- [x] Prompts, settings e credenciais continuam fora de UI, docs, logs e payloads
- [x] Nenhum codigo funcional fora da boundary minima foi alterado
- [x] Nenhum frontend, schema, migration, banco, deploy ou VPS foi tocado
- [x] `Docs/Architecture/AI-CONCIERGE-BOUNDARY-INVENTORY.md`, `Docs/Architecture/BIG-FILES-DECOMPOSITION.md`, `Docs/Architecture/PARITY-MATRIX.md`, `Docs/Architecture/FUNCTIONAL-FLOW-PARITY-MATRIX.md`, `Docs/Plans/Holiwater-Plano-Mestre-Executivo-V2.md`, `Memory/memory.md` e `Memory/memory.json` atualizados
- [x] Fase 12.5 concluida como fechamento final da Fase 12

## Fase 12.3 - IA publica / concierge - prompts boundary

- [x] `server/modules/ai/prompts/` criado para a boundary pura de prompts
- [x] `server/modules/ai/prompts/index.ts`, `types.ts`, `publicReplyPrompt.ts`, `publicReplyPrompt.test.ts` e `README.md` criados
- [x] `server/messaging/replyGeneration.ts` continua compativel e delega a composicao do prompt para a nova boundary
- [x] O prompt manteve idioma, tom, URLs, links, horarios, endereco, greeting, house knowledge, coupon policy, intent instructions e bridgeContext
- [x] Nenhum prompt, secret, token ou credencial foi exposto
- [x] Nenhum comportamento publico mudou
- [x] Fallback deterministico continua preservado
- [x] Nenhuma acao critica foi habilitada
- [x] Nenhum frontend, schema, migration, banco, deploy ou VPS foi tocado
- [x] `Docs/Architecture/AI-CONCIERGE-BOUNDARY-INVENTORY.md`, `Docs/Architecture/BIG-FILES-DECOMPOSITION.md`, `Docs/Architecture/PARITY-MATRIX.md`, `Docs/Architecture/FUNCTIONAL-FLOW-PARITY-MATRIX.md`, `Docs/Plans/Holiwater-Plano-Mestre-Executivo-V2.md`, `Memory/memory.md` e `Memory/memory.json` atualizados
- [x] Fase 12.5 concluida como fechamento final da Fase 12

## Fase 12.4 - IA publica / concierge - tool-policy boundary

- [x] `server/modules/ai/tool-policy/` criado para a boundary pura de classificacao de acoes/ferramentas
- [x] `server/modules/ai/tool-policy/index.ts`, `types.ts`, `policy.ts`, `toolPolicy.test.ts` e `README.md` criados
- [x] Nenhuma ferramenta real foi executada e nenhum write foi criado por esta boundary
- [x] `server/modules/ai/concierge/` e `server/modules/ai/prompts/` continuam compativeis
- [x] IA continua limitada a sugerir, compor e classificar; acoes criticas seguem exigindo confirmacao, politica aprovada ou handoff humano
- [x] Fallback deterministico continua ativo sem `OPENAI_API_KEY`
- [x] Nenhum prompt, secret, token ou credencial foi exposto
- [x] Nenhum comportamento publico mudou
- [x] Nenhum frontend, schema, migration, banco, deploy ou VPS foi tocado
- [x] `Docs/Architecture/AI-CONCIERGE-BOUNDARY-INVENTORY.md`, `Docs/Architecture/BIG-FILES-DECOMPOSITION.md`, `Docs/Architecture/PARITY-MATRIX.md`, `Docs/Architecture/FUNCTIONAL-FLOW-PARITY-MATRIX.md`, `Docs/Plans/Holiwater-Plano-Mestre-Executivo-V2.md`, `Memory/memory.md` e `Memory/memory.json` atualizados
- [x] Fase 12.5 concluida como fechamento final da Fase 12

## Fase 12.5 - IA publica / concierge - final parity closure

- [x] Fase 12 formalmente fechada
- [x] 12.1, 12.2, 12.3, 12.4 e 12.5 registradas como concluidas
- [x] `server/modules/ai/concierge/` continua cobrindo policy, guardrails e fallback
- [x] `server/modules/ai/prompts/` continua cobrindo composicao pura do prompt publico
- [x] `server/modules/ai/tool-policy/` continua cobrindo classificacao/policy pura de acoes/ferramentas
- [x] `server/messaging/replyGeneration.ts` continua compativel
- [x] Comportamento publico, rotas, payloads e UX permanecem preservados
- [x] IA continua limitada a sugerir, compor e classificar
- [x] Nenhuma acao critica foi habilitada
- [x] Fallback deterministico sem `OPENAI_API_KEY` continua preservado
- [x] Nenhum prompt, secret, token ou credencial foi exposto
- [x] Nenhuma ferramenta real foi executada e nenhum write foi criado
- [x] Nenhum frontend, schema, migration, banco, deploy ou VPS foi tocado
- [x] `Docs/Architecture/AI-CONCIERGE-BOUNDARY-INVENTORY.md`, `Docs/Architecture/BIG-FILES-DECOMPOSITION.md`, `Docs/Architecture/PARITY-MATRIX.md`, `Docs/Architecture/FUNCTIONAL-FLOW-PARITY-MATRIX.md`, `Docs/Plans/Holiwater-Plano-Mestre-Executivo-V2.md`, `Docs/Plans/Holiwater-Plano-Mestre-Executivo-V2-checklist.md`, `Memory/memory.md` e `Memory/memory.json` atualizados
- [x] backlog futuro limitado a `server/modules/ai/safety/`, `server/modules/ai/audit/` e `server/modules/ai/reply-composer/`

## Fase 13.1 - Support agent inventory + governance boundary

- [x] `Docs/Architecture/SUPPORT-AGENT-BOUNDARY-INVENTORY.md` criado
- [x] Superficie atual de suporte interno mapeada
- [x] `server/routes/support.ts`, `server/routes/support.test.ts`, `shared/aiGovernance.ts`, `server/shared/aiGovernance.test.ts`, `server/modules/messaging/handoff/`, `server/modules/ai/tool-policy/` e `server/modules/ai/concierge/` registrados como superficie atual ou dependencias de governanca
- [x] `db_scan` classificado como leitura
- [x] `run_checklist` classificado como seguro
- [x] `fix_inconsistencies` classificado como aprovacao obrigatoria
- [x] Historico e auditoria mantidos como obrigatorios
- [x] Nenhum codigo funcional foi alterado
- [x] `Docs/Architecture/BIG-FILES-DECOMPOSITION.md`, `Docs/Architecture/PARITY-MATRIX.md`, `Docs/Architecture/FUNCTIONAL-FLOW-PARITY-MATRIX.md`, `Docs/Plans/Holiwater-Plano-Mestre-Executivo-V2.md`, `Memory/memory.md` e `Memory/memory.json` atualizados
- [x] Fase 13.2 concluida em `refactor/support-tools-history-scan-boundary`

## Fase 13.2 - Support tools/history/scan boundary

- [x] `server/modules/support/` criado
- [x] `server/modules/support/README.md` criado
- [x] `server/modules/support/index.ts` criado
- [x] `server/modules/support/types.ts` criado
- [x] `server/modules/support/tools.ts` criado
- [x] `server/modules/support/history.ts` criado
- [x] `server/modules/support/scan.ts` criado
- [x] `server/modules/support/tools.test.ts` criado
- [x] `server/modules/support/history.test.ts` criado
- [x] `server/modules/support/scan.test.ts` criado
- [x] `server/modules/support/chat.ts` criado
- [x] `server/modules/support/audit.ts` criado
- [x] `server/modules/support/chat.test.ts` criado
- [x] `server/modules/support/audit.test.ts` criado
- [x] `server/routes/support.ts` continua compativel
- [x] `GET /api/support/tools` preservado
- [x] `GET /api/support/history` preservado
- [x] `POST /api/support/scan` preservado
- [x] `POST /api/support/chat` preservado
  - [x] `db_scan` continua leitura
  - [x] `run_checklist` continua seguro
  - [x] `fix_inconsistencies` continua approval mandatory e nao entrou nesta fatia
  - [x] `support_messages` continua preservado
  - [x] `support_audit` e `support_messages` continuam obrigatorios
  - [x] fallback offline continua preservado
  - [x] redaction continua funcionando
  - [x] nenhum write novo foi criado
  - [x] nenhum segredo, token ou credencial foi exposto
  - [x] sem frontend, schema, migration, deploy ou VPS
- [x] Fase 13.3 concluida em `refactor/support-chat-audit-boundary`
  - [x] Fase 13.4 concluida em `refactor/support-approvals-fix-boundary`

### Fase 13.4 - Support approvals / fix_inconsistencies boundary

- [x] `server/modules/support/approvals.ts` criado
- [x] `server/modules/support/fixes.ts` criado
- [x] `server/modules/support/approvals.test.ts` criado
- [x] `server/modules/support/fixes.test.ts` criado
- [x] `server/routes/support.ts` continua compativel
- [x] `POST /api/support/tool` preservado
- [x] `db_scan` continua leitura
- [x] `run_checklist` continua seguro
- [x] `fix_inconsistencies` continua approval mandatory
- [x] `fix_inconsistencies` sem confirmacao continua retornando `409 approval_required`
- [x] `fix_inconsistencies` com confirmacao continua executando somente o sync de channels existente
- [x] Auditoria de bloqueio e execucao preservada
- [x] Redaction preservada em args, result e decision
- [x] Nenhum write novo foi criado
- [x] Nenhum segredo, token ou credencial foi exposto
- [x] Nenhum codigo funcional fora da boundary foi alterado
- [x] Sem frontend, schema, migration, deploy ou VPS
- [x] `Docs/Architecture/SUPPORT-AGENT-BOUNDARY-INVENTORY.md`, `Docs/Architecture/BIG-FILES-DECOMPOSITION.md`, `Docs/Architecture/PARITY-MATRIX.md`, `Docs/Architecture/FUNCTIONAL-FLOW-PARITY-MATRIX.md`, `Docs/Plans/Holiwater-Plano-Mestre-Executivo-V2.md`, `Memory/memory.md` e `Memory/memory.json` atualizados
- [x] Fase 13.5 concluida em `codex/support-final-parity-closure`

## Fase 13.5 - Support final parity closure

- [x] Fase 13 formalmente fechada
- [x] 13.1, 13.2, 13.3, 13.4 e 13.5 registradas como concluidas
- [x] `server/modules/support/` cobre tools, history, scan, chat, audit, approvals e fixes
- [x] `server/routes/support.ts` segue como fachada compatível
- [x] `GET /api/support/tools` preservado
- [x] `GET /api/support/history` preservado
- [x] `POST /api/support/scan` preservado
- [x] `POST /api/support/chat` preservado
- [x] `POST /api/support/tool` preservado
- [x] `db_scan` continua read-only
- [x] `run_checklist` continua safe
- [x] `fix_inconsistencies` continua approval mandatory
- [x] `fix_inconsistencies` sem confirmacao continua retornando `409 approval_required`
- [x] `fix_inconsistencies` continua limitado ao sync de channels existente
- [x] `support_audit` e `support_messages` continuam obrigatorios
- [x] Auditoria, historico e redaction preservadas
- [x] Nenhum segredo, token ou credencial foi exposto
- [x] Nenhum write novo fora do fluxo existente foi criado
- [x] Sem frontend, schema, migration, deploy ou VPS
- [x] Nenhuma proxima fase foi iniciada
- [x] `npm.cmd run check` passou
- [x] `npm.cmd test` passou
- [x] `npm.cmd run build` passou
- [x] `git diff --check` passou
- [x] `git diff --cached --check` passou
- [x] `Memory/memory.json` validado
- [x] `gh pr checks <PR> --watch` passou

## Fronteira de ambientes

- [x] `Docs/Operations/ENVIRONMENT-BOUNDARY.md` criado como fonte canonica da separacao Klaus/producao/V1 x LAB V2
- [x] `Docs/Operations/CURRENT-STATE.md` agora aponta leitores de LAB V2 para a fronteira canonica antes de qualquer acao
- [x] Grafia canonica `holywater-lab-v2` consolidada nos docs permitidos
- [x] Runbooks LAB atualizados para reforcar que Klaus continua bloqueada para V2

## Fase 14.1 - Database integrity inventory + migration baseline

- [x] `Docs/Architecture/DATABASE-INTEGRITY-INVENTORY.md` criado
- [x] `server/db/schema.ts`, `server/db/index.ts`, `server/db/migrate.ts`, `server/db/migrate.test.ts`, `server/db/migrationJournal.test.ts`, `drizzle/` e `drizzle/meta/_journal.json` inventariados
- [x] Tabelas protegidas mapeadas: `users`, `settings`, `customers`, `dining_rooms`, `table_groups`, `tables`, `reservations`, `waitlist`, `coupons`, `restaurant_events`, `support_audit`, `support_messages`, `memory_short`, `memory_long`, `messaging_channels`, `messaging_contacts`, `messaging_channel_identities`, `messaging_conversations`, `messaging_messages`, `messaging_preferences`, `messaging_alerts`, `messaging_action_outbox`, `manager_contacts`, `manager_tasks` e `manager_documents`
- [x] Relacoes criticas documentadas entre reservas, mesas, fila, assign, messaging, outbox, support, channels e manager
- [x] `table_groups.anchorTableId` registrado como lacuna de integridade atual
- [x] `settings.value` e `messaging_channels.config` registrados como superficies sensiveis
- [x] Nenhum schema foi alterado
- [x] Nenhuma migration foi criada ou executada
- [x] Nenhum banco real foi tocado e nenhum dado real foi acessado ou exposto
- [x] `Docs/Architecture/DATA-FIELD-INVENTORY.md`, `Docs/Architecture/BIG-FILES-DECOMPOSITION.md`, `Docs/Architecture/PARITY-MATRIX.md`, `Docs/Architecture/FUNCTIONAL-FLOW-PARITY-MATRIX.md`, `Docs/Plans/Holiwater-Plano-Mestre-Executivo-V2.md`, `Memory/memory.md` e `Memory/memory.json` atualizados
- [x] Fase 14.2 permanece bloqueada ate prova do baseline

## Fase 14.2 - Database baseline proof / integrity verification

- [x] `Docs/Operations/DATABASE-BASELINE-PROOF.md` criado
- [x] `Docs/Operations/PROGRAM-REGRESSION-SMOKE-MATRIX.md` criado
- [x] `Docs/Architecture/DATABASE-INTEGRITY-INVENTORY.md` cruzado com `server/db/schema.ts`, `server/db/migrate.ts`, `drizzle/*.sql`, `drizzle/meta/_journal.json` e `Docs/Architecture/DATA-FIELD-INVENTORY.md`
- [x] Baseline de schema, migrations, journal e campos protegidos provado documentalmente
- [x] Matriz formal de smoke/regressao do programa criada com classificacao `automated-covered`, `manual-smoke-needed`, `post-deploy-needed` e `blocked`
- [x] Relacoes FK-backed e application-governed separadas no relatorio de prova
- [x] `table_groups.anchorTableId` manteve-se como lacuna nao corrigida
- [x] `settings.value` e `messaging_channels.config` permaneceram como superficies sensiveis
- [x] Nenhum schema foi alterado
- [x] Nenhuma migration foi criada ou executada
- [x] Nenhum banco real foi tocado e nenhum dado real foi acessado ou exposto
- [x] Nenhum seed real foi criado
- [x] `Docs/Architecture/BIG-FILES-DECOMPOSITION.md`, `Docs/Architecture/PARITY-MATRIX.md`, `Docs/Architecture/FUNCTIONAL-FLOW-PARITY-MATRIX.md`, `Docs/Plans/Holiwater-Plano-Mestre-Executivo-V2.md`, `Memory/memory.md` e `Memory/memory.json` atualizados
- [x] Fase 14.3 registrada como docs-only migration design gate, com Fase 14.4 aberta como auditoria read-only / orphan-anchor proof

## Fase 14.3 - Database migration scope / rollback-backfill plan

- [x] `Docs/Operations/DATABASE-MIGRATION-SCOPE-PLAN.md` criado
- [x] `table_groups.anchorTableId` confirmado como primeira migration candidata recomendada
- [x] Delta de schema documentado sem implementacao
- [x] Impacto em `table_groups`, `tables`, merge/split/vacate`, floor map, reservas ligadas a mesas e smoke de Mesas documentado
- [x] Backfill, rollback e validacoes pre e pos migration documentados
- [x] Nenhum schema foi alterado
- [x] Nenhuma migration foi criada ou executada
- [x] Nenhum banco real foi tocado e nenhum seed real foi criado
- [x] `Docs/Operations/DATABASE-BASELINE-PROOF.md`, `Docs/Operations/PROGRAM-REGRESSION-SMOKE-MATRIX.md`, `Docs/Architecture/DATABASE-INTEGRITY-INVENTORY.md`, `Docs/Architecture/DATA-FIELD-INVENTORY.md`, `Docs/Architecture/PARITY-MATRIX.md`, `Docs/Architecture/FUNCTIONAL-FLOW-PARITY-MATRIX.md`, `Docs/Architecture/BIG-FILES-DECOMPOSITION.md`, `Docs/Plans/Holiwater-Plano-Mestre-Executivo-V2.md`, `Memory/memory.md` e `Memory/memory.json` atualizados
- [x] Fase 14.4 aberta como auditoria read-only / orphan-anchor proof em `hardening/database-orphan-anchor-audit`

## Fase 14.4 - Pre-migration read-only audit / orphan-anchor proof

- [x] `server/modules/database-integrity/README.md` criado
- [x] `server/modules/database-integrity/index.ts` criado
- [x] `server/modules/database-integrity/orphanAnchorAudit.ts` criado
- [x] `server/modules/database-integrity/orphanAnchorAudit.test.ts` criado
- [x] Auditoria read-only de `table_groups.anchorTableId` criada e testada com dados fake
- [x] Status `ok` e `blocked` documentados
- [x] Nenhum schema foi alterado
- [x] Nenhuma migration foi criada ou executada
- [x] Nenhum banco real foi tocado e nenhum dado real foi corrigido
- [x] `Docs/Operations/DATABASE-BASELINE-PROOF.md`, `Docs/Operations/DATABASE-MIGRATION-SCOPE-PLAN.md`, `Docs/Architecture/DATABASE-INTEGRITY-INVENTORY.md`, `Docs/Architecture/DATA-FIELD-INVENTORY.md`, `Docs/Architecture/PARITY-MATRIX.md`, `Docs/Architecture/FUNCTIONAL-FLOW-PARITY-MATRIX.md`, `Docs/Architecture/BIG-FILES-DECOMPOSITION.md`, `Docs/Plans/Holiwater-Plano-Mestre-Executivo-V2.md`, `Memory/memory.md` e `Memory/memory.json` atualizados
- [x] Fase 14.7 nao iniciada

## Fase 14.5 - Database read-only audit runner / operational gate

- [x] `server/modules/database-integrity/orphanAnchorAuditRunner.ts` criado
- [x] `server/modules/database-integrity/orphanAnchorAuditRunner.test.ts` criado
- [x] `Docs/Operations/DATABASE-READONLY-AUDIT-RUNBOOK.md` criado
- [x] Runner read-only coleta somente `table_groups.id`, `table_groups.anchorTableId` e `tables.id`
- [x] Runner chama o helper puro e retorna `ok` ou `blocked`
- [x] Runner nao executa write, nao cria rota e nao roda automaticamente
- [x] Nenhum schema foi alterado
- [x] Nenhuma migration foi criada ou executada
- [x] Nenhum banco real foi tocado e nenhum dado real foi corrigido
- [x] `Docs/Operations/DATABASE-BASELINE-PROOF.md`, `Docs/Operations/DATABASE-MIGRATION-SCOPE-PLAN.md`, `Docs/Operations/PROGRAM-REGRESSION-SMOKE-MATRIX.md`, `Docs/Architecture/DATABASE-INTEGRITY-INVENTORY.md`, `Docs/Architecture/DATA-FIELD-INVENTORY.md`, `Docs/Architecture/PARITY-MATRIX.md`, `Docs/Architecture/FUNCTIONAL-FLOW-PARITY-MATRIX.md`, `Docs/Architecture/BIG-FILES-DECOMPOSITION.md`, `Docs/Plans/Holiwater-Plano-Mestre-Executivo-V2.md`, `Memory/memory.md` e `Memory/memory.json` atualizados
- [x] Fase 14.7 nao iniciada

## Fase 14.6 - Read-only audit execution gate package

- [x] `Docs/Operations/DATABASE-READONLY-AUDIT-AUTHORIZATION.md` criado
- [x] `Docs/Operations/DATABASE-READONLY-AUDIT-RUNBOOK.md` atualizado com o pacote de autorizacao
- [x] `Docs/Operations/DATABASE-MIGRATION-SCOPE-PLAN.md` atualizado para exigir o pacote antes de qualquer execucao futura
- [x] `Docs/Operations/DATABASE-BASELINE-PROOF.md` atualizado para apontar o pacote de autorizacao
- [x] `Docs/Operations/PROGRAM-REGRESSION-SMOKE-MATRIX.md` atualizado sem mudar a classificacao de smoke
- [x] `Docs/Architecture/DATABASE-INTEGRITY-INVENTORY.md`, `Docs/Architecture/DATA-FIELD-INVENTORY.md`, `Docs/Architecture/PARITY-MATRIX.md`, `Docs/Architecture/FUNCTIONAL-FLOW-PARITY-MATRIX.md`, `Docs/Architecture/BIG-FILES-DECOMPOSITION.md`, `Docs/Plans/Holiwater-Plano-Mestre-Executivo-V2.md`, `Memory/memory.md` e `Memory/memory.json` atualizados
- [x] Nenhum código funcional foi tocado
- [x] Nenhum schema foi alterado
- [x] Nenhuma migration foi criada ou rodada
- [x] Nenhum banco real foi tocado
- [x] Auditoria real nao foi executada
- [x] Nenhum dado foi corrigido
- [x] Nenhuma rota publica foi criada
- [x] Sem deploy e sem VPS
- [x] Fase 14.7 nao iniciada

## Fase 14.7 - Read-only audit window plan

- [x] `Docs/Operations/DATABASE-READONLY-AUDIT-WINDOW-PLAN.md` criado
- [x] `Docs/Operations/DATABASE-READONLY-AUDIT-EVIDENCE-TEMPLATE.md` criado
- [x] `Docs/Operations/DATABASE-READONLY-AUDIT-RUNBOOK.md` atualizado com a janela futura e o template sanitizado
- [x] `Docs/Operations/DATABASE-READONLY-AUDIT-AUTHORIZATION.md` atualizado com a referencia ao plano e ao template
- [x] `Docs/Operations/RELEASE-LOG.md` recebeu entrada docs-only
- [x] `ENVIRONMENT-BOUNDARY.md` continua como referencia canonica antes de qualquer execucao real
- [x] Klaus continua bloqueada para V2
- [x] LAB V2 continua como `45.39.210.196 / holywater-lab-v2 / deploy / /opt/holiwater-lab`
- [x] `ok` nao autoriza migration automaticamente
- [x] `blocked` nao autoriza correcao automatica de dados
- [x] A execucao real continua bloqueada ate autorizacao humana explicita
- [x] Nenhum banco real foi tocado
- [x] Nenhuma migration foi criada ou rodada
- [x] Nenhum deploy ou VPS foi tocado

## Fechamento documental - normalizacao/dedupe de telefone BR

- [x] PR #63 centralizou a canonicalizacao BR de telefone em customers, reservations, waitlist, messaging e Telegram manager
- [x] PR #64 preservou `input.phone` como identidade autoritativa no site-chat/reservationConversation
- [x] O LAB foi atualizado para `b55a6b8ec0d6eafa3da73540b2b9d1a60219ea86`
- [x] O smoke final do site-chat/messaging passou com `+55`, sem `+` e formato local BR convergindo para o mesmo customer/contact
- [x] Duplicados antigos do LAB foram mantidos intactos por decisao de escopo
- [x] Cleanup de dados historicos permanece em gate separado
- [x] Nenhum schema, migration, deploy, VPS, banco real ou secret foi tocado

## Fechamento documental - RBAC messaging conversations

- [x] PR #66 fechou o gap de RBAC em `GET /api/messaging/conversations`
- [x] `viewer` foi bloqueado em `GET /api/messaging/conversations`; `admin`, `manager`, `support` e `attendant` permaneceram permitidos
- [x] O LAB foi atualizado para `2c61c45dc43a0f4a27f2e5d07a4729e4a93059c3` e a matriz final validou `200/200/200/200/403/401/401`
- [x] Nenhuma migration, schema change, deploy, toque em Klaus ou exposicao de secret ocorreu

### Archived Phase 5.3 - merge / split / vacate (historical copy)

- [x] `server/modules/tables/merge.ts` created
- [x] `server/modules/tables/split.ts` created
- [x] `server/modules/tables/vacate.ts` created
- [x] `server/modules/tables/service.ts` delegates merge, split and vacate routes
- [x] `server/modules/tables/index.ts` exports merge, split and vacate boundaries
- [x] Phase 5.3 validations executed

- [x] Stop after Phase 5.3
- [x] Do not advance to Phase 5.4 without Architect approval
