# Holywater Central de Atendimento Profissional - Checklist

## 1. Contrato da IA
- [x] Criar analise estruturada com intencao, casa e confianca
- [x] Separar a resposta da IA da execucao real
- [x] Manter o fallback deterministico seguro

## 2. Casa e reserva
- [x] Remover vies automatico para Jundiai
- [x] Bloquear casa como nome na reserva
- [x] Bloquear hora e data no passo errado
- [x] Validar `sao caetano`, `jundiai`, `12`, `12h`, `12:00` e `amanha`

## 3. Ferramentas por casa
- [x] Separar eventos por unidade
- [x] Manter menu e eventos por casa no contexto do atendimento
- [x] Preservar as rotas existentes

## 4. Handoff humano e canais
- [x] Melhorar mensagem de handoff humano
- [x] Levar contexto da casa para o humano
- [x] Ajustar tom por canal

## 5. Validacao final
- [x] Rodar `npm.cmd run check`
- [x] Rodar `npm.cmd test`
- [x] Confirmar suite verde antes do deploy
