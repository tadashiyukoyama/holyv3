# Auditoria Fase 1 - Profissionalizacao dos Chats Enterprise

## Data
- 2026-04-23

## Escopo auditado
- WhatsApp
- Site chat
- Instagram
- Nucleo publico em `server/messaging`
- Webhooks em `server/routes/messaging-webhooks.ts`
- Saida externa em `server/messaging/outbound.ts`
- Estado em `server/messaging/conversationState.ts`
- Fluxo principal em `server/messaging/service.ts`

## Achados objetivos

### Entrada por canal
- WhatsApp e Instagram entram por `server/routes/messaging-webhooks.ts`.
- Site chat entra pelo mesmo endpoint publico ou por rotas publicas que chamam `ingestPublicMessage`.
- Telegram executivo segue rota separada e nao entra no nucleo deste plano.

### Webhook
- O webhook publico ainda chama `ingestPublicMessage` diretamente dentro do request HTTP.
- A correcao emergencial ja adicionou `try/catch` no webhook publico, reduzindo risco de crash.
- Ainda nao existe uma fila inbound dedicada antes do processamento conversacional.
- Consequencia: uma chamada de provider ainda pode ficar presa em processamento longo, OpenAI, DB ou envio externo.

### Idempotencia inbound
- Existe protecao por `externalMessageId` em `ingestPublicMessage` e `appendMessage`.
- A correcao emergencial passou a reconhecer duplicidade aninhada em `DrizzleQueryError.cause`.
- Ainda nao existe tabela/evento bruto de inbound com status `received`, `processing`, `processed`, `dead`.
- Consequencia: duplicidade esta melhor tratada, mas ainda nao existe trilha completa de intake.

### Outbound
- `server/messaging/outbound.ts` envia WhatsApp Cloud API, Instagram Direct e webhooks externos.
- Existe retry curto no transporte.
- O outbound do cliente e gravado em `messaging_messages` depois do dispatch.
- Existe `retryPublicOutboundMessage`.
- Ainda nao ha outbox dedicada de resposta publica antes do envio externo.
- Consequencia: se o provider oscila no momento da resposta, o sistema registra falha, mas ainda nao opera como outbox enterprise completa.

### Outbox de acao
- Existe `server/messaging/actionOutbox.ts`.
- A outbox atual cobre acoes gerenciais, principalmente notificacoes/side effects.
- Nao cobre todo o inbound publico nem toda resposta publica como pipeline central.

### Estado conversacional
- Existe `server/messaging/conversationState.ts` com `houseKey`, `serviceSector`, `lastIntent`, `lastAction`, dados de ultima reserva e timestamps.
- Existem drafts separados em preferencias para reserva, service capture e candidatura.
- O estado principal ainda e generico, nao uma state machine por intencao.
- `encerrar` limpa drafts de reserva e service capture, mas o risco principal e metadado antigo de unidade/contexto permanecer na conversa se nao for limpo de forma centralizada.

### IA, policy e deterministic fallback
- Existe `assistantBrain.ts` com OpenAI e fallback deterministico.
- Existe `conversationPolicy.ts`, `publicConversationOrchestrator.ts`, `publicReplyRouting.ts` e `responseComposer.ts`.
- A separacao ja comecou, mas ainda ha log real com `analysisSource: deterministic` em fluxos publicos.
- O deterministico ainda funciona como caminho operacional quando OpenAI nao responde ou nao ha chave.

### Dados reais e dominios
- Reserva foi extraida para `reservationConversation.ts`.
- Vagas/trabalhe conosco existem em `careerConversation.ts`.
- Service sector existe em `serviceSectorConversation.ts`.
- Cardapio/horarios/localizacao/eventos passam por `publicResponseTools.ts` e conhecimento auxiliar.
- Ainda falta um contrato unico formal de ferramentas de dominio e resultado estruturado comum.

### Central operacional
- Existem eventos realtime para mensagem criada, conversa atualizada e entrega alterada.
- Ja houve ajuste anterior de auto-scroll/som/unread segundo memoria.
- Precisa validacao real novamente apos as mudancas de pipeline.

## Riscos priorizados
1. Webhook ainda processa fluxo completo diretamente.
2. Estado antigo de conversa ainda pode contaminar intencao nova.
3. Resposta publica ainda nao usa outbox dedicada antes do envio.
4. Fallback deterministico ainda aparece em fluxo publico real.
5. Falta contrato formal unico para inbound/outbound normalizado e capacidades por canal.
6. Falta regressao E2E por transcript real para impedir retorno de bugs antigos.

## Conclusao da Fase 1
A Fase 1 esta concluida como auditoria tecnica. O proximo passo correto e iniciar a Fase 2/4 em fatias seguras:
- formalizar contrato unico de mensagem/capacidade por canal;
- endurecer limpeza e isolamento de estado;
- depois migrar webhook para intake/fila sem quebrar os canais existentes.

