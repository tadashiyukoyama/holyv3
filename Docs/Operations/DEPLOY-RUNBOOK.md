# Deploy Runbook

Ultima revisao operacional: `2026-04-30`

## Objetivo

Padronizar o deploy da VPS em um unico fluxo reproduzivel, com validacao e historico.

## Ferramenta oficial local

- Script oficial no Windows/PowerShell:
  - [scripts/deploy-vps.ps1](../../scripts/deploy-vps.ps1)
- Script oficial remoto na VPS:
  - [scripts/deploy-vps.sh](../../scripts/deploy-vps.sh)

O workflow [.github/workflows/deploy_vps.yml](../../.github/workflows/deploy_vps.yml) e manual/gated; ele nao deve disparar deploy automatico em push/merge para `main` e continua sendo apenas apoio operacional. Este runbook continua sendo a fonte de verdade operacional.

## Fluxo oficial

1. Validar localmente:
   - `npm.cmd run check`
   - `npm.cmd run build`
   - `site/npm.cmd run check`
   - `site/npm.cmd run build`
2. Empacotar somente os arquivos oficiais do app e do site.
    - Nunca incluir `Ops/local-secrets.md` nem qualquer segredo local ignorado pelo Git.
    - Nunca usar `rsync --delete` contra diretorios de runtime sem exclusoes explicitas para `storage/`, `uploads/`, `sessions/`, `runtime/`, `logs/`, `backups/` e `.env`.
3. Enviar o artefato para `/opt/holyoficialcelso/releases/<release>.tgz`.
4. Executar o deploy remoto.
5. Rodar:
   - `npm run db:migrate`
   - `node scripts/ensure-runtime-schema.mjs`
6. Reiniciar:
   - `holyoficialcelso-app.service`
   - `holyoficialcelso-site.service`
7. Validar:
   - `http://127.0.0.1:3000/api/health`
   - `https://holywaterbeer.com/`
   - `https://holywaterbeer.com/cardapio-hw`
   - `https://app.meugerenciador.pro/login`
8. Registrar o release em `/opt/holyoficialcelso/deployments/current-release.json` e `release-history.log`

## Comando oficial

No PowerShell, a partir do repo:

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\deploy-vps.ps1
```

O workflow GitHub equivalente e disparado apenas manualmente por `workflow_dispatch` e nao por `workflow_run` em `main`.

Opcoes:

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\deploy-vps.ps1 -SkipChecks
powershell -ExecutionPolicy Bypass -File .\scripts\deploy-vps.ps1 -SkipSmoke
```

## O que o deploy remoto faz

- Extrai o artefato em release temporario
- Sincroniza para `/opt/holyoficialcelso/app`
- Preserva:
  - `.env`
  - `site/.env`
  - `storage/`
  - `site/storage/`
  - `uploads/`
  - `site/uploads/`
  - `sessions/`
  - `site/sessions/`
  - `runtime/`
  - `site/runtime/`
  - `logs/`
  - `site/logs/`
  - `backups/`
  - `site/backups/`
- Reinstala dependencias de runtime
- Aplica migracoes
- Garante schema de runtime
- Reinicia services
- Escreve manifesto da release
- Mantem retencao simples dos artefatos de release na VPS (padrao: ultimos 10 `.tgz`)

## O que nao fazer

- Nao extrair artefato manualmente por cima da pasta da app fora do script oficial
- Nao paralelizar upload e extracao
- Nao usar docs antigos como fonte primaria
- Nao confiar em memoria de conversa para decidir comandos de deploy
- Nao considerar seguro qualquer fluxo com `rsync --delete` que possa atingir `storage/`, `uploads/`, `sessions/`, `runtime/`, `logs/`, `backups/` ou `.env` sem exclusoes e validacao explicitas

## Validacao minima pos-deploy

```powershell
curl.exe -fsSI https://holywaterbeer.com/
curl.exe -fsSI https://holywaterbeer.com/cardapio-hw
curl.exe -fsSI https://app.meugerenciador.pro/login
ssh root@45.39.210.21 "curl -fsS http://127.0.0.1:3000/api/health"
```

## Rollback

Hoje o rollback formal e por novo deploy de um artefato/commit anterior.

Fonte de verdade do que esta rodando:

- `/opt/holyoficialcelso/deployments/current-release.json`
- `/opt/holyoficialcelso/deployments/release-history.log`
- `git log` no repositorio local/GitHub
