# Saneamento completo do app

## Fluxo do plano
Este plano segue `Docs/WORKFLOW.md` e usa o relatorio oficial como backlog de correcao.
- Primeiro ler o app real, o relatorio oficial e os pontos de quebra.
- Depois salvar o plano.
- Em seguida registrar o plano na documentacao e na memoria.
- Depois disso executar uma etapa por vez, sem misturar escopo.
- Em cada etapa: implementar, testar, validar, atualizar docs e memoria.
- Se houver interrupcao, salvar o estado atual antes de mudar o rumo.

## Status do plano
- Concluido.

## Objetivo
- Sanear o aplicativo com base em `Work/Validacao-Oficial-2026-04-07.md`.
- Corrigir os pontos que nao ficaram verdes sem reescrever o app inteiro.
- Manter o que ja foi validado e reforcar a consistencia entre codigo, UI, API, banco e resultado final.
- Excluir desta rodada a falha do chat de suporte ligada a `OPENAI_API_KEY` invalida, por decisao do usuario.

## Base do saneamento
- `Work/Validacao-Oficial-2026-04-07.md` e a fonte oficial do backlog.
- O saneamento vai tratar os itens de seguranca, logica, persistencia, coerencia estrutural e estados vazios que ficaram abertos.
- O item excluido nesta rodada nao entra em implementacao nem em teste.
- Nenhuma correcao deve apagar o comportamento ja verde sem justificativa tecnica.

## Escopo
### Entra nesta entrega
- Blindagem da entrada publica de webhooks.
- Bloqueio de mesas `blocked` e `out_of_service` na selecao manual e automatica.
- Fechamento do ciclo de Clientes e Eventos na UI e na API.
- Alinhamento entre `settings`, `messaging_channels` e os indicadores operacionais.
- Rehidratar historico do suporte e fazer a acao `Corrigir inconsistencias` ter efeito real e seguro.
- Estados vazios claros em Clientes e Eventos.
- Regressao final de persistencia, seguranca e responsividade.
- Atualizacao de docs, memoria e checkpoints ao fim de cada etapa.

### Fica fora desta entrega
- A falha do chat de suporte causada por `OPENAI_API_KEY` invalida.
- Redesenho visual sem motivo funcional.
- Reescrita ampla do app ou troca de banco.
- Features novas que nao existam no backlog do relatorio.

## Etapas

### 0. Baseline do saneamento e trava do backlog
- O que muda:
  - Confirmar o relatorio oficial como base unica desta rodada.
  - Congelar o escopo e ordenar as correcoes por risco.
  - Registrar o plano novo na documentacao e na memoria.
- Como testar:
  - Conferir o relatorio, o plano salvo e o estado atual do workspace.
  - Confirmar que nao existe conflito com outras entregas ativas.
- Como validar:
  - O backlog ficou claro, priorizado e pronto para execucao.
- O que atualizar em docs e memoria:
  - `Docs/Plans/README.md`
  - `Docs/RUNBOOK.md`
  - `Memory/memory.md`
  - `Memory/memory.json`

### 1. Blindar a superficie publica de webhooks
- O que muda:
  - Exigir segredo compartilhado para escrita em `/webhooks/messaging/:channelCode` e `/webhooks/messaging/telegram`.
  - Levar o segredo para as configuracoes do painel.
  - Rejeitar payload sem segredo ou com segredo invalido.
- Como testar:
  - Enviar webhook sem segredo e confirmar `401` ou erro equivalente.
  - Enviar webhook com segredo valido e confirmar persistencia normal.
  - Confirmar que o payload continua normalizado no fluxo unificado.
- Como validar:
  - Nao existe escrita publica sem autenticacao de ingestao.
  - A funcao legitima continua funcionando com o segredo correto.
- O que atualizar em docs e memoria:
  - `Docs/RUNBOOK.md`
  - `Memory/memory.md`
  - `Memory/memory.json`

### 2. Corrigir a elegibilidade indevida de mesas bloqueadas
- O que muda:
  - Excluir mesas `blocked` e `out_of_service` da selecao automatica.
  - Desabilitar ou ocultar mesas bloqueadas no seletor manual.
  - Garantir que a fila e as reservas nao confirmem mesa fora de operacao.
- Como testar:
  - Tentar reservar ou alocar fila em mesa bloqueada.
  - Confirmar rejeicao antes da persistencia.
  - Verificar que a disponibilidade exibida no painel respeita o status operacional.
- Como validar:
  - Mesa bloqueada nao entra mais como destino valido.
  - A ocupacao e a UI deixam o estado real da mesa evidente.
- O que atualizar em docs e memoria:
  - `Docs/RUNBOOK.md`
  - `Memory/memory.md`
  - `Memory/memory.json`

### 3. Fechar o ciclo de Clientes e Eventos
- O que muda:
  - Completar o fluxo de edicao e exclusao quando o backend permitir.
  - Se a remocao nao for regra do produto, documentar isso e alinhar a UI.
  - Adicionar estados vazios claros quando a lista nao tiver resultados.
- Como testar:
  - Criar, editar, buscar e remover/arquivar clientes e eventos.
  - Recarregar a pagina e confirmar persistencia ou remocao.
  - Forcar busca sem resultado e confirmar empty state.
- Como validar:
  - A interface nao promete CRUD completo sem entrega real.
  - O usuario entende quando nao ha dados e quando o fluxo terminou.
- O que atualizar em docs e memoria:
  - `Docs/RUNBOOK.md`
  - `Memory/memory.md`
  - `Memory/memory.json`

### 4. Unificar coerencia operacional de canais e suporte
- O que muda:
  - Sincronizar o estado habilitado dos canais entre configuracoes e `messaging_channels`.
  - Corrigir o indicador de canais ativos para refletir canais realmente ativos.
  - Reidratar o historico do suporte ao recarregar a tela.
  - Fazer `Corrigir inconsistencias` executar uma reparacao segura de verdade.
  - Manter fora desta etapa o erro da `OPENAI_API_KEY` invalida.
- Como testar:
  - Salvar configuracoes e confirmar que o painel de atendimento e a base de canais concordam.
  - Abrir suporte, enviar mensagem, recarregar e confirmar que o historico volta.
  - Rodar a acao de correcao e verificar efeito concreto, nao apenas scan.
- Como validar:
  - O painel nao comunica estado operacional enganoso.
  - O suporte nao perde contexto apos reload.
  - A acao de correcao deixa de ser no-op.
- O que atualizar em docs e memoria:
  - `Docs/RUNBOOK.md`
  - `Memory/memory.md`
  - `Memory/memory.json`

### 5. Rodada de regressao e persistencia
- O que muda:
  - Reexecutar os fluxos principais apos cada correcao.
  - Confirmar que nao houve regressao nas areas verdes.
  - Limpar dados de teste sempre que possivel.
- Como testar:
  - Reservas, fila, mesas, atendimento, configuracoes, clientes, eventos, suporte e webhooks.
  - Recarregar paginas e consultar o banco.
  - Rodar checagem visual em desktop, tablet e mobile.
- Como validar:
  - O que foi corrigido continua corrigido.
  - O que ja estava verde continua verde.
- O que atualizar em docs e memoria:
  - `Memory/memory.md`
  - `Memory/memory.json`

### 6. Fechamento tecnico
- O que muda:
  - Consolidar o que foi corrigido, o que ficou verde e o que ainda merece acompanhamento.
  - Fechar o plano com evidencia objetiva e sem suposicao.
- Como testar:
  - Revisar o estado final do app e os checkpoints de cada etapa.
- Como validar:
  - O plano so encerra quando as etapas previstas estiverem executadas e confirmadas.
- O que atualizar em docs e memoria:
  - `Docs/Plans/README.md`
  - `Memory/memory.md`
  - `Memory/memory.json`

## Regras de teste
- Nao aceitar sucesso parcial.
- Nao validar apenas API.
- Nao validar apenas UI.
- Nao validar apenas banco.
- Nao registrar suposicoes como fatos.
- Nao concluir um fluxo sem reload ou confirmacao equivalente.
- Nao ignorar quebra visual se ela afetar leitura ou operacao.
- Nao gastar tempo com o erro da `OPENAI_API_KEY` invalida, que ficou fora de escopo por decisao do usuario.

## Critério de conclusao
A saneamento so pode ser considerado concluido quando:
- os pontos do relatorio que ficaram em aberto tiverem sido corrigidos ou documentados como intencionalmente mantidos
- a persistencia tiver sido confirmada apos cada ajuste
- a responsividade tiver sido rechecada
- a documentacao e a memoria estiverem alinhadas com o estado final
- o relatorio de fechamento estiver pronto para revisao

## Estado de execucao
- Etapa 0: concluida.
- Etapa 1: concluida.
- Checkpoint 1 salvo em 2026-04-07 18:37:39.
- Resultado: webhooks publicos retornam 401 sem segredo e 200 com segredo valido; o segredo compartilhado foi salvo no painel e persistiu no banco; o banco de teste foi limpo.
- Etapa 2: concluida.
- Checkpoint 2 salvo em 2026-04-07 18:40:46.
- Resultado: reservas e fila rejeitam mesas bloqueadas; o seletor de reservas nao exibe mesas `blocked` ou `out_of_service`; o teste foi validado em API, UI e banco, e o rastro foi limpo.
- Etapa 3: concluida.
- Checkpoint 3 salvo em 2026-04-07 18:47:31.
- Resultado: Clientes e Eventos passaram a suportar criacao, edicao e exclusao reais na UI e na API; os empty states foram validados; e os dados temporarios da etapa foram limpos.
- Etapa 4: concluida.
- Checkpoint 4 salvo em 2026-04-07 19:18:28.
- Resultado: o estado dos canais foi sincronizado entre configuracoes e `messaging_channels`; o alerta de drift apareceu no Suporte, a reparacao segura foi aplicada, o alerta sumiu e o indicador de canais ativos voltou a 3.
- Etapa 5: concluida.
- Checkpoint 5 salvo em 2026-04-07 19:18:28.
- Resultado: a regressao validou webhooks assinados, rejeicao de escrita publica sem segredo, bloqueio de mesas `blocked` na reserva, limpeza de dados de teste e integridade do suporte apos o reparo.
- Etapa 6: concluida.
- Checkpoint 6 salvo em 2026-04-07 19:18:28.
- Resultado: `npm run check` e `npm run build` passaram depois da rodada de saneamento; a documentacao e a memoria foram alinhadas e o plano foi fechado.
