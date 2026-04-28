# Transcripts anonimizados de regressao - Chats publicos

Data: 2026-04-23

Escopo: WhatsApp, site chat e Instagram. Telegram executivo permanece fora do nucleo publico, exceto notificacoes gerenciais.

## Caso 1 - Site chat: reserva abandonada nao prende cardapio

Canal: site chat

Historico anonimo:

1. Cliente: `quero reservar`
2. Assistente: solicita dados faltantes da reserva.
3. Cliente: `desisto`
4. Assistente: encerra a tentativa sem manter rascunho ativo.
5. Cliente: `quero o cardapio`
6. Resultado esperado: resposta factual de cardapio, sem perguntar quantidade de pessoas e sem retomar reserva antiga.

Cobertura: `server/messaging/service.test.ts`, `server/messaging/publicReplyRouting.test.ts`.

## Caso 2 - WhatsApp: botao Ver cardapio nao vira reserva

Canal: WhatsApp

Historico anonimo:

1. Cliente: `Encerrar`
2. Assistente: confirma encerramento.
3. Cliente clica: `Ver cardapio`
4. Resultado esperado: link oficial do cardapio da unidade correta, sem `Para quantas pessoas sera a reserva?`.

Cobertura: `server/messaging/meta.test.ts`, `server/messaging/publicReplyRouting.test.ts`, `server/messaging/publicResponseTools.test.ts`.

## Caso 3 - WhatsApp: token invalido nao some silenciosamente

Canal: WhatsApp

Historico anonimo:

1. Sistema envia resposta via Meta Cloud API.
2. Meta retorna `401 Invalid OAuth access token`.
3. Resultado esperado: mensagem outbound fica `failed`, salva `deliveryReason=transport_http_401` e salva erro legivel do provedor.

Cobertura: `server/messaging/outbound.test.ts`, `server/messaging/service.test.ts`.

## Caso 4 - Pergunta composta: produto + reserva

Canal: WhatsApp/site chat/Instagram

Historico anonimo:

1. Cliente: `voces fazem cerveja e quero reservar para hoje`
2. Resultado esperado: assistente responde sobre cervejas/producao e continua a reserva com proximo passo claro.

Cobertura: `server/messaging/service.test.ts`.

## Caso 5 - Trabalhe conosco

Canal: WhatsApp/site chat/Instagram

Historico anonimo:

1. Cliente: `voces estao contratando?`
2. Assistente: coleta nome, telefone, email, vaga pretendida e idade.
3. Resultado esperado: candidatura registrada e alerta Telegram do gerente com todos os dados.

Cobertura: `server/messaging/careerConversation.test.ts`.

## Caso 6 - Central operacional

Canal: painel interno

Historico anonimo:

1. Chega mensagem inbound nova.
2. Resultado esperado: conversa aparece como nova sem refresh manual, som toca se estiver ativo, e operador pode filtrar por novas/humano/erro/fila.

Cobertura: `server/messaging/messagingUiClientContract.test.ts`, `client/src/pages/WhatsApp.tsx`.
