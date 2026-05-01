# WhatsApp Feature

Esta feature concentra a shell de WhatsApp no frontend e a divide em blocos visuais menores.

## Responsabilidade
- Compor a tela principal de WhatsApp.
- Exibir conversas, resposta ao cliente, diagnóstico de canais e blocos de apoio do gerente.
- Manter `client/src/pages/WhatsApp.tsx` como wrapper fino.
- Manter `WhatsAppPage.tsx` como composição clara da feature.

## Componentes principais
- `WhatsAppLayout.tsx`: organiza a tela inteira e posiciona as colunas/cards.
- `WhatsAppHeroSection.tsx`: cabeçalho, status, ações de recarga, som e teste.
- `WhatsAppConversationsPanel.tsx`: lista e filtros de conversas.
- `WhatsAppConversationPanel.tsx`: timeline da conversa selecionada e ações de resposta.
- `WhatsAppReplyCard.tsx`: caixa de resposta manual.
- `WhatsAppRestaurantCard.tsx`: contexto operacional do restaurante.
- `WhatsAppChannelsPanel.tsx`: canais públicos e diagnóstico visível.
- `WhatsAppManagerPanel.tsx`: alertas, tarefas, documentos e contatos do gerente.

## Blocos menores extraidos
- `WhatsAppMetricTile.tsx`
- `WhatsAppConversationItem.tsx`
- `WhatsAppOperationalPill.tsx`
- `WhatsAppManagerItem.tsx`
- `WhatsAppMessageBubble.tsx`

## Fronteiras
- O backend de status, send-test, diagnostics, webhook e delivery continua na Fase 9.1.
- A UI nao deve expor token, secret, QR, sessao ou config sensivel.
- Esta fase e decomposicao visual e organizacional sem mudanca funcional.
- A Fase 9.4 fechou a paridade final: wrapper, shell, cards e fronteira backend permanecem explicitamente separados.
