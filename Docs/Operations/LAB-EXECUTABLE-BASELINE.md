# LAB Executable Baseline

Ultima revisao operacional: `2026-04-29`

## Status desta validacao

Validado em GitHub Actions no workflow `LAB runtime validation` da PR #12.
Resultado: `docker compose` config, build, up, healthchecks, logs e down concluidos com sucesso.

## Startup, migrations e health gates

- O bootstrap do app principal agora diferencia startup em andamento, startup pronto e startup com falha critica.
- Se `RUN_MIGRATIONS=true` e a migration falhar no LAB, o app nao deve subir como operacional.
- Se `RUN_MIGRATIONS` nao estiver em `true`, isso fica explicito no log com `[migrations] skipped because RUN_MIGRATIONS is not 'true'`.
- O processo so entra em `ready` depois de:
  - migrations, quando habilitadas;
  - bootstrap de admin;
  - sync de canais;
  - garantia de salas e capacidade.
- Em `production` e no baseline LAB, falha critica de bootstrap impede o listener HTTP de subir.
- Em `development`, a app ainda pode subir para diagnostico local, mas readiness continua indisponivel.

## Objetivo

Fornecer uma base LAB reproduzivel para o app principal Holywater sem tocar na VPS Klaus, sem deploy remoto e sem secrets reais.

## Stack LAB nesta fase

- `app`: app principal Holywater
- `db`: MySQL 8.4
- Persistencia local:
  - `storage/` via volume nomeado para menu/media
  - banco via volume nomeado MySQL

## O que nao entra nesta fase

- `site/` publico
- dominio real
- TLS real
- SSH
- deploy remoto
- observabilidade avancada
- worker separado
- MCP

O `site/` recebeu apenas exemplo seguro de env para futura integracao. Ele nao faz parte da stack LAB inicial porque ainda tem contrato operacional separado.

## Arquivos oficiais

- [docker-compose.lab.yml](C:\HolywaterJundiai\Source\holywater-reservas\docker-compose.lab.yml)
- [Dockerfile.lab](C:\HolywaterJundiai\Source\holywater-reservas\Dockerfile.lab)
- [\.env.lab.example](C:\HolywaterJundiai\Source\holywater-reservas\.env.lab.example)
- [\.env.example](C:\HolywaterJundiai\Source\holywater-reservas\.env.example)
- [site/.env.example](C:\HolywaterJundiai\Source\holywater-reservas\site\.env.example)

## Healthchecks

- App principal readiness: `GET /api/health`
- App principal readiness explicita: `GET /api/health/readiness`
- App principal liveness: `GET /api/health/liveness`
- MySQL: `mysqladmin ping`

### Semantica

- `GET /api/health` e `GET /api/health/readiness`
  - retornam `200` apenas quando startup e banco estao prontos
  - retornam `503` quando bootstrap falhou, migrations falharam ou o banco nao responde
- `GET /api/health/liveness`
  - retorna `200` enquanto o processo esta vivo
  - serve para diferenciar travamento do processo de indisponibilidade operacional

## Comandos

### Preparar env

```powershell
Copy-Item .env.lab.example .env.lab
```

### Validar compose

```powershell
docker compose -f docker-compose.lab.yml --env-file .env.lab config
```

### Subir LAB

```powershell
docker compose -f docker-compose.lab.yml --env-file .env.lab up --build -d
```

### Ver status

```powershell
docker compose -f docker-compose.lab.yml ps
```

### Ver logs

```powershell
docker compose -f docker-compose.lab.yml logs -f app
docker compose -f docker-compose.lab.yml logs -f db
```

### Validar healthcheck

```powershell
curl.exe -fsS http://localhost:3000/api/health
curl.exe -fsS http://localhost:3000/api/health/readiness
curl.exe -fsS http://localhost:3000/api/health/liveness
```

### Parar LAB

```powershell
docker compose -f docker-compose.lab.yml down
```

### Limpar volumes de teste

```powershell
docker compose -f docker-compose.lab.yml down -v
```

## Variaveis necessarias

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
- `VITE_FRONTEND_FORGE_API_KEY`

## Segredos fora do repo

- JWT real
- senha real de banco
- `ADMIN_PASSWORD` real
- tokens de IA
- tokens de WhatsApp e Instagram

## Riscos conhecidos

- `site/` ficou para etapa futura.
- O LAB continua dependente do MySQL ficar realmente saudavel antes do app responder readiness.
- O runtime de mensagens e workers ainda roda no mesmo processo da API; isso segue como divida futura, fora deste baseline.
- O LAB usa portas locais previsiveis, entao um MySQL local ja existente pode conflitar com `3307`.

## Rollback conceitual

- Parar o compose
- Voltar para commit anterior ou imagem anterior
- Recriar volumes apenas se necessario para ambiente de teste
