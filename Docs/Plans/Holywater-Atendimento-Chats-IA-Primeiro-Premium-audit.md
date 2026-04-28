# Holywater Atendimento dos Chats - IA Primeiro Premium - Audit 1

## Scope
- Read-only audit of the current chat stack.
- No product code changed in this audit pass.
- Focus: locate all deterministic fallback paths that still speak on behalf of the assistant.

## What I inspected
- `server/messaging/assistantBrain.ts`
- `server/messaging/service.ts`
- `server/messaging/responseComposer.ts`
- `server/messaging/replyGeneration.ts`
- `server/messaging/telegramAssistant.ts`

## Main finding
The current chat stack is still hybrid. The IA is present, but deterministic code still produces real customer-facing replies in several routes. That is the exact reason the conversation can feel robotic, repetitive, or inconsistent.

## Fallback inventory

### 1. `server/messaging/assistantBrain.ts`
Relevant areas:
- `createDeterministicReply(...)`
- `buildDeterministicAnalysis(...)`
- `analyzePublicMessage(...)`

What it does now:
- Builds full replies for greeting, complaint, suggestion, financial, purchases, commercial, human, hours, location, menu, events and reservation clarification.
- Falls back to deterministic analysis whenever the OpenAI call fails, returns invalid JSON, or the schema validation fails.
- Seeds `draftReply` from deterministic rules and then merges AI output over that fallback.

Why it matters:
- This file is still able to speak as the assistant on its own.
- If the model is weak, missing, or the payload fails validation, the deterministic branch becomes the primary voice again.

### 2. `server/messaging/service.ts`
Relevant areas:
- `buildServiceCapturePromptReply(...)`
- `buildKeywordReply(...)`
- `buildPublicReplyForMessage(...)`
- `recordPublicOutboundMessage(...)`
- `sendPublicOutboundMessage(...)`

What it does now:
- Answers greetings, hours, location, menu, events, large party notices and reservation prompts through hardcoded templates.
- Uses `buildKeywordReply(...)` as a shortcut before the AI composer can fully own the message.
- Keeps `buildPublicGeneralHelpReply()` as a direct fallback when the house is known.
- Maintains the service capture flow for human handoff and sector capture.

Why it matters:
- This is the main reason the public channels can still sound like a bot.
- The public chat can be technically correct but still feel generic because `service.ts` can finish the conversation without the IA shaping the final tone.

### 3. `server/messaging/responseComposer.ts`
Relevant area:
- `composePublicReply(...)`

What it does now:
- Refines a `seedReply` and returns it even when the AI polishing step returns nothing.

Why it matters:
- The composer is still dependent on a seed that can be deterministic.
- If the upstream seed is generic, the final output is still generic.

### 4. `server/messaging/replyGeneration.ts`
Relevant area:
- `maybeGenerateAiReply(...)`

What it does now:
- Uses a protective prompt to rewrite responses, but returns `null` in several cases.
- If the AI call does not answer, the system falls back to the original seed reply.

Why it matters:
- This is not a pure AI composer yet.
- It is a polishing layer over an already decided response.

### 5. `server/messaging/telegramAssistant.ts`
Relevant areas:
- pending state load/save/clear
- clarification and confirmation replay
- `event_remove_missing_fields`
- `telegram_pending_state_reclarified`
- `telegram_pending_state_waiting_confirmation`

What it does now:
- Manages explicit pending states for confirmation and clarification.
- Can keep re-asking the same question if the pending state is not resolved cleanly.
- Has deterministic branches for special actions and error recovery.

Why it matters:
- Telegram has more execution power, but it still can get trapped in rule-driven loops.
- When the pending state is stale or incomplete, the bot can keep sounding repetitive.

## What should stay only as safety
- Hard failure handling when OpenAI is unavailable.
- The absolute minimum reply needed to prevent a dead end.
- Explicit confirmations for destructive actions.
- Recovery from malformed inputs that would otherwise corrupt state.

## What should move out of the primary voice
- `buildKeywordReply(...)`
- generic help templates in `service.ts`
- deterministic analysis as the common path
- any response that can be better expressed by the IA after the tools return data

## Direct evidence from the live behavior
- The live WhatsApp conversation still alternates between fallback replies, information replies and service-capture replies in the same thread.
- The live Telegram traces still show confirmation loops when the pending state is not fully cleaned up.
- The current system is functional, but not yet premium in the sense requested by the user.

## Recommended next technical change
1. Make the IA the default decision maker for public chat.
2. Keep deterministic code as a narrow safety net only.
3. Make the backend return structured tool results instead of final prose whenever possible.
4. Compose the final reply after the tool result, not before it.
5. Add tests that fail if a fallback template becomes the main response again.

## Status after this audit pass
- The audit is complete enough to start refactoring the first fallback cluster.
- No product code was changed in this file pass.
- The plan is now recorded under `Docs/Plans` so the next step can be tracked without ambiguity.

## Fechamento da etapa 1
- Etapa 1 concluida em 2026-04-21.
- Este inventario e a base real para a refatoracao do planner e do composer.
- Nenhuma mudanca de fluxo de produto foi aplicada nesta etapa; apenas auditoria e documentacao.

## Andamento da etapa 2
- Foi criado um contrato compartilhado de contexto do chat em `server/messaging/chatContract.ts`.
- O contrato compartilhado agora tambem descreve o planner premium em um formato comum para public chat e Telegram executivo.
- `assistantBrain.ts`, `replyGeneration.ts` e `telegramAssistant.ts` agora recebem a mesma linha de data/hora de Sao Paulo a partir do contrato compartilhado.
- A composicao de resposta publica nao corta mais a etapa de IA quando o seed parece pronto.
- O caminho de resposta pronta do chat publico foi reduzido para uma seguranca minima, sem ocupar a voz principal da conversa.
- O Telegram recebeu uma blindagem extra para confirmacoes curtas e anexos pendentes, reduzindo a chance de reabrir a mesma clarificacao.
- O Telegram tambem passou a tratar `event_remove`, `notice_remove`, `public_message` e faltas de campos como clarificacao em vez de excecao silenciosa.
- O planner do Telegram agora normaliza datas de eventos sem ano para a proxima data valida em Sao Paulo, evitando salvar ano antigo por engano.
- O Telegram ganhou cobertura de teste para `amanha`, `depois de amanha` e datas de evento sem ano.

## Validacao viva parcial da etapa 7
- O site chat real foi validado com a rota publica `site_chat` e respondeu com o cardapio oficial da Holy Water quando solicitado.
- O Telegram executivo respondeu com o novo fluxo de clarificacao para confirmacoes incompletas, sem loop de excecao.
- Os logs da VPS ficaram coerentes com a nova versao e os servicos permaneceram ativos.
- O fluxo publico agora auto libera conversas em `needs_human` apos 10 minutos sem resposta humana e retoma a IA com o contexto atualizado.
- O envio proativo pelo WhatsApp ainda depende de um access token valido de System User; o token temporario atualmente salvo na VPS expira e a Meta retorna `OAuthException 190 / subcode 463`.
- Proxima acao antes de encerrar a etapa 7: salvar um token longo e valido de System User no WhatsApp e repetir o envio final de confirmacao.
