# Holywater Central de Atendimento Profissional - Expansao de Setores

## Status de execucao
- Status: Concluido e validado localmente
- Created: 2026-04-18
- Base publica: `https://meugerenciador.pro`
- App deploy target: `app.meugerenciador.pro`
- Source of truth: repository oficial em `holyoficialcelso`

## Objetivo
Expandir a central premium ja criada para virar uma central multissetor, com atendimento humanizado, coleta obrigatoria de dados, cadastro automatico de cliente e roteamento profissional para reservas, financeiro, compras, comercial, reclamacoes, sugestoes e humano.

## Estado real do app
- A central atual ja conversa com IA estruturada e atende reservas, cardapios, eventos, horarios e handoff humano.
- O motor ja tem base para interpretar contexto, casa e correcoes do usuario.
- O atendimento ainda precisa ganhar setores formais alem de reservas.
- O app precisa nascer como central completa, nao como um chat de uma unica finalidade.

## Escopo
- Recepcao premium e triagem inicial.
- Coleta obrigatoria de nome, telefone e empresa quando aplicavel.
- Cadastro automatico de cliente/contato com historico do atendimento.
- Setor de reservas.
- Setor financeiro.
- Setor de compras.
- Setor comercial.
- Setor de reclamacoes.
- Setor de sugestoes.
- Handoff humano com fila e contexto.
- Regras de canal para site, WhatsApp e Instagram.
- Sem criar rota nova sem necessidade.

## Regras de negocio do atendimento
- Todo contato novo deve ser identificado com nome e telefone.
- Quando o atendimento for corporativo ou comercial, a IA deve coletar tambem a empresa.
- Se o canal ja fornecer telefone confiavel, a IA pode pre-preencher e confirmar.
- Cada contato deve gerar ou atualizar um cadastro de cliente/contato com historico e origem.
- Antes de transferir para humano, a IA deve tentar fechar a ficha minima.

## Regras especificas por setor
- Reservas: coletar unidade, nome, telefone, data, hora, quantidade de pessoas e ocasiao especial quando fizer sentido.
- Financeiro: coletar nome, empresa, telefone e motivo antes de transferir.
- Compras: coletar nome, empresa, telefone e necessidade antes de transferir.
- Comercial: coletar nome, empresa, telefone e contexto comercial antes de transferir.
- Reclamacoes: registrar formalmente, agradecer a sinalizacao e prometer retorno em ate 24h.
- Reclamacoes urgentes: encaminhar para o gerente com prioridade.
- Sugestoes: registrar formalmente, agradecer e encerrar com cordialidade.

## Etapas

### 1. Recepcao premium e cadastro automatico
- O que muda: a IA passa a iniciar toda conversa com triagem profissional e coleta de nome, telefone e empresa quando aplicavel.
- Como testar: mensagens novas por site, WhatsApp e Instagram, com e sem dados informados pelo canal.
- Como validar: conferir que o contato vira cadastro automatico com historico, origem e contexto de atendimento.
- O que atualizar em docs e memoria: salvar a regra de ficha minima e o mapa de campos obrigatorios por canal.
- Estado: concluido.

### 2. Setor de reclamacoes e setor de sugestoes
- O que muda: o atendimento passa a registrar reclamacoes formalmente, prometer resposta em 24h e separar sugestoes com agradecimento e protocolo.
- Como testar: uma reclamacao comum, uma reclamacao urgente e uma sugestao simples.
- Como validar: conferir registro formal, prazo de retorno, escalacao para gerente quando urgente e resposta curta e profissional para sugestoes.
- O que atualizar em docs e memoria: salvar os textos-padrao, o SLA de 24h e a regra de urgencia.
- Estado: concluido.

### 3. Central multissetor
- O que muda: a IA passa a rotear corretamente para reservas, financeiro, compras, comercial, reclamacoes, sugestoes e humano.
- Como testar: consultas de cada setor, troca de assunto no meio da conversa e multi-intencao.
- Como validar: conferir que o setor certo e escolhido sem prender o usuario ao contexto antigo.
- O que atualizar em docs e memoria: salvar o mapa de setores e as regras de transicao entre eles.
- Estado: concluido.

### 4. Handoff humano e fila
- O que muda: o humano recebe ficha completa, resumo da conversa e contexto do setor, com nocao de fila quando existir.
- Como testar: pedidos diretos de humano, casos urgentes, casos de reclamacao e casos de financeiro/compras.
- Como validar: conferir que a notificacao ao humano leva nome, telefone, empresa, setor, motivo e historico curto.
- O que atualizar em docs e memoria: salvar o fluxo de handoff e os dados enviados ao operador.
- Estado: concluido.

### 5. Validacao final com transcricoes reais
- O que muda: a central e testada com conversas reais e cenarios de corte entre setores.
- Como testar: replay de transcricoes, checagem de cadastro automatico e simulacao de reclamacoes/sugestoes.
- Como validar: conferir que a experiencia continua humana, sem repeticao mecanica e sem perda de contexto.
- O que atualizar em docs e memoria: registrar o fechamento da fase e os cenarios de regressao.
- Estado: concluido.

## Interrupcao
- Se houver pausa, salvar o estado atual antes de mudar o rumo.
- Retomar do ponto exato onde parou.

## Criterio de conclusao
- A central coleta ficha minima antes de transferir para humano.
- Todo contato gera cadastro/atualizacao com historico.
- Reclamacoes e sugestoes ficam formalmente registradas.
- O SLA de reclamacao em 24h e a escalacao urgente para gerente ficam ativos.
- A central continua sem inventar rota nova sem necessidade.
- Testes e validacoes concluidos com o comportamento esperado.
- Validacao local executada com `npm.cmd run check` e `npm.cmd test` sem erros.

## Checklist de execucao
- O checklist operacional fica em [Docs/Plans/Holywater-Central-De-Atendimento-Profissional-Expansao-Setores-checklist.md](C:/Users/x79/Documents/Codex/2026-04-18-entre-no-repositorio-https-github-com/holyoficialcelso/Docs/Plans/Holywater-Central-De-Atendimento-Profissional-Expansao-Setores-checklist.md)

## Resultado final
- Status: Concluido
- Este plano define a expansao da central para multissetor com CRM automatico, reclamacoes, sugestoes e handoff profissional.
