# Holywater Respostas Tempo Real Central Handoff Manual - Checklist

## 0. Baseline
- [ ] Mapear os caminhos reais de entrada e saida para site chat, WhatsApp e Instagram
- [ ] Mapear a tela da central onde a resposta manual eh enviada
- [ ] Confirmar o comportamento atual do outbound manual: persistencia sim, entrega externa nao garantida
- [ ] Confirmar o estado atual do Socket.IO no servidor
- [ ] Registrar os arquivos e rotas que vao participar da mudanca

## 1. Realtime event bus
- [ ] Definir o contrato de eventos de mensagem, conversa, handoff, entrega e canal
- [ ] Reaproveitar o Socket.IO existente no backend
- [ ] Emitir eventos no ponto real de escrita de mensagens
- [ ] Assinar os eventos na central de atendimento
- [ ] Assinar os eventos no widget do site
- [ ] Manter o fetch de historico como fallback

## 2. Outbound delivery adapters
- [ ] Separar persistencia de transporte
- [ ] Criar adaptador de envio para site chat
- [ ] Criar adaptador de envio para WhatsApp
- [ ] Criar adaptador de envio para Instagram
- [ ] Fazer a resposta manual passar pelo adaptador certo do canal
- [ ] Registrar ack, erro e estado de entrega

## 3. Human override and AI coexistence
- [ ] Manter IA como resposta padrao quando o canal estiver em modo AI
- [ ] Permitir takeover humano na conversa da central
- [ ] Garantir que a resposta manual use o mesmo conversationId
- [ ] Evitar corrida entre IA e humano na mesma thread
- [ ] Permitir retorno controlado ao modo IA quando a regra permitir

## 4. Live sync for site and central
- [ ] Fazer o widget do site receber novas mensagens em tempo real
- [ ] Manter o foco do input apos enviar
- [ ] Garantir que a mesma thread apareca igual na central e no site
- [ ] Refletir mudancas de status da conversa em tempo real
- [ ] Validar que o visitante nao precise dar refresh para ver a resposta manual

## 5. Reliability, retries, and idempotency
- [ ] Impedir mensagens duplicadas por external message id
- [ ] Criar ou validar fila de reenvio para falhas transitorias
- [ ] Registrar estados queued, sent, delivered e failed
- [ ] Garantir que retry nao duplique mensagem visivel
- [ ] Validar consistencia quando o ack chegar atrasado

## 6. Validation and closure
- [ ] Testar site chat de ponta a ponta com resposta manual
- [ ] Testar WhatsApp com resposta manual
- [ ] Testar Instagram com resposta manual
- [ ] Testar troca AI -> humano -> AI
- [ ] Testar badge, alerta e thread ao vivo na central
- [ ] Atualizar docs, memory e relatorio final
