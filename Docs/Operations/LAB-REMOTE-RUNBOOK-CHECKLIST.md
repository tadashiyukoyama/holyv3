# LAB Remote Runbook Checklist

Ultima revisao operacional: `2026-04-29`

Este checklist e para um deploy remoto futuro do LAB. Nao executa nada por si so.

## Baseline ja validado

- [x] `npm.cmd run check` passou
- [x] `npm.cmd test` passou
- [x] `npm.cmd run build` passou
- [x] GitHub Actions `ci / build-test` passou
- [x] GitHub Actions `LAB runtime validation / validate` passou
- [x] `docker compose` `config` foi validado no workflow
- [x] `docker compose` `build` foi validado no workflow
- [x] `docker compose` `up` foi validado no workflow
- [x] `docker compose` `ps` e `logs` foram validados no workflow
- [x] `docker compose` `down` foi validado no workflow
- [x] `GET /api/health` existe e e readiness
- [x] `GET /api/health/readiness` existe
- [x] `GET /api/health/liveness` existe
- [x] fail-closed em startup e migrations esta implementado

## Preflight do host remoto

- [ ] Confirmar que o host nao e a VPS Klaus
- [ ] Confirmar que o IP nao e `45.39.210.21`
- [ ] Confirmar que o root de deploy nao e `/opt/holyoficialcelso`
- [ ] Confirmar que o inventario e dedicado ao LAB
- [ ] Confirmar que Docker Engine e Compose V2 estao instalados
- [ ] Confirmar que ha espaco livre para release, backup e logs
- [ ] Confirmar que a porta do banco nao sera exposta publicamente sem necessidade
- [ ] Confirmar que o MySQL do LAB nao esta publicado em `0.0.0.0`

## Secrets

- [ ] Copiar `.env.lab.example` para `.env.lab`
- [ ] Manter `.env.lab` fora do Git
- [ ] Usar `Ops/local-secrets.md` apenas para notas locais sensiveis
- [ ] Garantir que `DATABASE_URL` aponta so para o LAB
- [ ] Garantir que `MYSQL_USER` e dedicado ao LAB
- [ ] Garantir que `MYSQL_PASSWORD` nao e fraca
- [ ] Garantir que `MYSQL_ROOT_PASSWORD` nao e fraca
- [ ] Garantir que `JWT_SECRET` nao e fraco
- [ ] Garantir que `ADMIN_PASSWORD` nao e fraca
- [ ] Garantir que `OPENAI_API_KEY`, se usado, nao e compartilhado com producao

## Backup

- [ ] Criar diretorio de backup com timestamp
- [ ] Gerar `mysql.sql.gz` antes do deploy
- [ ] Gerar `storage.tgz` antes do deploy
- [ ] Conferir que nenhum backup inclui `.env.lab` real
- [ ] Registrar o commit ou release anterior para rollback

## Deploy futuro

- [ ] Executar `docker compose -f docker-compose.lab.yml --env-file .env.lab config`
- [ ] Executar `docker compose -f docker-compose.lab.yml --env-file .env.lab build`
- [ ] Executar `docker compose -f docker-compose.lab.yml --env-file .env.lab up -d`
- [ ] Conferir `docker compose -f docker-compose.lab.yml --env-file .env.lab ps`
- [ ] Conferir `docker compose -f docker-compose.lab.yml --env-file .env.lab logs --no-color --tail 200 app`
- [ ] Conferir `docker compose -f docker-compose.lab.yml --env-file .env.lab logs --no-color --tail 200 db`

## Validacao pos-deploy

- [ ] Validar `curl -fsS http://127.0.0.1:3000/api/health`
- [ ] Validar `curl -fsS http://127.0.0.1:3000/api/health/readiness`
- [ ] Validar `curl -fsS http://127.0.0.1:3000/api/health/liveness`
- [ ] Confirmar que `docker compose ps` continua saudavel apos os curls
- [ ] Confirmar que os logs nao exibem secrets reais
- [ ] Executar `docker compose -f docker-compose.lab.yml --env-file .env.lab down`

## Rollback

- [ ] Guardar o ultimo release/commit bom antes de mudar qualquer coisa
- [ ] Confirmar que o rollback vai para o LAB e nao para a VPS Klaus
- [ ] Se houver migracao, restaurar `mysql.sql.gz` antes de subir o release antigo
- [ ] Restaurar `storage.tgz` apenas se houver impacto em arquivos persistidos
- [ ] Repetir a mesma validacao de health depois do rollback

## Bloqueios

- [ ] Abortar se o host parecer Klaus
- [ ] Abortar se o root de deploy parecer producao
- [ ] Abortar se secrets da producao aparecerem no inventario do LAB
- [ ] Abortar se algum passo exigir mexer em health gates, migrations ou compose sem necessidade
- [ ] Abortar se houver tentacao de fazer deploy remoto antes de aprovacao explicita

## Fechamento

- [ ] Registrar o resultado final
- [ ] Registrar o commit/release alvo
- [ ] Registrar o backup usado
- [ ] Confirmar que o deploy remoto nao foi executado nesta rodada de planejamento
