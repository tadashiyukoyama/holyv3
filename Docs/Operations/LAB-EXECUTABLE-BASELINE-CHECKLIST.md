# LAB Executable Baseline Checklist

## Preparacao

- [ ] Copiar `.env.lab.example` para `.env.lab`
- [ ] Confirmar que nenhum secret real entrou no repo
- [ ] Confirmar que `docker compose -f docker-compose.lab.yml --env-file .env.lab config` passa

## Subida

- [ ] Subir o LAB com `docker compose -f docker-compose.lab.yml --env-file .env.lab up --build -d`
- [ ] Confirmar que `app` e `db` aparecem como saudaveis
- [ ] Confirmar que o app responde em `http://localhost:3000/api/health`

## Validacao

- [ ] Confirmar `npm.cmd run check`
- [ ] Confirmar `npm.cmd test`
- [ ] Confirmar `npm.cmd run build`
- [ ] Confirmar que o log nao exibe secrets reais

## Operacao

- [ ] Usar `docker compose -f docker-compose.lab.yml ps` para status
- [ ] Usar `docker compose -f docker-compose.lab.yml logs -f app` para diagnostico
- [ ] Usar `docker compose -f docker-compose.lab.yml logs -f db` para diagnostico do banco

## Encerramento

- [ ] Parar a stack com `docker compose -f docker-compose.lab.yml down`
- [ ] Limpar volumes de teste apenas quando necessario com `docker compose -f docker-compose.lab.yml down -v`
- [ ] Registrar rollback conceitual antes de qualquer etapa futura de deploy real

## Fora de escopo nesta fase

- [ ] VPS Klaus
- [ ] SSH remoto
- [ ] TLS real
- [ ] Dominio real
- [ ] `site/` no compose LAB inicial
- [ ] MCP
- [ ] Worker separado
