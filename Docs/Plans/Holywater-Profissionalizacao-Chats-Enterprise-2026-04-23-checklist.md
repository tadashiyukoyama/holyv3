# Checklist - Profissionalizacao dos Chats Enterprise

## Status geral
- [x] Plano aprovado para execucao
- [x] Escopo confirmado: WhatsApp, site chat e Instagram
- [x] Telegram executivo incorporado como trilha de profissionalizacao operacional
- [x] Checkpoints registrados entre fases
- [x] Deploy final validado na VPS
- [x] Expansao aprovada: funcionalidades executivas premium
- [x] Expansao aprovada: revisao premium de avisos e alertas

## Handoff entre sessoes
- [x] Goal operacional salvo no plano principal
- [x] Ponto de partida atual salvo no plano principal
- [x] Ordem de retomada salva no plano principal
- [x] Arquivos-chave salvos no plano principal
- [x] Comandos iniciais de validacao salvos no plano principal
- [x] Proximo agente confirmou `git status --short` antes de mexer
- [x] Proximo agente confirmou fase ativa antes de implementar
- [x] Proximo agente atualizou checklist apos a primeira fatia concluida
- [x] Proximo agente atualizou `Memory/memory.md` apos checkpoint relevante

## Fase ativa inicial
- [x] Fase inicial definida como Fase 1 - Auditoria tecnica e mapa de risco
- [x] Fase 1 iniciada
- [x] Fase 1 concluida
- [x] Fase 2 liberada somente depois da Fase 1 validada
- [x] Fase 2 concluida
- [x] Fase 3 iniciada
- [x] Fase 11 iniciada
- [x] Fase 12 iniciada

## Fase 1 - Auditoria tecnica e mapa de risco
- [x] Mapear entrada WhatsApp
- [x] Mapear entrada site chat
- [x] Mapear entrada Instagram
- [x] Mapear caminhos deterministas
- [x] Mapear estado persistido por conversa
- [x] Mapear outbound/retry atual
- [x] Salvar relatorio de riscos reais

## Fase 2 - Contrato unico de mensagem
- [x] Criar ou consolidar `NormalizedInboundMessage`
- [x] Criar ou consolidar `NormalizedOutboundMessage`
- [x] Criar `ChannelCapabilities`
- [x] Normalizar texto, botoes e quick replies
- [x] Normalizar metadata basica
- [x] Normalizar anexos
- [x] Cobrir WhatsApp com teste de contrato normalizado
- [x] Cobrir site chat com teste de contrato normalizado
- [x] Cobrir Instagram com teste onde possivel

## Fase 3 - Intake idempotente e fila inbound
- [x] Webhook grava evento bruto e responde rapido
- [x] Idempotency key por provider/canal
- [x] Fila inbound via action outbox existente
- [x] Worker com retry
- [x] Dead-letter para falha permanente
- [x] Teste de mensagem duplicada
- [x] Teste de payload invalido
- [x] Teste de duas mensagens em sequencia
- [x] Health continua verde apos erro

## Fase 4 - Estado conversacional profissional
- [x] Estado `reservation`
- [x] Estado `menu`
- [x] Estado `hours`
- [x] Estado `events`
- [x] Estado `jobs`
- [x] Estado `human_handoff`
- [x] Estado `general`
- [x] TTL por rascunho
- [x] Encerrar limpa rascunhos e handoff
- [x] Troca de assunto pausa rascunho
- [x] Retomada/cancelamento explicitados
- [x] Teste `reserva -> cardapio`
- [x] Teste `encerrar -> cardapio`
- [x] Teste `sim` sem acao pendente

## Fase 5 - Orquestrador IA-first com policy
- [x] Contrato de entrada da IA separado por regras, contexto, memoria curta e dados reais
- [x] Saida estruturada da IA
- [x] Policy engine valida a decisao
- [x] Ferramenta executa acao real
- [x] Fallback deterministico marcado como contingencia
- [x] Logs separam IA, policy e ferramenta
- [x] Teste de pergunta composta
- [x] Teste de pergunta de produto com resposta consultiva

## Fase 6 - Ferramentas de dominio e dados reais
- [x] Cardapio por unidade
- [x] Horarios por unidade
- [x] Eventos
- [x] Reservas
- [x] Vagas/trabalhe conosco
- [x] Handoff humano
- [x] Notificacao gerencial
- [x] Reserva grande alerta gerente sem bloquear se houver capacidade
- [x] Teste de link correto por unidade
- [x] Teste de cadastro de vaga e alerta Telegram

## Fase 7 - Composer premium e interatividade
- [x] Guia de tom por canal
- [x] Composer com proximo passo
- [x] Emojis moderados
- [x] Botoes WhatsApp principais
- [x] Botao encerrar conversa
- [x] Botoes site quando suportado
- [x] Instagram com resposta natural curta
- [x] Teste de pergunta sobre cerveja
- [x] Teste de cardapio sem loop de reserva
- [x] Teste anti-repeticao

## Fase 8 - Outbox e entrega confiavel
- [x] Outbound persistente
- [x] Retry com backoff
- [x] Status normalizado
- [x] Provider error salvo
- [x] Diagnostico por canal no painel
- [x] Teste de token invalido
- [x] Teste de retry sem duplicar
- [x] Teste de falha permanente sem loop

## Fase 9 - Central operacional em tempo real
- [x] Unread por conversa
- [x] Auto-scroll confiavel
- [x] Som configuravel
- [x] Indicador de canal/status
- [x] Painel de saude por canal
- [x] Filtro de travadas/erro/humano
- [x] Resumo operacional de novas/humano/erro/fila
- [x] Indicador de frescor do realtime
- [x] Atalho de teclado para resposta humana
- [x] Teste de inbound sem refresh
- [x] Teste de som em nova mensagem
- [ ] Teste operacional prolongado da central sem atraso perceptivel

## Fase 10 - Testes E2E e regressao
- [x] Transcripts reais anonimizados
- [x] Regressao de duplicidade WhatsApp
- [x] Regressao de troca de assunto
- [x] Regressao de reserva
- [x] Regressao de cardapio
- [x] Regressao de horarios
- [x] Regressao de vagas
- [x] Regressao de handoff
- [x] `npm test`
- [x] `npm run build`
- [ ] Smoke local quando DB disponivel
- [x] Smoke VPS
- [x] Resultado registrado

## Fase 11 - Telegram executivo profissional
- [x] State machine explicita para fluxos guiados
- [x] Materializacao deterministica de `menu_remove`
- [x] Materializacao deterministica de `menu_edit`
- [x] Materializacao deterministica de `public_message`
- [x] Pending state so limpa apos resolucao real
- [x] Rascunho persistente por tarefa
- [x] Caixa de entrada executiva
- [x] Modo operador
- [x] Atalhos executivos
- [x] Teste E2E `editar item`
- [x] Teste E2E `remover item`
- [x] Teste E2E `eventos`
- [x] Teste E2E `enviar mensagem`
- [ ] Trace real validado sem `actionCount` incoerente

## Fase 12 - Alertas, avisos e experiencia executiva premium
- [x] Novo padrao de formatacao para alertas Telegram
- [x] Confirmacoes executivas curtas e claras
- [x] Alertas de reservas grandes com dados completos
- [x] Alertas inteligentes de erro operacional
- [x] Alertas inteligentes de capacidade critica
- [x] Auditoria executiva antes/depois
- [x] Undo seguro da ultima alteracao
- [x] Fila de aprovacao para acoes sensiveis
- [ ] Teste real de legibilidade dos alertas
- [ ] Teste real de resumo executivo pos-acao

## Bloqueadores obrigatorios
- [x] Nenhum webhook publico pode derrubar o processo
- [x] Nenhum canal publico pode ficar sem resposta silenciosa sem erro rastreavel
- [x] Nenhuma acao mutavel pode executar duas vezes por mensagem duplicada
- [x] Nenhuma resposta de cardapio pode herdar unidade antiga sem evidencia
- [x] Nenhum encerramento pode manter rascunho preso
- [x] Nenhum fallback deterministico pode ser a experiencia normal do cliente
