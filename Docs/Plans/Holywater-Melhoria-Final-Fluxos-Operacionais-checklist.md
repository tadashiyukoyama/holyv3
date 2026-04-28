# Holywater Melhoria Final Fluxos Operacionais - Checklist

## 0. Baseline
- [ ] Mapear os status atuais da reserva e onde cada um aparece
- [ ] Mapear os controles existentes na tela de reservas
- [ ] Confirmar se falta uma acao explicita de chegada/check-in
- [ ] Decidir o nome operacional do novo estado ou botao

## 1. Operational action design
- [ ] Criar a acao explicita para chegada do cliente no balcao
- [ ] Posicionar a acao perto de editar/cancelar/apagar
- [ ] Manter a acao simples para uso rapido do atendente
- [ ] Evitar rotas ou fluxos duplicados para a mesma finalidade

## 2. Status and flow rules
- [ ] Definir a transicao de estado da chegada
- [ ] Preservar cancelled e completed como estao
- [ ] Validar o impacto na ocupacao da mesa
- [ ] Validar o impacto na lista diaria de reservas

## 3. Validation and closure
- [ ] Testar o botao no fluxo real
- [ ] Testar persistencia apos refresh
- [ ] Testar consistencia visual na lista e no detalhe
- [ ] Atualizar docs, memory e relatorio oficial
