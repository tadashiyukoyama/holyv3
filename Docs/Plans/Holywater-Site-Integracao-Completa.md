# Holywater Site Integracao Completa

## Status de execucao
- Status: completed
- Validation date: 2026-04-08
- Site preview: `D:\HolywaterJundiai\Temp\holy_water_jundiai-preview`
- Official monorepo: `D:\HolywaterJundiai\Source\holywater-reservas` with `site/`
- Source of truth: Holywater main app snapshot at `http://127.0.0.1:3000/api/public/site/snapshot`
- Verified flows: public home, login CTA, WhatsApp link, live events, reservations, and chat bridge
- Local preview fix: `server/_core/dev.ts` now forces development mode on Windows so `npm run dev` works consistently
- Deployed URLs: `https://meugerenciador.pro` and `https://www.meugerenciador.pro`
- App host staged in nginx: `app.meugerenciador.pro` (public DNS still needs to be pointed at the VPS for direct external access)

## Fluxo do plano
Este plano segue `Docs/WORKFLOW.md` e exige aprovacao antes da execucao.
- Primeiro, estudar o site real e o app real como duas bases de codigo distintas.
- Depois, salvar o plano e o checklist antes de tocar em codigo.
- Em seguida, apresentar o plano para aprovacao.
- Depois da aprovacao, executar uma etapa por vez.
- Em cada etapa: implementar, testar, validar, atualizar docs e memoria.
- Se houver interrupcao, salvar o estado atual antes de mudar o rumo.

## Objetivo
- Transformar o site do restaurante na porta de entrada publica oficial do Holywater.
- Manter o Holywater principal como fonte de verdade para conteudo, reservas, eventos, atendimento e tom das respostas.
- Expor no site o WhatsApp do restaurante `11970207853`, o endereco, os horarios, o login para o sistema e o chat publico ligado ao app.
- Fazer com que eventos cadastrados no app aparecam no site sem duplicar a regra em dois lugares.
- Fazer com que reservas feitas no site entrem no sistema principal e fiquem persistidas no banco do Holywater.
- Fazer com que o chat do site use o mesmo padrao de atendimento de WhatsApp e Instagram.

## Estado real dos repositorios
### App Holywater
- O app principal ja possui configuracoes para `restaurant_location`, `horario_abertura`, `horario_fechamento`, `whatsapp_*`, `instagram_*`, `telegram_*` e `site_chat_*`.
- O motor unificado de atendimento ja sabe lidar com `whatsapp`, `instagram` e `site_chat` como canais publicos.
- O app principal ja possui rotas de eventos, reservas, configuracoes, mensagens e webhooks normalizados.
- O app principal ja conhece a regra de horario, capacidade e persistencia da operacao.

### Site do restaurante
- O site tem home publica, navbar, footer, eventos, reservas, chat e pagina administrativa proprios, e agora vive dentro do repositorio oficial em `site/`.
- Hoje os textos de endereco, horario, WhatsApp, Instagram e eventos estao espalhados no frontend.
- Hoje o chat do site usa o backend do proprio site, com webhook configuravel e fallback interno.
- Hoje a reserva do site usa a base do proprio site, nao o sistema principal.
- Hoje o botao de login aponta para o admin do proprio site, nao para o sistema Holywater.

## Decisao de arquitetura
- O Holywater principal continua como fonte de verdade.
- O site fica como camada publica e de apresentacao.
- A integracao de chat e reservas deve usar um bridge server-side, nunca segredo exposto no browser.
- O site nao deve manter uma segunda copia editavel da mesma regra de negocio.
- Se o site precisar de cache ou mirror, isso deve ser operacional, nao fonte de verdade.

```mermaid
flowchart LR
  Visitor["Cliente"] --> SiteUI["Site publico"]
  SiteUI --> SiteBridge["Bridge server-side do site"]
  SiteBridge --> Holywater["App principal Holywater"]
  Holywater --> DB[(MySQL)]
```

## Escopo
### Entra nesta entrega
- Botao de WhatsApp no site apontando para `5511970207853`.
- Endereco, localizacao e horarios vindo do Holywater.
- Botao de login para o sistema principal.
- Eventos do app aparecendo no site com janela limitada e descarte do item mais antigo.
- Reserva do site entrando no sistema principal com persistencia real.
- Chat do site falando com o mesmo motor que atende WhatsApp e Instagram.
- Mesma linha de atendimento para WhatsApp, Instagram e chat do site.
- Atualizacao de docs, checklist e memoria a cada etapa.

### Fica fora desta entrega
- Reescrever o app principal.
- Trocar a base de dados.
- Criar um novo motor de atendimento separado para o site.
- Conectar providers reais de WhatsApp ou Instagram nesta rodada se isso nao for necessario para o site publico.
- Redesenhar seccoes que nao fazem parte da integracao.

## Etapas

### 0. Baseline e mapa de contratos
- O que muda:
  - Mapear os arquivos e rotas do site e do app principal.
  - Definir qual sistema fornece conteudo, login, eventos, reservas e chat.
  - Fechar o limite de eventos visiveis no site e o formato do link de WhatsApp.
  - Confirmar a URL do login do sistema principal para uso no site.
- Como testar:
  - Ler os arquivos de navbar, footer, reservas, chat e eventos do site.
  - Ler as rotas de settings, events, reservations e messaging do Holywater.
  - Confirmar o ponto de entrada do login e do bridge server-side.
- Como validar:
  - Nao sobra campo sem dono tecnico.
  - Nao sobra regra duplicada entre site e app.
  - O mapa de contratos fica documentado antes da mudanca.
- O que atualizar em docs e memoria:
  - `Docs/Plans/README.md`
  - `Memory/memory.md`
  - `Memory/memory.json`
  - `Docs/RUNBOOK.md` com o mapa de operacao publica.

### 1. Contrato publico e bridge server-side
- O que muda:
  - Expor ou adaptar os endpoints que o site precisa para ler conteudo do Holywater.
  - Preparar o caminho de reserva publica com origem `web`.
  - Preparar o caminho do chat do site para o canal `site_chat`.
  - Manter segredo e autenticacao apenas no lado do servidor.
- Como testar:
  - Fazer fetch dos dados publicos do site sem segredo no browser.
  - Enviar uma reserva de teste pelo site e confirmar persistencia no app principal.
  - Enviar uma mensagem de teste pelo chat do site e confirmar a conversa no app principal.
- Como validar:
  - O site conversa com o Holywater sem expor segredo para o usuario.
  - A mesma origem publica chega ao mesmo historico unificado.
  - Os dados do restaurante saem do mesmo lugar em todo o sistema.
- O que atualizar em docs e memoria:
  - `Docs/RUNBOOK.md`
  - `Memory/memory.md`
  - `Memory/memory.json`

### 2. Shell publico, login e contato rapido
- O que muda:
  - Colocar o site como pagina inicial de apresentacao.
  - Adicionar botao de login para o sistema principal.
  - Atualizar WhatsApp, endereco, horarios e chamadas principais.
  - Manter o mesmo tom visual e o mesmo padrao de CTA em header, hero e footer.
- Como testar:
  - Abrir o site em desktop e mobile.
  - Conferir se o botao de login aponta para o sistema certo.
  - Conferir se o WhatsApp abre a conversa com `11970207853`.
  - Conferir se endereco e horarios batem com o Holywater.
- Como validar:
  - O visitante entende em poucos segundos onde fica o restaurante, como falar com ele e como entrar no sistema.
  - O site nao parece um sitio paralelo sem relacao com o app.
- O que atualizar em docs e memoria:
  - `Memory/memory.md`
  - `Memory/memory.json`
  - se necessario, notas em `Docs/RUNBOOK.md`

### 3. Eventos do app no site
- O que muda:
  - Trocar o bloco de eventos estatico por leitura real do app principal.
  - Mostrar apenas a janela ativa de eventos, com o item mais antigo saindo quando um novo entrar.
  - Definir empty state quando nao houver evento.
- Como testar:
  - Criar, editar e remover evento no app principal.
  - Recarregar o site e confirmar a lista refletida.
  - Confirmar que o site nao duplica eventos nem mostra itens expirados fora da janela.
- Como validar:
  - O evento cadastrado no app aparece no site.
  - O evento mais antigo sai quando a janela de exibicao lota.
  - O site nao precisa de manutencao manual de agenda.
- O que atualizar em docs e memoria:
  - `Memory/memory.md`
  - `Memory/memory.json`
  - `Docs/RUNBOOK.md`

### 4. Reservas do site no sistema principal
- O que muda:
  - Fazer o formulario do site criar reservas no Holywater.
  - Carregar horarios e regras do app principal para evitar divergencia.
  - Confirmar que o usuario recebe retorno claro de sucesso, pendencia ou erro.
- Como testar:
  - Criar uma reserva pelo site.
  - Confirmar persistencia no banco do Holywater.
  - Recarregar e verificar a reserva no painel do app principal.
- Como validar:
  - O site nao cria uma reserva paralela e isolada.
  - A reserva entra no mesmo fluxo de validacao do app.
  - Horarios e capacidade seguem a regra oficial.
- O que atualizar em docs e memoria:
  - `Docs/RUNBOOK.md`
  - `Memory/memory.md`
  - `Memory/memory.json`

### 5. Chat do site com resposta humanizada
- O que muda:
  - Fazer o chat do site conversar com o mesmo motor que atende WhatsApp e Instagram.
  - Persistir sessao, historico e preferencias no mesmo padrao.
  - Usar o mesmo tom, a mesma memoria e as mesmas regras de atendimento.
- Como testar:
  - Abrir conversa no site e enviar mensagens de teste.
  - Validar que o app principal recebeu a conversa em `site_chat`.
  - Recarregar a pagina e confirmar que o historico faz sentido.
- Como validar:
  - O usuario sente continuidade e nao um bot isolado.
  - A resposta e util, humana e coerente com o restaurante.
  - Site chat, WhatsApp e Instagram compartilham a mesma identidade de atendimento.
- O que atualizar em docs e memoria:
  - `Docs/RUNBOOK.md`
  - `Memory/memory.md`
  - `Memory/memory.json`

### 6. Validacao final e prontidao para VPS
- O que muda:
  - Executar o fluxo inteiro de ponta a ponta.
  - Confirmar responsividade e ausencia de regressao.
  - Verificar que a documentacao final descreve o caminho real.
- Como testar:
  - Navegar no site.
  - Criar reserva.
  - Enviar mensagem no chat.
  - Abrir login do sistema.
  - Validar eventos.
  - Rodar `npm run check` e `npm run build` nos repositorios afetados, quando aplicavel.
- Como validar:
  - O site atua como entrada publica profissional do restaurante.
  - O Holywater continua como fonte de verdade.
  - Nao ficou nenhum fluxo quebrado, duplicado ou sem persistencia.
- O que atualizar em docs e memoria:
  - `Docs/Plans/README.md`
  - `Docs/RUNBOOK.md`
  - `Memory/memory.md`
  - `Memory/memory.json`

## Interrupcao
- Se houver interrupcao, salvar o estado atual em `Memory`, `Logs` ou `Work` antes de mudar de rumo.
- Retomar do ponto exato da etapa em andamento.
- Nao perder o fio do contrato entre site e app.

## Criterio de conclusao
- O site abriu como pagina inicial publica do restaurante.
- O login do sistema ficou acessivel no site.
- O WhatsApp abriu para `11970207853`.
- Eventos, reservas e chat passaram a usar o Holywater como fonte de verdade.
- O padrao de atendimento ficou coerente entre WhatsApp, Instagram e site chat.
- Docs, checklist e memoria ficaram alinhados com o estado final.
- Nenhum fluxo pendente continuou sem dono tecnico.

## Resultado local
- A home publica do site ja carrega os dados do Holywater em tempo real.
- O botao `Entrar no sistema` aponta para o login do app principal.
- O WhatsApp exibido no site ja reflete `11970207853`.
- Reservas e chat foram validados por API contra o app principal e a reserva de teste foi removida apos verificacao.
- O preview do site ficou navegavel em `http://127.0.0.1:3001`.
