# Checklist - HoliWater LAB V2

Baseado em:

- [Holiwater-LAB-V2-Plano-Mestre.md](Holiwater-LAB-V2-Plano-Mestre.md)
- [RELATORIO_DIAGNOSTICO_LABV2.md](../Operations/RELATORIO_DIAGNOSTICO_LABV2.md)

## A. Confirmacoes de partida

- [x] Repo correto identificado
- [x] Nenhum deploy feito durante o diagnostico
- [x] Nenhum arquivo de aplicacao alterado durante o diagnostico
- [x] App principal e app `site/` identificados
- [x] Baseline de check/test/build validado no diagnostico

## B. Secrets e repositorio

- [ ] Nenhum `.env` real versionado
- [ ] `.env.example` limpo e sem segredo real
- [ ] Nenhum banco real versionado
- [ ] Nenhum log sensivel versionado
- [ ] Nenhuma sessao de WhatsApp versionada
- [ ] Nenhum cache real versionado
- [ ] `.gitignore` cobre todos os artefatos sensiveis

## C. Settings e configuracao

- [ ] `GET /api/settings` nao retorna secrets completos
- [ ] `POST /api/settings` preserva valor existente quando receber marcador seguro
- [ ] Frontend nao exibe secret completo
- [ ] Frontend nao salva secret sensivel em `localStorage`
- [ ] Producao nao sobe com fallback inseguro para secret obrigatorio
- [ ] Testes cobrem o contrato seguro de settings

## D. Auth e RBAC

- [ ] Sem token -> `401`
- [ ] Token invalido -> `401`
- [ ] Sem permissao -> `403`
- [ ] Permissao correta -> `200` ou `201`
- [ ] Rotas criticas protegidas por papel
- [ ] `settings` protegida por role adequada
- [ ] `messaging` protegida por role adequada
- [ ] `whatsapp` protegida por role adequada
- [ ] `support` protegida por role adequada
- [ ] `maintenance` protegida por role adequada
- [ ] Testes de autorizacao para rotas criticas

## E. Reservas, mesas e fila

- [ ] Reserva fora do horario e bloqueada
- [ ] Reserva no passado e bloqueada
- [ ] Inicio + duracao nao passa do fechamento
- [ ] Conflito de mesa bloqueado
- [ ] Overbooking bloqueado
- [ ] Alteracao de reserva revalida conflito
- [ ] Cancelamento gera historico
- [ ] Mesa livre, reservada, ocupada, liberada e bloqueada estao consistentes
- [ ] Fila -> reserva ocorre de forma transacional
- [ ] Mesa e fila nao ficam em estados inconsistentes
- [ ] Historico/audit minimo registrado

## F. Frontend operacional

- [ ] Login protege o painel
- [ ] Usuario sem permissao nao ve acao critica
- [ ] Settings nao mostra segredo
- [ ] WhatsApp QR so aparece para autorizado
- [ ] Loading/error tratados nas telas principais
- [ ] Nenhuma rota inexistente e chamada pelo front
- [ ] Nao ha HTML inseguro em fluxo controlado por usuario

## G. WhatsApp e mensagens

- [ ] QR nao e publico
- [ ] Start/stop exigem role
- [ ] Status exigem role adequada
- [ ] Sessao fica fora do repo
- [ ] QR e sessao nao aparecem em logs
- [ ] Falha do WhatsApp nao derruba a API
- [ ] Envio sensivel gera auditoria
- [ ] Testes de autorizacao de canal existem

## H. Instagram, webhooks e canais externos

- [ ] Webhook valida origem/assinatura quando aplicavel
- [ ] Token nao aparece no frontend
- [ ] Payload sensivel nao e logado sem mascaramento
- [ ] UI deixa claro quando canal esta em modo teste
- [ ] Falha externa nao derruba a API

## I. IA, suporte e governanca

- [ ] IA sugere e nao executa acoes criticas sozinha
- [ ] Alterar reserva exige aprovacao humana
- [ ] Cancelar reserva exige aprovacao humana
- [ ] Enviar WhatsApp exige aprovacao humana
- [ ] Alterar settings exige admin + confirmacao
- [ ] Alterar usuario/permissao exige admin + confirmacao
- [ ] Audit log registra acoes criticas
- [ ] Registry de ferramentas esta documentado

## J. Banco e migracoes

- [ ] Schema e migrations validados
- [ ] Nao ha risco de perda de dados em operacao comum
- [ ] Dev e prod tem comandos separados quando necessario
- [ ] Integridade entre clientes, reservas, mesas, fila e mensagens e coerente
- [ ] Seeds nao sobrescrevem dados de producao

## K. CI/CD e deploy LAB

- [ ] `npm run check` passa
- [ ] `npm run test` passa
- [ ] `npm run build` passa
- [ ] CI em GitHub Actions esta documentada
- [ ] Existe compose ou equivalente para LAB separado
- [ ] LAB nao compartilha dados reais com producao
- [ ] LAB tem healthcheck
- [ ] LAB tem rollback documentado
- [ ] LAB nao usa secrets de producao

## L. Governanca

- [ ] `README` aponta para documentacao correta
- [ ] `AGENTS.md` existe no root
- [ ] `Docs/Operations/RELATORIO_DIAGNOSTICO_LABV2.md` salvo
- [ ] `Docs/Plans/Holiwater-LAB-V2-Plano-Mestre.md` salvo
- [ ] `Docs/Plans/Holiwater-LAB-V2-Plano-Mestre-checklist.md` salvo
- [ ] `Docs/WORKFLOW.md` continua sendo respeitado
- [ ] Branch strategy documentada
- [ ] Checklist de PR documentado

## M. Criterio final de prontidao

- [ ] Repo correto confirmado
- [ ] Diagnostico salvo
- [ ] Plano salvo
- [ ] Checklist salvo
- [ ] Secretes protegidos
- [ ] Auth/RBAC fechado
- [ ] Core do produto validado
- [ ] CI verde
- [ ] LAB preparado
