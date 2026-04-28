# Holywater Atendimento dos Chats - IA Primeiro Premium - Checklist

## 1. Auditar e isolar fallbacks deterministas
- [x] Mapear todo ponto onde `assistantBrain.ts` gera resposta deterministica
- [x] Mapear todo ponto onde `service.ts` responde com fallback de texto pronto
- [x] Mapear todo ponto onde `telegramAssistant.ts` reabre confirmacao ou clarificacao
- [x] Classificar cada fallback em seguranca minima, utilidade minima ou retirada da rota principal
- [x] Registrar o inventario de fallbacks em doc de auditoria

## 2. Contrato unico da IA
- [x] Criar base compartilhada de contexto do chat
- [x] Definir estrutura de saida padrao do planner
- [x] Garantir que a saida carregue intencao, acao, confianca e campos faltando
- [x] Garantir que a saida carregue resumo do que executar e do que foi feito
- [x] Garantir que o mesmo contrato sirva para site, WhatsApp, Instagram e Telegram

## 3. Reposicionar o pipeline dos chats publicos
- [x] Fazer a IA decidir antes do fallback textual
- [x] Fazer o executor consultar dados reais antes da resposta final
- [x] Fazer o composer gerar a resposta premium baseada no resultado real
- [x] Reduzir `buildKeywordReply` para contingencia tecnica minima
- [x] Garantir links oficiais corretos em todas as respostas

## 4. Reforcar o Telegram executivo
- [x] Garantir que confirmacoes sensiveis sejam entendidas pelo estado pendente atual
- [x] Garantir que `sim` e `nao` nao reiniciem o fluxo
- [x] Garantir que publicacao, edicao e evento retornem resposta humana e objetiva
- [x] Garantir que foto/anexo pendente reapareca no contexto correto
- [x] Garantir desbloqueio automatico de `needs_human` apos 10 minutos sem resposta

## 5. Contexto e memoria
- [x] Injetar `currentDateTime` em todos os canais
- [x] Manter contexto curto suficiente para continuidade
- [x] Manter memoria longa para pendencias reais
- [x] Validar interpretacao de hoje, amanha, depois de amanha e datas sem ano

## 6. Observabilidade e regressao
- [x] Logar intencao, acao, ferramenta e resultado real
- [x] Logar quando houver fallback e por qual motivo
- [x] Criar teste para `oi` e abertura premium
- [x] Criar teste para cardapio, localizacao e horario
- [x] Criar teste para reserva e confirmacao
- [x] Criar teste para publicacao com foto
- [x] Criar teste para erro de ferramenta e mensagem de retorno
- [x] Criar teste para Telegram sem loop de confirmacao

## 7. Validacao viva
- [x] Rodar `npm run build`
- [x] Rodar `npm test`
- [x] Validar no site chat real
- [ ] Validar no WhatsApp real
- [x] Validar no Telegram executivo
- [x] Validar os logs da VPS
- [x] Confirmar que a resposta final parece premium e nao mecanica

## 8. Fechamento
- [x] Atualizar a documentacao do plano
- [x] Atualizar memoria do projeto
- [x] Registrar o que foi removido do caminho principal
- [x] Registrar o que continua como contingencia tecnica
