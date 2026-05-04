# Service Case Read-only Endpoint Contract Spec

Este documento trava o contrato oficial dos endpoints read-only de Service Case / Protocol antes de qualquer implementacao.

O objetivo do Gate 4C-3A e impedir improviso na rota, na autorizacao, nos filtros, no shape de resposta e nos erros.

## 1. Escopo do Gate 4C-3A

Este gate e estritamente:

- docs-only
- spec-lock
- sem implementacao
- sem endpoint real
- sem runtime wiring
- sem UI
- sem schema
- sem migration
- sem banco
- sem deploy
- sem VPS
- sem Klaus

## 2. Objetivo dos endpoints

Os endpoints futuros sao read-only e servem apenas para expor o `DerivedServiceCaseReadModel` ja travado nos Gates 4C-1 e 4C-2.

Eles nao:

- criam protocolo canonico
- escrevem no banco
- alteram conversas
- disparam mensagens
- acionam Telegram
- resolvem casos

## 3. Endpoints oficiais futuros

Somente estes endpoints sao permitidos neste plano:

- `GET /api/messaging/service-cases`
- `GET /api/messaging/service-cases/:id`
- `GET /api/messaging/service-cases/by-protocol/:protocolCode`

Proibidos neste estagio:

- `POST`
- `PUT`
- `PATCH`
- `DELETE`

## 4. Autorizacao

Os endpoints futuros exigem usuario autenticado com um destes papeis:

- `admin`
- `manager`
- `support`
- `attendant`

Proibido:

- acesso publico
- acesso anonimo
- endpoint customer-facing
- webhook externo

## 5. GET /api/messaging/service-cases

### Query params permitidos

- `limit`
- `status`
- `sourceChannel`
- `houseKey`
- `sourceKind`

### Regras

- `limit` default: `30`
- `limit` max: `100`
- sort fixo: `updatedAt desc`
- sem busca por nome
- sem busca por telefone
- sem fuzzy search
- sem texto livre
- sem filtros nao especificados

### Resposta 200

```ts
{
  data: DerivedServiceCaseReadModel[],
  pagination: {
    limit: 30,
    returned: 0,
    sort: "updatedAt_desc",
  },
  meta: {
    persistence: "derived",
    canonical: false,
    readModelVersion: "4C-1",
  },
}
```

## 6. GET /api/messaging/service-cases/:id

### Regras

- lookup por id derivado
- nao aceitar telefone
- nao aceitar nome
- nao fazer fallback fuzzy

### Resposta 200

```ts
{
  data: DerivedServiceCaseReadModel,
  meta: {
    persistence: "derived",
    canonical: false,
    readModelVersion: "4C-1",
  },
}
```

### Resposta 404

```json
{
  "error": {
    "code": "SERVICE_CASE_NOT_FOUND",
    "message": "Service case not found"
  }
}
```

## 7. GET /api/messaging/service-cases/by-protocol/:protocolCode

### Regras

- lookup exato por `protocol.code`
- nao fazer busca parcial
- nao fazer fuzzy search
- nao buscar por telefone ou nome
- `protocolCode` deve respeitar os prefixos oficiais

### Resposta 200

```ts
{
  data: DerivedServiceCaseReadModel,
  meta: {
    persistence: "derived",
    canonical: false,
    readModelVersion: "4C-1",
  },
}
```

### Resposta 404

```json
{
  "error": {
    "code": "SERVICE_CASE_NOT_FOUND",
    "message": "Service case not found"
  }
}
```

## 8. Erros oficiais

### 401 UNAUTHORIZED

```json
{
  "error": {
    "code": "UNAUTHORIZED",
    "message": "Authentication required"
  }
}
```

### 403 FORBIDDEN

```json
{
  "error": {
    "code": "FORBIDDEN",
    "message": "Insufficient permission"
  }
}
```

### 404 SERVICE_CASE_NOT_FOUND

```json
{
  "error": {
    "code": "SERVICE_CASE_NOT_FOUND",
    "message": "Service case not found"
  }
}
```

### 422 INVALID_SERVICE_CASE_FILTER

```json
{
  "error": {
    "code": "INVALID_SERVICE_CASE_FILTER",
    "message": "Invalid service case filter"
  }
}
```

### 500 SERVICE_CASE_READ_MODEL_ERROR

```json
{
  "error": {
    "code": "SERVICE_CASE_READ_MODEL_ERROR",
    "message": "Unable to load service cases"
  }
}
```

## 9. Seguranca

Os endpoints futuros nunca devem:

- expor stack trace
- expor SQL
- expor token
- expor provider error bruto
- expor segredo
- aceitar query livre
- permitir escrita
- disparar outbound
- acionar Telegram

## 10. Dados sensiveis

Os endpoints futuros nao devem retornar:

- secrets
- tokens
- raw payload sensivel
- hashes
- credenciais
- telefone como chave de lookup
- email como chave de lookup

## 11. Fonte dos dados

Os endpoints futuros devem usar somente:

- `server/modules/contactCenter/serviceCases/queryAdapter.ts`
- `server/modules/contactCenter/serviceCases/readModel.ts`

Nao podem consultar banco diretamente dentro da rota sem adapter.
Nao podem duplicar regra de mapeamento dentro da rota.

## 12. Testes obrigatorios do futuro Gate 4C-3B

Os testes futuros devem cobrir:

- auth obrigatoria
- role `admin` permitido
- role `manager` permitido
- role `support` permitido
- role `attendant` permitido
- role invalido bloqueado
- GET list retorna 200 com `data` / `meta` / `pagination`
- GET list aplica `limit` default 30
- GET list aplica max 100
- GET list filtra `status`
- GET list filtra `sourceChannel`
- GET list filtra `houseKey`
- GET list filtra `sourceKind`
- GET by id retorna 200
- GET by id retorna 404
- GET by protocol retorna 200
- GET by protocol retorna 404
- filtro invalido retorna 422
- endpoint nao escreve
- endpoint nao chama dispatch / outbox
- endpoint nao aciona Telegram
- endpoint nao importa runtime de messaging
- endpoint nao expoe stack trace

## 13. Anti-improviso

Codex nao pode decidir:

- rota nova
- metodo novo
- query param novo
- erro novo
- role nova
- response shape novo
- lookup por telefone
- lookup por nome
- busca fuzzy
- endpoint publico
- escrita
- runtime action

Se faltar decisao, reportar:

`SPEC_GAP: decisao ausente`

## 14. Criterios de aceite do Gate 4C-3A

- documento criado no caminho correto
- escopo docs-only respeitado
- nenhuma implementacao
- nenhum endpoint real
- nenhum arquivo `server/**`
- nenhum arquivo `client/**`
- nenhum arquivo `shared/**`
- nenhum schema / migration / banco
- nenhum runtime
- nenhuma UI
- nenhum deploy
- nenhum VPS
- nenhum Klaus
- `README.md` e `CONTACT-CENTER-IMPLEMENTATION-GATES.md` atualizados se necessario
- `git diff --check` passou
- `git diff --cached --check` passou
