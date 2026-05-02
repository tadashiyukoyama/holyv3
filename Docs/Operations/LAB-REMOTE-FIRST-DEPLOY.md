# LAB Remote First Deploy Record

Ultima revisao operacional: `2026-04-29`

## Objetivo

Registrar a primeira subida controlada do HoliWater LAB na VPS LAB nova, sem tocar a VPS Klaus e sem configurar dominio, TLS ou DNS.
Este registro deve ser lido junto com [ENVIRONMENT-BOUNDARY.md](ENVIRONMENT-BOUNDARY.md).

## Host validado

- Host: `45.39.210.196`
- Hostname: `holywater-lab-v2`
- Sistema operacional: `Ubuntu 24.04.4 LTS`
- Usuario operacional: `deploy`
- SSH por chave: validado
- Docker Engine: `29.1.3`
- Docker Compose V2: `2.40.3`
- Git: `2.43.0`
- Root do LAB: `/opt/holiwater-lab`
- Confirmacao operacional: o host nao e a VPS Klaus
- A grafia canonica do LAB V2 e `holywater-lab-v2`

## Commit implantado

- Commit exato implantado: `4d1b3fd8d2455de24cdbdb6a71c31703d1230610`
- Origem: `main` no clone limpo aprovado antes do deploy
- O checkout remoto em `/opt/holiwater-lab` permaneceu limpo durante o deploy

## Secrets e isolamento

- `.env.lab` foi criado somente no servidor, fora do Git
- `.env.lab` foi ignorado localmente via `.git/info/exclude`
- Nenhum segredo real foi commitado
- Nenhum segredo foi impresso durante a validacao
- Nenhum dado da VPS Klaus foi reutilizado

## Comandos executados

- `docker compose -f docker-compose.lab.yml --env-file .env.lab config`
- `docker compose -f docker-compose.lab.yml --env-file .env.lab build`
- `docker compose -f docker-compose.lab.yml --env-file .env.lab up -d`
- `docker compose -f docker-compose.lab.yml --env-file .env.lab ps`
- `docker compose -f docker-compose.lab.yml --env-file .env.lab logs --no-color --tail 50`
- `curl -fsS http://127.0.0.1:3000/api/health`
- `curl -fsS http://127.0.0.1:3000/api/health/readiness`
- `curl -fsS http://127.0.0.1:3000/api/health/liveness`

## Resultado

- `config`: OK
- `build`: OK
- `up -d`: OK
- `docker compose ps`: `app` e `db` ficaram `healthy`
- o MySQL foi fechado para acesso publico e ficou apenas na rede interna do compose
- `GET /api/health`: `200`
- `GET /api/health/readiness`: `200`
- `GET /api/health/liveness`: `200`
- logs do app: migracoes concluidas com sucesso e bootstrap finalizado
- logs do db: inicializacao e prontidao do MySQL concluidas
- logs revisados sem vazamento de secrets

## Riscos residuais

- O MySQL emitiu um alerta padrao de bootstrap sobre root local sem senha durante a inicializacao do container, mas o stack terminou `healthy` e sem vazamento de secrets.
- O MySQL nao expõe mais porta publica no host; o acesso continua interno via rede Docker.
- `.env.lab` continua fora do Git e precisa ser recriado com cuidado em qualquer reinstalacao do LAB.
- Dominio, TLS e DNS continuam fora do escopo deste macrobloco.
- A VPS Klaus nao foi tocada.

## Proximos passos

- Manter este commit como referencia do primeiro deploy ate o proximo macrobloco.
- Se houver novo ciclo de deploy, repetir o backup logico e a validacao pos-deploy antes de qualquer alteracao.
