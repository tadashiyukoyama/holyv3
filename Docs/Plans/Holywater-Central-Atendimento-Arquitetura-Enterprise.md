# Holywater Central de Atendimento - Arquitetura Enterprise

## Status de execucao
- Status: Concluido e validado no VPS
- Created: 2026-04-19
- Base publica: `https://meugerenciador.pro`
- App deploy target: `app.meugerenciador.pro`
- Source of truth: repository oficial em `holyoficialcelso`

## Fluxo de trabalho
- Estudar o app real antes de cada etapa.
- Salvar o plano antes da execucao.
- Executar uma etapa por vez.
- Em cada etapa: implementar, testar, validar, atualizar docs e memoria.
- Nao encerrar uma etapa sem criterio objetivo de validacao.

## Objetivo
Transformar a central atual em uma plataforma de conversa com arquitetura enterprise de verdade, mantendo as rotas existentes e sem inventar rota nova sem necessidade.

O alvo exato e este:
- a IA interpreta a intencao e a conversa;
- a politica decide o proximo passo em cima de estado explicito;
- as ferramentas executam consultas e acoes reais;
- a normalizacao converte linguagem natural em valores canonicamente validos antes de gravar no banco;
- a composicao final da resposta soa humana, premium e coerente;
- o fallback deterministico continua existindo, mas somente como contingencia tecnica;
- a experiencia precisa parar de parecer monolito reativo e passar a se comportar como central enterprise com estado, politica, observabilidade e handoff real.

## Estado real do app
- O motor atual funciona e atende.
- O fluxo ainda e hibrido demais: interpretacao, politica, saudacao, reserva, persistencia e composicao ainda competem em `service.ts` e `assistantBrain.ts`.
- O transcript real da VPS mostrou os sintomas que ainda precisam ser quebrados:
  - repeticao de saudacao em varias mensagens;
  - casa presa em Jundiai ate a correcao explicita;
  - data natural como `amanha` indo cru para o banco;
  - falha de insercao de reserva por valor de data invalido;
  - conversa finalizando sem o nivel de robustez que uma central enterprise precisa.

## Escopo
- Separar o cerebro do fluxo principal de conversa.
- Criar estado explicito de conversa por casa, etapa, correcao, saudacao e handoff.
- Normalizar data, hora e quantidade antes de persistir reserva.
- Separar a composicao de resposta do roteamento.
- Tornar a politica de conversa uma camada propria entre IA e execucao.
- Reduzir repeticao mecanica, principalmente na saudacao.
- Isolar os fluxos de dominio sem criar rotas novas desnecessarias.
- Acrescentar observabilidade e replay de transcricoes para validar o comportamento.
- Manter reservas, reclamacoes, sugestoes, financeiro, compras, comercial e humano no mesmo universo de atendimento.

## Fora do escopo
- Nova interface visual fora do necessario para o chat.
- Novos canais.
- Novas rotas publicas sem necessidade.
- Reescrever o app inteiro quando a refatoracao do motor de conversa basta.

## Arquitetura alvo
1. Estado de conversa explicito
- Casa, etapa, saudacao aplicada, ultima correcao, ultimo setor e status de handoff ficam em estado claro.

2. Normalizacao canonica
- Datas, horas, quantidades e dados de contato saem de texto natural para valores validos antes de tocar no banco.

3. Policy engine
- A IA decide a intencao e o proximo passo; a policy valida, impede conflito e seleciona a acao correta.

4. Response composer
- A resposta final e montada por uma camada propria, sem repetir abertura e sem soar mecanica.

5. Domain services
- Reserva, cliente, reclamacao, sugestao, financeiro, compras, comercial e handoff ficam isolados por responsabilidade.

6. Observabilidade e replay
- Logs de decisao, contexto e regressao de transcricoes reais viram parte da validacao do fluxo.

## Etapas

### 1. Criar a camada explicita de conversa e normalizacao
- O que muda: estado de conversa, determinacao de casa, datas, horas e quantidade passam a ter uma estrutura canonica propria.
- Como testar: conversa com `oi`, troca de casa, `amanha`, `ao meio dia`, `5 pessoas`, correcao de unidade e multi-intencao.
- Como validar: conferir que o estado nao depende mais de efeito colateral espalhado e que a data nao chega cru ao banco.
- O que atualizar em docs e memoria: registrar o contrato de estado e a camada de normalizacao.
- Estado: concluido.

### 2. Separar a composicao da resposta do roteamento
- O que muda: a resposta publica passa por um composer dedicado que reduz repeticao de saudacao e preserva continuidade.
- Como testar: sequencias com varias mensagens na mesma conversa, inclusive abertura, continuidade e correcao.
- Como validar: conferir que `Boa noite` nao aparece em toda mensagem e que o texto final nao parece script mecanico.
- O que atualizar em docs e memoria: registrar a regra de saudacao unica e continuidade turn-by-turn.
- Estado: concluido.

### 3. Isolar a policy e os servicos de dominio
- O que muda: o orquestrador usa policy para decidir e chama servicos de reserva, setor e handoff sem misturar responsabilidades.
- Como testar: fluxo de reserva, reclamacao, sugestao, financeiro, compras, comercial e pedido de humano.
- Como validar: conferir que cada dominio executa sua tarefa sem virar resposta solta dentro do mesmo bloco.
- O que atualizar em docs e memoria: registrar a separacao entre policy, dominio e execucao.
- Estado: concluido.

### 4. Adicionar observabilidade, idempotencia e regressao
- O que muda: logs e validacoes passam a capturar decisao, contexto, replay de conversa e eventos repetidos ou fora de ordem.
- Como testar: repetir eventos, reenviar mensagens, replay do transcript real da VPS e smoke nos fluxos prioritarios.
- Como validar: conferir que nao ha duplicacao de conversa/reserva/mensagem e que o comportamento enterprise se mantem.
- O que atualizar em docs e memoria: registrar os sinais de regressao, as metricas e os resultados dos replays.
- Estado: concluido.

### 5. Validar no app real ate fechar o padrao enterprise
- O que muda: o motor refatorado e validado em producao com os mesmos cenarios que expuseram o problema.
- Como testar: site, WhatsApp, Instagram, reservas, setores, correcoes e transcricao real.
- Como validar: conferir que o atendimento deixa de parecer robótico e passa a operar como plataforma de conversa enterprise.
- O que atualizar em docs e memoria: registrar o fechamento do ciclo e os casos cobertos.
- Estado: concluido.

## Validacao
- Testes unitarios para estado, policy, normalizacao, composer e dominio.
- Testes de integracao para site, WhatsApp e Instagram.
- Replay do transcript real que mostrou a falha.
- Smoke no app real para verificar que a conversa continua humana e robusta.
- Conferencia de que o fallback tecnico continua apenas como contingencia.
- Check local com `npm run check`, `npm test` e `npm run build`.
- Check vivo na VPS com `api/health` e smoke dos fluxos prioritarios.

## Docs e memoria
- Atualizar `Docs/Plans/README.md` com este novo plano ativo.
- Atualizar `Memory/memory.md` com a decisao arquitetural e com o checkpoint de cada etapa.
- Registrar os casos reais que justificaram a refatoracao.

## Criterio de conclusao
- O estado da conversa fica explicito e previsivel.
- A data natural nao quebra no banco.
- A saudacao nao se repete em toda resposta.
- A IA e a politica ficam claramente separadas.
- Os dominios deixam de competir dentro do mesmo bloco de decisao.
- Os fluxos reagem como central enterprise, nao como monolito mecanico.
- Validacao local e validacao viva concluem sem regressao.
