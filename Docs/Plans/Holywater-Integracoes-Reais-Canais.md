# Integracoes Reais dos Canais

## Fluxo do plano
Este plano segue `Docs/WORKFLOW.md` e exige aprovacao antes da execucao.
- Sempre estudar o app real antes de planejar.
- Salvar o plano antes de executar qualquer mudanca.
- Apresentar o plano para aprovacao do usuario.
- Depois da aprovacao, executar uma etapa por vez.
- Em cada etapa: implementar, testar, validar, atualizar docs e memoria.
- Se houver interrupcao ou ajuste, salvar o estado atual antes de mudar o rumo.

## Objetivo
- Transformar a base unificada ja existente em integracoes reais com provedores.
- Conectar WhatsApp, Instagram, Telegram e chat do site a fluxos reais de entrada e saida.
- Manter contato, historico e preferencias no banco.
- Usar os prompts e credenciais ja guardados em `Configuracoes`.
- Manter a central de atendimento e a base de reservas funcionando sem regressao.
- Criar um caminho de operacao e validacao para o restaurante ligar e testar cada canal.

## Estado real do app
- `Source\holywater-reservas\server\routes\whatsapp.ts` ainda e um atalho com `/status` e `/send-test`, nao a integracao oficial com provedor.
- `Source\holywater-reservas\server\routes\messaging-webhooks.ts` ja aceita payloads publicos e Telegram, mas ainda nao faz verificacao real de assinatura ou adaptadores de provedor.
- `Source\holywater-reservas\server\messaging\service.ts` ja normaliza contatos, conversas, mensagens, preferencias, alertas e respostas automaticas.
- `Source\holywater-reservas\server\_core\index.ts` inicializa `ensureMessagingChannels()` no startup.
- `Source\holywater-reservas\server\db\schema.ts` ja tem `messaging_channels`, `messaging_contacts`, `messaging_channel_identities`, `messaging_conversations`, `messaging_messages`, `messaging_preferences` e `messaging_alerts`.
- `Source\holywater-reservas\client\src\pages\Configuracoes.tsx` ja guarda `whatsapp_*`, `instagram_*`, `telegram_*` e `site_chat_*`.
- `Source\holywater-reservas\client\src\pages\WhatsApp.tsx` ja e a central unificada de atendimento.
- `Source\holywater-reservas\client\src\pages\Suporte.tsx` continua separado para suporte interno e nao deve ser confundido com o atendimento publico.

## Escopo
### Entra nesta entrega
- Adaptadores reais de entrada e saida para WhatsApp, Instagram, Telegram e chat do site.
- Verificacao dos webhooks e validacao das credenciais salvas.
- Sincronizacao do estado de envio, retorno e erro por canal.
- Testes operacionais para cada canal sem quebrar a central unificada.
- Atualizacao da documentacao e da memoria com o procedimento real de ativacao.

### Fica fora desta entrega
- Refazer a central unificada do zero.
- Alterar as regras de reserva ja fechadas sem necessidade.
- Trocar o banco ou o modelo de persistencia so por causa deste plano.
- Integrar qualquer provedor sem suporte real nas credenciais ja previstas.
- Redesenhar a UI alem do necessario para configuracao e diagnostico.

## Etapas
1. Mapear os contratos reais de cada canal
   - O que muda:
     - Confirmar como cada conjunto de credenciais existente sera usado.
     - Definir entrada e saida de WhatsApp, Instagram, Telegram e chat do site com base no app real.
     - Separar o que vai para webhook, o que vai para API de envio e o que fica apenas como configuracao.
   - Como testar:
     - Revisar `Configuracoes.tsx`, `whatsapp.ts`, `messaging-webhooks.ts` e `messaging/service.ts` em conjunto.
     - Validar que nao existe campo sem destino tecnico.
   - Como validar:
     - Cada canal tem contrato claro de entrada, saida e status.
     - Nao ha lacunas entre configuracao e uso real.
   - O que atualizar em docs e memoria:
     - Registrar o mapa dos contratos em `Memory/memory.md` e `Memory/memory.json`.
     - Preparar `Docs/RUNBOOK.md` para o procedimento de ativacao.

2. Implementar os adaptadores e a verificacao dos webhooks
   - O que muda:
     - Substituir o fluxo placeholder por adaptadores reais de canal.
     - Verificar webhook ou token quando o provedor exigir.
     - Normalizar as mensagens recebidas para o motor unificado atual.
     - Manter a criacao de contato, conversa, mensagem, preferencia e alerta no banco.
   - Como testar:
     - Enviar payloads sinteticos de cada canal.
     - Confirmar que o mesmo contato e conversa sao reutilizados.
     - Confirmar que chamadas duplicadas nao quebram o fluxo.
   - Como validar:
     - Mensagens reais ou simuladas entram no mesmo historico unificado.
     - O app nao depende mais do `send-test` para representar o canal.
   - O que atualizar em docs e memoria:
     - Registrar o novo fluxo de webhook em `Docs/RUNBOOK.md`.
     - Atualizar a memoria com os endpoints reais.

3. Implementar o envio de mensagens e o estado de entrega
   - O que muda:
     - Enviar respostas pelo canal correto, nao apenas registrar localmente.
     - Salvar IDs externos e resultado de entrega quando o provedor devolver isso.
     - Manter fallback seguro para ambientes sem credenciais reais.
   - Como testar:
     - Rodar envios de teste ou simulados por canal.
     - Confirmar que a resposta da equipe segue para o provedor certo.
   - Como validar:
     - O historico local e o envio externo ficam sincronizados.
     - Falhas de envio nao destroem a conversa nem o atendimento.
   - O que atualizar em docs e memoria:
     - Documentar o comportamento de saida e fallback em `Docs/RUNBOOK.md`.
     - Registrar a estrategia de estado de entrega na memoria.

4. Adicionar diagnostico operacional no painel
   - O que muda:
     - Mostrar status de conexao, credencial faltando e webhook configurado.
     - Incluir acao de teste por canal quando fizer sentido.
     - Reaproveitar a tela de configuracoes para validar a integracao sem editar codigo.
   - Como testar:
     - Alternar chaves, habilitar ou desabilitar canais e refazer a validacao.
     - Conferir o que o painel mostra quando falta token, URL ou assinatura.
   - Como validar:
     - O restaurante consegue entender se cada canal esta pronto ou nao.
     - A equipe nao precisa abrir o codigo para diagnosticar o canal.
   - O que atualizar em docs e memoria:
     - Registrar os criterios de status em `Docs/RUNBOOK.md`.
     - Atualizar a memoria com o fluxo de diagnostico.

5. Fechar com validacao completa e documentacao de operacao
   - O que muda:
     - Rodar checagem final dos fluxos afetados.
     - Confirmar que a central unificada, os testes e o fallback continuam funcionando.
     - Atualizar docs, memoria e, se necessario, backup do estado final.
   - Como testar:
     - Rodar `npm run check`.
     - Rodar `npm run build`.
     - Fazer smoke test do painel e dos webhooks sinteticos.
   - Como validar:
     - O app recebe, persiste e responde mensagens com os novos adaptadores.
     - A configuracao por canal continua operavel e coerente.
   - O que atualizar em docs e memoria:
     - Registrar o fechamento em `Docs/RUNBOOK.md`.
     - Atualizar `Memory/memory.md` e `Memory/memory.json` com o estado final.

## Interrupcao
- Se houver interrupcao, salvar o estado atual em Memory, Logs ou Jobs antes de mudar de rumo.
- Retomar exatamente da etapa em andamento.
- Nao perder a thread do plano aprovado.

## Criterio de conclusao
- Todas as etapas executadas.
- Testes e validacoes concluidos.
- Docs e memoria atualizados.
- Plano fechado sem perder o historico da integracao real dos canais.

## Execucao atual
- Etapa 2 concluida: replay idempotente e blindagem do Telegram validados com check/build verdes.
- Etapa 3 concluida: outbound replies now persist delivery metadata, the WhatsApp thread renders queued/sent badges, and browser/API validation stayed green.
- Etapa 4 concluida: the configuracoes page now shows per-channel operational diagnostics, revalidation actions, missing credential visibility, and shared webhook readiness; Atendimento now counts ready public channels.
- Etapa 5 concluida: final check/build passed, browser/API validation stayed green, and temporary debug scripts were removed.
- Etapa atual: nenhuma; plano concluido.
- Stage 5 checkpoint: diagnostics visible in Configuracoes, revalidation actions available, attendance summary shows ready public channels, and final cleanup passed.
- Proxima etapa: nenhuma; plano concluido.
