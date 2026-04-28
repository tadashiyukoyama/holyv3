# Operations

Esta pasta e a referencia operacional canonica do projeto.

Use estes arquivos nesta ordem:

1. [CURRENT-STATE.md](C:\HolywaterJundiai\Source\holywater-reservas\Docs\Operations\CURRENT-STATE.md)
2. [DEPLOY-RUNBOOK.md](C:\HolywaterJundiai\Source\holywater-reservas\Docs\Operations\DEPLOY-RUNBOOK.md)
3. [RELEASE-LOG.md](C:\HolywaterJundiai\Source\holywater-reservas\Docs\Operations\RELEASE-LOG.md)

Regras:

- Estes arquivos descrevem o estado atual e o fluxo oficial.
- `Docs/DEPLOYMENT.md`, `Docs/RUNBOOK.md` e `Docs/VPS.md` existem apenas como ponteiros de compatibilidade.
- Planos antigos em `Docs/Plans` sao historico de trabalho, nao referencia operacional principal.
- Segredos, tokens e chaves privadas nao devem entrar em `Docs/` nem em `Memory/`.
- Informacoes locais sensiveis devem ficar em `Ops/local-secrets.md`, que e ignorado pelo Git.
