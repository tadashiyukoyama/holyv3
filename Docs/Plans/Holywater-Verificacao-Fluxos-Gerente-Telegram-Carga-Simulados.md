# Verificacao de Fluxos do Gerente, Telegram e Carga com Simulacoes

## Fluxo do plano
Este plano segue `Docs/WORKFLOW.md` e usa o estado real do app como fonte de verdade.
- Primeiro, mapear o que ja existe no codigo, na UI e no banco.
- Depois, confirmar que nao ha rotas ou fluxos duplicados sem intencao.
- Em seguida, simular conversas e operacoes sem conectar providers reais.
- Depois, validar Telegram como assistente do gerente, com alertas, tarefas e comandos operacionais.
- Depois disso, testar carga, concorrencia, persistencia e relatorios por periodo.
- Se qualquer etapa nao ficar verde, registrar o problema no arquivo oficial de validacao.

## Status do plano
- Concluido.

## Objetivo
- Verificar o estado real da experiencia de gerente e dos canais sem conectar de verdade WhatsApp, Instagram, site chat ou Telegram externo.
- Testar se o app esta fluido, humano, consistente e util para o gerente.
- Confirmar se as rotas, menus e fluxos estao coerentes e sem duplicacoes desnecessarias.
- Validar se o Telegram pode agir como assistente pessoal do gerente com funcoes especificas.
- Validar carga, filas, reservas, alertas, tarefas, documentos e relatorios por periodo.
- Confirmar se contatos que chegam por WhatsApp, Instagram e chat do site entram automaticamente na base de clientes.
- Confirmar se o proximo cliente da fila aparece corretamente quando outro cliente e alocado a uma mesa.
- Confirmar se mesas com tempo perto do limite aparecem de forma clara para o usuario se programar.
- Confirmar se o mapa do salao tem escala visual suficiente para operacao diaria sem ruído ou excesso de densidade.
- Confirmar se a fila considera o dia todo ou apenas a janela mostrada na UI.
- Confirmar se o app conhece o horario atual do sistema e usa esse horario para refletir o estado em tempo real, sem depender de ajuste manual do usuario.

## Base de verificacao
- O app ja possui a base unificada de mensagens, filas, reservas, configuracoes e suporte.
- As verificacoes vao usar simulacao interna, payloads de webhook sinteticos, navegador real, API real e banco real.
- Nao sera feita conexao real com os provedores externos nesta rodada.
- Qualquer falha que nao der verde em codigo + UI + BD + resultado deve ir para o arquivo oficial de validacao.

## Escopo
### Entra nesta entrega
- Auditoria de rotas, menus e fluxos para detectar duplicacoes ou alias intencionais.
- Simulacao de conversas para WhatsApp, Instagram e site chat.
- Verificacao de criacao automatica de clientes a partir de contatos dos canais publicos.
- Verificacao do Telegram como assistente pessoal do gerente.
- Verificacao de configuracao de alertas do Telegram por tipo, severidade e destino.
- Teste de fila, reservas e mesas sob carga e concorrencia, incluindo proximo da fila, limite de tempo e mapa do salao.
- Verificacao de relatorios e resumos por periodo para o gerente.
- Regressao final de persistencia, responsividade e limpeza de dados de teste.

### Fica fora desta entrega
- Conexao real com WhatsApp, Instagram, site chat ou Telegram externo.
- Alteracao de credenciais de producao.
- Reescrita ampla do app para criar features novas antes da verificacao.
- Corrigir nesta rodada qualquer falha de credencial externa que nao seja parte da verificacao do fluxo.

## Etapas

### 0. Baseline e auditoria de duplicacao
- O que muda:
  - Mapear rotas, menus, aliases e pontos de entrada de mensagens.
  - Confirmar que nao ha rotas duplicadas sem intencao.
  - Registrar se alias como `/whatsapp -> /atendimento` sao compatibilidade intencional e nao duplicacao.
- Como testar:
  - Ler `App.tsx`, `DashboardLayout.tsx`, `server/_core/index.ts`, `server/routes/*` e os pontos de webhook.
  - Comparar menu, rotas publicas, rotas protegidas e endpoints de assistente.
- Como validar:
  - A navegacao e os fluxos estao mapeados.
  - Qualquer duplicacao real ou alias nao documentado vira apontamento oficial.
- O que atualizar em docs e memoria:
  - `Docs/Plans/README.md`
  - `Memory/memory.md`
  - `Memory/memory.json`

### 1. Conversas simuladas nos canais publicos
- O que muda:
- Simular WhatsApp, Instagram e site chat com payloads sinteticos.
  - Acompanhar a jornada completa: entrada, normalizacao, contato, conversa, mensagens, alertas e resposta.
  - Verificar se a resposta soa humana, contextual e coerente com o canal.
- Como testar:
- Enviar mensagens sinteticas com `externalId`, `displayName`, `message`, `intent`, `partySize`, `metadata` e `preferences`.
  - Repetir mensagens para o mesmo contato e validar continuidade do historico.
  - Confirmar resposta outbound e persistencia apos reload.
- Como validar:
  - O historico permanece.
  - Nao aparecem duplicacoes indevidas de conversa ou contato.
  - O tom e util para o usuario final e respeita o contexto do restaurante.
- O que atualizar em docs e memoria:
  - `Work/Validacao-Oficial-YYYY-MM-DD.md` se houver falha
  - `Memory/memory.md`
  - `Memory/memory.json`

### 2. Telegram como assistente do gerente
- O que muda:
  - Simular eventos do Telegram como alertas, tarefas, documentos, contatos e notas.
  - Verificar se o assistente pode acionar tarefas do gerente com contexto util.
  - Verificar se os avisos do Telegram sao configuraveis por tipo, severidade e destino.
- Como testar:
- Enviar payloads sinteticos para `/webhooks/messaging/telegram`.
  - Verificar criacao de alertas, tarefas, documentos e contatos no banco.
  - Testar pedidos do gerente para criar reservas, mesas, eventos e ajustes operacionais via rotas internas ou comandos equivalentes, e registrar qualquer ausencia de fluxo.
  - Verificar resumos, alertas e listas do painel de mensagens.
- Como validar:
  - O Telegram funciona como assistente operacional do gerente.
  - O gerente consegue escolher o que recebe, ou a ausencia desse controle fica documentada como gap real.
  - Nao ha registros duplicados ou inconsistentes apos reenviar o mesmo evento.
- O que atualizar em docs e memoria:
  - `Work/Validacao-Oficial-YYYY-MM-DD.md` se houver falha
  - `Memory/memory.md`
  - `Memory/memory.json`

### 3. Fila, reservas e mesas sob carga
- O que muda:
  - Exercitar fila, reservas e mesas em paralelo.
  - Validar concorrencia, conflito de horario, capacidade e estado da mesa.
  - Confirmar que os bloqueios seguem coerentes e que nao ha overbooking.
  - Validar se o proximo da fila fica visivel apos alocacao.
  - Validar se mesas proximas do limite de tempo sao destacadas para o gerente.
  - Validar se o mapa do salao comporta a operacao sem ficar pequeno demais ou confuso.
- Como testar:
  - Rodar varias entradas simuladas de fila e reservas.
  - Disparar assinalamentos e alocacoes concorrentes.
  - Revalidar status de mesa, fila e reserva depois do reload.
  - Conferir se o app usa a hora atual do sistema para calcular os estados mostrados.
- Como validar:
  - Nao surgem duplicacoes, corridas ou estados invalidos.
  - A ocupacao e a fila continuam coerentes sob carga.
  - A experiencia permanece util para o gerente sem exigir ajuste manual de horario para enxergar o estado real.
- O que atualizar em docs e memoria:
  - `Work/Validacao-Oficial-YYYY-MM-DD.md` se houver falha
  - `Memory/memory.md`
  - `Memory/memory.json`

### 4. Relatorios por periodo e comando do gerente
- O que muda:
  - Verificar se o gerente consegue pedir relatorios por periodo com dados realmente uteis.
  - Confirmar se a central oferece os resumos esperados para alertas, reservas, filas, tarefas e conversas.
  - Validar se existe controle configuravel de alertas do Telegram ou se isso precisa virar apontamento.
- Como testar:
  - Tentar consultas por periodo com datas diferentes.
  - Validar resumos do periodo atual e historico.
  - Verificar os componentes de painel que sustentam a leitura gerencial.
- Como validar:
  - O app ajuda o gerente a tomar decisao, e nao so exibe contagens soltas.
  - Se faltar um painel ou filtro de periodo, isso vai para o relatorio oficial.
- O que atualizar em docs e memoria:
  - `Work/Validacao-Oficial-YYYY-MM-DD.md` se houver falha
  - `Memory/memory.md`
  - `Memory/memory.json`

### 5. Regressao, responsividade e persistencia
- O que muda:
  - Reexecutar os fluxos principais apos a simulacao e a carga.
  - Confirmar responsividade em desktop, tablet e mobile.
  - Limpar dados de teste e confirmar que o banco volta ao estado esperado.
- Como testar:
  - Revisar `/atendimento`, `/suporte`, `/configuracoes`, `/fila`, `/reservas`, `/mesas`, `/dashboard`.
  - Rodar `npm run check` e `npm run build`.
  - Recarregar e confirmar persistencia final.
- Como validar:
  - O que foi validado continua valido depois da carga.
  - Nao aparecem overflows, duplicacoes ou regressao visual.
- O que atualizar em docs e memoria:
  - `Memory/memory.md`
  - `Memory/memory.json`

### 6. Fechamento tecnico
- O que muda:
  - Consolidar os achados e separar verde de gap real.
  - Fechar o plano somente quando toda a evidencia estiver registrada.
- Como testar:
  - Revisar os checkpoints e o estado final do app.
- Como validar:
  - O plano fecha apenas com evidencia objetiva.
  - Qualquer quebra continua documentada com localizacao exata.
- O que atualizar em docs e memoria:
  - `Docs/Plans/README.md`
  - `Memory/memory.md`
  - `Memory/memory.json`

## Regras de teste
- Nao conectar provider real nesta rodada.
- Nao aceitar sucesso parcial.
- Nao validar apenas API, apenas UI ou apenas banco.
- Nao registrar suposicao como fato.
- Nao concluir um fluxo sem persistencia ou reload.
- Nao aceitar duplicacao de rota ou fluxo sem justificativa tecnica.
- Nao perder o foco do assistente do gerente: o app precisa ajudar a operar, decidir e reagir.

## Critério de conclusao
O plano so pode ser considerado concluido quando:
- as rotas e fluxos tiverem sido auditados e os duplicados intencionais estiverem documentados
- as conversas simuladas tiverem mostrado persistencia e coerencia
- o Telegram tiver sido validado como assistente do gerente ou as lacunas tiverem sido registradas
- a carga nao quebrar fila, reservas, alertas ou conversas
- os relatorios por periodo tiverem sido validados ou apontados como gap
- a responsividade e a persistencia estiverem verdes
- a documentacao e a memoria estiverem alinhadas com o estado final

## Estado de execucao
- Etapa 0: concluida.
- Checkpoint 0 salvo em 2026-04-07 19:41:53.
- Resultado: as rotas e menus foram mapeados; nao foi encontrada duplicacao real de rota ou menu; `/whatsapp -> /atendimento` e compatibilidade intencional; as entradas `/api/whatsapp`, `/api/messaging` e `/webhooks/messaging` estao separadas por funcao e nao repetem a mesma responsabilidade.
- Etapa 1: concluida.
- Checkpoint 1 salvo em 2026-04-07 19:50:48.
- Resultado: WhatsApp, Instagram e site chat foram validados na UI, API e banco; o mesmo contato foi unificado entre WhatsApp e Instagram; clientes foram criados automaticamente; a conversa manteve historico; o replay do mesmo `externalId` foi registrado como gap de idempotencia no relatorio oficial.
- Etapa 2: concluida.
- Checkpoint 2 salvo em 2026-04-07 19:55:50.
- Resultado: o Telegram funcionou como assistente do gerente para alertas, tarefas, documentos, contatos e notas; a central exibiu os novos itens; os gaps de alerta configuravel e tratamento defensivo do documento foram registrados no relatorio oficial.
- Etapa 3: concluida.
- Checkpoint 3 salvo em 2026-04-07 19:58:00.
- Resultado: a fila recebeu tres clientes simulados, o proximo item apareceu apos a alocacao, a concorrencia na mesma mesa retornou um conflito em uma das requisicoes, e os gaps de horario manual, mapa sem escala/indicador de limite e relatorio por periodo foram registrados no relatorio oficial.
- Etapa 4: concluida.
- Checkpoint 4 salvo em 2026-04-07 20:01:14.
- Resultado: nao ha relatorio por periodo nem comando Telegram para criar reservas, mesas, eventos ou alteracoes de configuracao; os gaps foram registrados no relatorio oficial.
- Etapa 5: concluida.
- Checkpoint 5 salvo em 2026-04-07 20:03:23.
- Resultado: os dados de teste desta etapa foram limpos, a mesa voltou a ficar disponivel, a fila ficou vazia, a central mostrou o empty state correto, e os sweeps de desktop, tablet e mobile passaram sem overflow horizontal; `npm run check` e `npm run build` passaram.
- Etapa 6: concluida.
- Checkpoint 6 salvo em 2026-04-07 20:03:50.
- Resultado: o plano foi consolidado, o relatorio oficial foi atualizado com os gaps reais, a memoria e a documentacao ficaram alinhadas e nao restam etapas de execucao.
- Proxima acao: nenhuma; plano concluido.
