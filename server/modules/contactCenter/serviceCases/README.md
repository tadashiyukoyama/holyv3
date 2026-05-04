# Contact Center Service Cases

Este modulo e puro e read-only.

Ele existe para travar o read model derivado de Service Case / Protocol antes de qualquer endpoint, persistencia ou UI.

## O que este modulo faz

- define os tipos locais do read model derivado
- monta `protocol.code` de forma deterministica
- mapeia status, tipo, prioridade e timeline
- monta uma lista em memoria / fixtures
- permite lookup por `id` e por `protocol.code`
- expõe um query adapter read-only que prepara inputs derivados de rows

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

- `derived` e apenas projecao
- `canonical` fica para um gate posterior
- `waitlist` existe no contrato de tipo, mas nao entra na primeira projecao

## Query adapter

O query adapter fica backend-only e read-only.

- ele le conversation, contact, message, reservation e alert rows
- ele prepara inputs para o read model puro
- ele mantem `protocol.code`, filtros e lookup deterministas
- ele nao faz wiring de runtime
- ele nao cria endpoint

## Endpoint service read-only

O modulo agora tambem inclui o adapter de endpoint read-only.

- ele usa somente SELECT/read
- ele chama o query adapter puro
- ele nao duplica mapping
- ele nao escreve no banco
- ele nao expõe UI
- ele nao aciona runtime

## Proximo passo

O Gate 4C-4 deve validar o smoke/regression dos endpoints GET read-only, sem criar POST/PUT/PATCH/DELETE, sem runtime write e sem alterar comportamento funcional.
