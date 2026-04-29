# AGENTS.md - HoliWater LAB V2

## Repositorio correto

Trabalhe apenas no repositorio `holyoficialcelso-laboratoriov2`.

Nao usar nem alterar:

- `tadashiyukoyama/holyoficialcelso`
- qualquer repo ou VPS Klaus

## Regras obrigatorias

1. Nao reescrever o projeto inteiro.
2. Nao trocar stack sem prova tecnica.
3. Nao criar microservicos agora.
4. Nao usar MCP como cola interna entre modulos.
5. Nao fazer deploy sem autorizacao explicita.
6. Nao tocar em VPS Klaus.
7. Nao commitar secrets.
8. Nao commitar `.env` real.
9. Nao commitar banco real, logs, cache, `node_modules` ou sessoes de WhatsApp.
10. Nao remover testes para fazer passar.
11. Nao enfraquecer auth, RBAC, validacao ou seguranca.
12. Nao misturar multiplos objetivos grandes no mesmo PR.
13. Antes de executar qualquer tarefa, ler `Docs/WORKFLOW.md`, `Docs/Operations/README.md`, `Docs/Operations/CURRENT-STATE.md` e o plano aprovado mais recente.

## Arquitetura alvo

Seguir monolito modular com:

- frontend separado do backend
- backend por modulos de dominio
- banco versionado
- workers para tarefas pesadas
- adapters para integracoes externas
- IA governada por permissao e auditoria
- MCP apenas no futuro, se fizer sentido para suporte/IA

## Validacao minima

Quando existirem, rodar:

- `npm run check`
- `npm run test`
- `npm run build`

Se algum comando nao existir ou falhar, documentar claramente o motivo.

## Regras de seguranca

- Se encontrar segredo real, nao copiar o valor.
- Se um arquivo expuser token, chave, senha, session ou connection string, registrar apenas o tipo de risco e o caminho do arquivo.
- Se houver mudanca de seguranca, chamar isso explicitamente no resumo final.
- Se houver mudanca de banco, dizer se exige migration.
- Se houver mudanca de deploy, dizer claramente que nao foi executada sem autorizacao.

## Regras de entrega

Sempre informar:

- arquivos alterados
- comandos executados
- testes e validacoes
- riscos restantes
- proximos passos
- se houve alteracao de seguranca
- se houve alteracao de banco
- se exige migration
- se exige deploy

