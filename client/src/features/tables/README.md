# Tables Feature

Frontend modular da tela de mesas.

Nesta fase a pagina `client/src/pages/Mesas.tsx` virou uma fachada fina e a composicao visual real passou para `TablesPage.tsx` e seus subcomponentes.

Arquivos principais:

- `TablesPage.tsx` - orquestra dados, estado e a composicao da tela
- `RoomSelector.tsx` - selecao de salao, data, hora e acoes principais
- `TableMap.tsx` - mapa do salao e renderizacao das mesas
- `TableCard.tsx` - card individual de mesa no mapa
- `TableDetailsPanel.tsx` - painel lateral da mesa selecionada
- `DailyReservationsPanel.tsx` - reservas do dia
- `AssignableItemsPanel.tsx` - itens arrastaveis para alocacao
- `PendingMergeNotice.tsx` - confirmacao de uniao de mesas
- `tableTimers.ts` e `tableDragDrop.ts` - helpers puros

O comportamento visivel e os payloads continuam os mesmos; a extração foi apenas estrutural.
Phase 5.5 fechou a pagina fina com itens para alocar, reservas do dia e a composicao final concentrados aqui.
