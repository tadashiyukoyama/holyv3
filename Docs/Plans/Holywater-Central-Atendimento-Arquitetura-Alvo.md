# Holywater Central Atendimento - Arquitetura Alvo

## Status
- Status: objetivo salvo
- Created: 2026-04-21
- Base real: repo `C:\HolywaterJundiai\Source\holywater-reservas`
- Escopo atual: site chat, WhatsApp e Instagram
- Fora do escopo por ora: Telegram executivo

## Objetivo
Reconstruir o atendimento premium da Holy Water com um modelo profissional, consistente e facil de manter, evitando os remendos atuais.

O objetivo pratico e:
- uma entrada unica de decisao para cada conversa;
- canais de entrada separados so na borda;
- canais de saida separados so na borda;
- IA como voz principal da conversa;
- backend como executor, validador, auditor e seguranca;
- resposta final sempre baseada no resultado real do sistema;
- sem fallback deterministico falando sozinho como voz principal.
- resposta com tom de atendente de balcao consultivo, humano e acolhedor;
- nada de resposta seca que encerra a conversa sem abrir proximo passo;
- quando fizer sentido, responder com valor adicional, sugestao ou convite para continuar.
- usar emojis com moderação para deixar a conversa mais viva e calorosa;
- usar botões e ações rápidas quando ajudarem a guiar o usuario;
- tornar a experiência mais interativa sem poluir a tela nem parecer infantil.
- coerencia de produto em todos os chats;
- o atendente deve consultar informacoes reais sobre cada restaurante, cerveja, evento e horario;
- nunca empurrar o cliente para outro canal quando a resposta ja existir no sistema;
- a conversa deve adaptar o ritmo ao perfil do cliente: mais direto para quem esta com pressa, mais consultivo para quem quer detalhes;
- a resposta deve ter vibe de venda consultiva, guiando o cliente com naturalidade.
- central com atualizacao em tempo real, sem atraso perceptivel;
- novas mensagens devem aparecer automaticamente sem exigir scroll manual;
- a interface deve indicar mensagens novas com destaque visual e som;
- o operador nao deve depender de refresh para ver conversa atualizada.

## Decisao de arquitetura
O melhor padrao para o caso de uso e:

1. Um orchestrator central
- Um unico cerebro recebe mensagens de WhatsApp, site e Instagram.
- Esse cerebro decide intencao, proxima acao, campos faltando, confirmacao e necessidade de handoff.

2. Adapters finos por canal
- Cada canal faz apenas traducao de entrada e saida.
- O canal nao deve decidir negocio.
- O canal nao deve criar sua propria logica de intencao.

3. Modulos de dominio separados
- Reservas
- Vendas
- Pedidos
- Catalogo/cardapio
- Eventos
- Handoff humano
- Alertas

4. Memoria e estado unificados
- Memoria curta para o turno atual.
- Memoria longa para o historico util.
- Estado de confirmacao pequeno e transparente.
- Timeout de handoff humano com retorno automatico quando fizer sentido.

5. Composer final por canal
- A IA monta a resposta humana final com base no que foi realmente executado.
- O mesmo fato pode ser apresentado de forma diferente por canal, mas sem mudar o sentido.

6. Outbox ou fila para escrita
- Acoes mutaveis precisam de confirmacao, auditoria e, quando necessario, retry.
- A fila nao serve para leitura simples nem para resposta informativa comum.
- Publicacao, edicao, envio externo, mudanca de horario e criacao sensivel entram aqui.

## O que nao queremos
- Um bot inteiro separado por canal.
- Regras de intencao espalhadas em varios lugares.
- Fallback deterministico como voz principal.
- Resposta que nao reflete o resultado real.
- Loop de clarificacao que repete a mesma pergunta.
- Handoff humano sem timeout ou sem retorno claro.
- Lista de conversas sem indicador claro de nova mensagem.
- Tela de conversa que nao avisa chegada de mensagem nova.

## Base de referencia pesquisada
Referencias tecnicas que apontam para o mesmo padrao:
- Amazon Connect agentic self-service com orchestrator AI e conversa continua.
- QnABot on AWS com multi-channel, multi-language e context management.
- Bot Framework com um bot e varios adapters de canal.
- Rasa com InputChannel, OutputChannel, flows transparentes e custom actions isoladas.
- LangGraph com Supervisor como padrao mais apropriado para orquestracao controlada.

## Regra de uso deste documento
- Este arquivo e o objetivo consolidado da arquitetura alvo.
- Se o alvo mudar, este arquivo deve ser atualizado antes de qualquer nova execucao grande.
- As implementacoes futuras devem ser comparadas contra este documento para evitar regressao.
