# Holywater Central de Atendimento - Rebuild Enterprise

## Status de execucao
- Status: ativo
- Created: 2026-04-21
- Base real: repo `C:\HolywaterJundiai\Source\holywater-reservas`
- Escopo atual: site chat, WhatsApp e Instagram
- Fora do escopo por ora: Telegram executivo
- Fonte de verdade operacional: VPS viva com `holyoficialcelso-app.service`

## Checkpoint atual
- Primeira passada de premium tone aplicada localmente: respostas publicas, contrato de voz por canal e prompt de reescrita agora sao mais consultivos e menos roboticos.
- Validacao local concluida para os arquivos alterados neste checkpoint com testes focados e `npm run build` passando.
- Auditoria dos fallbacks deterministas restantes registrada em [Holywater-Central-Atendimento-Rebuild-Enterprise-audit.md](C:/HolywaterJundiai/Source/holywater-reservas/Docs/Plans/Holywater-Central-Atendimento-Rebuild-Enterprise-audit.md).
- Fallbacks genericos de ajuda e clarificacao foram centralizados em `server/messaging/fallbackReplies.ts` para reduzir drift e dar uma unica fonte de fallback.
- O contrato de decisao agora entra na auditoria com `missingFields`, `needsClarification`, `confirmationRequired`, `responseSummary` e `executionSummary`.
- O planner agora expõe o contrato completo com `missingFields`, `responseSummary` e `executionSummary`, e a auditoria consome esses campos como primeira fonte.
- A policy publica agora carrega `confirmationRequired` de forma explicita e testada.
- A regra de confirmacao mutavel foi centralizada em `server/messaging/conversationPolicy.ts` e reutilizada pelo analisador.
- A decisao final da resposta publica foi extraida para `server/messaging/publicReplyRouting.ts`, reduzindo o acoplamento do `service.ts` com o roteamento de resposta.
- Policy e roteamento agora entram juntos em `server/messaging/publicConversationOrchestrator.ts`, e o `service.ts` passou a delegar para esse plano unico antes de compor a resposta.
- O composer final agora usa o intent decidido pelo planner da IA em vez de inferir pelo texto cru, reduzindo mais uma superficie deterministica.
- O `finalizeReply` tambem parou de inferir intent pelo texto cru e passou a seguir o intent planejado pela IA quando nao ha override explicito.
- A auditoria agora registra `routeTag` para enxergar qual trilha publica foi usada na conversa.
- A camada de notificacao do gerente ganhou outbox persistente em `messaging_action_outbox`, com processamento e retry desacoplados da escrita principal.
- O helper de notificacao do gerente foi separado em `server/messaging/managerNotifications.ts`, e a leitura de settings foi extraida para `server/messaging/settings.ts`.
- Reservas grandes deixam de ser barradas por tamanho quando ainda existe capacidade na casa/hora/data; o sistema agora registra a reserva e avisa o gerente.
- O compositor final agora recebe `missingFields`, `responseSummary` e `executionSummary` para manter a resposta premium alinhada com o plano.
- O classificador de urgencia do setor foi endurecido para nao disparar alerta por palavras comuns como "agora" ou "ja", reduzindo handoffs e avisos falsos.
- Proxima etapa: reduzir e isolar os fallbacks deterministas restantes sem reabrir o ajuste de tom ja fechado.
- Em andamento: o roteamento final da resposta publica foi extraido para `server/messaging/publicReplyRouting.ts` para manter o `service.ts` mais fino e mais proximo do modelo orquestrador.
- O bloco grande de conversa de setor/servico foi extraido para `server/messaging/serviceSectorConversation.ts`; o bloco de reservas segue como o principal restante dentro de `service.ts`.

## Fluxo de trabalho
- Estudar o app real antes de mexer.
- Salvar o plano antes da execucao.
- Executar uma etapa por vez.
- Em cada etapa: implementar, testar, validar, atualizar docs e memoria.
- Nao considerar pronto sem validacao real no ambiente vivo quando a etapa depender disso.
- Se houver regressao, salvar o estado atual antes de seguir.
- Se surgir uma decisao de produto, parar e pedir aprovacao.

## Objetivo
Reconstruir o atendimento premium da Holy Water para que site chat, WhatsApp e Instagram se comportem como uma central enterprise unica, com IA como voz principal, backend como executor e uma experiencia humana, consultiva, interativa e consistente.

O alvo pratico e:
- uma entrada unica de decisao por conversa;
- canais de entrada e saida apenas na borda;
- IA como voz principal da conversa;
- backend como executor, validador, auditor e camada de seguranca;
- resposta final sempre baseada no resultado real do sistema;
- tom de balcao consultivo, humano e acolhedor;
- nada de resposta seca, robatica ou encerrada cedo demais;
- mais contexto, mais coerencia, mais venda consultiva e mais interacao;
- emojis e botoes com moderaçao para melhorar a experiencia sem poluir;
- mensagens novas visiveis em tempo real na central, com alerta visual e sonoro;
- consultas reais sobre restaurantes, cervejas, horarios, eventos, reservas e politicas;
- nunca empurrar o cliente para outro canal quando a resposta ja existir no sistema;
- fila/outbox apenas para acoes mutaveis e sensiveis;
- fallback deterministico apenas como contingencia tecnica minima.

## Base real do app
Os pontos reais que sustentam este plano hoje sao:
- `server/messaging/service.ts` concentra o fluxo publico de WhatsApp, Instagram e site chat.
- `server/messaging/assistantBrain.ts` ainda decide parte da intencao e produz analise com fallback.
- `server/messaging/responseComposer.ts` e `server/messaging/replyGeneration.ts` refinam a resposta-base.
- `server/messaging/conversationState.ts` e `server/messaging/conversationPolicy.ts` ja existem como base de estado e politica.
- `server/messaging/publicResponseTools.ts` centraliza links e respostas informativas publicas.
- `server/messaging/telegramAssistant.ts` segue em rota separada e fica fora deste rebuild por ora.
- A central operacional no app ainda precisa de melhora de tempo real, unread, alerta sonoro e navegacao de conversa nova.
- O fluxo publico ainda precisa parar de soar como fallback mecanico e precisa manter coerencia por canal e por casa.

## Arquitetura alvo
1. Orchestrator central
- Um unico cerebro interpreta cada mensagem.
- Ele decide intencao, proxima acao, dados faltantes, confirmacao, handoff e necessidade de dominio.

2. Adapters finos por canal
- WhatsApp, site chat e Instagram fazem apenas traducao de entrada e saida.
- O canal nao decide negocio.
- O canal nao cria sua propria logica de intencao.

3. Modulos de dominio separados
- Reservas
- Vendas
- Pedidos
- Catalogo/cardapio
- Eventos
- Alertas
- Handoff humano

4. Memoria e estado unificados
- Memoria curta para o turno atual.
- Memoria longa consultada apenas quando relevante.
- Estado pendente pequeno, transparente e sem loop.
- Timeout de handoff humano com retorno automatico quando fizer sentido.

5. Composer final por canal
- A IA monta a resposta humana final a partir do resultado real.
- O mesmo fato pode ter apresentacao diferente por canal, sem mudar o sentido.

6. Outbox ou fila para escrita
- Acoes mutaveis e sensiveis precisam de confirmacao, auditoria e, quando necessario, retry.
- Leitura simples e resposta informativa comum nao entram na fila.
- Publicacao, edicao, envio externo, mudanca de horario, criacao sensivel e handoff entram aqui.

7. Tempo real da central
- Mensagens novas aparecem sem refresh manual.
- A lista de conversas precisa destacar novidade.
- A conversa precisa emitir som e manter o operador orientado para a ultima mensagem.

## O que nao queremos
- Um bot inteiro separado por canal.
- Regras de intencao espalhadas em varios lugares.
- Fallback deterministico como voz principal.
- Resposta que nao reflete o resultado real.
- Loop de clarificacao que repete a mesma pergunta.
- Handoff humano sem timeout ou sem retorno claro.
- Lista de conversas sem indicador claro de nova mensagem.
- Tela de conversa sem som nem destaque de novidade.
- Conversa seca, corrida ou com tom de FAQ robotico.
- Empurrar o cliente para outro canal quando o dado ja existe no sistema.

## Etapas

### 1. Auditoria do fluxo real e inventory de fallbacks
- O que muda: mapear exatamente onde a conversa ainda nasce de regra, fallback ou roteamento mecanico em `service.ts`, `assistantBrain.ts`, `responseComposer.ts`, `replyGeneration.ts`, `publicResponseTools.ts` e `telegramAssistant.ts`.
- Como testar: revisar os fluxos reais de site chat, WhatsApp e Instagram e identificar respostas que ainda saem sem IA ou com texto seco.
- Como validar: gerar uma lista fechada do que continua aceitavel como seguranca e do que precisa sair da rota principal.
- O que atualizar em docs e memoria: registrar o inventario real de fallbacks e o status de cada canal.
- Resultado esperado: mapa claro do que sera mantido, ajustado ou removido.

### 2. Definir o contrato unico da IA para todos os canais publicos
- O que muda: padronizar o objeto de entrada/saida da IA com intencao, acao, confianca, campos faltantes, confirmacao, resumo do que responder e resumo do que foi executado.
- Como testar: enviar mensagens de reserva, cardapio, horario, evento, handoff e perguntas livres em site chat e WhatsApp.
- Como validar: a IA precisa conseguir responder sem cair em loop, sem inventar resposta seca e sem perder o contexto da conversa.
- O que atualizar em docs e memoria: registrar o contrato canonicamente.
- Resultado esperado: um payload claro para planner, policy e composer.

### 3. Separar melhor orquestracao, policy e execucao
- O que muda: o orquestrador central decide, a policy valida e os dominios executam.
- Como testar: perguntar cardapio, horario, eventos, reserva e handoff humano sem que o mesmo fluxo tome caminhos contraditorios.
- Como validar: o backend nao responde como voz principal; ele apenas prepara, valida e executa.
- O que atualizar em docs e memoria: registrar a separacao entre decisao, policy e executor.
- Resultado esperado: menos competencia entre blocos de decisao.

### 4. Reescrever a experiencia premium da resposta final
- O que muda: a resposta final passa a soar como atendente de balcao, consultivo, humano, acolhedor e orientado a venda.
- Como testar: perguntas de produto, cerveja, horario, evento, localizacao e reserva devem receber resposta completa, natural e com proximo passo.
- Como validar: o usuario nao pode sentir que esta falando com FAQ seco ou texto robatico.
- O que atualizar em docs e memoria: registrar tom, exemplos e limites de resposta.
- Resultado esperado: resposta mais viva, contextual e coerente com a marca.

### 5. Consolidar dados reais de restaurante, cerveja, eventos e horarios
- O que muda: as respostas precisam consultar dados reais por casa e por dominio sem mandar o cliente para outro canal.
- Como testar: cardapio, bebidas, horarios, eventos, unidade e reserva devem buscar a informacao canonicamente.
- Como validar: link, horario, evento e dados de casa devem sempre apontar para a fonte oficial correta.
- O que atualizar em docs e memoria: registrar as fontes canônicas e as regras de priorizacao.
- Resultado esperado: coerencia de produto em todos os chats.

### 6. Implementar fila/outbox e regras de handoff humano
- O que muda: acoes mutaveis e sensiveis entram em fila/outbox com confirmacao e auditoria; handoff humano ganha timeout e retorno automatico.
- Como testar: publicacao, edicao, alertas, mudança de horario, handoff e retorno apos inatividade.
- Como validar: nada sensivel deve ser executado duas vezes ou ficar preso para sempre.
- O que atualizar em docs e memoria: registrar a politica de handoff, timeout e retry.
- Resultado esperado: fluxo robusto para escrita, sem travar o atendimento.

### 7. Melhorar a central operacional em tempo real
- O que muda: novas mensagens aparecem sem refresh, a lista de conversas mostra novidade, a conversa avisa com som e o operador nao depende de scroll manual.
- Como testar: inbound novo em site, WhatsApp e Instagram enquanto a tela da central fica aberta.
- Como validar: mensagem nova aparece imediatamente e o operador sabe que ha algo novo sem procurar.
- O que atualizar em docs e memoria: registrar comportamento de tempo real e alerta visual/sonoro.
- Resultado esperado: central de atendimento que parece viva e profissional.

### 8. Testar, validar e publicar a reconstrução
- O que muda: cada etapa fechada passa por teste local, build e validacao no servidor vivo antes de seguir.
- Como testar: smoke dos canais, regressao dos fluxos prioritarios e revisao de mensagens reais.
- Como validar: o comportamento final precisa ficar consistente, premium e sem surpresa de regressao silenciosa.
- O que atualizar em docs e memoria: fechar o ciclo com evidencias de teste e o resumo do que foi mudado.
- Resultado esperado: entrega pronta para producao com risco controlado.

## Validacao
- `npm run check`
- `npm test`
- `npm run build`
- smoke no app local
- smoke no VPS viva
- verificação de canais: site chat, WhatsApp e Instagram
- verificacao de handoff e timeout
- verificacao de tempo real na central
- verificacao de links oficiais de cardapio, horario, eventos e unidades

## Docs e memoria
- Atualizar `Docs/Plans/README.md` com este plano como trabalho ativo.
- Atualizar `Memory/memory.md` com o objetivo, as regras e o checkpoint da execucao.
- Registrar as decisoes de arquitetura sempre que uma etapa fechar.
- Se algum objetivo mudar, atualizar este documento antes da proxima etapa grande.

## Criterio de conclusao
- Site chat, WhatsApp e Instagram compartilham uma experiencia unica e premium.
- A IA e a voz principal.
- O backend nao fala por cima da IA.
- Fallback deterministico fica apenas como contingencia minima.
- A central operacional mostra atividade em tempo real, com destaque e som.
- Nao ha loop de clarificacao nem respostas secas que quebram a experiencia.
- Nao ha empurra-empurra para outro canal quando a resposta real existe no sistema.
- O fluxo fica consistente, auditavel e sem manutencao diaria por sintoma recorrente.
