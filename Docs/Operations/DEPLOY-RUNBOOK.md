# Deploy Runbook

Ultima revisao operacional: `2026-04-25`

## Objetivo

Padronizar o deploy da VPS em um unico fluxo reproduzivel, com validacao e historico.

## Ferramenta oficial local

- Script oficial no Windows/PowerShell:
  - [scripts/deploy-vps.ps1](C:\HolywaterJundiai\Source\holywater-reservas\scripts\deploy-vps.ps1)
- Script oficial remoto na VPS:
  - [scripts/deploy-vps.sh](C:\HolywaterJundiai\Source\holywater-reservas\scripts\deploy-vps.sh)

## Fluxo oficial

1. Validar localmente:
   - `npm.cmd run check`
   - `npm.cmd run build`
   - `site/npm.cmd run check`
   - `site/npm.cmd run build`
2. Empacotar somente os arquivos oficiais do app e do site.
   - Nunca incluir `Ops/local-secrets.md` nem qualquer segredo local ignorado pelo Git.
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
