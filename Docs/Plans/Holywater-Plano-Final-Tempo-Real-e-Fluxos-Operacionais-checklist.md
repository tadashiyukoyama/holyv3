# Holywater Plano Final Tempo Real e Fluxos Operacionais - Checklist

## 0. Baseline
- [x] Mapear os caminhos reais de entrada e saida para site chat, WhatsApp e Instagram
- [x] Mapear a tela da central onde a resposta manual eh enviada
- [x] Confirmar o comportamento atual do outbound manual: persistencia sim, entrega externa nao garantida
- [x] Confirmar o estado atual do Socket.IO no servidor
- [x] Confirmar os status atuais de reserva e o fluxo de alocacao
- [x] Salvar checkpoint do baseline antes de iniciar a etapa 1

## 1. Realtime event bus
- [x] Definir o contrato de eventos de mensagem, conversa, handoff, entrega e canal
- [x] Reaproveitar o Socket.IO existente no backend
- [x] Emitir eventos no ponto real de escrita de mensagens
- [x] Assinar os eventos na central de atendimento
- [x] Assinar os eventos no widget do site
- [x] Manter o fetch de historico como fallback
- [x] Definir um caminho canonico para o envio do chat do site e justificar qualquer segundo ponto de entrada ainda necessario
- [x] Salvar checkpoint da etapa 1 antes de seguir para a etapa 2

## 2. Outbound delivery adapters
- [x] Separar persistencia de transporte
- [x] Criar adaptador de envio para site chat
- [x] Criar adaptador de envio para WhatsApp
- [x] Criar adaptador de envio para Instagram
- [x] Fazer a resposta manual passar pelo adaptador certo do canal
- [x] Registrar ack, erro e estado de entrega
- [x] Salvar checkpoint da etapa 2 antes de seguir para a etapa 3

## 3. Human override and AI coexistence
- [x] Manter IA como resposta padrao quando o canal estiver em modo AI
- [x] Permitir takeover humano na conversa da central
- [x] Garantir que a resposta manual use o mesmo conversationId
- [x] Evitar corrida entre IA e humano na mesma thread
- [x] Permitir retorno controlado ao modo IA quando a regra permitir
- [x] Detectar draft de reserva preso e evitar que ele repita a mesma pergunta quando o cliente muda de assunto
- [x] Definir uma regra explicita para pausar ou limpar o draft quando o assunto sair de reserva
- [x] Salvar checkpoint da etapa 3 antes de seguir para a etapa 4

## 4. Live sync for site and central
- [x] Fazer o widget do site receber novas mensagens em tempo real
- [x] Manter o foco do input apos enviar
- [x] Garantir que a mesma thread apareca igual na central e no site
- [x] Refletir mudancas de status da conversa em tempo real
- [x] Validar que o visitante nao precise dar refresh para ver a resposta manual
- [x] Salvar checkpoint da etapa 4 antes de seguir para a etapa 5

## 5. Operational reservation controls
- [x] Criar a acao explicita de chegada/check-in no detalhe da reserva
- [x] Posicionar a acao perto de editar/cancelar/apagar
- [x] Definir a transicao de estado da chegada
- [x] Preservar cancelled e completed como estao
- [x] Validar o impacto na ocupacao da mesa
- [x] Validar o impacto na lista diaria de reservas
- [x] Mostrar em tempo real ha quanto tempo a mesa foi alocada para apoiar a avaliacao da fila de espera
- [x] Localizar e corrigir qualquer caractere acentuado quebrado no painel antes de fechar a etapa
- [x] Reorganizar a tela Mesas para que os cards fiquem compactos e o mapa use o espaco superior vazio
- [x] Salvar checkpoint da etapa 5 antes de seguir para a etapa 5b

## 5b. Agenda view
- [x] Adicionar uma nova aba Agenda na navegacao operacional
- [x] Renderizar um calendario grande central como superficie principal
- [x] Destacar em negrito os dias com reservas ou eventos
- [x] Abrir o detalhe do dia ao clicar na data
- [x] Sincronizar a agenda com os dados reais de reservas e eventos
- [x] Manter reservas e eventos existentes sem substitui-los
- [x] Salvar checkpoint da etapa 5b antes de seguir para a etapa 5c

## 5b. Encoding hygiene hardening
- [x] Identificar se o caractere quebrado vem do arquivo-fonte, bundle gerado, banco ou runtime
- [x] Corrigir apenas a fonte de verdade do texto afetado
- [x] Reexecutar o sweep UTF-8 e mojibake antes do build
- [x] Reexecutar a validacao no navegador depois do build
- [x] Reescrever valores persistidos corrompidos a partir da fonte autoritativa e validar o snapshot ao vivo
- [x] Salvar checkpoint de encoding antes de seguir para a etapa 6

## 6. Reliability, retries, and idempotency
- [x] Impedir mensagens duplicadas por external message id
- [x] Criar ou validar fila de reenvio para falhas transitorias
- [x] Registrar estados queued, sent, delivered e failed
- [x] Garantir que retry nao duplique mensagem visivel
- [x] Validar consistencia quando o ack chegar atrasado
- [x] Salvar checkpoint da etapa 6 antes de seguir para a etapa 6b

## 6b. Surgical legacy sanitation
- [x] Inventariar arquivos, rotas, componentes e planos legados que ainda existem
- [x] Provar se cada caminho legado ainda tem consumidor real
- [x] Remover apenas codigo morto confirmado no app real, GitHub e VPS
- [x] Manter alias de compatibilidade quando um consumidor real ainda depender do caminho legado
- [x] Rodar check, build e smoke apos cada lote removido
- [x] Nao apagar rotas ativas, adaptadores ou caminhos de dados antes da substituicao estar validada
- [x] Salvar checkpoint da etapa 6b antes de seguir para a etapa 6c

## 6c. Documentation and memory cleanup
- [x] Separar planos ativos, drafts e planos superados em Docs e Memory
- [x] Remover linhas repetidas do historico que nao agregam valor operacional
- [x] Manter o indice e o estado de memoria curtos o suficiente para leitura rapida
- [x] Preservar evidencias e checkpoints sem espalhar ruido editorial
- [x] Nao ocultar lacunas reais do produto durante a limpeza documental
- [x] Salvar checkpoint da etapa 6c antes de seguir para a etapa 6d

## 6d. Security hardening
- [x] Mapear as lacunas reais de seguranca no app em login, webhooks, chat publico, cookies e Socket.IO
- [x] Adicionar rate limit nas rotas sensiveis
- [x] Adicionar headers de seguranca e CSP na borda do app
- [x] Revisar a postura de CSRF nas rotas cookie-authenticated e decidir a estrategia mais segura antes de implementar
- [x] Restringir CORS e Socket.IO aos hosts de producao reais
- [x] Garantir que webhook secrets continuem obrigatorios e que falhas de secret sejam auditadas
- [x] Verificar que nenhum token, segredo ou credencial aparece em storage do cliente ou em respostas publicas
- [x] Rodar check, build e smoke apos cada lote de hardening
- [x] Salvar checkpoint da etapa 6d antes de seguir para a etapa 7

## 7. Validation and closure
- [x] Testar site chat de ponta a ponta com resposta manual
- [x] Testar WhatsApp com resposta manual
- [x] Testar Instagram com resposta manual
- [x] Testar troca AI -> humano -> AI
- [x] Testar badge, alerta, thread ao vivo e chegada/check-in da reserva
- [x] Corrigir o nome do salao persistido que ainda aparecia quebrado na tela Mesas
- [x] Atualizar docs, memory e relatorio final
- [x] Salvar checkpoint final de fechamento depois da validacao conclusiva
