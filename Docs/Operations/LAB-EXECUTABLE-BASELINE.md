# LAB Executable Baseline

Ultima revisao operacional: `2026-04-29`

## Status desta validacao

Validado em GitHub Actions no workflow `LAB runtime validation` da PR #12.
Resultado: `docker compose` config, build, up, healthchecks, logs e down concluídos com sucesso.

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

- App principal: `GET /api/health`
- MySQL: `mysqladmin ping`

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
- `runMigrationsIfEnabled()` nao e fail-fast no bootstrap, entao healthcheck e validacao de logs continuam importantes.
- O LAB usa portas locais previsiveis, entao um MySQL local ja existente pode conflitar com `3307`.

## Rollback conceitual

- Parar o compose
- Voltar para commit anterior ou imagem anterior
- Recriar volumes apenas se necessario para ambiente de teste
