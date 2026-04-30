# Checklist - HoliWater LAB V2

## Status desta atualizacao

Checklist atualizado apos os merges dos blocos de hardening, RBAC e Produto Core (PR #3, #4, #5 e #6), refletindo o estado real do LAB V2 em `main`.

Baseado em:

- [Holiwater-LAB-V2-Plano-Mestre.md](Holiwater-LAB-V2-Plano-Mestre.md)
- [RELATORIO_DIAGNOSTICO_LABV2.md](../Operations/RELATORIO_DIAGNOSTICO_LABV2.md)

## Patch 1 - Fechamento do Inventario + Consistencia Operacional

| Doc | Gap | Risco | Acao | Status |
| --- | --- | --- | --- | --- |
| Inventario mestre e checklist | Patch 1 ainda nao estava explicito no repo com `GET /api/version`, `/menu-real/telegram/*`, query params por rota, alias `/whatsapp`, cleanup `dryRun/preserveNames`, chaves exatas de settings, componentes tecnicos de UI e rastreabilidade de CI/deploy/scripts | Paridade funcional fica parcialmente invisivel e detalhes pequenos viram perda silenciosa | Registrar o Patch 1 como fechamento documental do inventario e manter cada item rastreavel no repositorio | done |
| `Docs/Operations/CURRENT-STATE.md` | Links absolutos do checkout antigo e decisao Telegram/deploy ambigua | Fonte de verdade operacional pode ficar desalinhada do repo atual | Atualizar links, explicitar Telegram como paridade obrigatoria e deixar o deploy seguro sem contradicao | done |
| `Docs/Operations/DEPLOY-RUNBOOK.md`, `.github/workflows/deploy_vps.yml`, `scripts/deploy-vps.sh` | Fluxo com `rsync --delete` podia apagar estado de runtime sem exclusoes duras | Perda de `storage/`, `uploads/`, `sessions/`, `runtime/`, `logs/`, `backups/` ou `.env` | Tornar o workflow apoio/validacao, manter o runbook como fonte de verdade e excluir explicitamente os diretorios de runtime | done |
| `Docs/DEPLOYMENT.md` e `README.md` | Ponteiros para o checkout antigo e caminho local invalido | Operador segue documento errado ou quebrado | Corrigir links relativos e caminhos locais para o repo atual | done |
| Bloco LAB do checklist | `docker-compose.lab.yml` e `Dockerfile.lab` ja existem com healthcheck, mas o texto ainda podia sugerir que isso nao existia | Checklist defasado e falso negativo de prontidao | Marcar compose e healthcheck como existentes e manter aberto apenas o isolamento operacional completo | done |

## A. Confirmacoes de partida

- [x] Repo correto identificado
- [x] Nenhum deploy feito durante o diagnostico
- [x] Nenhum arquivo de aplicacao alterado durante o diagnostico
- [x] App principal e app `site/` identificados
- [x] Baseline de check/test/build validado no diagnostico

## B. Secrets e repositorio

Nota: os itens desta secao foram verificados por varredura do repo com `git ls-files` e revisao do `.gitignore`.

- [x] Nenhum `.env` real versionado
- [x] `.env.example` limpo e sem segredo real
- [x] Nenhum banco real versionado
- [x] Nenhum log sensivel versionado
- [x] Nenhuma sessao de WhatsApp versionada
- [x] Nenhum cache real versionado
- [x] `.gitignore` cobre todos os artefatos sensiveis

## C. Settings e configuracao

- [x] `GET /api/settings` nao retorna secrets completos
- [x] `POST /api/settings` preserva valor existente quando receber marcador seguro
- [x] Frontend nao exibe secret completo
- [x] Frontend nao salva secret sensivel em `localStorage`
- [x] Producao nao sobe com fallback inseguro para secret obrigatorio
- [x] Testes cobrem o contrato seguro de settings

## D. Auth e RBAC

- [x] Sem token -> `401`
- [x] Token invalido -> `401`
- [x] Sem permissao -> `403`
- [x] Permissao correta -> `200` ou `201`
- [x] Rotas criticas protegidas por papel
- [x] `settings` protegida por role adequada
- [x] `messaging` protegida por role adequada
- [x] `whatsapp` protegida por role adequada
- [x] `customers`, `reservations`, `waitlist` e `tables` protegidas por permissoes adequadas
- [x] `support` protegida por role adequada
- [x] `maintenance` protegida por role adequada
- [x] Testes de autorizacao para rotas criticas

## E. Reservas, mesas e fila

- [x] Reserva fora do horario e bloqueada
- [x] Reserva no passado e bloqueada
- [x] Inicio + duracao nao passa do fechamento
- [x] Conflito de mesa bloqueado
- [x] Overbooking bloqueado
- [x] Alteracao de reserva revalida conflito
- [x] Cancelamento gera historico
- [x] Mesa livre, reservada, ocupada, liberada e bloqueada estao consistentes
- [x] Fila -> reserva ocorre de forma transacional
- [x] Mesa e fila nao ficam em estados inconsistentes
- [x] Historico/audit minimo registrado
- [x] Assign rejeita waitlist/reservation em estado invalido
- [x] Operacoes perigosas de tables rodam em transacao
- [x] Return-to-queue cria ou reutiliza entrada de fila e retorna resultado explicito

## F. Frontend operacional

- [x] Login protege o painel
- [x] Usuario sem permissao nao ve acao critica
- [x] Settings nao mostra segredo
- [ ] WhatsApp QR so aparece para autorizado
- [x] Loading/error tratados nas telas principais
- [x] Dashboard usa loading, erro e data de negocio em fuso de Sao Paulo
- [x] Nenhuma rota inexistente e chamada pelo front
- [x] Nao ha HTML inseguro em fluxo controlado por usuario

## G. WhatsApp e mensagens

- [ ] QR nao e publico
- [ ] Start/stop exigem role
- [ ] Status exigem role adequada
- [ ] Sessao fica fora do repo
- [ ] QR e sessao nao aparecem em logs
- [ ] Falha do WhatsApp nao derruba a API
- [ ] Envio sensivel gera auditoria
- [ ] Testes de autorizacao de canal existem

## H. Instagram, webhooks e canais externos

- [ ] Webhook valida origem/assinatura quando aplicavel
- [x] Token nao aparece no frontend
- [ ] Payload sensivel nao e logado sem mascaramento
- [ ] UI deixa claro quando canal esta em modo teste
- [ ] Falha externa nao derruba a API
- [x] Payload/status de Instagram e canais nao retorna `accessToken`, `appSecret` ou `config` bruta

## I. IA, suporte e governanca

- [ ] IA sugere e nao executa acoes criticas sozinha
- [ ] Alterar reserva exige aprovacao humana
- [ ] Cancelar reserva exige aprovacao humana
- [ ] Enviar WhatsApp exige aprovacao humana
- [ ] Alterar settings exige admin + confirmacao
- [ ] Alterar usuario/permissao exige admin + confirmacao
- [ ] Audit log registra acoes criticas
- [ ] Registry de ferramentas esta documentado

## J. Banco e migracoes

- [ ] Schema e migrations validados
- [ ] Nao ha risco de perda de dados em operacao comum
- [ ] Dev e prod tem comandos separados quando necessario
- [ ] Integridade entre clientes, reservas, mesas, fila e mensagens e coerente
- [ ] Seeds nao sobrescrevem dados de producao

## K. CI/CD e deploy LAB

- [x] `npm run check` passa
- [x] `npm run test` passa
- [x] `npm run build` passa
- [x] CI em GitHub Actions esta documentada
- [x] Existe compose ou equivalente para LAB separado
- [ ] LAB nao compartilha dados reais com producao
- [x] LAB tem healthcheck
- [ ] LAB tem rollback documentado
- [ ] LAB nao usa secrets de producao

Nota: `docker-compose.lab.yml` e `Dockerfile.lab` ja existem e incluem healthchecks; o bloqueio restante e o isolamento operacional completo do LAB, nao a existencia do compose.

## L. Governanca

- [x] `README` aponta para documentacao correta
- [x] `AGENTS.md` existe no root
- [x] `Docs/Operations/RELATORIO_DIAGNOSTICO_LABV2.md` salvo
- [x] `Docs/Plans/Holiwater-LAB-V2-Plano-Mestre.md` salvo
- [x] `Docs/Plans/Holiwater-LAB-V2-Plano-Mestre-checklist.md` salvo
- [ ] `Docs/WORKFLOW.md` continua sendo respeitado
- [ ] Branch strategy documentada
- [ ] Checklist de PR documentado

## M. Criterio final de prontidao

- [x] Repo correto confirmado
- [x] Diagnostico salvo
- [x] Plano salvo
- [x] Checklist salvo
- [x] Secretes protegidos
- [x] Auth/RBAC fechado
- [x] Core do produto validado
- [x] Validacao local (`check`/`test`/`build`) dos blocos mergeados passou
- [ ] LAB preparado
