# Fluxo de Trabalho

Este projeto usa um fluxo plano primeiro, com aprovacao antes da execucao.

## Regras fixas
- Sempre estudar o app real antes de planejar.
- Nao usar chute quando existir fonte de verdade.
- Todo plano precisa ser completo, com etapas, validacao, documentos e memoria.
- O plano e salvo antes da execucao e apresentado ao usuario para aprovacao.
- Todo plano aprovado e salvo em `Docs/Plans/<nome>.md`.
- Depois da aprovacao, executar uma etapa por vez.
- Em cada etapa: implementar, testar, validar e atualizar docs e memoria.
- Se o usuario interromper ou pedir ajuste, salvar o estado atual antes de mudar o rumo.
- Nao encerrar no meio de um plano sem registrar o que foi feito.
- O proprio plano precisa conter este fluxo.
- Quando houver referencia visual aprovada, salvar os links em `Docs/References` e registrar a decisao na memoria antes de implementar.

## Como montar um plano
1. Ler o estado real do app.
2. Listar o objetivo.
3. Definir etapas pequenas e sequenciais.
4. Para cada etapa, definir:
   - o que vai mudar
   - como testar
   - como validar
   - o que atualizar em docs e memoria
5. Salvar o plano.
6. Apresentar o plano para aprovacao.
7. Aguardar o OK do usuario.
8. Executar uma etapa por vez ate o fim.

## Como executar
- Fazer uma etapa.
- Rodar teste da etapa.
- Validar o resultado.
- Atualizar docs.
- Atualizar memoria.
- Seguir para a proxima etapa.

## Quando houver interrupcao
- Salvar o estado atual em Memory, Logs ou Jobs antes de responder a nova demanda.
- Continuar do ponto exato onde parou.
- Nao perder o fio da meada.

## Fontes de verdade
- `Docs/Operations/CURRENT-STATE.md`
- `Docs/Operations/DEPLOY-RUNBOOK.md`
- `Docs/Operations/RELEASE-LOG.md`
- `Ops/local-secrets.md` (local, ignorado pelo Git)
- `Memory/memory.json`
- `Memory/memory.md`
- `Docs/Plans`
- `Docs/References`
- o codigo real no repositorio

## Deploy automatizado
- O workflow de apoio para a VPS fica em `.github/workflows/deploy_vps.yml`.
- O fluxo operacional canonico continua documentado em `Docs/Operations/DEPLOY-RUNBOOK.md`.
- O script oficial local do Windows e `scripts/deploy-vps.ps1`.
- O script oficial remoto e `scripts/deploy-vps.sh`.

## Padrao do plano
Todo plano aprovado deve repetir este bloco:
- fluxo de trabalho
- objetivo
- etapas
- validacao
- docs e memoria
- criterio de conclusao
