# Validacao completa do app

Status: Draft

## Fluxo do plano
Este plano segue `Docs/WORKFLOW.md` e exige aprovacao antes da execucao.
- Primeiro olhar o app real, o codigo e a estrutura de dados.
- Depois salvar o plano.
- Em seguida apresentar o plano para aprovacao.
- Depois da aprovacao, executar uma etapa por vez.
- Em cada etapa: inspecionar, testar, validar, registrar e atualizar docs e memoria.
- Se houver interrupcao, salvar o estado atual antes de mudar o rumo.

## Objetivo
Validar o aplicativo de ponta a ponta com foco em:
- logica do produto
- mecanica dos fluxos
- estrutura do app
- funcionamento real da UI
- persistencia em banco
- seguranca operacional
- consistencia entre codigo, interface, banco e resultado final

O objetivo nao e "parece funcionar". O objetivo e provar que funciona como em producao, com evidencia objetiva.

## Premissas da validacao
- Nenhum fluxo e considerado aprovado se falhar em qualquer camada.
- Cada teste precisa cruzar codigo, UI, API e banco.
- Qualquer falha parcial e registrada como apontamento oficial.
- Nao se assume regra de negocio sem confirmar no codigo, na tela e no banco.
- Nao se altera o app durante a validacao, salvo bloqueio tecnico inevitavel e sempre com registro formal.

## Estado real do app
Base atual do ambiente:
- app principal em `Source/holywater-reservas`
- banco local MySQL em uso para validacao
- autenticao de admin local disponivel para navegador real
- painel com rotas principais de operacao, atendimento e configuracoes
- API com CRUDs de reservas, mesas, fila, clientes, eventos, cupons, configuracoes e mensageria

Superficies de codigo que entram na leitura e na validacao:
- `Source/holywater-reservas/client/src/App.tsx`
- `Source/holywater-reservas/client/src/components/DashboardLayout.tsx`
- `Source/holywater-reservas/client/src/hooks/useApi.ts`
- `Source/holywater-reservas/client/src/pages/*.tsx`
- `Source/holywater-reservas/server/_core/index.ts`
- `Source/holywater-reservas/server/db/schema.ts`
- `Source/holywater-reservas/server/db/index.ts`
- `Source/holywater-reservas/server/routes/*.ts`

## Escopo
### Entra nesta validacao
- login e sessao
- dashboard e navegacao
- mesas e ocupacao
- reservas e conflitos
- fila e alocacao
- clientes e pesquisa
- cupons e regras promocionais
- eventos e agenda
- atendimento e mensageria
- configuracoes e identidade do restaurante
- suporte operacional
- integracoes de canais
- responsividade desktop, tablet e mobile
- seguranca basica de rotas e dados

### Fica fora desta validacao
- redesenho visual sem necessidade funcional
- troca de banco
- novas features sem relacao com o escopo atual
- refatoracao ampla sem indicio de defeito
- limpeza de codigo que nao impacte o fluxo validado

## Eixos de analise
### 1. Logica
Validar se as regras de negocio fazem sentido e sao coerentes.

Exemplos obrigatorios:
- horario de funcionamento termina as 23:00: uma reserva 10 minutos antes do fechamento deve ser aceita ou bloqueada, de acordo com a regra real do app
- capacidade e calculada por mesa, por lugar ou por ocupacao consolidada?
- a capacidade e validada antes de confirmar reserva vinda de WhatsApp, Instagram ou site?
- uma mesa ocupada pode receber nova alocacao?
- uma fila pode ser alocada se a reserva ja ocupa o mesmo recurso?
- cupons obedecem o tipo correto: percentual ou aniversariante gratis?
- um evento duplicado e tratado como duplicidade ou como novo registro?
- configuracoes de canal e promps sao coerentes com o fluxo de atendimento?

### 2. Mecanica
Validar se o fluxo realmente executa do inicio ao fim.

Exemplos:
- abrir rota
- carregar dados
- interagir com botao
- submeter formulario
- receber resposta da API
- persistir no banco
- recarregar e confirmar o mesmo estado

### 3. Estrutura
Validar se a arquitetura do fluxo esta coerente e sem duplicacoes sem necessidade.

Exemplos:
- rotas repetidas para o mesmo objetivo
- botoes redundantes para a mesma acao
- tela que duplica funcionalidade ja existente sem ganho real
- dependencia entre telas que nao deveria existir
- fluxo de entrada duplicado para o mesmo canal
- fluxo de saida duplicado para o mesmo registro

### 4. Funcional
Validar o comportamento visivel para o usuario final.

Exemplos:
- botao abre o dialog correto
- filtro filtra de verdade
- busca retorna a lista esperada
- tabs alteram o conteudo correto
- mensagem de sucesso aparece no momento certo
- mensagem de erro e util
- tela responde em desktop e mobile

### 5. Persistencia
Validar que o estado salvo retorna igual apos reload, nova consulta ou nova sessao.

Exemplos:
- criar e recarregar
- editar e recarregar
- excluir e confirmar remocao
- salvar configuracao e confirmar persistencia
- registrar outbound e confirmar no historico

### 6. Seguranca
Validar risco operacional basico e protecao de fluxo.

Exemplos:
- rotas privadas exigem auth
- token nao vaza em UI ou log
- input invalido nao quebra a aplicacao
- uploads seguem formato esperado
- webhooks e integracoes nao aceitam estado inconsistente sem registro
- dados sensiveis nao aparecem em tela sem necessidade

## Matriz de validacao
Cada area abaixo deve ser testada com o mesmo padrao: codigo -> UI -> API -> banco -> reload -> resultado.

### Login e sessao
- validar acesso ao painel com sessao real
- validar redirecionamento quando nao houver auth
- validar persistencia da sessao e refresh da pagina

### Dashboard
- validar cards, contagens e links
- validar estado vazio
- validar atualizacao apos alteracao em mesas, fila, clientes e mensagens

### Mesas
- validar mapa e ocupacao
- validar mover, juntar, separar e desocupar quando existirem
- validar conflito de ocupacao e estado final da mesa

### Reservas
- validar criar, editar, cancelar e persistir
- validar horario limite, conflito de horario e capacidade
- validar reserva originada por canal externo e pelo painel

### Fila
- validar entrada, saida e alocacao em mesa
- validar rejeicao quando a mesa nao suporta a alocacao
- validar remocao da fila apos alocar

### Clientes
- validar criar, editar, buscar e filtrar
- validar persistencia e reflexo no atendimento
- validar consistencia entre telefone, nome e notas

### Cupons
- validar cupom percentual
- validar cupom de aniversariante
- validar ativar/desativar
- validar minimo de pessoas e persistencia

### Eventos
- validar criar, listar, editar e excluir
- validar persistencia real no banco
- validar exibicao correta na UI

### Atendimento
- validar abertura da conversa real
- validar historico completo
- validar resposta outbound
- validar persistencia da mensagem
- validar multiplas conversas e selecao

### Configuracoes
- validar operacao, restaurante e canais
- validar logo, cores e identidade da marca
- validar prompts por canal
- validar salvar, recarregar e restaurar valores

### Suporte
- validar varredura
- validar checklist
- validar chat operacional
- validar comportamento online e offline

### Integracoes
- validar canais WhatsApp, Instagram, Telegram e site chat
- validar estados on/off
- validar entrada e saida multipla
- validar dependencias de webhook e estado persistido

### Responsividade
- validar desktop
- validar tablet
- validar mobile
- validar scroll horizontal
- validar legibilidade e acesso aos botoes

## Cenarios obrigatorios de negocio
### Reservas e horario
- uma reserva perto do fechamento deve ser aceita somente se a regra real do app permitir
- o teste deve provar o comportamento no codigo, na API, na tela e no banco
- se a regra for ambigua, isso vira apontamento oficial

### Capacidade
- confirmar como o app calcula capacidade: mesa, lugares, area, somatorio ou outra logica
- confirmar se a capacidade e consultada antes de confirmar reserva
- confirmar se a origem da reserva muda a regra

### Canais
- confirmar se WhatsApp, Instagram e site chat compartilham a mesma base de conversa
- confirmar se o painel trata entrada e saida de mensagens sem perder historico
- confirmar se o canal interno do gerente nao mistura regra com canal publico

### Duplicidade estrutural
- confirmar se ha rotas, botoes ou fluxos repetidos sem necessidade
- confirmar se cada redundancia existe por motivo tecnico ou e apenas repeticao

### Webhooks e integracoes
- confirmar se os webhooks existentes estao configurados e coerentes com a persistencia
- confirmar se o app lida com multiplas entradas e multiplas saidas sem corromper estado

## Sequencia de execucao
### Etapa 0: baseline tecnico e inventario
- confirmar app local, banco e sessao
- confirmar rotas principais no navegador
- confirmar que a API responde com auth real
- confirmar que o banco esta acessivel e consistente
- levantar o inventario das rotas, botoes, formularios e tabelas relevantes
- registrar o estado inicial da validacao

Checkpoint obrigatorio ao final:
- salvar memoria
- salvar estado corrente
- registrar o que foi confirmado e o que ainda nao foi testado

### Etapa 1: estrutura e navegacao
- validar rotas do app
- validar menu, redirecionamentos e pagina inexistente
- validar se ha duplicacao de fluxo ou inconsistencia estrutural
- validar se a navegacao do painel realmente leva ao alvo esperado

Checkpoint obrigatorio ao final:
- salvar memoria
- salvar estado corrente
- registrar duplicacoes, rotas mortas, erros de estrutura e incoerencias de navegacao

### Etapa 2: logica e operacao principal
- validar dashboard
- validar mesas
- validar reservas
- validar fila
- confirmar regras de horario, capacidade, conflito e alocacao

Checkpoint obrigatorio ao final:
- salvar memoria
- salvar estado corrente
- registrar resultados de logica de negocio e qualquer quebra de regra

### Etapa 3: dados de negocio
- validar clientes
- validar cupons
- validar eventos
- confirmar criacao, edicao, busca, exclusao e persistencia

Checkpoint obrigatorio ao final:
- salvar memoria
- salvar estado corrente
- registrar inconsistencias de CRUD, persistencia e exibicao

### Etapa 4: atendimento, canais e suporte
- validar atendimento
- validar suporte
- validar configuracoes de canais e prompts
- validar leitura e escrita de mensagens e respostas
- confirmar comportamento dos canais WhatsApp, Instagram, Telegram e site chat

Checkpoint obrigatorio ao final:
- salvar memoria
- salvar estado corrente
- registrar falhas de mensageria, webhook, prompt e fluxo de atendimento

### Etapa 5: persistencia, seguranca e integridade
- validar reload apos cada alteracao
- validar leitura direta no banco
- validar protecao das rotas privadas
- validar que dados sensiveis nao vazam
- validar que alteracoes ficam consistentes entre UI, API e BD

Checkpoint obrigatorio ao final:
- salvar memoria
- salvar estado corrente
- registrar riscos de seguranca, inconsistencias e perda de persistencia

### Etapa 6: responsividade e consistencia final
- validar desktop
- validar tablet
- validar mobile
- validar estados vazios e erros
- confirmar acessibilidade basica de leitura e acao
- fechar com consolidacao final

Checkpoint obrigatorio ao final:
- salvar memoria
- salvar estado corrente
- registrar overflow, quebra visual, pontos de corte e ajuste necessario

## Formato oficial de apontamento
Qualquer falha vai para o arquivo oficial:
- `Work/Validacao-Oficial-YYYY-MM-DD.md`

Cada apontamento deve conter:
- titulo curto e objetivo
- arquivo exato
- linha exata
- rota ou botao exato
- evidência objetiva
- motivo exato da quebra
- impacto real
- classificacao de severidade
- recomendacao pratica

Exemplo de severidade:
- alto: quebra funcional, seguranca, persistencia ou perda de dados
- medio: fluxo incompleto, incoerencia importante, problema estrutural
- baixo: texto, microinconsistencia ou detalhe visual com baixo impacto

## Regras de teste
- nao aceitar sucesso parcial
- nao validar apenas API
- nao validar apenas UI
- nao validar apenas banco
- nao registrar suposicoes como fatos
- nao concluir um fluxo sem reload ou confirmacao equivalente
- nao ignorar quebra visual se ela afetar leitura ou operacao

## Dados de teste
- usar identificadores unicos de validacao
- registrar exatamente o que foi criado
- limpar o que puder ser limpo ao final
- se nao puder limpar, registrar o residue no apontamento oficial

## Entregaveis
Ao final desta validacao, deve existir:
- um arquivo oficial de apontamentos, se houver problemas
- um resumo tecnico do que ficou verde
- uma lista objetiva do que ainda precisa manutencao
- evidencias alinhadas com codigo, UI, API e banco

## Criterio de conclusao
A validacao so pode ser considerada concluida quando:
- todos os fluxos do escopo forem testados
- todas as quebras forem registradas
- as persistencias forem confirmadas
- a responsividade for checada
- a analise de logica e estrutura estiver fechada
- o relatorio final estiver pronto para revisao

## Estado de execucao
- Etapa 0: concluida.
- Checkpoint 0 salvo em 2026-04-07 17:22:07.
- Resultado: app local e banco respondendo, login autenticado disponivel, UI inventariada, rotas do servidor inventariadas e workspace limpo.
- Etapa 1: concluida.
- Checkpoint 1 salvo em 2026-04-07 17:25:31.
- Resultado: sidebar e rotas principais batem com o App.tsx, o alias /whatsapp redireciona para /atendimento, a rota inexistente renderiza NotFound e nao ha duplicidade estrutural.
- Etapa 2: concluida.
- Checkpoint 2 salvo em 2026-04-07 17:41:18.
- Resultado: reservas perto do fechamento foram bloqueadas corretamente, reserva grande persistiu como pending sem mesa, fila foi alocada e removida do estado ativo, e os problemas de mesa bloqueada foram registrados no arquivo oficial de apontamentos.
- Etapa 3: concluida.
- Checkpoint 3 salvo em 2026-04-07 17:48:46.
- Resultado: clientes buscaram e persistiram, cupons editaram e alternaram estado com persistencia, eventos foram criados e removidos via API, e as ausencias de CRUD ou controles no painel foram registradas no arquivo oficial de apontamentos.
- Etapa 4: concluida.
- Checkpoint 4 salvo em 2026-04-07 18:05:21.
- Resultado: atendimento, canais, suporte e configuracoes foram validados com navegador real, banco real e persistencia; as incoerencias de canais, o chat de suporte quebrado e a correcao incompleta foram registradas no arquivo oficial de apontamentos.
- Etapa 5: concluida.
- Checkpoint 5 salvo em 2026-04-07 18:09:22.
- Resultado: as rotas privadas permaneceram protegidas, a superficie publica de webhook aceitou escrita sem assinatura, os contadores foram rechecados apos limpeza e o risco de seguranca foi registrado no arquivo oficial de apontamentos.
- Etapa 6: concluida.
- Checkpoint 6 salvo em 2026-04-07 18:14:12.
- Resultado: a interface permaneceu sem overflow horizontal em desktop, tablet e mobile; `Atendimento` mostrou empty state correto; `Clientes` e `Eventos` ficaram registrados como pontos de manutencao por empty state ausente; e a validacao foi encerrada no arquivo oficial de apontamentos.
- Proxima acao: nenhuma; validacao concluida.
