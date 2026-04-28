# Holywater Profissionalizacao dos Chats Enterprise

## Status
- Status: plano ativo proposto
- Created: 2026-04-23
- Base real: `C:\HolywaterJundiai\Source\holywater-reservas`
- Operacao real: VPS `holyoficialcelso-app.service`
- Canais publicos alvo: WhatsApp, site chat e Instagram
- Expansao aprovada em 2026-04-23: Telegram executivo passa a integrar este plano como trilha de profissionalizacao operacional

## Objetivo
Transformar os chats publicos da Holy Water em uma central de atendimento profissional, segura, auditavel e consistente, priorizando qualidade e confiabilidade acima de velocidade.

O resultado esperado e:
- atendimento com voz de IA como atendente principal;
- canal nao decide negocio, apenas traduz entrada e saida;
- estado de conversa previsivel, pequeno, isolado por intencao e com tempo de vida;
- webhook nunca derruba o app;
- mensagem duplicada, fora de ordem ou repetida nunca quebra o atendimento;
- resposta final sempre baseada em dados reais do sistema;
- reserva, cardapio, horarios, eventos, vagas, atendimento humano e duvidas gerais nao contaminam uns aos outros;
- atendimento consultivo, humano, com proximo passo claro, sem parecer bot seco;
- botoes e menus usados onde melhoram a experiencia;
- operador humano consegue acompanhar tudo em tempo real;
- logs, traces e testes conseguem explicar cada decisao.
- Telegram executivo atua como braco direito do gerente, com postura de agente executor e nao de chat generico.
- avisos, alertas e confirmacoes operacionais ficam claros, premium, sem termos tecnicos desnecessarios e com formato facil de ler no Telegram.

## Goal operacional para retomada em nova sessao
Se a sessao trocar, o proximo agente deve continuar deste objetivo, sem reinterpretar como uma tarefa pequena:

Construir uma central publica de atendimento de nivel enterprise para WhatsApp, site chat e Instagram, e profissionalizar o Telegram executivo como agente operacional do gerente. A arquitetura correta e uma entrada unica por mensagem, com adaptadores finos por canal, intake seguro, fila inbound, orquestrador IA-first, policy, ferramentas de dominio, composer premium e outbox confiavel. O trabalho nao termina quando "responde uma mensagem"; termina quando os canais publicos ficam consistentes, auditaveis, seguros contra duplicidade, sem estado preso, com resposta humana e com validacao real, e quando o Telegram atua como executor confiavel com menus, memoria, confirmacoes seguras e auditoria de acoes.

O alvo de qualidade e:
- cliente sente que esta falando com um atendente inteligente, consultivo e atento;
- sistema nao trava por webhook, token, duplicidade ou provider instavel;
- operador ve o que esta acontecendo no painel;
- cada resposta consegue ser explicada por trace;
- bugs antigos ficam cobertos por teste de regressao.

## Ponto de partida atual
Este plano nasce depois da correcao emergencial do WhatsApp em 2026-04-23:
- causa real do travamento: `ER_DUP_ENTRY` em `messaging_messages.external_message_id`, vindo dentro de `DrizzleQueryError.cause`, derrubava o processo no webhook;
- correcao emergencial local/VPS: tratamento de duplicidade aninhada em `server/messaging/service.ts` e `try/catch` no webhook em `server/routes/messaging-webhooks.ts`;
- validacao emergencial: webhook duplicado deixou de derrubar o app e mensagem unica WhatsApp gerou outbound aceito pela Meta;
- lacuna ainda aberta: estado da conversa ainda mostrou `houseKey` e rascunho de reserva antigos contaminando resposta de cardapio;
- lacuna ainda aberta: parte do fluxo ainda registra `analysisSource: deterministic`;
- lacuna ainda aberta: a arquitetura ainda nao tem inbound queue completa, state machine por intencao e outbox/observabilidade completos para todos os canais.

Portanto, a proxima execucao deve comecar pela Fase 1 deste plano, nao por novos remendos isolados.

## Checkpoint 2026-04-23 - Telegram executivo e alertas premium
- `server/messaging/telegramAssistant.ts`: fluxo guiado de `menu_remove` deixou de depender do planner livre. Ao selecionar o item no menu do Telegram, o backend agora monta o plano deterministico, salva pendencia de confirmacao e reapresenta o teclado correto imediatamente.
- `server/messaging/telegramAssistant.ts`: respostas de esclarecimento para `public_message` agora conseguem reconstruir a acao quando o gerente responde apenas com o conteudo da mensagem, sem exigir que o planner devolva a estrutura completa de novo.
- `server/messaging/telegramAssistant.ts`: pendencia so e limpa quando houve resolucao real (acao, publicacao, descarte ou execucao efetiva). Se o planner vier sem acao e sem nova clarificacao, a pendencia fica preservada e o trace registra isso como anomalia operacional.
- `server/messaging/telegramAssistant.ts`: edicao guiada por foto agora materializa `menu_upsert` mesmo quando o gerente envia apenas a nova imagem, sem texto adicional.
- `server/messaging/telegram.ts`: notificacoes Telegram passaram a ter cabecalho mais limpo e separacao visual melhor entre titulo e campos.
- `server/messaging/reservationConversation.ts`: alerta de reserva grande foi reformatado para leitura gerencial rapida, com cliente, pessoas, data, horario, telefone, unidade e canal em ordem operacional.
- Testes adicionados/atualizados: `server/messaging/telegram.test.ts` e `server/messaging/reservationConversation.test.ts`.
- Validacao local concluida neste checkpoint:
  - `npm test -- --run server/messaging/telegram.test.ts server/messaging/reservationConversation.test.ts`
  - `npm run check`
  - `npm run build`

Proxima fatia coerente desta trilha:
- materializacao deterministica mais forte para `menu_edit` textual;
- state machine explicita por tarefa executiva;
- caixa de entrada executiva;
- confirmacoes e resumos pos-acao em padrao premium.

## Checkpoint 2026-04-23 - Telegram executivo, drafts, auditoria e modo operador
- `server/messaging/telegramAssistant.ts`: foi adicionado `operatorMode` persistente por chat (`full` ou `direct`), permitindo respostas executivas mais curtas quando o gerente quer agilidade operacional.
- `server/messaging/telegramAssistant.ts`: cada acao executiva agora pode abrir um rascunho persistente por tarefa com `draftId`, tipo, titulo, resumo, payload e status (`active`, `completed`, `cancelled`), salvo em memoria curta por chat.
- `server/messaging/telegramAssistant.ts`: o Telegram ganhou `caixa executiva`, `atalhos`, `alertas`, `desfazer ultima` e `modo operador` no menu operacional, sem depender de texto livre para descobrir essas funcoes.
- `server/messaging/telegramAssistant.ts`: foi adicionada caixa de entrada executiva real baseada em `messaging_alerts`, `manager_tasks` e rascunhos ativos do proprio Telegram, exibindo volume e itens recentes em formato gerencial.
- `server/messaging/telegramAssistant.ts`: confirmacoes executivas agora variam por modo. Em `direct`, o bot confirma de forma curta e mostra resumo objetivo da execucao apos concluir.
- `server/messaging/telegramAssistant.ts`: acoes mutaveis do Telegram agora registram trilha `antes/depois` em `support_audit`, permitindo undo seguro da ultima alteracao de conteudo por chat.
- `server/messaging/telegramAssistant.ts`: a opcao `desfazer ultima` restaura o ultimo snapshot salvo em auditoria e registra a restauracao como nova acao auditada.
- `server/messaging/telegramAssistant.ts`: anomalias operacionais do executor agora geram alertas internos dedicados (`telegram_executor_reclarified`, `telegram_executor_pending_preserved`, `telegram_executor_error`) para nao sumirem silenciosamente.
- `server/messaging/telegram.test.ts`: cobertura adicionada para confirmacao em modo operador direto e para os atalhos executivos do menu principal.
- Validacao local concluida neste checkpoint:
  - `npm test -- server/messaging`
  - `npm test -- --run server/messaging/telegram.test.ts`
  - `npm run check`
  - `npm run build`

Proxima fatia coerente desta trilha:
- formalizar state machine explicita por tarefa executiva e por aprovacao;
- adicionar fila de aprovacao para acoes sensiveis;
- cobrir fluxos E2E reais de `editar item`, `remover item`, `eventos` e `enviar mensagem`;
- validar traces reais sem `actionCount` incoerente antes do deploy final.

## Checkpoint 2026-04-23 - Telegram executor com aprovacao e testes de fluxo
- `server/messaging/telegramAssistant.ts`: os fluxos guiados do Telegram agora carregam um `workflow` explicito por navegacao (`menu_add`, `menu_edit`, `menu_remove`, `event_add`, `event_edit`, `event_remove`, `reservation_report`), persistido junto com a view. Isso reduz ambiguidade e permite a caixa executiva expor o fluxo ativo com mais clareza.
- `server/messaging/telegramAssistant.ts`: a fila de aprovacao para acoes sensiveis foi implementada. `public_message`, remocoes e descarte sensivel deixam de executar logo apos o primeiro `Sim`; primeiro entram em aprovacao, geram tarefa `approval` e so executam quando o gerente envia `Aprovar`.
- `server/messaging/telegramAssistant.ts`: o executor compartilhado ganhou o branch real de `public_message`, eliminando a lacuna em que a aprovacao era concluida sem o outbound ser disparado.
- `server/messaging/telegramAssistant.ts`: `event_remove_select` agora vira confirmacao deterministica imediata, sem depender de texto livre para o planner reconstruir a remocao.
- `server/messaging/telegramAssistant.ts`: `event_add_capture` e `event_edit_capture` passaram a preservar contexto guiado ate a conclusao, seguindo a mesma filosofia aplicada antes ao cardapio.
- `server/messaging/telegramAssistant.ts`: a caixa executiva agora separa `Aprovacoes abertas`, `Tarefas abertas`, `Rascunhos ativos` e `Fluxo ativo`.
- `server/messaging/telegramExecutiveFlow.test.ts`: nova suite de fluxo do executor cobrindo:
  - remocao guiada de item
  - remocao guiada de evento
  - edicao guiada de item
  - outbound sensivel com aprovacao explicita e execucao real apos `Aprovar`
- Validacao local concluida neste checkpoint:
  - `npm test -- --run server/messaging/telegram.test.ts server/messaging/telegramExecutiveFlow.test.ts server/messaging/reservationConversation.test.ts`
  - `npm test -- server/messaging`
  - `npm run check`
  - `npm run build`

Proxima fatia coerente desta trilha:
- publicar na VPS sem regressao;
- validar traces reais do Telegram depois do deploy;
- revisar legibilidade real dos alertas e do resumo pos-acao com base em mensagens de producao;
- so entao fechar Fases 11 e 12 como concluida no comportamento real.

## Como continuar se trocar de sessao
1. Abrir este plano.
2. Abrir o checklist pareado.
3. Ler `Memory/memory.md`, procurando a linha do plano `Holywater-Profissionalizacao-Chats-Enterprise-2026-04-23`.
4. Rodar uma verificacao de estado do repo antes de alterar arquivos.
5. Comparar codigo real com a Fase 1 do checklist.
6. Marcar somente itens comprovados por codigo, teste ou log real.
7. Implementar a proxima menor fatia coerente da fase ativa.
8. Validar com teste automatizado e, quando afetar canal real, smoke na VPS.
9. Atualizar checklist e memoria antes de passar para a proxima fase.

Comandos iniciais recomendados:
```powershell
git status --short
npm test -- --run server/messaging/service.test.ts server/messaging/outbound.test.ts
npm run build
ssh root@45.39.210.21 "systemctl is-active holyoficialcelso-app.service && curl -fsS http://127.0.0.1:3000/api/health"
```

Se `rg` estiver bloqueado por permissao no Windows, usar PowerShell:
```powershell
Get-ChildItem -Recurse -File -Include *.ts,*.tsx,*.md |
  Select-String -Pattern 'messaging|whatsapp|instagram|site_chat|outbox|webhook|conversation' -CaseSensitive:$false
```

## Arquivos-chave para o proximo agente
- `server/messaging/service.ts`: fluxo publico principal e ponto atual de maior risco de acoplamento.
- `server/routes/messaging-webhooks.ts`: entrada de webhooks publicos.
- `server/messaging/outbound.ts`: envio externo e normalizacao de entrega.
- `server/messaging/assistantBrain.ts`: interpretacao/planejamento e fallback de decisao.
- `server/messaging/publicConversationOrchestrator.ts`: plano publico atual.
- `server/messaging/publicReplyRouting.ts`: roteamento final de respostas publicas.
- `server/messaging/conversationState.ts`: estado persistido da conversa.
- `server/messaging/conversationPolicy.ts`: regras de policy.
- `server/messaging/responseComposer.ts`: composicao final.
- `server/messaging/publicResponseTools.ts`: respostas informativas e links publicos.
- `client/src/pages/Atendimento.tsx` ou paginas equivalentes da central: experiencia do operador.
- `client/src/pages/Configuracoes.tsx`: diagnostico/configuracao de canais.
- `Docs/Plans/Holywater-Profissionalizacao-Chats-Enterprise-2026-04-23-checklist.md`: fonte de progresso.

## Regra de handoff para proximo agente
- Nao assumir que um plano antigo marcado como concluido significa que o chat esta pronto.
- A verdade e o comportamento real em producao, os logs da VPS e os testes.
- Se encontrar divergencia entre doc antiga e codigo/log atual, atualizar este plano/checklist com o fato novo.
- Nao remover comportamento existente sem teste de regressao cobrindo o caso.
- Nao publicar em VPS sem o usuario aprovar, exceto se ele pedir explicitamente deploy.
- Se precisar de decisao de produto, chamar o usuario por WhatsApp/Telegram quando disponivel, ou perguntar na sessao.
- As sugestoes aprovadas pelo usuario em 2026-04-23 agora fazem parte do plano oficial e nao podem ser tratadas como backlog opcional: caixa de entrada executiva, modo aprovacao, rascunho persistente por tarefa, auditoria executiva, undo seguro, previa obrigatoria, modo operador, atalhos executivos, alertas inteligentes e memoria operacional real.

## Problemas reais que justificam este plano
- WhatsApp travou porque um webhook duplicado da Meta gerou `ER_DUP_ENTRY` dentro de `error.cause`, derrubando o processo antes de responder.
- A resposta de WhatsApp ainda pode herdar `houseKey` antigo e contexto de reserva antigo em perguntas novas de cardapio.
- O estado da conversa ja mostrou contaminação entre reserva, cardapio, encerramento e retomada.
- Os logs ainda exibem superficies `analysisSource: deterministic` em caminhos publicos.
- O app tem planos anteriores marcados como concluidos, mas a operacao real mostrou que a arquitetura ainda nao esta no nivel desejado.
- O operador ja relatou mensagens atrasadas, scroll manual, falta de som e dificuldade de acompanhar novas mensagens.
- O usuario final ja recebeu respostas repetitivas, inconsistentes ou secas demais para uma central premium.

## Principio de arquitetura
O sistema deve ser organizado em camadas claras.

1. Channel adapters
- WhatsApp, site chat e Instagram recebem e enviam mensagens.
- Adaptadores nao interpretam regra de negocio.
- Adaptadores normalizam payloads para um contrato interno comum.

2. Webhook intake
- Recebe, valida assinatura/token quando aplicavel, grava evento bruto e responde rapido.
- Nunca executa fluxo longo diretamente.
- Nunca deixa erro assíncrono derrubar o processo.

3. Inbound queue
- Cada mensagem valida entra em fila de processamento.
- A fila garante ordem por conversa, idempotencia e retry controlado.
- Mensagem duplicada vira evento auditado, nao excecao fatal.

4. Conversation orchestrator
- Um orquestrador central interpreta a mensagem, monta contexto, chama IA, aplica policy e decide o proximo passo.
- A IA e a voz principal, mas nao executa acao mutavel diretamente.
- O backend valida, executa e audita.

5. State machine por intencao
- Reserva, cardapio, horarios, eventos, vagas, atendimento humano e duvidas gerais tem estados separados.
- Rascunhos podem pausar, retomar ou cancelar sem prender a conversa.
- Estado antigo nao pode contaminar uma nova intencao.

6. Domain tools
- Reservas, cardapio, horarios, eventos, vagas, clientes, handoff e notificacoes ficam em modulos separados.
- Ferramentas retornam resultado estruturado, erro estruturado e dados para resposta.

7. Response composer
- Monta a resposta final com base no resultado real do sistema.
- Adapta tom e formato por canal.
- Mantem resposta humana, consultiva, sem inventar dado.

8. Outbox de saida
- Toda resposta externa e gravada antes de ser enviada.
- Envio tem status, retry, erro, provider message id e auditoria.
- O app consegue dizer se recebeu, processou, tentou enviar, enviou ou falhou.

9. Observabilidade
- Cada mensagem tem trilha: inbound, dedupe, estado antes/depois, decisao IA, policy, ferramenta, resposta, outbound.
- O painel mostra saude por canal e ultimos erros reais.
- Traces reais viram base de regressao.

## Regras de qualidade
- Proibido entregar apenas o minimo quando a tarefa pede confiabilidade operacional.
- Proibido criar novo caminho paralelo para "resolver rapido" sem desativar ou integrar o caminho antigo.
- Proibido fallback deterministico como voz normal do cliente.
- Proibido resposta final sem vinculo com dados reais quando o dado existe no sistema.
- Proibido webhook executar acao longa ou mutavel sem fila/outbox.
- Proibido estado global ou metadado antigo decidir uma intencao nova sem confirmacao.
- Proibido publicar sem teste local e smoke na VPS quando a mudanca afeta canal real.

## Fases de implementacao

### Fase 1 - Auditoria tecnica e mapa de risco
Objetivo: descobrir todos os pontos onde o fluxo publico ainda pode travar, responder errado ou herdar contexto antigo.

Entregas:
- mapa dos arquivos e funcoes que recebem mensagens;
- mapa dos caminhos deterministas ainda ativos;
- mapa dos estados persistidos por conversa;
- mapa de outbound e retry por canal;
- lista de bugs reais reproduziveis a partir dos traces.

Validacao:
- pelo menos um trace real de WhatsApp;
- pelo menos um trace real de site chat;
- Instagram validado ate onde a Meta permitir;
- relatorio salvo com risco, impacto e prioridade.

### Fase 2 - Contrato unico de mensagem
Objetivo: fazer todos os canais entrarem no mesmo formato interno.

Entregas:
- `NormalizedInboundMessage`;
- `NormalizedOutboundMessage`;
- `ChannelCapabilities`;
- parsing padronizado de texto, botoes, quick replies, anexos e metadata;
- testes para payloads reais de WhatsApp, site chat e Instagram.

Validacao:
- payload real da Meta nao quebra;
- botoes do WhatsApp viram a mesma intencao canonica que texto equivalente;
- site chat e Instagram usam o mesmo contrato;
- logs nao dependem de campos especificos do provider fora do adapter.

### Fase 3 - Intake idempotente e fila de inbound
Objetivo: webhook deixar de ser ponto de travamento.

Entregas:
- tabela/evento bruto de inbound;
- idempotency key por canal/provider;
- fila de processamento por conversa;
- worker com retry e dead-letter;
- resposta HTTP rapida para Meta/site sem executar fluxo longo.

Validacao:
- reenviar mesmo `wamid` retorna sucesso sem crash;
- enviar duas mensagens rapidas preserva ordem por conversa;
- erro em uma mensagem nao derruba o app;
- health continua verde depois de payload invalido, duplicado e fora de ordem.

### Fase 4 - Estado conversacional profissional
Objetivo: acabar com loops e contaminacao entre assuntos.

Entregas:
- estado por intencao: `reservation`, `menu`, `hours`, `events`, `jobs`, `human_handoff`, `general`;
- TTL por rascunho;
- pausa e retomada explicita;
- cancelamento/encerramento limpa estado aberto;
- regra: pergunta informativa no meio de reserva pausa a reserva, responde a pergunta e oferece retomada;
- teste de troca de assunto.

Validacao:
- `quero reservar`, depois `quero o cardapio`, nao volta a perguntar pessoas;
- `encerrar` limpa rascunho e handoff;
- `sim` so confirma se existe acao pendente compativel;
- unidade antiga nao vaza para novo pedido sem evidencia.

### Fase 5 - Orquestrador IA-first com policy
Objetivo: a IA interpretar e conduzir, e o sistema validar com seguranca.

Entregas:
- prompt/contrato de entrada com separacao clara entre regra, contexto, memoria curta e dados reais;
- saida estruturada da IA com intencao, acao, campos, confianca, proximo passo e resumo da resposta;
- policy engine para bloquear acao insegura, pedir confirmacao e escolher ferramenta;
- fallback deterministico apenas tecnico, com log de alerta.

Validacao:
- perguntas compostas sao respondidas em uma resposta coerente;
- pergunta de produto recebe resposta consultiva e proativa;
- IA nao executa escrita sem policy e ferramenta;
- logs mostram IA, policy e ferramenta separadamente.

### Fase 6 - Ferramentas de dominio e dados reais
Objetivo: o atendente responder com informacao real, sem empurrar o cliente para outro canal.

Entregas:
- ferramenta de cardapio por unidade;
- ferramenta de horarios por unidade;
- ferramenta de eventos;
- ferramenta de reservas;
- ferramenta de vagas/trabalhe conosco;
- ferramenta de handoff humano;
- ferramenta de notificacao gerencial.

Validacao:
- cardapio do WhatsApp aponta para o link certo por unidade;
- horarios retornam funcionamento real;
- evento criado aparece no canal publico correto;
- vagas coletam nome, telefone, email, idade e vaga pretendida e notificam gerente;
- reserva grande nao e barrada se houver capacidade, apenas alerta gerente.

### Fase 7 - Composer premium e interatividade
Objetivo: resposta parecer atendimento humano de restaurante, nao FAQ.

Entregas:
- guia de tom por canal;
- composer com proximo passo sempre que adequado;
- uso controlado de emojis;
- botoes de WhatsApp para cardapio, horarios, reservar, eventos, falar com atendente e encerrar;
- botoes do site quando suportado;
- Instagram com texto curto e natural, respeitando limites do canal.

Validacao:
- resposta sobre cerveja sugere opcoes e pergunta preferencia;
- resposta de cardapio traz caminho claro e nao prende reserva antiga;
- resposta nao repete frases em loop;
- o cliente nunca fica "largado" depois de uma resposta curta.

### Fase 8 - Outbox e entrega confiavel
Objetivo: saber e controlar tudo que sai para o cliente.

Entregas:
- outbound persistente por canal;
- retries com backoff;
- status normalizado: `queued`, `sending`, `sent`, `delivered`, `failed`, `dead`;
- provider error salvo;
- painel mostra ultimo erro por canal.

Validacao:
- token vencido aparece como falha clara no painel;
- mensagem manual e automatica tem status;
- falha temporaria reenvia sem duplicar;
- falha permanente nao entra em loop infinito.

### Fase 9 - Central operacional em tempo real
Objetivo: operador acompanhar atendimento sem procurar mensagem escondida.

Entregas:
- lista com unread por conversa;
- auto-scroll confiavel;
- som configuravel para inbound;
- indicador de canal e status;
- indicador de frescor do realtime para distinguir socket online de socket sem evento recente;
- painel de saude por canal;
- filtro de conversas travadas, com erro ou aguardando humano;
- resumo operacional rapido com contagem de novas, humano, erro e fila;
- atalho de teclado para envio manual do operador.

Validacao:
- mensagem nova aparece sem refresh;
- operador sabe qual conversa mudou;
- som toca uma vez por nova mensagem relevante;
- abrir conversa posiciona no ultimo turno sem scroll manual;
- a central deixa claro quando o socket esta degradado, mas o polling de seguranca segue ativo;
- a fila de atendimento pode ser operada sem perder tempo procurando conversa com erro ou novidade.

### Fase 10 - Testes E2E e regressao por transcript
Objetivo: impedir que bugs antigos voltem.

Entregas:
- suite de transcripts reais anonimizados;
- testes de WhatsApp/site/Instagram normalizados;
- teste de estado antigo;
- teste de duplicidade;
- teste de troca de assunto;
- teste de reserva, cardapio, horarios, vagas e handoff;
- smoke vivo da VPS documentado.

Validacao:
- `npm test` passa;
- `npm run build` passa;
- smoke local passa quando DB estiver disponivel;
- smoke VPS passa;
- nenhum canal publico fica sem resposta silenciosa;
- logs explicam a decisao de cada caso testado.

### Fase 11 - Telegram executivo profissional
Objetivo: transformar o Telegram em agente executor confiavel, responsivo e auditavel para o gerente.

Entregas:
- state machine explicita para fluxos guiados de cardapio, eventos, reservas, mensagens outbound e tarefas;
- materializacao deterministica das acoes guiadas, sem depender do LLM adivinhar o passo final;
- pending state so e limpo quando houver execucao concluida, cancelamento explicito ou nova pendencia valida;
- rascunho persistente por tarefa;
- menu principal, voltar, confirmar, cancelar e atalhos executivos consistentes;
- caixa de entrada executiva com pendencias, aprovacoes e alteracoes recentes;
- modo operador para respostas curtas e objetivas quando o gerente quiser agilidade;
- validacao ponta a ponta para adicionar, editar, remover, publicar, descartar e consultar.

Validacao:
- editar item com foto, nome ou descricao conclui sem perder contexto;
- remover item pelo menu conclui sem repetir confirmacoes desnecessarias;
- evento adiciona, edita e remove com rastreabilidade;
- pedido de enviar mensagem via WhatsApp/Instagram gera acao estruturada e status real;
- `sim`, `cancelar`, `menu principal` e respostas curtas retomam a pendencia correta;
- traces reais do Telegram mostram `actionCount` coerente com o pedido do gerente.

### Fase 12 - Alertas, avisos e experiencia executiva premium
Objetivo: elevar a qualidade dos avisos e confirmacoes para padrao operacional premium.

Entregas:
- padrao visual de alertas no Telegram com blocos claros de contexto, impacto e proximo passo;
- textos sem termos tecnicos desnecessarios para o gerente;
- confirmacoes com linguagem executiva, curta e precisa;
- alertas de reservas grandes com nome, data, hora, telefone, unidade e observacao objetiva;
- alertas inteligentes para capacidade critica, erro de entrega, item sem foto, evento inconsistente e canal degradado;
- auditoria executiva com antes/depois das alteracoes;
- undo seguro para ultima alteracao mutavel quando aplicavel;
- fila de aprovacao para acoes sensiveis.

Validacao:
- alerta de reserva grande chega legivel e completo no Telegram;
- alerta tecnico nao expoe stack trace ou termos pobres ao gerente;
- toda alteracao mutavel relevante tem resumo executivo e trilha auditavel;
- mensagens de aviso e confirmacao ficam coerentes com o nivel de um operador premium, sem parecer bot improvisado.

## Criterios de conclusao
- WhatsApp, site chat e Instagram usam o mesmo orquestrador central.
- Webhooks nao derrubam o app.
- Mensagens duplicadas nao travam o atendimento.
- O estado de conversa nao contamina intencoes diferentes.
- A IA e a voz principal e o deterministico fica como contingencia tecnica.
- Respostas usam dados reais e tem tom consultivo.
- O painel mostra inbound, outbound, status, erro e novidade em tempo real.
- Fluxos principais tem testes e transcripts de regressao.
- Deploy em VPS passa health e smoke real.
- Telegram executivo conclui tarefas reais sem perder contexto, sem loops e com confirmacao segura.
- Avisos e alertas operacionais ficam claros, premium, completos e acionaveis.

## Politica de deploy
- Mudanca que afeta chat publico exige teste local e build.
- Mudanca que afeta provider real exige smoke na VPS.
- Mudanca de banco exige plano de migracao e rollback.
- Mudanca de webhook exige teste de payload duplicado, invalido e realista.
- Publicar somente depois de registrar o checkpoint no checklist.

## Decisao tecnica
O caminho correto nao e criar tres bots separados. O caminho correto e manter adaptadores por canal na borda e reconstruir o nucleo como uma central unica:

`Canal -> Intake -> Fila -> Orquestrador -> Policy -> Ferramentas -> Composer -> Outbox -> Canal`

Isso reduz divergencia, facilita teste, melhora seguranca e evita que WhatsApp, site chat e Instagram tenham comportamentos diferentes para a mesma pergunta.
