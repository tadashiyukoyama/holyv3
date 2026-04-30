# Reservations Feature

Frontend modular da tela de reservas.

Nesta fase a pagina `client/src/pages/Reservas.tsx` virou uma fachada fina e a composicao real passou para `ReservationsPage.tsx` e seus subcomponentes.

Arquivos principais:

- `ReservationsPage.tsx` - orquestra dados, estado e a composicao da tela
- `ReservationForm.tsx` - dialog de criar e editar reserva
- `ReservationList.tsx` - detalhe da reserva selecionada e lista da agenda
- `ReservationMetrics.tsx` - cards de indicadores da agenda
- `ReservationStatusBadge.tsx` - badge visual do status da reserva
- `types.ts` - tipos locais da tela

O comportamento visivel, as chamadas API e os payloads continuam os mesmos; a extracao foi apenas estrutural.
Phase 6.5 fecha a pagina fina com o shell de reservas, a lista, o formulario e os indicadores concentrados aqui.
