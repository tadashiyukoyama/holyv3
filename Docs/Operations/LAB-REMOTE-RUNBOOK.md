# LAB Remote Runbook

Ultima revisao operacional: `2026-04-29`

## Objetivo

Documentar o deploy remoto futuro do LAB V2 em um host separado da VPS Klaus, reutilizando os checks ja validados no PR #13 e sem executar deploy real agora.
Antes de qualquer execucao LAB, consultar [ENVIRONMENT-BOUNDARY.md](ENVIRONMENT-BOUNDARY.md).

## O que ja esta consolidado

Este runbook nao cria novos checks. Ele reaproveita a base que ja foi validada e mergeada em `main`:

- `npm.cmd run check`
- `npm.cmd test`
- `npm.cmd run build`
- GitHub Actions `ci / build-test`
- GitHub Actions `LAB runtime validation / validate`
- `docker compose` `config`, `build`, `up`, `ps`, `logs` e `down`
- `GET /api/health`
- `GET /api/health/readiness`
- `GET /api/health/liveness`
- fail-closed no startup e nas migrations

Os documentos de apoio ja validados continuam sendo:

- [LAB-EXECUTABLE-BASELINE.md](LAB-EXECUTABLE-BASELINE.md)
- [LAB-EXECUTABLE-BASELINE-CHECKLIST.md](LAB-EXECUTABLE-BASELINE-CHECKLIST.md)

## Fora do escopo

- deploy remoto agora
- SSH agora
- VPS Klaus
- dominio real
- TLS real
- DNS real
- instalar Docker no servidor
- mudar `docker-compose.lab.yml` sem necessidade
- mudar `Dockerfile.lab` sem necessidade
- criar novos checks tecnicos
- mexer em health gates
- mexer em migrations
- site publico
- microservicos
- MCP
- refactor grande

## Topologia LAB remota esperada

Esta fase continua sendo o LAB minimo do app principal, sem `site/`:

- app principal
- MySQL
- storage do app

Portas e volumes da baseline atual:

- app: `3000:3000`
- volume MySQL: `holywater_lab_mysql`
- volume de storage: `holywater_lab_storage`

O MySQL nao deve ser publicado no host; ele fica acessivel apenas pela rede interna do Docker.

O bootstrap do LAB acontece dentro do container `app` e pode executar as migrations quando
`RUN_MIGRATIONS=true`. O wrapper remoto nao deve chamar `npm run db:migrate` diretamente no host
quando o `DATABASE_URL` aponta para o servico interno `db` do Compose.

Logs operacionais:

- `docker compose -f docker-compose.lab.yml --env-file .env.lab ps`
- `docker compose -f docker-compose.lab.yml --env-file .env.lab logs --no-color --tail 200 app`
- `docker compose -f docker-compose.lab.yml --env-file .env.lab logs --no-color --tail 200 db`

## Pre-requisitos do host remoto

O host remoto LAB precisa ser dedicado e nao pode coincidir com a VPS Klaus.
O host canonico aprovado para LAB V2 e `holywater-lab-v2`; a fronteira completa fica em [ENVIRONMENT-BOUNDARY.md](ENVIRONMENT-BOUNDARY.md).

Requisitos minimos:

- Docker Engine instalado
- Docker Compose V2 instalado
- `curl` disponivel para validar health
- `mysqldump` disponivel para backup logico do banco
- espaco livre suficiente para release, dump e storage
- root de deploy separado da producao
- inventario separado da producao
- porta do banco nao exposta publicamente sem necessidade

Regras de identificacao:

- nao reutilizar `klaus-vps-01`
- nao reutilizar `45.39.210.21`
- nao reutilizar `/opt/holyoficialcelso`
- nao reutilizar `holyoficialcelso-app.service`
- nao reutilizar `holyoficialcelso-site.service`
- nao confundir Klaus com LAB V2

O root dedicado do LAB remoto deve ser um path proprio do LAB, por exemplo `/opt/holiwater-lab`, e jamais o root de producao.

## Politica de secrets

`.env.lab` real nunca entra no Git.

Onde preencher:

- copiar `.env.lab.example` para `.env.lab` no host remoto ou na area operacional autorizada
- manter notas locais sensiveis em `Ops/local-secrets.md`, que e ignorado pelo Git

Variaveis obrigatorias para a baseline do LAB remoto:

- `DATABASE_URL`
- `MYSQL_DATABASE`
- `MYSQL_USER`
- `MYSQL_PASSWORD`
- `MYSQL_ROOT_PASSWORD`
- `JWT_SECRET`
- `ADMIN_EMAIL`
- `ADMIN_PASSWORD`
- `RUN_MIGRATIONS`
- `PORT`
- `HOLYWATER_PUBLIC_APP_URL`
- `HOLYWATER_MENU_MEDIA_DIR`
- `VITE_FRONTEND_FORGE_API_URL`

Variaveis opcionais ou dependentes de recurso:

- `MYSQL_SSL`
- `VITE_FRONTEND_FORGE_API_KEY`
- `OPENAI_API_KEY`
- `OPENAI_MODEL`
- `WHATSAPP_ENABLED`
- `WHATSAPP_MODE`

Valores que nao podem ser fracos:

- `JWT_SECRET`
- `MYSQL_PASSWORD`
- `MYSQL_ROOT_PASSWORD`
- `ADMIN_PASSWORD`
- `OPENAI_API_KEY`, se usado
- tokens futuros de WhatsApp ou Instagram, se habilitados

Regras adicionais:

- `DATABASE_URL` precisa apontar para o banco do LAB, nao para producao
- `MYSQL_USER` precisa ser dedicado ao LAB, nao `root`
- `ADMIN_EMAIL` e `ADMIN_PASSWORD` devem ser exclusivos do LAB
- qualquer referencia a segredo real deve ficar fora do repo

## Backup basico

Antes de qualquer deploy remoto futuro, criar backup do estado atual do LAB.

Backup logico do MySQL:

```bash
mkdir -p backups/lab/<timestamp>
docker compose -f docker-compose.lab.yml --env-file .env.lab exec -T db \
  mysqldump -u"$MYSQL_USER" -p"$MYSQL_PASSWORD" "$MYSQL_DATABASE" | gzip \
  > backups/lab/<timestamp>/mysql.sql.gz
```

Backup do storage do app:

```bash
docker run --rm \
  -v holywater_lab_storage:/volume \
  -v "$PWD/backups/lab/<timestamp>:/backup" \
  alpine sh -lc 'cd /volume && tar -czf /backup/storage.tgz .'
```

Notas:

- o backup do banco e o caminho principal de retorno
- o storage so deve ser restaurado se o deploy afetar arquivos persistidos
- nunca guardar `.env.lab` real dentro do backup que vai para Git

## Rollback

Rollback formal continua sendo voltar para o ultimo estado conhecido como bom do LAB remoto.

Ordem recomendada:

1. parar o stack novo
2. restaurar o release/commit anterior
3. se houver migracao de banco, restaurar `mysql.sql.gz` antes de subir de novo
4. restaurar `storage.tgz` apenas se os arquivos persistidos tiverem sido afetados
5. subir o stack anterior
6. repetir a validacao pos-deploy

Regra critica:

- se o deploy mudar schema ou dados, nao tratar rollback como simples troca de container
- se houver duvida sobre compatibilidade de migracao, abortar o deploy antes de executar

## Sequencia operacional futura

1. confirmar que o host remoto nao e a VPS Klaus
2. confirmar inventario e root do LAB
3. copiar `.env.lab.example` para `.env.lab`
4. preencher secrets do LAB
5. executar `docker compose config`
6. executar `docker compose build`
7. executar `docker compose up -d`
8. conferir `docker compose ps`
9. validar logs
10. validar health
11. registrar backup, release e rollback em manifestos do LAB

## Validacao pos-deploy

A validacao usa apenas os checks ja existentes:

- `docker compose -f docker-compose.lab.yml --env-file .env.lab config`
- `docker compose -f docker-compose.lab.yml --env-file .env.lab build`
- `docker compose -f docker-compose.lab.yml --env-file .env.lab up -d`
- `docker compose -f docker-compose.lab.yml --env-file .env.lab ps`
- `docker compose -f docker-compose.lab.yml --env-file .env.lab logs --no-color --tail 200`
- `curl -fsS http://127.0.0.1:3000/api/health`
- `curl -fsS http://127.0.0.1:3000/api/health/readiness`
- `curl -fsS http://127.0.0.1:3000/api/health/liveness`
- `docker compose -f docker-compose.lab.yml --env-file .env.lab down`

## Como garantir que nao e Klaus

Antes de qualquer execucao, bloquear se algum sinal apontar para a VPS de producao:

- hostname igual a `klaus-vps-01`
- IP igual a `45.39.210.21`
- deploy root igual a `/opt/holyoficialcelso`
- services iguais a `holyoficialcelso-app.service` ou `holyoficialcelso-site.service`
- secretos reutilizados da producao
- inventario de producao reaproveitado por engano
- se a fronteira estiver duvidosa, consultar [ENVIRONMENT-BOUNDARY.md](ENVIRONMENT-BOUNDARY.md) e abortar antes de qualquer acao

Se qualquer um desses sinais aparecer, abortar.

## Criterio de conclusao

Este runbook esta pronto quando:

- o documento foi criado e revisado
- o checklist operacional foi criado
- o index de `Docs/Operations` aponta para os dois
- nenhum deploy remoto foi executado
- nenhuma regra de health, migration ou baseline foi alterada

## Registro da primeira subida

A primeira subida controlada do LAB novo foi registrada em [LAB-REMOTE-FIRST-DEPLOY.md](LAB-REMOTE-FIRST-DEPLOY.md).
Ela usa o commit `4d1b3fd8d2455de24cdbdb6a71c31703d1230610`, o host `45.39.210.196` e o usuario operacional `deploy`.
