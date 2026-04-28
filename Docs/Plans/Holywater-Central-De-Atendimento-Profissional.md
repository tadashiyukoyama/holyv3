# Holywater Central de Atendimento Profissional

## Status de execucao
- Status: completed
- Created: 2026-04-18
- Base publica: `https://meugerenciador.pro`
- App deploy target: `app.meugerenciador.pro`
- Source of truth: repository oficial em `holyoficialcelso`

## Objetivo
Transformar o motor atual em uma central de atendimento realmente inteligente, mantendo as rotas existentes e sem inventar rota nova desnecessaria.

## Estado real do app
- O atendimento publico ainda vinha com viés para Jundiai em partes do fluxo
- A reserva ainda podia confundir casa, nome, data e hora
- Eventos e contexto de casa precisavam ficar mais bem separados por unidade
- O handoff humano precisava de contexto melhor para parecer fila real de atendimento

## Escopo
- Compreensao por IA estruturada
- Validacao por regras explicitas
- Execucao por ferramentas internas existentes
- Reserva por casa
- Horarios, lotacao, cardapio e eventos por casa
- Handoff humano profissional
- Tom por canal: site, WhatsApp e Instagram

## Etapas

### 1. Contrato interno da IA e orquestrador de decisao
- O que muda: a IA passa a produzir analise estruturada com intencao, casa, confianca, dados faltantes e proxima acao
- Como testar: unit tests para a analise e regressao de mensagens ambguas
- Como validar: conferir se o motor nao depende de chute para decidir o fluxo
- O que atualizar em docs e memoria: salvar o plano e a auditoria do atendimento
- Estado: concluida

### 2. Selecao de casa, intencao e slot filling com regras de seguranca
- O que muda: a casa nao depende mais do brand_name global e o fluxo de reserva nao aceita casa como nome nem hora como nome
- Como testar: casos para `sao caetano`, `jundiai`, `12`, `12h`, `12:00`, `amanha`
- Como validar: conferir que a unidade correta e escolhida sem enviesar tudo para Jundiai
- O que atualizar em docs e memoria: registrar a correcao estrutural e a protecao de nomes
- Estado: concluida

### 3. Reserva, horarios, lotacao, cardapio e eventos orientados por ferramentas
- O que muda: reserva guiada por contexto e eventos/catálogo por casa
- Como testar: fluxos de horas, menu, eventos e reserva por unidade
- Como validar: conferir que Jundiai, SCS e cervejaria usam o mesmo motor e dados corretos
- O que atualizar em docs e memoria: registrar a persistencia por casa e a separacao de eventos
- Estado: concluida

### 4. Handoff humano, memoria, canal e tom
- O que muda: o atendimento humano recebe contexto util e cada canal recebe estilo adequado
- Como testar: handoff por mensagem direta, tom de WhatsApp, Instagram e site
- Como validar: conferir que a conversa nao parece travada e que o contexto chega ao humano
- O que atualizar em docs e memoria: registrar a trilha de atendimento humano
- Estado: concluida

### 5. Validacao final com testes e cenarios ambiguos
- O que muda: regressao automatizada e validacao dos cenarios mais arriscados
- Como testar: `npm.cmd run check` e `npm.cmd test`
- Como validar: conferir que a suite fica verde e que os casos de casa/nome/hora nao voltam
- O que atualizar em docs e memoria: registrar o fechamento da etapa
- Estado: concluida

## Interrupcao
- Se houver nova interrupcao, salvar o estado atual antes de mudar o rumo
- Retomar do ponto exato onde parou

## Criterio de conclusao
- Todas as etapas executadas
- Testes e validacoes concluidos
- Docs atualizados
- Usuario informado no fim

## Resultado final
- Status: completed
- O atendimento publico ficou estruturado em IA + regras + ferramentas
- A validacao da reserva e da separacao de casas foi fechada na base local
- A suite de testes passou antes do deploy
