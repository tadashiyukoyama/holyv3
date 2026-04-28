# Holywater Consolidacao de Fluxos Duplicados

## Objetivo
- Consolidar fluxos duplicados ou sobrepostos no site e no router público sem perder funcionalidade.
- Manter compatibilidade com rotas e consumidores legados enquanto a fonte canônica é estabilizada.
- Eliminar divergência silenciosa entre UI inline, componente reutilizável e rotas públicas com sem?ntica sobreposta.

## Escopo
- Site público:
  - unificar a seção de reserva em uma única implementação canônica.
  - manter o formulário com os mesmos campos e validações já aceitos pelo app.
- Router público do site:
  - revisar `chat.sendMessage` vs `sitePublic.sendMessage`.
  - revisar `reservations.create` vs `sitePublic.createReservation`.
  - preservar compatibilidade enquanto houver consumidores internos ou legado.
- Validação:
  - garantir que nenhuma funcionalidade útil seja perdida durante a consolidação.
  - validar que reservas, chat e central continuam refletindo o mesmo estado.

## Etapas
### Etapa 0 - Baseline e registro
- Registrar o estado atual do app, docs e memória.
- Confirmar os pontos de duplicação e o caminho canônico pretendido.

### Etapa 1 - Unificação da reserva do site
- Fazer `Home.tsx` usar a `ReservationSection` compartilhada.
- Remover a versão inline duplicada da página.
- Manter o comportamento visual e de envio.

### Etapa 1 checkpoint
- `Home.tsx` agora renderiza a `ReservationSection` compartilhada como caminho ativo da reserva pública.
- A cópia inline antiga foi removida do arquivo, deixando a reserva pública com uma única implementação.
- `npm run check` e `npm run build` passaram após a troca da Home para o componente compartilhado.

### Etapa 2 - Consolidação do chat e rotas públicas
- Revisar a rota canônica de chat do site.
- Garantir que a sem?ntica de proxy/compatibilidade fique explícita.
- Reduzir divergência entre a rota usada pelo widget e a rota pública do site.

### Etapa 2 checkpoint
- `chat.sendMessage` e `sitePublic.sendMessage` agora compartilham o mesmo helper de encaminhamento para o backend Holywater.
- O widget do site continua apontando para o caminho canônico na prática.
- As rotas de reserva permanecem separadas por compatibilidade e ficam para avaliação em etapa própria antes de qualquer remoção.
- `npm run check` e `npm run build` passaram após a consolidação do helper público.

### Etapa 3 - Validação funcional
- Executar smoke no site e no app.
- Conferir persistência de conversa, cliente e reserva.
- Conferir que a central continua refletindo o fluxo do site.

### Etapa 4 - Fechamento
- Atualizar docs, memória e checklist.
- Registrar o que foi consolidado, o que ficou legado e o que foi mantido por compatibilidade.

## Critérios de aceitação
- A reserva do site tem uma única implementação de UI.
- O fluxo público continua funcionando sem regressão.
- Chat e reserva não perdem persistência nem a integração com a central.
- Qualquer rota mantida por compatibilidade fica documentada.
- O estado final é salvo em docs e memória.
