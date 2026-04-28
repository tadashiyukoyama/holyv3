# Instagram Multi-Instance Plan

Ultima revisao operacional: `2026-04-25`

Checklist operacional da migracao: [INSTAGRAM-MULTI-INSTANCE-CHECKLIST.md](C:\HolywaterJundiai\Source\holywater-reservas\Docs\Operations\INSTAGRAM-MULTI-INSTANCE-CHECKLIST.md)

## Objetivo

Migrar o app para suportar duas instancias de Instagram sem quebrar o canal que ja esta em producao:

- `instagram_scs`
- `instagram_jundiai`

O canal atual de SCS deve continuar funcionando durante toda a transicao.

## Estado atual

- O app ainda trata Instagram como uma instancia unica.
- A configuracao atual usa um bloco global `instagram_*`.
- O webhook de Instagram ja recebe eventos reais.
- O fluxo de reservas e atendimento ja esta em producao.

## Fase 1 - inventario concluido

O inventario confirmou os pontos que ainda prendem Instagram a um modelo unico:

- [client/src/pages/Configuracoes.tsx](C:\HolywaterJundiai\Source\holywater-reservas\client\src\pages\Configuracoes.tsx)
  - existe um unico bloco de configuracao para Instagram com `instagram_enabled`, `instagram_username`, `instagram_access_token`, `instagram_business_account_id`, `instagram_webhook_url`, `instagram_webhook_secret` e `instagram_app_secret`.
- [server/messaging/service.ts](C:\HolywaterJundiai\Source\holywater-reservas\server\messaging\service.ts)
  - o runtime ainda le um unico conjunto `instagram_*` para montar a configuracao ativa do canal.
- [server/routes/messaging-webhooks.ts](C:\HolywaterJundiai\Source\holywater-reservas\server\routes\messaging-webhooks.ts)
  - o webhook de Instagram e unico e normaliza/enriquece mensagens antes de enfileirar.
- [server/messaging/outbound.ts](C:\HolywaterJundiai\Source\holywater-reservas\server\messaging\outbound.ts)
  - a saida usa um unico `businessAccountId` e um unico `accessToken` por configuracao ativa.
- [server/routes/public.ts](C:\HolywaterJundiai\Source\holywater-reservas\server\routes\public.ts)
  - o Instagram publico social do site usa `instagram_username`, mas nao resolve a camada de mensagens.
- [server/db/schema.ts](C:\HolywaterJundiai\Source\holywater-reservas\server\db\schema.ts)
  - existe a tabela `messaging_channels` com `config` JSON, que e a base operacional mais adequada para sair do modelo global.

Conclusao do inventario:

- o app ainda esta em modo single-instance para Instagram.
- o melhor caminho para 2 contas e evoluir a partir de `messaging_channels.config`.
- ainda nao foi feita nenhuma mudanca de runtime para a migracao.

## Fase 2 - desenho do modelo

O codigo atual ja mostra um bridge operacional entre `settings` e `messaging_channels`:

- `syncMessagingChannelsFromSettings()` popula `messaging_channels` a partir de `settings`.
- o painel de suporte ja consegue detectar drift entre os dois.
- o estado de canais em producao ainda parte da configuracao global, nao de instancias independentes.
- a UI ja consome `GET /api/messaging/channels` via `useMessagingChannels()`.
- o realtime ja invalida a query `messaging_channels`, entao uma nova tela por instancia pode refletir mudancas sem criar outra infraestrutura de refresh.

Implicacao para a migracao:

- a base de dados ja tem a tabela certa para evoluir.
- o primeiro passo da modelagem nao e criar outra tabela, e sim definir como cada instancia de Instagram vai morar em `messaging_channels.config`.
- a compatibilidade temporaria com SCS deve continuar lendo os valores globais enquanto a nova estrutura nao estiver pronta.
- a UI nova precisa escrever por instancia sem sobrescrever a conta atual.

Decisoes ainda em aberto nesta fase:

- uma ou duas contas Meta por unidade.
- uma ou duas assinaturas de webhook.
- qual campo sera o identificador canonico da instancia:
  - `instanceKey`
  - `houseKey`
  - `channelCode`
  - ou uma combinacao dos tres.
- se o outbound vai resolver a instancia pela conversa ou por uma identidade persistida no contato.

### Recomendacao tecnica atual

Para o app atual, a abordagem mais segura e manter um unico canal logico `instagram` e carregar as duas contas como instancias dentro da configuracao operacional do canal.

Modelo sugerido:

- canal logico: `instagram`
- configuracao: `messaging_channels.config`
- instancias:
  - `instagram_scs`
  - `instagram_jundiai`
- cada instancia com:
  - `instanceKey`
  - `houseKey`
  - `username`
  - `businessAccountId`
  - `accessToken`
  - `appSecret`
  - `webhookUrl`
  - `enabled`

Motivo:

- evita mudar o contrato publico inteiro de `channelCode`
- evita quebrar os fluxos que hoje so entendem `instagram`
- permite que inbound e outbound escolham a conta certa por identidade e unidade
- deixa a UI naturalmente em dois cartoes sem sobrescrever a conta de SCS

### Target schema sketch

The target config shape for the Instagram channel should stay inside `messaging_channels.config` and evolve like this:

```json
{
  "instances": [
    {
      "instanceKey": "instagram_scs",
      "houseKey": "scs",
      "username": "cervejariaholywater",
      "businessAccountId": "17841449236124079",
      "accessToken": "meta-token-for-scs",
      "appSecret": "meta-app-secret",
      "webhookUrl": "https://app.meugerenciador.pro/webhooks/messaging/instagram",
      "enabled": true
    },
    {
      "instanceKey": "instagram_jundiai",
      "houseKey": "jundiai",
      "username": "cervejariaholywater_jundiai",
      "businessAccountId": "another-account-id",
      "accessToken": "meta-token-for-jundiai",
      "appSecret": "meta-app-secret",
      "webhookUrl": "https://app.meugerenciador.pro/webhooks/messaging/instagram",
      "enabled": false
    }
  ],
  "defaultInstanceKey": "instagram_scs"
}
```

Compatibility rules:

- while only SCS is active, the legacy `settings.instagram_*` values must remain readable.
- the SCS instance should mirror the legacy values until the cutover is complete.
- the new UI should persist instance data without overwriting the legacy SCS channel unexpectedly.
- outbound today resolves `messaging_channels` by `conversation.channelCode`, so the instance selector must live in config or conversation metadata, not only in the public channel code.
- inbound already preserves `entryId`, `senderId`, `recipientId` and `senderUsername` in metadata, so instance routing can be deterministic instead of text-based.

Implementation scaffold already created:

- [server/messaging/instagramInstances.ts](C:\HolywaterJundiai\Source\holywater-reservas\server\messaging\instagramInstances.ts)
- [server/messaging/instagramInstances.test.ts](C:\HolywaterJundiai\Source\holywater-reservas\server\messaging\instagramInstances.test.ts)

Compatibilidade ja conectada ao runtime:

- `syncMessagingChannelsFromSettings()` agora preserva a configuracao existente de Instagram quando ela ja estiver no formato multi-instancia.
- quando o Instagram ainda esta no modo legado, o sync escreve um payload compativel com a nova estrutura, mantendo os campos top-level para nao quebrar o runtime atual.
- a leitura antiga de SCS continua ativa, mas a base operacional ja pode carregar `instances` sem ser sobrescrita por um sync de rotina.
- o endpoint de status operacional agora expõe a colecao normalizada de Instagram para a proxima fase de UI e diagnostico.
- a regra deterministica de escolha de instância ja existe em helper puro por `instanceKey`, `houseKey`, `recipientId`, `entryId` e `senderUsername`.
- a tela de configuracao ja mostra essa colecao normalizada em modo de auditoria, sem trocar o fluxo visivel atual.
- o bloco legado editavel de Instagram foi removido da interface visivel; a edicao oficial agora fica no editor multi-instancia.
- o writer controlado `PATCH /api/messaging/channels/instagram` ja pode persistir a estrutura nova em `messaging_channels.config` quando a UI estiver pronta.
- o cliente HTTP do app ja aceita `PATCH`, entao a UI nova consegue salvar sem contornar o contrato.
- o cutover final de duas contas ainda nao foi executado em producao; SCS continua como referencia ativa e Jundiai ainda precisa ser ativado de forma controlada.

## Regra principal

Nao alterar o runtime de producao ate que:

1. a estrutura de dados esteja definida
2. a UI esteja pronta
3. os testes cubram os dois perfis
4. o smoke real confirme que SCS continua igual

## Fonte de verdade desejada

Usar configuracao por instancia, de forma que cada Instagram tenha:

- `houseKey`
- `username`
- `businessAccountId`
- `accessToken`
- `enabled`
- `appSecret`
- `webhookUrl`
- identificador da instancia

Preferencia operacional:

- continuar usando o webhook unico da Meta quando possivel
- resolver a instancia correta por `businessAccountId` / `recipientId` / identidade associada
- gravar a `houseKey` da conversa para nao misturar SCS e Jundiai

## Ordem segura de implementacao

### Fase 1

- Inventariar todos os pontos que leem ou escrevem `instagram_*`.
- Mapear como o webhook identifica a conta e como a conversa guarda unidade.
- Confirmar quais fluxos dependem da configuracao global atual.

### Fase 2

- Definir o modelo de dados multi-instancia.
- Reutilizar a estrutura de `messaging_channels.config` como base operacional.
- Decidir se SCS e Jundiai vao compartilhar o mesmo Meta App ou se precisarao de app distinto.

### Fase 3

- Criar compatibilidade para SCS sem mudar o comportamento visivel.
- Adicionar Jundiai como segunda instancia.
- Garantir que outbound use a unidade da conversa e nao uma configuracao global.

### Fase 4

- Atualizar a UI para dois cartões separados.
- Mostrar status, token, webhook e teste por unidade.
- Evitar qualquer tela unica que permita sobrescrever SCS por acidente.

### Fase 5

- Validar inbound real.
- Validar outbound real.
- Validar reservas, menu e atendimento sem regressao.

### Fase 6

- Fazer cutover controlado.
- Manter rollback simples caso alguma parte nao corresponda ao esperado.

## Checklist

- [x] Inventario dos pontos que usam Instagram no codigo
- [ ] Confirmar a fonte de verdade da configuracao
- [ ] Definir o modelo multi-instancia
- [ ] Criar compatibilidade de SCS
- [ ] Adicionar Jundiai sem sobrescrever SCS
- [ ] Atualizar a UI de configuracao
- [ ] Cobrir com testes de unidade
- [ ] Cobrir com testes de integracao
- [ ] Validar inbound real em producao
- [ ] Validar outbound real em producao
- [ ] Documentar o estado final

## Riscos conhecidos

- Trocar a configuracao global antes de criar o modelo multi-instancia pode derrubar o Instagram que ja funciona.
- Misturar `businessAccountId`, `username`, `app id` e `account id` continua sendo o principal risco operacional.
- Fazer a migracao sem smoke real pode esconder quebra de inbound ou outbound.

## Observacao

Essa fase e deliberadamente conservadora. O objetivo e qualidade e estabilidade, nao velocidade.
