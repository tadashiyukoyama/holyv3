# Instagram Multi-Instance Checklist

Ultima revisao operacional: `2026-04-25`

## Objetivo

Levar Instagram a duas instancias sem quebrar SCS:

- `instagram_scs`
- `instagram_jundiai`

## Concluido

- [x] Inventario dos pontos que ainda prendiam Instagram ao modelo unico.
- [x] Plano operacional formalizado em [INSTAGRAM-MULTI-INSTANCE-PLAN.md](C:\HolywaterJundiai\Source\holywater-reservas\Docs\Operations\INSTAGRAM-MULTI-INSTANCE-PLAN.md).
- [x] Estado operacional atualizado em [CURRENT-STATE.md](C:\HolywaterJundiai\Source\holywater-reservas\Docs\Operations\CURRENT-STATE.md).
- [x] Scaffold de instancia criado em [server/messaging/instagramInstances.ts](C:\HolywaterJundiai\Source\holywater-reservas\server\messaging\instagramInstances.ts).
- [x] Testes do resolvedor de instancia criados em [server/messaging/instagramInstances.test.ts](C:\HolywaterJundiai\Source\holywater-reservas\server\messaging\instagramInstances.test.ts).
- [x] Sync de canais preserva a configuracao existente de Instagram quando ela ja esta no formato multi-instancia.
- [x] `GET /api/messaging/status` expõe `instagramInstances` normalizado.
- [x] Webhook de Instagram preserva `entryId`, `senderId`, `recipientId`, `senderUsername` e resolve instancia por metadata.
- [x] `PATCH /api/messaging/channels/instagram` salva a estrutura nova em `messaging_channels.config`.
- [x] A tela de configuracao ja mostra o bloco de auditoria multi-instancia.
- [x] A UI agora sempre materializa SCS e Jundiai no editor, mesmo quando o status so traz uma instancia.
- [x] O bloco legado editavel de Instagram foi removido da interface visivel.
- [x] Outbound resolve a instancia ativa de Instagram a partir da conversa.
- [x] `buildInstagramExternalId()` e `extractInstagramSenderId()` ja diferenciam SCS legado e instancias nomeadas.
- [x] Suite de validacao local passou para os blocos afetados.

## Em andamento

- [ ] Garantir que a leitura de inbound e outbound continue 100% igual para SCS em producao real.
- [ ] Confirmar que o modelo multi-instancia nao reintroduz regressao nos testes de retry e delivery.
- [ ] Adicionar Jundiai como segunda instancia real em `messaging_channels.config`.
- [ ] Validar inbound/outbound reais para SCS e Jundiai em producao.

## Pendente

- [ ] Fechar cutover controlado com rollback simples.
- [ ] Atualizar a documentacao final de operacao depois da validacao real.
- [ ] Remover dependencia visual do bloco legado quando o novo modelo estiver aprovado.
