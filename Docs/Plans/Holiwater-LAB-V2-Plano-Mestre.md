# Plano Mestre Profissional - HoliWater LAB V2

Status: salvo no repo e pronto para execucao faseada apos o OK de inicio.

Base factual:

- [RELATORIO_DIAGNOSTICO_LABV2.md](../Operations/RELATORIO_DIAGNOSTICO_LABV2.md)
- [CURRENT-STATE.md](../Operations/CURRENT-STATE.md)
- [WORKFLOW.md](../WORKFLOW.md)

Ultima revisao: `2026-04-28`

## 1. Decisao estrategica

O melhor caminho e uma combinacao controlada de execucao pratica e limites arquiteturais.

Direcao escolhida:

- monolito modular
- frontend e backend organizados por dominio
- banco versionado
- auth e permissao claras
- workers para tarefas pesadas
- adapters para integracoes externas
- IA governada
- MCP apenas no futuro, se houver caso real

Nao seguir:

- reescrita total
- troca de stack sem prova tecnica
- microservicos agora
- MCP como cola interna

## 2. Estado real do repo

O repo atual ja esta muito acima do legado, mas ainda tem pontos que impedem producao.

O que ja existe e e positivo:

- backend principal modular
- app publico separado em `site/`
- MySQL + Drizzle
- CI e testes
- build validado
- security headers e rate limiting
- regras de reservas, mesas e fila ja consolidadas

O que ainda precisa de hardening:

- settings exporem secrets
- frontend de configuracao mostrar secrets
- RBAC do backend principal ainda ser parcial
- integracoes sensiveis ainda ficarem muito perto da API principal

## 3. O que nao fazer

- nao reescrever tudo
- nao trocar stack sem justificativa tecnica
- nao criar microservicos agora
- nao usar MCP como cola interna entre modulos
- nao comecar por visual
- nao misturar LAB com producao
- nao tocar em VPS Klaus
- nao fazer deploy antes de aprovacao
- nao juntar muitos objetivos no mesmo PR

## 4. Arquitetura recomendada

### Modelo escolhido

Monolito modular.

### Modulos esperados

- `auth/`
- `users/`
- `customers/`
- `reservations/`
- `tables/`
- `waitlist/`
- `messages/`
- `channels/`
- `settings/`
- `support/`
- `ai/`
- `audit/`
- `workers/`
- `shared/`

### Responsabilidade por camada

- `routes/controller` -> entrada HTTP
- `service` -> regra de negocio
- `repository/db` -> acesso ao banco
- `schema/validation` -> validacao
- `policy` -> autorizacao
- `tests` -> prova de funcionamento

### Integracoes externas

- WhatsApp
- Instagram
- Telegram
- OpenAI

Essas integracoes devem viver atras de adapters.
- Telegram e obrigatorio por paridade funcional V1/V2: pode ficar fora da primeira fase tecnica do LAB V2, mas nao pode ser removido do produto final.

## 5. Fases do plano

### Fase 0 - Congelamento e diagnostico

Objetivo:

- confirmar o repo correto
- confirmar a stack real
- confirmar rotas, banco, CI, build e docs

Entregas:

- relatorio diagnostico salvo
- risco mapeado por severidade
- primeira tarefa pequena proposta

Aceite:

- repo correto confirmado
- nenhum arquivo de aplicacao alterado
- nenhum deploy feito

### Fase 1 - Secrets e repositorio

Objetivo:

- impedir que secrets reais voltem a aparecer por API, UI ou repo

Foco:

- `.gitignore`
- `.env.example`
- settings
- logs
- sessions
- cache
- bancos e dumps

Aceite:

- settings nao devolve secrets completos
- frontend nao mostra secrets completos
- nenhuma sessao real ou banco real versionado

### Fase 2 - Baseline tecnico

Objetivo:

- manter o baseline executavel e confiavel

Foco:

- `npm run check`
- `npm run test`
- `npm run build`

Aceite:

- check, test e build verdes
- falhas documentadas sem mascarar erro

### Fase 3 - Settings e configuracao segura

Objetivo:

- nunca devolver token, chave ou senha completa por API

Regra:

- API devolve apenas marcador seguro ou flag de configurado
- frontend nunca exibe secret completo
- reenvio de marcador seguro preserva valor existente

Aceite:

- GET settings mascarado
- POST settings preserva secret existente
- testes cobrindo o fluxo

### Fase 4 - Auth e RBAC

Objetivo:

- nenhuma rota administrativa sensivel pode funcionar sem permissao clara

Perfis base:

- `admin`
- `manager`
- `attendant`
- `support`
- `viewer`

Rotas criticas:

- settings
- users
- customers
- reservations
- tables
- waitlist
- conversations
- messages
- support
- ai/tools
- whatsapp start/stop/status/qr
- instagram config/webhooks
- maintenance/admin

Aceite:

- sem token -> 401
- token invalido -> 401
- sem permissao -> 403
- permissao correta -> 200/201

### Fase 5 - Reservas, mesas e fila

Objetivo:

- consolidar o coracao do produto

Regras:

- nao permitir reserva no passado
- nao permitir reserva fora do horario
- inicio + duracao nao pode passar do fechamento
- nao permitir conflito de mesa
- nao permitir overbooking
- alteracao deve revalidar conflito
- cancelamento deve gerar historico
- fila -> reserva precisa ser transacional

Aceite:

- teste de conflito de mesa
- teste de fechamento
- teste de duracao
- teste fila -> reserva
- teste de liberacao de mesa
- historico minimo

### Fase 6 - Frontend operacional

Objetivo:

- garantir que a UI conversa com a API sem falsa sensacao de pronto

Telas prioritarias:

- login
- dashboard
- reservas
- fila
- salao/mesas
- clientes
- conversas
- settings
- whatsapp
- suporte
- auditoria

Aceite:

- login protege painel
- usuario sem permissao nao ve acao critica
- settings nao mostra segredo
- whatsapp QR so aparece para autorizado

### Fase 7 - WhatsApp e mensagens

Objetivo:

- isolar e proteger o canal mais sensivel

Regras:

- QR protegido por permissao
- start/stop protegido por permissao
- sessao fora do repo
- QR e sessao nao aparecem em logs
- falha do WhatsApp nao derruba a API
- envio sensivel gera auditoria

Aceite:

- QR nao publico
- start/stop exigem role
- logs sem QR/sessao
- sessao fora do Git

### Fase 8 - Instagram, webhooks e canais externos

Objetivo:

- separar integracao real de stub/laboratorio

Regras:

- webhook valida origem/assinatura quando aplicavel
- token nao aparece no frontend
- logs nao registram payload sensivel sem mascaramento
- UI deve indicar claramente se o canal e teste ou producao

Aceite:

- webhook documentado
- validacao implementada ou risco documentado
- logs seguros

### Fase 9 - IA, suporte e governanca

Objetivo:

- usar IA sem permitir alteracoes perigosas sem aprovacao

Regra de ouro:

- IA sugere
- sistema valida
- humano aprova
- audit log registra

Acoes:

- buscar reserva -> pode ser automatico
- sugerir resposta -> pode ser automatico
- criar nota -> pode ser automatico
- alterar reserva -> aprovacao humana
- cancelar reserva -> aprovacao humana
- enviar WhatsApp -> aprovacao humana
- alterar settings -> admin + confirmacao
- alterar usuario/permissao -> admin + confirmacao

### Fase 10 - CI/CD e deploy LAB

Objetivo:

- ter deploy seguro de laboratorio separado da VPS Klaus

Ambiente LAB esperado:

- app/api
- frontend ou static build
- mysql
- redis se houver worker/fila
- proxy
- logs
- backup
- healthcheck

Regras:

- LAB nao e Klaus
- LAB nao usa dados reais
- LAB nao usa secrets de producao
- LAB exige autenticacao
- LAB tem healthcheck
- LAB tem rollback
- O workflow de apoio em GitHub Actions nao substitui o runbook; o deploy seguro continua sendo por artefato + script remoto.

## 6. Ordem de execucao

1. diagnostico salvo
2. hardening de secrets/settings
3. baseline tecnico mantido verde
4. RBAC no root
5. regras de reservas e mesas
6. frontend operacional
7. WhatsApp e mensagens
8. Instagram e webhooks
9. IA e suporte
10. deploy LAB

## 7. Branches e PRs

Regra:

- 1 branch = 1 objetivo pequeno
- 1 PR = 1 mudanca revisavel

Padrao de branch:

- `codex/` para trabalho de automacao
- `audit/` para diagnostico
- `hardening/` para seguranca
- `fix/` para regra de negocio
- `ci/` para validacao
- `docs/` para documentacao

## 8. Criterios de pronto

Pronto para mexer no codigo:

- repo correto confirmado
- plano salvo
- diagnostico salvo
- tarefa pequena definida

Pronto para merge:

- PR pequeno
- diff revisavel
- check passa
- test passa
- build passa
- sem secret
- sem mudanca fora do escopo

Pronto para deploy LAB:

- CI verde
- env LAB separado
- auth ativa
- healthcheck
- sem dados reais
- rollback definido

Pronto para producao:

- LAB validado
- RBAC completo
- secrets seguros
- logs seguros
- backups
- auditoria
- testes criticos
- webhooks seguros
- WhatsApp controlado
- IA com aprovacao humana

## 9. Primeira tarefa futura

Primeira tarefa pequena e de maior impacto:

- hardening de settings e secrets

Escopo:

- `server/routes/settings.ts`
- `client/src/pages/Configuracoes.tsx`
- testes minimos

Fora do escopo:

- WhatsApp
- IA
- reservas
- fila
- deploy
- MCP
- refactor geral
