# Holywater Consolidacao de Fluxos Duplicados - Checklist

## Etapa 0 - Baseline
- [ ] Registrar estado atual no plano.
- [ ] Identificar os pontos de duplicacao/UI e rotas publicas sobrepostas.
- [ ] Confirmar caminho canonico da reserva do site.

## Etapa 1 - Reserva do site
- [x] Fazer `Home.tsx` usar a `ReservationSection` compartilhada.
- [x] Remover a secao inline duplicada.
- [ ] Manter campos, validacao e envio intactos.
- [ ] Validar que o formulario continua abrindo e enviando reserva.

## Etapa 2 - Chat e rotas publicas
- [x] Revisar a rota canonica do chat do site.
- [x] Garantir que o widget continue apontando para o fluxo certo.
- [x] Documentar rotas mantidas por compatibilidade.

## Etapa 3 - Validacao
- [ ] Testar chat do site.
- [ ] Testar reserva do site.
- [ ] Confirmar persistencia na central e no banco.
- [ ] Conferir que nao houve regressao de cliente/telefone/reserva.

## Etapa 4 - Fechamento
- [ ] Atualizar `Docs/Plans/README.md`.
- [ ] Atualizar `Memory/memory.md`.
- [ ] Atualizar `Memory/memory.json`.
- [ ] Registrar qualquer rota mantida como legado.
