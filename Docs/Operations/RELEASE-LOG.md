# Release Log

Esta pagina resume marcos recentes de deploy/producao.

## Convencao

- A fonte definitiva do que foi publicado e:
  - `git log`
  - `/opt/holyoficialcelso/deployments/current-release.json`
  - `/opt/holyoficialcelso/deployments/release-history.log`
- Este arquivo e um resumo humano dos marcos mais relevantes.

## 2026-05-03

- RBAC messaging conversations closure: PR #66 blocked viewer access to `GET /api/messaging/conversations` while preserving admin, manager, support and attendant access; the LAB was updated to `2c61c45dc43a0f4a27f2e5d07a4729e4a93059c3`, the app/db stayed healthy, and the final RBAC smoke validated the `200/200/200/200/403/401/401` matrix with no migration, schema, VPS, Klaus or secret changes

## 2026-05-04

- LAB domain / HTTPS closure: the LAB V2 nginx/TLS setup was closed for `holywater.aifoodmanager.pro` and `hooksholy.aifoodmanager.pro`; the LAB host `45.39.210.196` now serves HTTPS with a SAN certificate, the main domain redirects HTTP to HTTPS and returns `/api/health` 200, `hooksholy` is restricted to `/api/health` and `/webhooks/` with root `404` by design, and no Klaus/prod, deploy, migration, schema, database write or webhook real exposure occurred
- LAB deploy basic closure: PR #86 aligned the LAB remote runtime with Docker Compose and kept the workflow manual only; the controlled redeploy completed successfully on run `25306550785` at commit `27e75a96de353f28f2dad6eec02591b3966fcda3`, with sync, runtime refresh and health validation all green and no Klaus/prod, DNS, HTTPS, webhook or secret exposure

## 2026-05-02

- docs-only environment boundary reconciliation between Klaus/producao/V1 and LAB V2
- `Docs/Operations/ENVIRONMENT-BOUNDARY.md` created as the canonical source for the environment split
- `Docs/Operations/CURRENT-STATE.md` now points LAB V2 readers to the boundary doc before any action
- LAB runbooks were aligned to the canonical `holywater-lab-v2` spelling and the Klaus/LAB separation was reinforced
- docs-only Phase 14.7 read-only audit window plan prepared with a sanitized evidence template and explicit Klaus/LAB guardrails; the real read-only audit remains blocked until human authorization
- phone dedupe fix closure: PR #63 centralized Brazilian phone matching across customers, reservations, waitlist, messaging and Telegram manager; PR #64 preserved authoritative site-chat phone identity; the LAB was updated to `b55a6b8ec0d6eafa3da73540b2b9d1a60219ea86`, and the final site-chat smoke passed with equivalent BR phone formats converging to the same customer/contact while legacy LAB duplicates were intentionally left untouched

## 2026-04-25

- `ab95e42` - fortalecimento da base multi-instancia de Instagram e bloqueio do bloco legado editavel
- `a7281fa` - alinhamento do historico operacional e do workflow legado
- `ae482b9` - centralizacao das URLs de runtime de producao
- `5cf2593` - endurecimento das fontes de verdade operacionais
- `2ed61c7` - deploy oficial agora usa o script remoto empacotado na propria release
- `5f1ac69` - correcao do wrapper PowerShell para nao colidir com a variavel reservada `$Host`
- `e66bf48` - padronizacao da documentacao operacional e do fluxo unico de deploy para a VPS
- `c879592` - captura diagnostica para payloads nao mapeados do Instagram
- `d00143d` - enriquecimento de contatos inbound do Instagram com nome/arroba
- `5041264` - correcao do outbox para `dedupe_key` longa em mensagens do Instagram

## 2026-04-24

- `5c16d33` - toggles separados de reserva por unidade
- `a3cd6fb` - bloqueio operacional de reservas em SCS
- `3a421a9` - endurecimento do fluxo publico de reservas e autorizacao Telegram
- `7dc8816` - correcao da persistencia da confirmacao de reservas publicas

## 2026-04-23

- `6c4c149` - padronizacao dos links publicos de cardapio enviados pelos chats para `/cardapio-hw`
- `47b8290` - melhorias de UX operacional da central e confirmacoes do Telegram
- `d8d12c5` - workflows executivos profissionais no Telegram

## Observacao

- Se um ajuste antigo reaparecer, validar sempre:
  1. `git log`
  2. `current-release.json`
  3. smoke do runtime
  4. docs canonicos em `Docs/Operations`
