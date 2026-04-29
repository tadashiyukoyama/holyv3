# LAB Executable Baseline Checklist

## Status desta validacao

Checklist atualizado com o resultado real da validacao em Docker no workflow `LAB runtime validation` da PR #12.

## Preparacao

- [x] Copiar `.env.lab.example` para `.env.lab`
- [x] Confirmar que nenhum secret real entrou no repo
- [x] Confirmar que `docker compose -f docker-compose.lab.yml --env-file .env.lab config` passa

## Subida

- [x] Subir o LAB com `docker compose -f docker-compose.lab.yml --env-file .env.lab up --build -d`
- [x] Confirmar que `app` e `db` aparecem como saudaveis
- [x] Confirmar que o app responde em `http://localhost:3000/api/health`

## Validacao

- [x] Confirmar `npm.cmd run check`
- [x] Confirmar `npm.cmd test`
- [x] Confirmar `npm.cmd run build`
- [x] Confirmar que o log nao exibe secrets reais

## Operacao

- [x] Usar `docker compose -f docker-compose.lab.yml ps` para status
- [x] Usar `docker compose -f docker-compose.lab.yml logs -f app` para diagnostico
- [x] Usar `docker compose -f docker-compose.lab.yml logs -f db` para diagnostico do banco

## Encerramento

- [x] Parar a stack com `docker compose -f docker-compose.lab.yml down`
- [x] Limpar volumes de teste apenas quando necessario com `docker compose -f docker-compose.lab.yml down -v`
- [x] Registrar rollback conceitual antes de qualquer etapa futura de deploy real

## Fora de escopo nesta fase

- VPS Klaus
- SSH remoto
- TLS real
- Dominio real
- `site/` no compose LAB inicial
- MCP
- Worker separado
