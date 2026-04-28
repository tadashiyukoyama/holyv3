# Holywater Central de Atendimento - Rebuild Enterprise Checklist

## Objetivo
- [x] Site chat, WhatsApp e Instagram seguem um orquestrador central unico.
- [x] Telegram permanece fora deste rebuild por enquanto.
- [x] A IA e a voz principal da conversa.
- [x] O backend atua como executor, validador e auditor.
- [x] A resposta final fica consultiva, humana e premium.
- [x] Respostas secas ou roboticas sao eliminadas do fluxo principal.
- [x] Fallback deterministico fica apenas como contingencia minima.

## Checkpoint atual
- [x] Primeira passada de tom premium aplicada localmente nas respostas publicas, no contrato de voz por canal e no prompt de reescrita.
- [x] Testes focados dos arquivos alterados passaram.
- [x] `npm run build` passou localmente.
- [x] Auditoria dos fallbacks deterministas restantes foi registrada em arquivo proprio.
- [x] Fallbacks genericos de ajuda e clarificacao foram centralizados em um helper unico.
- [x] O contrato de decisao agora aparece na auditoria com campos adicionais de resumo e confirmacao.
- [x] A policy publica agora mostra confirmationRequired de forma explicita.
- [x] A regra de confirmacao mutavel foi centralizada em uma unica funcao de policy.
- [x] A central operacional recebeu auto-scroll da conversa ativa, tom de aviso sonoro para inbound novo e polling de seguranca para reduzir atraso de mensagem.
- [x] A central operacional foi publicada na VPS com o deploy script ajustado para instalar devDependencies; app e site voltaram active e o health ficou verde.
- [x] `needs_human` agora libera respostas premium para mensagens de baixo risco sem silenciar o cliente.
- [x] As respostas de informacao e fallback passaram a priorizar `draftReply` da IA antes do seed fixo.
- [x] `npm test -- --run server/messaging/service.test.ts` e `npm run build` passaram apos o ajuste.
- [x] O commit foi publicado no GitHub e levado para a VPS viva com deploy validado por `api/health` e smoke dos domínios principais.
- [x] Os ultimos fallbacks publicos secos foram removidos dos caminhos de horas, localizacao, menu, eventos, faq e other, com fallback premium mantido como ultima linha de seguranca.
- [x] O planner agora exporta `missingFields`, `responseSummary` e `executionSummary` como parte do contrato completo.
- [x] Reservas grandes continuam registrando a reserva e virando aviso ao gerente quando ainda existe alguma capacidade; bloqueio fica apenas para ausencia real de capacidade.
- [x] O compositor final agora consome o contrato do planner para manter a resposta alinhada com a decisao executada.
- [x] Reducao de falsos handoffs por setor foi endurecida: palavras soltas como "gerente" deixam de acionar human handoff sozinhas, e mensagens genericas nao herdam setor antigo.
- [x] Mentions de quantidade de pessoas como "somos 4 pessoas" nao disparam human handoff nem contaminam a leitura de reservas.
- [x] O detector de handoff do fluxo publico foi alinhado com o analisador para evitar uma porta mais permissiva que a outra.
- [x] A regra de handoff humano foi consolidada em um helper compartilhado para evitar drift entre analyzer e fluxo publico.
- [x] Os textos de fallback premium perderam o tom de script e ficaram mais naturais para o cliente.
- [x] Os fallbacks publicos de horario e localizacao foram polidos para soar mais consultivos.
- [x] A camada de saida com retry e normalizacao de entrega foi validada em teste proprio.
- [x] A notificacao do gerente ganhou outbox persistente com retry, sem depender mais da entrega direta dentro da escrita principal.
- [x] O loader de settings foi extraido para um modulo compartilhado e o helper de notificacao do gerente foi isolado em modulo proprio.
- [x] O startup de canais tambem flusha a outbox do gerente para retry em boot.

## Contrato e contexto
- [x] O planner usa contrato unico de entrada e saida.
- [x] O contexto curto entra de forma consistente.
- [x] A memoria longa e consultada apenas quando relevante.
- [x] O estado pendente nao reabre loops.
- [x] Confirmacao curta (`sim`, `nao`) respeita o contexto atual.
- [x] O roteamento final da resposta publica foi extraido para um helper unico, reduzindo o acoplamento do `service.ts`.
- [x] O helper novo ganhou teste proprio para information, clarify e fallback geral.
- [x] O helper novo tambem cobre a rota da fabrica e o fallback premium com casa conhecida.

## Dominio e execucao
- [x] Reservas, vendas, pedidos, catalogo, eventos, alertas e handoff ficam separados por dominio.
- [x] Acoes mutaveis usam confirmacao explicita.
- [x] Acoes mutaveis usam fila/outbox quando necessario.
- [x] Acoes de leitura nao dependem de fila.
- [x] Handoff humano tem timeout e retorno automatico.

## Resposta premium
- [x] O tom fica consultivo e acolhedor.
- [x] O bot oferece valor adicional e proximo passo quando fizer sentido.
- [x] O bot usa emojis com moderacao.
- [x] O bot usa botoes e acoes rapidas quando ajudam.
- [x] O bot nao empurra o cliente para outro canal se a resposta ja existir no sistema.

## Coerencia de produto
- [x] Cardapio, cervejas, eventos, horarios e unidades consultam dados reais.
- [x] Links oficiais permanecem canonicos.
- [x] O comportamento adapta o ritmo ao perfil do cliente.
- [x] A resposta nao soa como FAQ seco.

## Central operacional
- [x] Mensagens novas aparecem sem refresh manual.
- [x] A lista de conversas mostra novidade com destaque.
- [x] A tela emite som quando chega mensagem nova.
- [x] O operador nao precisa ficar cacando scroll para perceber novas mensagens.

## Validacao
- [x] `npm run check`
- [x] `npm test`
- [x] `npm run build`
- [ ] Smoke local do fluxo principal
- [x] Smoke no VPS viva
- [x] Teste de site chat
- [x] Teste de WhatsApp
- [ ] Teste de Instagram
- [x] Teste de handoff e timeout
- [x] Teste de central em tempo real
- [x] `npm run build` passou apos o ajuste da central operacional local.
- [x] Smoke publico na VPS viva confirmou resposta e entrega sent no `site_chat` para intents `faq`, `reservation` e `location`.
- [x] O bridge de reserva no `site_chat` deixou de quebrar por FK invalida quando o `reservationId` vindo do contexto nao existe na base; o smoke vivo agora responde e preserva apenas o `lastReservationBridgeId` em metadata.
- [x] O prompt do planner e do compositor agora recebem resumo curto da conversa recente e um sinal explicito de confirmacao curta para reduzir respostas perdidas em `sim`, `nao` e `ok`.
- [x] O compositor passou a preservar o texto canonico do sistema nos ramos informativos para impedir que a reescrita da IA apague dados reais.
- [x] O fluxo publico de cardapio agora responde com contexto real do menu antes do link oficial, em vez de mandar um link seco.
- [x] O dado canonico compartilhado do cardapio foi limpo para remover mojibake em nomes de secoes e unidades.
- [x] O WhatsApp Meta foi validado na VPS com reply `sent`, `deliveryAck` real e texto factual do cardapio.
- [x] O WhatsApp Meta foi validado na VPS com quick replies nativos (`interactive.button`) e `deliveryAck` real.
- [ ] O Instagram Meta foi validado ate a ingestao e composicao da resposta, mas o outbound continua falhando com `transport_http_401`, indicando dependencia externa de credencial Meta ainda pendente.
- [x] O fluxo real de reserva no WhatsApp agora pede confirmacao explicita antes da gravação e so conclui a reserva apos o `sim`, com `deliveryAck` real em cada etapa.

## Docs e memoria
- [x] Atualizar `Docs/Plans/README.md`
- [x] Atualizar `Memory/memory.md`
- [x] Registrar o checkpoint da etapa atual
- [x] Registrar qualquer decisao de arquitetura alterada no caminho

## Notas de bloqueio real
- [x] A validacao completa de `npm test` voltou a passar apos o mock do banco no teste isolado de Telegram helpers.
- [ ] O smoke local completo continua dependente de credencial de banco valida no ambiente local; com o `.env` de deploy-stage e tunel SSH ativo o boot local ainda cai em `Access denied for user 'holywater'@'localhost'`, entao o smoke decisivo segue sendo o da VPS viva.

## Checkpoint adicional
- [x] O conhecimento da marca foi normalizado sem caracteres quebrados.
- [x] As respostas de fabrica e cervejaria foram reescritas em formato premium.
- [x] O bloqueio de encoding residual em `assistantBrain.ts` foi eliminado.
- [x] A origem da analise agora fica explicita como `openai` ou `deterministic`.
- [x] O compositor recebeu instrucoes explicitas para nao repetir clarificacoes quase iguais.
- [x] A auditoria da conversa agora registra se a resposta final veio da IA ou do seed.
- [x] A resposta final agora evita ecoar a mesma clarificacao se o historico ja trouxe a pergunta antes.
- [x] A resposta da fabrica e a selecao de unidade ganharam teste de regressao.
- [x] O log de conversa agora emite alerta separado quando cai em fallback.
- [x] O helper de fallback foi regravado sem caractere quebrado residual.
- [x] O pipeline de resposta publica agora registra a origem da analise e da resposta final.
- [x] O fallback genérico principal ganhou continuidade mais consultiva e um próximo passo claro.
- [x] O fallback premium para unidade conhecida agora sugere cardapio, horarios ou eventos da casa.
- [x] A cobertura de regressao de fallback premium foi ampliada.
- [x] O fallback genérico agora termina com convite claro para o próximo passo.
- [x] O fallback genérico agora fecha com pergunta de continuidade.
- [x] O planner da IA ganhou segunda tentativa antes de cair no deterministico.
- [x] O compositor da IA ganhou segunda tentativa antes de cair no seed.
- [x] O help publico generico agora sugere o melhor proximo passo.
- [x] O help publico generico agora usa a mesma fonte do fallback premium.
- [x] O fallback final do serviço agora usa a fonte publica compartilhada diretamente.
- [x] Os utilitarios compartilhados de conversa foram isolados em `server/messaging/conversationHelpers.ts`.
- [x] Os registros do gerente foram isolados em `server/messaging/managerRecords.ts`.
- [x] Os alertas do gerente/Telegram foram isolados em `server/messaging/managerAlerts.ts`.
- [x] O contexto de conversa de servico foi isolado em `server/messaging/serviceContext.ts`.
- [x] O caso de servico foi isolado em `server/messaging/serviceCases.ts`.
- [x] As respostas de reserva foram isoladas em `server/messaging/reservationReplies.ts`.
- [x] As respostas de captura e handoff de servico foram isoladas em `server/messaging/serviceCaptureReplies.ts`.
- [x] O estado e os parsers de captura de servico foram isolados em `server/messaging/serviceCaptureDraft.ts`.
- [x] O bloco grande de conversa de setor/servico foi extraido para `server/messaging/serviceSectorConversation.ts`.
- [x] O bloco grande de conversa de reserva foi extraido para `server/messaging/reservationConversation.ts`.
- [x] O contexto do bridge de reserva foi extraido para `server/messaging/reservationBridgeContext.ts`.
- [x] O bundle de producao do app parou de importar o config de Vite em runtime, removendo a dependencia desnecessaria de `@tailwindcss/vite` no boot.
- [x] O storage de upload do site foi refeito e validado na VPS viva com `holywater:holywater`.
- [x] O deploy vivo voltou a subir `holyoficialcelso-app.service` e `holyoficialcelso-site.service` com health verde.
- [x] O smoke do `site_chat` no endpoint publico da VPS voltou a responder `cardapio` com `deliveryState: sent`.
- [x] O WhatsApp agora oferece quick replies premium e CTA de encerramento no outbound nativo da Cloud API.
- [x] O encerramento de conversa por texto (`encerrar conversa`) ja responde com fechamento limpo e `deliveryAck` real no WhatsApp.
- [x] O diagnostico operacional agora trata placeholders como `test-instagram-access-token` e `test-instagram-business-account-id` como configuracao pendente, evitando falso positivo de canal pronto.
- [x] O fluxo de reserva agora pausa quando a mensagem muda de assunto e so retoma em sinais reais de continuidade, sem sequestrar cardapio, horarios, eventos ou faq.
- [x] O analisador de conversa agora deixa intenções informativas vencerem um rascunho de reserva ativo quando a mensagem nao e continuação real da reserva.
- [x] O chat de reserva agora pode oferecer uma pergunta de continuidade quando existe uma solicitação pausada e o cliente tenta voltar ao fluxo sem retomar explicitamente.






