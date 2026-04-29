# Relatorio Diagnostico - HoliWater LAB V2

Ultima revisao: `2026-04-28`

Base de verificacao:

- repositorio correto: `holyoficialcelso-laboratoriov2`
- app principal na raiz
- app publico separado em `site/`
- nenhum deploy executado
- nenhum arquivo de aplicacao alterado durante o diagnostico

## A. Resumo executivo

O repo atual nao e o pacote legado antigo. Ele evoluiu para uma base bem mais organizada:

- backend principal em monolito modular
- app publico separado em `site/`
- MySQL + Drizzle como base de dados
- CI, testes, build e runbooks presentes
- seguranca basica e rate limiting ja existem

O estado geral e bom para LAB, mas ainda nao e bom para producao por tres motivos principais:

- settings ainda expoem segredos completos pela API e pela UI
- RBAC do backend principal ainda e parcial
- algumas integracoes sensiveis continuam misturadas com o fluxo principal

Conclusao objetiva:

- pronto para LAB: quase, mas ainda exige hardening
- pronto para producao: nao
- risco dominante: secrets + permissao + canais externos

## B. Stack e arquitetura real

### App principal

- frontend: React + Vite
- backend: Node + Express
- persistencia: MySQL + Drizzle
- runtime de realtime: Socket.IO
- auth: JWT Bearer no cliente
- client API: fetch wrapper proprio, nao client gerado

### App `site/`

- frontend: React + Vite
- backend: Node + Express com tRPC
- auth: OAuth/cookie no fluxo do site
- integracao: bridge com o app principal via HTTP interno e imports compartilhados

### Leitura arquitetural

- o repo nao e microservicos
- o repo nao e monorepo formal com workspaces no root
- o repo e um monolito modular com um segundo app acoplado em `site/`
- o modulo mais acoplado hoje e `server/messaging/service.ts`

### CI/CD e docs

- existe CI em GitHub Actions
- existem workflows de deploy para LAB, VPS e legado
- existe runbook operacional
- existe historico de estado atual
- existe cobertura de testes automatizados

## C. Mapa de pastas

- `server/` - backend principal por dominio
- `client/` - painel/admin do app principal
- `site/` - app publico oficial
- `shared/` - schemas e tipos compartilhados
- `drizzle/` - schema e migracoes
- `Docs/` - planejamento, operacao e referencia
- `Ops/` - segredos locais e notas fora do Git
- `scripts/` - automacoes de build, deploy e suporte
- `Memory/` - memoria de contexto do projeto

## D. Rotas e API

### Publicas

- `GET /api/health`
- `GET /api/auth/*`
- `GET /api/public/*`
- webhooks de mensageria em `/webhooks/messaging/*`

### Protegidas por auth, mas com RBAC parcial

- settings
- messaging
- whatsapp
- support
- maintenance
- tables
- assign
- occupancy

### Observacoes

- o root tem auth global por middleware, mas poucas rotas tem checagem forte de role
- o `site/` tem autorizacao mais madura em tRPC, com procedures public/protected/admin
- o front principal usa endpoints diretos com strings de rota
- o front do site usa tRPC tipado

### Inconsistencias encontradas

- `GET /api/settings` devolve os valores brutos de settings
- o front de configuracao mostra campos de secrets como texto comum
- a area de suporte chama OpenAI direto no request path
- o modulo de messaging expoe status, channels e operacoes sensiveis sob auth simples

## E. Seguranca

### Auth

- root usa JWT armazenado em `localStorage`
- token dura 7 dias
- isso e funcional, mas fragil contra XSS

### RBAC

- root: parcial
- site: melhor estruturado
- rotas criticas do root ainda precisam de politica clara por papel

### Secrets

Maior risco ainda presente no repo:

- `server/routes/settings.ts` retorna settings completos
- `client/src/pages/Configuracoes.tsx` exibe e reenvia secrets
- o draft de Instagram usa `localStorage` para dados sensiveis

### WhatsApp e canais

- nao encontrei um fluxo ativo de QR code legado no runtime principal
- o risco antigo de QR publico parece reduzido
- ainda existem endpoints e configuracoes sensiveis que dependem de permissao e redaction

### Webhooks

- Meta usa challenge e assinatura
- Telegram usa secret token
- ainda existe risco de assinatura Meta nao ser efetiva se o segredo estiver ausente ou invalido

### IA

- suporte chama OpenAI direto via API
- isso funciona, mas ainda nao esta isolado em worker/adapters
- a IA ainda precisa de aprovacao humana para acoes criticas

### Logs

- ha logs e diagnosticos em runtime de mensageria
- payload sensivel precisa de mascaramento consistente

### Protecoes ja existentes

- rate limit
- headers de seguranca
- CSP
- allowlist de origem para socket

## F. Produto

### Reservas

- regras de horario e fechamento existem
- conflito de mesa e disponibilidade sao validados
- ha lock por dia para evitar corrida
- o bug antigo de reserva ultrapassando o fechamento aparenta ter sido enderecado

### Mesas

- merge, split, vacate, move e rooms existem
- ha snapshots e regras de disponibilidade

### Fila

- a conversao fila -> reserva aparenta ser transacional
- ha integracao com mesa e historico

### Clientes e conversas

- existem tabelas e rotas para clientes, conversas e mensagens
- o desenho existe, mas a fronteira de permissao ainda precisa endurecer

## G. Banco

- banco atual: MySQL
- ORM: Drizzle
- schema abrangente: users, settings, customers, reservations, waitlist, mesas, conversas, mensagens, suporte, auditoria e outbox

### O que esta bom

- ha modelos para auditoria
- ha tabelas para outbox e integracoes
- ha base para dominio de mesa/reserva/fila

### Risco principal do banco

- `settings` mistura config publica e segredo
- isso obriga hardening de contract antes de qualquer ampliacao funcional

## H. CI/CD e governanca

### Verificacao executada no diagnostico

- `npm run check` passou no app principal
- `npm run test` passou no app principal
- `npm run build` passou no app principal
- o mesmo conjunto passou em `site/`

### Pontos fortes

- CI existente
- testes existentes
- docs operacionais existentes
- runbook existente
- healthcheck existente

### Pontos fracos

- nao ha Dockerfile versionado
- `docker-compose.yml` sobe apenas MySQL
- `site/` mistura `npm` e `pnpm` no gerenciamento de pacotes
- ha mais de um lockfile em `site/`

## I. Riscos priorizados

### Critico

1. `server/routes/settings.ts` devolve secrets completos
2. `client/src/pages/Configuracoes.tsx` mostra secrets e grava draft sensivel em browser
3. RBAC do backend principal e parcial em rotas sensiveis

### Alto

1. JWT em `localStorage`
2. assinatura Meta pode ficar fragil se o segredo nao estiver consistente
3. support/OpenAI ainda esta no request path da API
4. messaging concentra configuracao, canais e diagnostico em um modulo grande

### Medio

1. logs podem carregar payload sensivel
2. `site/` tem inconsistencias de lockfile e gerenciador de pacote
3. falta Dockerfile reproduzivel

### Baixo

1. uso controlado de HTML injetado em componentes especificos
2. dependencias legadas de WhatsApp/QR ainda aparecem em optionalDependencies, mas sem uso central atual

## J. Recomendacao arquitetural

Seguir com:

- monolito modular
- frontend e backend separados por dominio
- workers para tarefas pesadas
- adapters para WhatsApp, Instagram, Telegram e OpenAI
- auditoria e aprovacao humana para acoes criticas
- MCP apenas no futuro, se houver caso claro de uso em suporte/IA

Nao recomendo:

- microservicos agora
- MCP como cola interna
- reescrita total
- troca de stack sem prova tecnica

## K. Proximo passo sugerido

Primeira tarefa pequena e de maior impacto:

- hardening de settings e secrets

Objetivo da primeira tarefa:

- `GET /api/settings` nao pode devolver valores sensiveis completos
- frontend nao pode mostrar secret completo
- marcador seguro deve preservar valor existente
- producao nao pode depender de fallback inseguro

## L. Arquivos de evidencia principal

- `server/_core/index.ts`
- `server/_core/security.ts`
- `server/_core/env.ts`
- `server/routes/settings.ts`
- `server/routes/messaging.ts`
- `server/routes/messaging-webhooks.ts`
- `server/routes/support.ts`
- `server/routes/whatsapp.ts`
- `server/reservations/rules.ts`
- `server/reservations/service.ts`
- `server/routes/tables.ts`
- `server/routes/assign.ts`
- `server/routes/occupancy.ts`
- `server/messaging/service.ts`
- `server/messaging/meta.ts`
- `server/messaging/telegram.ts`
- `client/src/pages/Configuracoes.tsx`
- `client/src/pages/Suporte.tsx`
- `client/src/pages/WhatsApp.tsx`
- `client/src/contexts/AuthLocalContext.tsx`
- `site/server/_core/index.ts`
- `site/server/routers.ts`
- `site/server/_core/trpc.ts`
- `site/server/holywater.ts`
