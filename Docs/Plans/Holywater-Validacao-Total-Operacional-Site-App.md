# Validacao Total Operacional do Site e App

Status: In progress

## Fluxo do plano
Este plano segue `Docs/WORKFLOW.md` e exige aprovacao antes da execucao.
- Primeiro olhar o site real, o app real, a VPS, o banco e os fluxos publicos.
- Depois salvar o plano.
- Em seguida apresentar o plano para aprovacao.
- Depois da aprovacao, executar uma etapa por vez.
- Em cada etapa: testar, validar, registrar e atualizar docs e memoria.
- Se houver interrupcao, salvar o estado atual antes de mudar o rumo.

## Objetivo
Validar o sistema de ponta a ponta no estado atual de producao, cobrindo site publico, app administrativo, VPS, banco, chat, reservas, mesas, fila, canais e login. O foco e provar funcionamento real, identificar falhas, incoerencias, duplicidades e respostas fora do padrao humanizado, sem aceitar fallback generico ou comportamento parcial.

## Progresso atual
- Chat publico do site validado sem crash no quick action `Cervejas artesanais`.
- Resposta do chat confirmada via TRPC com conteudo humanizado.
- Conversa do site confirmada na central de atendimento com `channelCode=site_chat`.
- Reserva publica criada e persistida no dia correto.
- Fila de espera criada na UI, alocada na mesa 02 e convertida em reserva confirmada.
- Separacao por data validada entre `2026-04-08` e `2026-04-09`.
- Hardening local aplicado no chat do site: messageId unico por envio, sem fallback generico na UI, e formatacao null-safe para endereco/horario.
- `npm run check` e `npm run build` passaram no site apos a correcao.
- WhatsApp simulado respondeu com conteudo humano e permaneceu persistido na central.
- Instagram inbound respondeu com conteudo humano e apareceu na lista de conversas da central.
- Suporte respondeu com `mode=openai` e gravou o historico da sessao.
- A reserva publica foi validada de forma serial no mesmo `externalId`, avancando de `reserva -> nome -> quantidade -> confirmacao`.

## Estado real do sistema
- Site publico em `https://meugerenciador.pro` e `https://www.meugerenciador.pro`.
- App administrativo em `https://app.meugerenciador.pro`.
- MySQL local ativo na VPS.
- Login administrativo validado com a conta informada pelo usuario.
- Caracteres quebrados na UI e nas respostas devem ser corrigidos, e a causa raiz precisa ser rastreada na cadeia de arquivo, encoding, build e deploy.
- Reserva criada pelo site precisa aparecer na central de atendimento e no banco.
- Conversas do site precisam aparecer na central de atendimento quando o fluxo backend estiver correto.
- O chat publico passou por hardening para remover a regressao de `replace` em `null` e para evitar resposta genérica quando a resposta real nao vem.
- Respostas de chat e atendimento devem vir via OpenAI; qualquer fallback/core e falha.
- Fluxos de reserva por chat precisam coletar nome e telefone antes de confirmar.
- Mensagens publicas em `site_chat`, `whatsapp` e `instagram` precisam salvar ou atualizar o cliente na base.
- Quando o cliente pedir atendimento humano, o sistema precisa sinalizar isso no dashboard, destacar a conversa na central e avisar o gerente via Telegram.
- Nenhuma credencial deve ser exibida na UI ou gravada em texto claro no app.

## Escopo
### Entra
- login e sessao
- site publico e subdominios
- higiene textual, encoding e caracteres acentuados
- chat do site
- reservas do site
- central de atendimento
- mesas, ocupacao e liberar mesa
- fila e alocacao
- regras de horario e capacidade
- reservas por dia e filtragem correta
- integracao e simulacao de WhatsApp, Instagram, Telegram e site chat
- OpenAI-only nas respostas humanas
- coleta obrigatoria de nome e telefone na reserva por chat
- persistencia de cliente nos canais publicos
- handoff humano com notificacao no dashboard, central e Telegram
- rotas, menus e links
- seguranca, persistencia e reload
- responsividade
- duplicidade estrutural e erros de fluxo

### Fica fora
- redesign estetico amplo
- features novas nao relacionadas aos fluxos validados
- troca de stack, banco ou provedor
- reescrita completa sem evidencia de defeito

## Sinais de falha
- UI quebra ao clicar em quick action
- resposta sem OpenAI quando a chave existe e o fluxo exige IA
- conversa do site nao aparece na central
- caracteres acentuados quebrados em UI, respostas, bundles ou assets
- reserva de um dia aparece em fila de outro dia
- mesa ocupada nao fica vermelha
- mesa liberada nao volta a disponivel
- fila nao existe como fluxo real
- rota duplicada muda o comportamento sem motivo
- dados nao persistem apos reload
- qualquer resposta de chat com fallback generico ou core e falha
- pedido de atendimento humano sem badge, destaque na central ou aviso Telegram
- reserva por chat confirmada sem nome e telefone quando o fluxo exige ambos
- a mesma sessao do site aparece dividida em mais de uma conversa/bundle sem necessidade

## Etapas
### Etapa 0: baseline tecnico e inventario
- O que valida:
  - site, app, VPS, banco, login e rotas principais
  - chat public baseline e o erro atual de quick actions
  - inventario de rotas, botoes e formularios relevantes
- Como testar:
  - abrir site publico, app e login
  - conferir health, auth e navegacao principal
  - reproduzir o erro do chat publico para manter a regressao controlada
- Como validar:
  - registrar o estado inicial real
  - confirmar quais superficies estao prontas e quais quebram
- O que atualizar em docs e memoria:
  - salvar o estado da validacao
  - registrar o inventario inicial
  - registrar o bug do chat publico como apontamento oficial se ainda existir

### Etapa 1: chat publico do site e resposta humanizada
- O que valida:
  - chat do site sem crash ao clicar em quick actions
  - envio manual de mensagem
  - resposta humanizada via OpenAI
  - persistencia da conversa, contato e mensagens
  - conversas mais longas sem perda de contexto ou truncamento do historico
  - foco permanece no input depois de enviar, sem exigir novo clique para continuar digitando
  - uma mesma sessao nao pode ser dividida em multiplos bundles diferentes sem motivo tecnico
- Como testar:
  - abrir o site publico
  - clicar em quick actions
  - enviar mensagem livre
  - manter uma conversa com 5+ mensagens seguidas
  - recarregar o browser
- Como validar:
  - nao pode haver tela de erro
  - a resposta precisa vir humanizada e consistente
  - o historico precisa permanecer apos reload
  - o chat nao pode esquecer uma informacao ja fornecida e perguntar novamente sem necessidade
  - o campo de mensagem nao pode perder o foco apos o envio
  - a mesma origem da conversa precisa continuar no mesmo bundle na central
- O que atualizar em docs e memoria:
  - registrar o comportamento real do chat
  - registrar qualquer fallback, null, erro visual ou perda de historico
  - registrar se a conversa longa preservou contexto completo ou se truncou a sessao

### Etapa 2: reservas do site e central de atendimento
- O que valida:
  - reserva criada pelo site
  - reserva aparecendo no painel correto
  - conversa do site aparecendo na central de atendimento
  - separacao entre reservas, mensagens e contatos
  - reserva por chat preserva os dados ja informados e nao re-pergunta itens respondidos
  - central de atendimento mostra a thread completa, e nao apenas as ultimas mensagens
- Como testar:
  - criar uma reserva de teste pelo site
  - responder em mais de uma etapa, com nome, pessoas, horario e confirmacao
  - abrir a central de atendimento
  - localizar a conversa associada
  - recarregar e reabrir a mesma origem
- Como validar:
  - a reserva precisa aparecer no dia e horario corretos
  - a conversa precisa estar ligada ao contato certo
  - a central nao pode perder o contexto apos reload
  - o bot nao pode esquecer a quantidade de pessoas ja informada e pedir de novo sem motivo
  - o bundle da conversa precisa mostrar o historico inteiro da sessao valida
  - a mesma sessao nao pode ser quebrada em multiplos bundles diferentes na central
- O que atualizar em docs e memoria:
  - registrar ids, data, origem e resultado final
  - registrar divergencias entre site, central e banco
  - registrar se a reserva conversacional repetiu perguntas ou perdeu contexto

### Etapa 3: mesas, fila e regras de ocupacao
- O que valida:
  - mesa ocupada fica vermelha
  - mesa liberada volta a disponivel
  - reserva pode ser arrastada para mesa correta
  - fila existe de forma real
  - fila nao mistura dias diferentes
  - reservas de outros dias nao aparecem na fila errada
  - o mapa do salao continua legivel para salao grande
- Como testar:
  - ocupar mesa
  - liberar mesa
  - arrastar reserva para mesa
  - abrir fila de dias diferentes
  - verificar mapa em desktop e mobile
- Como validar:
  - status visual e status de banco precisam bater
  - a fila precisa refletir apenas o recorte de data correto
  - a operacao nao pode criar ocupacao fantasma
- O que atualizar em docs e memoria:
  - registrar o comportamento de cor, ocupacao e liberacao
  - registrar inconsistencias de data, fila ou layout do mapa

### Etapa 4: canais e respostas via OpenAI
- O que valida:
  - WhatsApp simulado
  - Instagram
  - Telegram
  - site chat
  - padrao unico de atendimento entre os canais
  - respostas humanizadas via OpenAI
  - ausencia de fallback/core quando a IA e obrigatoria
  - pedido de atendimento humano dispara sinal no dashboard, marca a conversa na central e avisa o gerente via Telegram
  - cada canal publico continua salvando ou atualizando o cliente na base
  - a reserva por chat nao confirma sem nome e telefone quando o fluxo exigir ambos
- Como testar:
  - disparar conversas simuladas por canal
  - comparar resposta, persistencia e origem
  - recarregar a central e conferir a mesma conversa
  - pedir atendimento humano e conferir dashboard, central e Telegram
- Como validar:
  - o mesmo padrao precisa aparecer em todos os canais
  - o canal nao pode perder origem, contato ou historico
  - resposta core/fallback e falha
  - o cliente precisa existir ou ser atualizado na base sempre que o inbound publico chegar
- O que atualizar em docs e memoria:
  - registrar diferencas entre canais, origem e mensagens
  - registrar se algum canal nao segue o mesmo padrao operacional
  - registrar qualquer falha de handoff humano, alerta visual ou aviso Telegram

### Etapa 5: estrutura, seguranca e regressao
- O que valida:
  - rotas e menus sem duplicacao desnecessaria
  - auth em rotas privadas
  - webhooks e secrets
  - ausencia de vazamento de credenciais
  - build/check verdes
  - responsividade desktop, tablet e mobile
- Como testar:
  - navegar pelas rotas principais
  - chamar endpoints protegidos sem auth
  - rodar build/check
  - repetir o smoke em telas menores
- Como validar:
  - nao pode haver rota duplicada sem motivo tecnico
  - rotas privadas precisam negar acesso sem auth
  - o app precisa continuar estavel apos as validacoes
- O que atualizar em docs e memoria:
  - registrar quaisquer rotas, seguranca ou regressao visual que precisem correcao

### Etapa 6: fechamento tecnico
- O que valida:
  - todas as evidencias reunidas
  - resultados verdes e bloqueios reais separados
  - backlog de correcoes com localizacao exata
- Como testar:
  - revisar o report final
  - conferir se cada etapa possui evidencias e ids
- Como validar:
  - nao pode faltar a relacao de arquivos, rotas, botoes e ids afetados
  - o relatorio precisa ser acionavel sem chute
- O que atualizar em docs e memoria:
  - salvar o plano como concluido ou deixar pendencias explicitadas
  - atualizar memoria com o estado final e os problemas pendentes

## Apontamentos oficiais
- Todo problema precisa ir para o arquivo oficial de apontamentos com:
  - arquivo exato
  - rota ou botao exato
  - linha exata quando for codigo
  - motivo exato
  - impacto real
  - evidencia objetiva

## Interrupcao
- Salvar o estado atual em Memory, Logs ou Work antes de mudar de rumo.
- Retomar do ponto exato onde parou.

## Criterio de conclusao
- Todas as etapas executadas.
- Testes e validacoes concluidos.
- Docs e memoria atualizados.
- Apontamentos oficiais completos.
- Usuario informado no fim.

## Checkpoint recente
- Quick actions do chat publico foram retestados no navegador real.
- `Cervejas artesanais` e `Fazer uma reserva` responderam com texto humanizado e sem overlay de erro.
- O backend agora infere intencao quando a mensagem vem livre e nao depende apenas do clique rapido.
- O hardening do chat foi publicado na VPS e o bundle do site foi rebuildado.
- A reserva publica agora continua de forma deterministica em `nome -> pessoas -> confirmacao`, e a IA usa a intencao real do fluxo em vez de cair sempre em uma categoria generica.
- WhatsApp simulado, Instagram inbound e suporte OpenAI foram validados novamente com o admin token e persistiram bundles reais na central de mensagens.
