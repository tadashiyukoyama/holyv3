# Operations

Esta pasta e a referencia operacional canonica do projeto.

Use estes arquivos nesta ordem:

1. [CURRENT-STATE.md](CURRENT-STATE.md)
2. [DEPLOY-RUNBOOK.md](DEPLOY-RUNBOOK.md)
3. [RELEASE-LOG.md](RELEASE-LOG.md)
4. [LAB-EXECUTABLE-BASELINE.md](LAB-EXECUTABLE-BASELINE.md)
5. [LAB-EXECUTABLE-BASELINE-CHECKLIST.md](LAB-EXECUTABLE-BASELINE-CHECKLIST.md)
6. [LAB-REMOTE-RUNBOOK.md](LAB-REMOTE-RUNBOOK.md)
7. [LAB-REMOTE-RUNBOOK-CHECKLIST.md](LAB-REMOTE-RUNBOOK-CHECKLIST.md)
8. [LAB-REMOTE-FIRST-DEPLOY.md](LAB-REMOTE-FIRST-DEPLOY.md)
9. [LAB-REMOTE-REDEPLOY-2026-05-04.md](LAB-REMOTE-REDEPLOY-2026-05-04.md)
10. [LAB-DOMAIN-HTTPS-2026-05-04.md](LAB-DOMAIN-HTTPS-2026-05-04.md)
11. [VPS-LAB-BOOTSTRAP.md](VPS-LAB-BOOTSTRAP.md)
12. [VPS-LAB-BOOTSTRAP-CHECKLIST.md](VPS-LAB-BOOTSTRAP-CHECKLIST.md)
13. [VPS-LAB-SSH-HARDENING.md](VPS-LAB-SSH-HARDENING.md)
14. [VPS-LAB-SSH-HARDENING-CHECKLIST.md](VPS-LAB-SSH-HARDENING-CHECKLIST.md)
15. [RELATORIO_DIAGNOSTICO_LABV2.md](RELATORIO_DIAGNOSTICO_LABV2.md)

Regras:

- Estes arquivos descrevem o estado atual e o fluxo oficial.
- `Docs/DEPLOYMENT.md`, `Docs/RUNBOOK.md` e `Docs/VPS.md` existem apenas como ponteiros de compatibilidade.
- Planos antigos em `Docs/Plans` sao historico de trabalho, nao referencia operacional principal.
- O plano mestre atual do LAB V2 deve ficar em `Docs/Plans/Holiwater-LAB-V2-Plano-Mestre.md` e o checklist em `Docs/Plans/Holiwater-LAB-V2-Plano-Mestre-checklist.md`.
- Segredos, tokens e chaves privadas nao devem entrar em `Docs/` nem em `Memory/`.
- Informacoes locais sensiveis devem ficar em `Ops/local-secrets.md`, que e ignorado pelo Git.
- O LAB executavel inicial vive em `docker-compose.lab.yml`, `Dockerfile.lab` e nos exemplos seguros de env.
