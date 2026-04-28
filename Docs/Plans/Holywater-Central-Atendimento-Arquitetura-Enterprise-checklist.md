# Holywater Central de Atendimento - Arquitetura Enterprise - Checklist

## 1. Criar a camada explicita de conversa e normalizacao
- [x] Estruturar estado explicito de conversa
- [x] Normalizar data natural para valor canonico
- [x] Normalizar hora natural para valor canonico
- [x] Normalizar quantidade de pessoas antes de persistir
- [x] Cobrir troca de casa e correcao do usuario

## 2. Separar a composicao da resposta do roteamento
- [x] Criar composer dedicado da resposta publica
- [x] Impedir repeticao de saudacao em toda mensagem
- [x] Preservar continuidade turn-by-turn
- [x] Manter o texto humano e premium

## 3. Isolar a policy e os servicos de dominio
- [x] Separar policy de conversa do orquestrador
- [x] Isolar reserva em servico proprio de dominio
- [x] Isolar reclamacao, sugestao, financeiro, compras e comercial
- [x] Isolar handoff humano com contexto completo

## 4. Adicionar observabilidade, idempotencia e regressao
- [x] Registrar logs de decisao e contexto
- [x] Cobrir replays do transcript real da VPS
- [x] Evitar duplicacao de conversa, reserva e mensagem
- [x] Cobrir eventos repetidos e fora de ordem

## 5. Validar no app real ate fechar o padrao enterprise
- [x] Rodar `npm run check`
- [x] Rodar `npm test`
- [x] Rodar `npm run build`
- [x] Validar smoke dos fluxos prioritarios
- [x] Validar o comportamento vivo na VPS
- [x] Atualizar docs e memoria com o fechamento
