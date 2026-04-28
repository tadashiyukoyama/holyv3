# Holywater Oficial

Repositorio oficial do Holywater com o app principal na raiz e o site publico oficial em `site/`.

## Estrutura

- `./` - app principal Holywater, com painel, mesas, reservas, fila, clientes, eventos, configuracoes, suporte e integracoes
- `./site` - site publico oficial, com home, login, WhatsApp, eventos, reservas e chat bridged ao app principal

## Rodar o app principal localmente

Pre-requisitos: Node 20+ e MySQL 8+ (local ou Docker).

Se quiser subir um MySQL local via Docker:

```bash
docker compose up -d
```

Depois configure a aplicacao:

```bash
cp .env.example .env
npm install
npm run dev
```

Abra: http://localhost:3000

Login padrao (seed automatico):
- `admin@holywater.com` / `admin123`

## Rodar o site publico localmente

```powershell
cd D:\HolywaterJundiai\Source\holywater-reservas\site
npm install
npm run dev
```

Abra: http://localhost:3001

## Build + start (prod)

```bash
npm run build
npm start
```

## Deploy na VPS

- Guia operacional: `../../Docs/DEPLOYMENT.md`
- Metadata da VPS: `../../Docs/VPS.md`

## Banco de dados

- MySQL via `DATABASE_URL`
- Migracoes: quando `RUN_MIGRATIONS=true`, o servidor executa `drizzle` automaticamente no startup.

## WhatsApp

Endpoints existem, mas a integracao esta behind feature flag:
- `WHATSAPP_ENABLED=false` (default)

Quando Meta liberar e voce quiser integrar, a base ja esta separada em `/api/whatsapp/*`.
O contrato Meta completo, o mapa de webhook e o checklist de go-live estao em [Docs/Meta/README.md](../../Docs/Meta/README.md).
