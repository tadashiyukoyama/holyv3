# Holywater Atendimento dos Chats - IA Primeiro Premium

## Status de execucao
- Status: etapa 7 em andamento
- Created: 2026-04-21
- Base real: repo `C:\HolywaterJundiai\Source\holywater-reservas`
- Fonte de verdade operacional: VPS viva em `holyoficialcelso-app.service`

## Fluxo de trabalho
- Estudar o app real antes de mexer.
- Registrar o plano antes de qualquer implementacao.
- Executar uma etapa por vez.
- Em cada etapa: implementar, testar, validar, atualizar docs e memoria.
- Nao aceitar "funcionou aqui" sem validar no canal real.
- Se houver regressao, salvar o estado atual e voltar um passo.

## Objetivo
Transformar os chats publicos e executivos em uma experiencia realmente premium, com IA como voz principal da conversa e o backend apenas como executor de ferramentas, guardiao de estado e camada de seguranca.

O que o usuario quer na pratica:
- a IA entende a intencao;
- a IA responde com tom humano, premium e proativo;
- o sistema executa a acao real por tras;
- o resultado real volta para a resposta final;
- o deterministico nao pode ficar falando sozinho;
- a conversa nao pode soar como robo nem repetir o mesmo ciclo de clarificacao.

## Base real observada no app
- `server/messaging/assistantBrain.ts` ainda produz resposta deterministica em varios caminhos.
- `server/messaging/service.ts` ainda tem fallbacks diretos como `buildKeywordReply`, `buildPublicGeneralHelpReply` e `buildGeneralHelpPrompt`.
- `server/messaging/responseComposer.ts` e `server/messaging/replyGeneration.ts` refinam texto, mas ainda podem receber seed deterministico.
- `server/messaging/telegramAssistant.ts` ja trabalha com estado pendente, confirmacao e anexos, mas ainda pode cair em repeticao de clarificacao.
- `WhatsApp` e `site chat` compartilham o pipeline publico.
- `Telegram` tem fluxo executivo separado, mas precisa seguir o mesmo padrao de premium: IA decide, backend executa, resposta final reflete resultado real.

## Problema que o plano resolve
- Fallback deterministico respondendo sozinho.
- Respostas curtas, corretas tecnicamente, mas roboticas.
- Repeticao de saudacao e clarificacao.
- Resposta que nao reflete o resultado real da ferramenta.
- Duplicacao de logica entre intencao, policy, resposta e execucao.
- Falta de uma garantia clara de que, se a IA estiver ativa, ela e a voz principal da conversa.

## Escopo
- Tornar o planner de IA a fonte principal de intencao, contexto e proxima acao.
- Fazer o backend apenas validar, executar e registrar.
- Fazer a resposta final ser composta a partir do resultado real do sistema.
- Reduzir o deterministico para contingencia tecnica minima.
- Padronizar `currentDateTime`, contexto recente e contexto longo em todos os canais.
- Unificar o comportamento premium em site, WhatsApp, Instagram e Telegram executivo.
- Criar travas de regressao para evitar retorno do fallback mecanico.

## Fora do escopo
- Trocar os canais existentes.
- Criar interface nova desnecessaria.
- Reescrever o sistema inteiro.
- Introduzir rotas publicas novas sem necessidade.
- Misturar Telegram executivo com o fluxo publico sem criterio.

## Arquitetura alvo
1. Planner da IA
- A IA devolve intencao, confianca, acao, campos faltando, necessidade de confirmacao e resumo da resposta.
- O planner sempre recebe data e hora atual de Sao Paulo, historico curto, memoria longa e contexto da casa.

2. Policy minima
- O backend valida apenas o que e obrigatorio:
  - dados obrigatorios;
  - permissao para executar;
  - confirmacao do usuario quando a acao for sensivel;
  - seguranca e idempotencia.
- A policy nao deve inventar texto final.

3. Executor de ferramentas
- Reserva, evento, cardapio, horarios, alertas, tarefas e mensagens externas saem daqui.
- O executor devolve resultado real, erro estruturado ou estado de espera.

4. Composer final
- A IA recebe o resultado real da ferramenta e monta a resposta humana final.
- A resposta final precisa refletir o que de fato aconteceu.
- Se o resultado for erro, a resposta deve explicar o motivo e a proxima acao util.

5. Camada de seguranca
- Fallback deterministico fica apenas como contingencia quando a IA falhar de verdade.
- Mesmo nesse caso, o fallback precisa ser minimo, curto e util, sem virar "voz principal" do atendimento.

## Regras de experiencia premium
- Uma resposta por vez.
- Uma confirmacao por vez.
- Se faltar um dado, perguntar somente um dado.
- Se o dado ja existir no contexto, nao pedir de novo.
- Nao repetir saudacao a cada turno.
- Nao responder com "consulte o site" quando a informacao ja existir.
- Se houver link oficial, preservar o link oficial.
- Se a acao for mutavel, confirmar antes de executar.
- Se a acao foi executada, responder o resultado real e nao reexplicar o processo.
- Se o usuario disser "sim", interpretar dentro do contexto pendente atual, nao como texto solto.
- Se nao houver contexto pendente, pedir clarificacao limpa, sem resetar a conversa.

## Etapas

### 1. Auditar e isolar todos os fallbacks deterministas
- Mapear onde a resposta ainda nasce de codigo deterministico em `assistantBrain.ts`, `service.ts` e `telegramAssistant.ts`.
- Classificar cada fallback em:
  - seguranca obrigatoria;
  - resposta util minima;
  - resposta que pode virar IA.
- Resultado esperado: lista fechada do que pode continuar e do que precisa sair da rota principal.
- Como validar: revisar os logs e confirmar quais respostas ainda saem sem passar pela composicao da IA.
- Resultado da etapa 1: audit concluido e registrado em `Docs/Plans/Holywater-Atendimento-Chats-IA-Primeiro-Premium-audit.md`.

### 2. Definir o contrato unico de resposta da IA
- A IA precisa devolver um contrato padrao com:
  - intencao;
  - acao;
  - confianca;
  - campos faltando;
  - confirmacao necessaria ou nao;
  - resumo da resposta final;
  - resumo do que foi executado.
- Esse contrato precisa existir para public chats e Telegram executivo.
- Como validar: a mesma mensagem precisa gerar saida consistente em site, WhatsApp, Instagram e Telegram.

### 3. Reposicionar o pipeline dos chats publicos
- Site, WhatsApp e Instagram devem usar a IA para decidir e responder.
- O backend deve apenas:
  - buscar dados reais;
  - executar ferramentas;
  - salvar estado;
  - entregar o resultado para a IA compor a resposta.
- `buildKeywordReply` e respostas de ajuda generica devem virar contingencia, nao rota principal.
- Como validar: mensagens como "oi", "quero ver o cardapio", "onde fica" e "quero reservar" precisam sair como resposta premium, nao como texto mecanico.

### 4. Reforcar o Telegram executivo sem deixar virar robo
- O Telegram continua com poderes executivos, mas a linguagem final precisa ser humana e orientada pelo resultado real.
- Confirmacao sensivel continua existindo, mas sem loop de repeticao.
- Se houver pendencia, a IA deve entender o estado e responder com base nele.
- Como validar: publicar, editar, criar evento, criar tarefa, criar aviso, enviar mensagem e confirmar acao sem loop nem reabertura desnecessaria.

### 5. Contexto e memoria
- Garantir `currentDateTime` em todos os canais.
- Garantir contexto recente suficiente para nao perder a linha da conversa.
- Garantir memoria longa para pendencias reais e historico util.
- Como validar: eventos, reservas e confirmacoes precisam considerar o dia e a hora atual sem erro de ano ou contexto.

### 6. Observabilidade e regressao
- Padronizar traces para:
  - intencao detectada;
  - contrato da IA;
  - ferramenta escolhida;
  - resultado real;
  - fallback usado ou nao;
  - resposta final entregue.
- Criar testes que cubram:
  - saudacao premium;
  - cardapio;
  - localizacao;
  - horario;
  - reserva;
  - confirmacao "sim" e "nao";
  - publicacao de cardapio com foto;
  - evento;
  - erro de ferramenta;
  - retorno do resultado real.
- Como validar: nenhum fluxo importante pode voltar a depender de frase pronta como resposta principal.

### 7. Validacao viva e deploy sincronizado
- Validar na VPS viva com WhatsApp, site chat, Instagram e Telegram.
- Conferir se GitHub, Source e VPS continuam alinhados.
- Somente fechar quando o comportamento visivel estiver premium e sem regressao.

## Validacao obrigatoria
- `npm run build`
- `npm test`
- smoke no site chat
- smoke no WhatsApp real
- smoke no Instagram quando estiver pronto
- smoke no Telegram executivo
- conferencia de logs e traces
- revisao visual da resposta final no canal

## Docs e memoria
- Salvar este plano em `Docs/Plans`.
- Manter checklist separada para execucao por etapa.
- Registrar a aprovacao do usuario antes de qualquer refatoracao do fluxo.
- Atualizar memoria do projeto com o criterio "IA primeiro, backend executor".

## Criterio de conclusao
- A IA vira a voz principal da conversa.
- O backend deixa de responder como autor do texto.
- O fallback deterministico deixa de dominar o atendimento.
- O resultado real da ferramenta aparece na resposta final.
- Os chats passam a soar premium, humanos e responsivos.
- O comportamento se mantem estavel apos deploy e novos ajustes.
