# LAB Domain / HTTPS Closure Record - 2026-05-04

Ultima revisao operacional: `2026-05-04`

## Objetivo

Registrar o fechamento operacional do dominio / proxy / HTTPS do HoliWater LAB V2 apos o gate `LAB-DOMAIN-1B`.

## Dados registrados

- Host: `holywater-lab-v2` / `45.39.210.196`
- Root LAB: `/opt/holiwater-lab`
- Dominios:
  - `holywater.aifoodmanager.pro`
  - `hooksholy.aifoodmanager.pro`
- Nginx ativo em `80` e `443`
- Certificado SAN emitido para os dois dominios
- `holywater.aifoodmanager.pro`
  - HTTP `301` para HTTPS
  - HTTPS `200`
  - `/api/health` `200`
- `hooksholy.aifoodmanager.pro`
  - HTTP `301` para HTTPS
  - HTTPS `404` por desenho
  - `/api/health` `200`
  - superficie restrita a `/api/health` e `/webhooks/`
- app/db LAB healthy
- sem webhook real registrado
- sem Klaus/prod
- sem deploy, migration, schema ou banco write
- HTTPS/TLS habilitado no LAB

## Resultado operacional

- O vhost dedicado do LAB ficou ativo para os dois dominios.
- O dominio principal proxya o app LAB em `http://127.0.0.1:3000`.
- O dominio `hooksholy` nao abre o app inteiro e retorna `404` na raiz por desenho.
- A validacao confirmou listeners em `:80`, `:443` e `:3000`.
- Nenhum segredo foi exposto.

## Proximos passos

- Manter este registro como evidencia do fechamento do dominio / HTTPS do LAB.
- Registrar callbacks reais apenas em um gate separado de webhook, depois da aprovacao humana.
