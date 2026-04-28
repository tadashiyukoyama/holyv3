# Holywater Central de Atendimento - IA Principal e Resposta Humana

## Status de execucao
- Status: Concluido e validado
- Created: 2026-04-18
- Base publica: `https://meugerenciador.pro`
- App deploy target: `app.meugerenciador.pro`
- Source of truth: repository oficial em `holyoficialcelso`

## Fluxo de trabalho
- Estudar o app real antes de qualquer etapa.
- Salvar o plano antes da execucao.
- Executar uma etapa por vez.
- Em cada etapa: implementar, testar, validar, atualizar docs e memoria.
- Nao encerrar a etapa sem criterio objetivo de validacao.

## Objetivo
Transformar a central atual em um atendimento premium onde a IA e a voz principal da conversa, as ferramentas executam consultas e acoes, e as regras so validam seguranca, contexto e handoff.

O alvo exato e este:
- o usuario fala em linguagem natural;
- a IA interpreta a intencao e gera a resposta final;
- ferramentas consultam dados reais e executam acoes;
- regras impedem erro, conflito e adivinhacao;
- o gerador deterministico fica apenas como fallback tecnico;
- a experiencia final precisa soar humana, profissional e coerente.

## Estado real do app
- A central multissetor, o CRM automatico, as reclamacoes, as sugestoes e o handoff humano ja existem.
- O app ainda esta em estado hibrido em parte do fluxo: IA, regras, keywords e respostas deterministicas ainda competem entre si.
- O gap que falta nao e novo setor nem nova rota.
- O gap que falta e a voz principal da central: a IA ainda nao e a dona absoluta da resposta final em todos os fluxos validos.

## Escopo
- IA como voz principal do atendimento publico.
- Resposta final gerada pela IA quando o fluxo for valido.
- Ferramentas internas para reservas, cardapio, eventos, horarios, cadastro, reclamacoes, sugestoes, financeiro, compras, comercial e humano.
- Regras explicitas apenas para validar, restringir e decidir quando pedir clarificacao ou transferir.
- Coleta de nome, telefone e empresa quando aplicavel.
- Memoria de conversa por casa, setor, canal e correcoes do usuario.
- Sem criar rota nova sem necessidade.

## Fora do escopo
- Nova interface visual fora do necessario para o chat.
- Novos canais.
- Novas rotas publicas sem necessidade.
- Novos setores alem dos ja definidos para a central.
- Reescrever o app inteiro quando uma refatoracao do fluxo de resposta basta.

## Regras de negocio do atendimento
- O usuario fala normalmente, sem precisar aprender comandos.
- A IA decide intencao, casa, setor, campos faltando, ferramentas e handoff.
- Se faltar dado, a IA pergunta so o que falta.
- Se o usuario corrigir casa, setor, data, hora, nome ou outro dado, a correcao vence.
- Se houver mais de uma intencao, a IA responde a mais importante ou pede clareza, sem travar.
- A casa nunca deve ficar enviesada por padrao para Jundiai.
- WhatsApp pode pre-preencher telefone e confirmar.
- Site e Instagram devem pedir telefone explicitamente.
- Cada contato deve atualizar o cadastro com historico.
- Reclamacoes devem ficar formais e registradas.
- Reclamacoes urgentes devem escalar para o gerente.
- Sugestoes devem ser registradas com agradecimento.
- O handoff humano deve carregar nome, telefone, empresa, setor, resumo e prioridade/fila quando existir.

## Arquitetura alvo
1. Orquestrador unico de conversa
- Um unico caminho para montar a resposta publica.
- Carrega contexto, chama a IA, chama ferramentas e publica a resposta final.

2. Contrato unico de decisao da IA
- intent
- house
- sector
- fields missing
- tool actions
- shouldClarify
- shouldHandoff
- response tone
- final reply

3. Camada de ferramentas
- reservas
- horario
- menu
- eventos
- cadastro e historico
- reclamacoes e sugestoes
- financeiro, compras e comercial
- handoff humano

4. Regras de guarda
- validar casa e setor
- bloquear conflito de estado
- evitar resposta no passo errado
- evitar troca de nome por hora, unidade por nome ou data por numero solto

5. Fallback tecnico apenas
- se a IA falhar ou a saida vier invalida, o sistema usa uma saida segura de contingencia
- essa contingencia nao e a voz principal do atendimento

## Etapas

### 1. Fechar o contrato unico de decisao
- O que muda: a central passa a trabalhar com um contrato unico entre analise, ferramentas e resposta final.
- Como testar: replay dos fluxos atuais de oi, reserva, reclamacao, sugestao, financeiro, compras, comercial e humano.
- Como validar: conferir que existe um unico formato de decisao para todos os canais e que a resposta publica nao depende de caminhos concorrentes.
- O que atualizar em docs e memoria: salvar o contrato da IA e a regra de fallback tecnico apenas.
- Estado: concluido.

### 2. Tornar a IA a voz principal
- O que muda: respostas validas passam a sair da IA, e nao de atalho por keyword ou resposta deterministica.
- Como testar: mensagens com casa, reserva, evento, horario, cardapio, reclamacao, sugestao e humano.
- Como validar: conferir que o texto final e humano, coerente e variado, e que o gerador deterministico nao decide o happy path.
- O que atualizar em docs e memoria: registrar que a IA e a responsavel pela resposta final nos fluxos validos.
- Estado: concluido.

### 3. Implementar a politica de contexto e correcao
- O que muda: a conversa passa a priorizar correcao do usuario, troca de casa, multi-intencao, um passo por vez e pergunta curta quando houver duvida.
- Como testar: troca de unidade no meio da reserva, correcao de hora, data falada, numero de pessoas escrito por extenso e mensagens com dois pedidos.
- Como validar: conferir que a central nao fica presa em um estado antigo e nao confunde nome, hora, unidade ou data.
- O que atualizar em docs e memoria: salvar as regras de prioridade de correcao, casa explicita e multi-intencao.
- Estado: concluido.

### 4. Fazer ferramentas e setores servirem a resposta humana
- O que muda: reservas, financeiro, compras, comercial, reclamacoes, sugestoes e handoff passam a alimentar a mesma voz da IA.
- Como testar: cada setor isolado, trocas de setor no meio da conversa e pedidos de humano.
- Como validar: conferir que o setor certo e acionado sem virar script mecanico e sem gerar resposta de robo.
- O que atualizar em docs e memoria: registrar o papel de cada ferramenta e o texto humano esperado em cada setor.
- Estado: concluido.

### 5. Validar no app real ate bater o alvo exato
- O que muda: a central e avaliada com transcricoes reais e smoke vivo no site, WhatsApp e Instagram.
- Como testar: replay das conversas que mostraram repeticao, travamento, troca de casa, erro de hora e confusao de unidade.
- Como validar: conferir que o atendimento parece premium, humano, coerente e sem respostas mecanicas no fluxo valido.
- O que atualizar em docs e memoria: registrar o fechamento do alvo final e os casos de regressao obrigatorios.
- Estado: concluido.

## Validacao
- Testes unitarios para contrato da IA, contexto, correcao e handoff.
- Testes de integracao para site, WhatsApp e Instagram.
- Replay das conversas reais que mostraram os problemas.
- Smoke no app real para verificar que a IA responde como voz principal.
- Conferencia de que o fallback tecnico so aparece quando ha erro real.
- Check local concluido com `npm run check`, `npm test` e `npm run build`.
- Check vivo concluido na VPS com `api/health` ativo e smoke do `site-chat` validado.

## Docs e memoria
- Atualizar `Docs/Plans/README.md` com este novo plano ativo.
- Atualizar `Memory/memory.md` com a decisao de que a IA sera a voz principal e o gerador deterministico vira apenas fallback tecnico.
- Registrar os testes e as decisoes de correcao de contexto em cada etapa.

## Criterio de conclusao
- A resposta final dos fluxos validos vem da IA.
- O gerador deterministico nao decide mais o happy path.
- Regras so validam e protegem.
- A conversa parece humana, premium e coerente.
- O usuario pode corrigir a conversa sem ficar preso ao estado antigo.
- Nenhuma rota nova foi criada sem necessidade.
- Validacao local e validacao viva no app real foram concluidas com o comportamento esperado.
