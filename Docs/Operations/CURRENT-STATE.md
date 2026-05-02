# Current State

Ultima revisao operacional: `2026-05-02`

> Este arquivo descreve Klaus/producao/V1. Para LAB V2, consulte [ENVIRONMENT-BOUNDARY.md](ENVIRONMENT-BOUNDARY.md) antes de qualquer acao.

## Projeto

- Repositorio local oficial: `D:\Projetos\holyoficialcelso-laboratoriov2`
- Branch operacional: `main`
- Stack principal:
  - app interno: React + Vite + Node + Express + Drizzle + MySQL
  - site publico: projeto separado em `site/`

## Dominios atuais

- Site publico principal: [https://holywaterbeer.com](https://holywaterbeer.com)
- Login do app: [https://app.meugerenciador.pro/login](https://app.meugerenciador.pro/login)
- Webhook publico Meta/Telegram:
  - `https://app.meugerenciador.pro/webhooks/messaging/whatsapp`
  - `https://app.meugerenciador.pro/webhooks/messaging/instagram`
  - `https://app.meugerenciador.pro/webhooks/messaging/telegram`

## VPS oficial (Klaus / producao / V1)

- Nome: `klaus-vps-01`
- IP publico: `45.39.210.21`
- Usuario SSH operacional: `root`
- Root do deploy: `/opt/holyoficialcelso`
- App em producao: `/opt/holyoficialcelso/app`
- Site em producao: `/opt/holyoficialcelso/app/site`
- Releases/artefatos: `/opt/holyoficialcelso/releases`
- Manifestos de deploy: `/opt/holyoficialcelso/deployments`
- Release ativa atual: `release-20260425-214145-ab95e42`

## Servicos

- App: `holyoficialcelso-app.service`
- Site: `holyoficialcelso-site.service`
- Proxy: `nginx`

## Healthchecks

- Health local do app: `http://127.0.0.1:3000/api/health`
- Smoke minimo publico:
  - [https://holywaterbeer.com/](https://holywaterbeer.com/)
  - [https://holywaterbeer.com/cardapio-hw](https://holywaterbeer.com/cardapio-hw)
  - [https://app.meugerenciador.pro/login](https://app.meugerenciador.pro/login)

## Banco de dados

- Banco oficial de producao: na VPS
- O banco oficial nao esta na maquina local
- `DATABASE_URL` de producao aponta para MySQL local da VPS

## Fonte de verdade operacional

- Este arquivo e a referencia atual de infraestrutura e operacao para Klaus/producao/V1.
- O LAB V2 tem fronteira propria em [ENVIRONMENT-BOUNDARY.md](ENVIRONMENT-BOUNDARY.md) e nao deve ser inferido deste arquivo.
- Historico de deploys e mudancas operacionais: [RELEASE-LOG.md](RELEASE-LOG.md)
- Procedimento oficial de deploy: [DEPLOY-RUNBOOK.md](DEPLOY-RUNBOOK.md)
- Plano atual para Instagram em duas instancias: [INSTAGRAM-MULTI-INSTANCE-PLAN.md](INSTAGRAM-MULTI-INSTANCE-PLAN.md)
- Checklist atual da migracao Instagram: [INSTAGRAM-MULTI-INSTANCE-CHECKLIST.md](INSTAGRAM-MULTI-INSTANCE-CHECKLIST.md)
- O workflow [.github/workflows/deploy_vps.yml](../../.github/workflows/deploy_vps.yml) agora e manual/gated e nao deve disparar deploy automatico em push/merge para `main`.

## Decisoes registradas

### Telegram

- Telegram permanece como capacidade obrigatoria por paridade funcional V1/V2.
- Pode ficar fora da primeira fase tecnica do LAB V2, mas nao pode ser removido do produto final.
- Qualquer decisao de corte definitivo exige novo plano aprovado.

### Deploy seguro

- O deploy oficial continua sendo o fluxo por artefato + extracao + script remoto descrito em [DEPLOY-RUNBOOK.md](DEPLOY-RUNBOOK.md).
- O workflow [.github/workflows/deploy_vps.yml](../../.github/workflows/deploy_vps.yml) e manual/gated; ele apoia a operacao, mas nao dispara automaticamente apos `ci` em `main` e nao substitui o runbook.
- Fluxos com `rsync --delete` so ficam aceitaveis quando excluem explicitamente `storage/`, `uploads/`, `sessions/`, `runtime/`, `logs/`, `backups/` e `.env`.

## Instagram multi-instancia

- Fase 1 do plano ja foi concluida: o inventario confirmou que Instagram ainda e global no runtime.
- Direcao tecnica recomendada: manter o canal logico `instagram` e carregar SCS + Jundiai como instancias dentro de `messaging_channels.config`.
- Helper puro criado para a fase 2: [server/messaging/instagramInstances.ts](../../server/messaging/instagramInstances.ts), ainda sem plugar no runtime.
- O helper ja foi ligado ao sync de canais para nao sobrescrever uma configuracao Instagram multi-instancia futura ou existente.
- O endpoint `GET /api/messaging/status` agora entrega a colecao normalizada `instagramInstances`, para a UI futura ler o estado real sem inferir do legado.
- A base ja possui um resolvedor deterministico de instancia Instagram por `instanceKey`, `houseKey`, `recipientId`, `entryId` e `senderUsername`.
- A tela de configuracao ja exibe a colecao normalizada de Instagram como bloco de auditoria, sem mudar o fluxo atual de SCS.
- A UI de Instagram agora sempre materializa SCS e Jundiai no editor multi-instancia, mesmo quando o status ainda tiver apenas uma instancia salva.
- O bloco legado editavel de Instagram foi removido da interface visivel; a edicao oficial agora fica somente no editor multi-instancia.
- Existe um writer controlado em `PATCH /api/messaging/channels/instagram` para persistir a estrutura nova em `messaging_channels.config` sem mexer nas settings legadas.
- O runtime agora usa `buildInstagramExternalId()` e `extractInstagramSenderId()` para manter SCS legado e instancias nomeadas sem colisao.
- O cliente HTTP do app agora aceita `PATCH`, para a configuracao multi-instancia poder ser salva sem gambiarra.
- Pontos principais mapeados:
  - configuracao unica em [client/src/pages/Configuracoes.tsx](../../client/src/pages/Configuracoes.tsx)
  - leitura unica em [server/messaging/service.ts](../../server/messaging/service.ts)
  - webhook unico em [server/routes/messaging-webhooks.ts](../../server/routes/messaging-webhooks.ts)
  - saida unica em [server/messaging/outbound.ts](../../server/messaging/outbound.ts)
  - base operacional futura em [server/db/schema.ts](../../server/db/schema.ts) via `messaging_channels.config`
  - sincronizacao atual de canais em [server/routes/support.ts](../../server/routes/support.ts) e `syncMessagingChannelsFromSettings()`
  - a UI ja consome `GET /api/messaging/channels` e o realtime invalida essa query
- O webhook de Instagram ja preserva `entryId`, `senderId`, `recipientId` e `senderUsername` no metadata, entao a futura resolucao de instancia pode ser deterministica.
- Nenhuma mudanca de cutover final foi feita para ativar Jundiai como segunda conta de producao.
- O runtime ja consegue preservar `instances` no `messaging_channels.config` e selecionar a instncia certa quando a metadata indicar a origem.

## Regras atuais de roteamento relevantes

- Chats publicos devem enviar cardapio oficial para `https://holywaterbeer.com/cardapio-hw`
- Excecao conhecida:
  - o botao de cardapio do site pode continuar levando para `/cardapio-jundiai`
- O dominio publico oficial do restaurante e `holywaterbeer.com`
- O dominio operacional do app continua `app.meugerenciador.pro`

## Notas sobre a VPS

- A VPS nao e checkout Git.
- O deploy oficial e por artefato compactado + extracao + script remoto.
- Nao fazer deploy manual variando comandos fora do runbook oficial.
- O workflow `.github/workflows/deploy_appservice.yml` e legado e nao representa a producao atual.
- O workflow `.github/workflows/deploy_vps.yml` e manual/gated; o runbook continua sendo a fonte de verdade e o workflow nao deve executar automaticamente apos merges em `main`.
- O rsync do workflow e do script remoto nao pode apagar `storage/`, `uploads/`, `sessions/`, `runtime/`, `logs/`, `backups/` ou `.env`.
- Os artefatos antigos de root e o `site/` legado foram movidos para `backups/legacy-*`; o root ativo deve ficar so com `app/`, `backups/`, `deployments/` e `releases/`.
- Para qualquer trabalho de LAB V2, consultar [ENVIRONMENT-BOUNDARY.md](ENVIRONMENT-BOUNDARY.md) antes de agir.

## Arquivos locais sensiveis

- Documento local ignorado pelo Git: `Ops/local-secrets.md`
- Template rastreado: `Ops/local-secrets.example.md`
