# WhatsApp Feature

Esta feature concentra a shell de WhatsApp no frontend.

## Responsabilidade
- Compor a tela principal de WhatsApp.
- Exibir conversas, resposta ao cliente, diagnóstico de canais e blocos de apoio do gerente.
- Manter `client/src/pages/WhatsApp.tsx` como wrapper fino.

## Seções
- Hero e métricas operacionais.
- Lista de conversas e filtros.
- Resumo do restaurante.
- Painel de conversa selecionada e timeline.
- Caixa de resposta ao cliente.
- Canais integrados e diagnóstico.
- Gerente / Telegram com alertas, tarefas, documentos e contatos de apoio.

## Fronteiras
- O backend de status, send-test, diagnostics, webhook e delivery continua na Fase 9.1.
- A UI não deve expor token, secret, QR, sessão ou config sensível.
- Esta fase é decomposição visual e organizacional sem mudança funcional.
