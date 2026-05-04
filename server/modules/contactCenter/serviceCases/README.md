# Contact Center Service Cases

Este modulo e puro e read-only.

Ele existe para travar o read model derivado de Service Case / Protocol antes de qualquer endpoint, persistencia ou UI.

## O que este modulo faz

- define os tipos locais do read model derivado
- monta `protocol.code` de forma deterministica
- mapeia status, tipo, prioridade e timeline
- monta uma lista em memoria / fixtures
- permite lookup por `id` e por `protocol.code`

## O que este modulo nao faz

- nao consulta banco
- nao expõe endpoint
- nao altera runtime
- nao escreve no banco
- nao cria migration
- nao cria UI
- nao cria prompt de IA
- nao dispara Telegram operacional

## Regra de fonte de verdade

- `derived` e apenas projeção
- `canonical` fica para um gate posterior
- `waitlist` existe no contrato de tipo, mas nao entra na primeira projeção

## Proximo passo

O gate seguinte deve criar apenas o query adapter read-only, sem ligar endpoint ainda.
