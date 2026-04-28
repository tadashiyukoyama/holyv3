# Holywater Central de Atendimento - Rebuild Enterprise Audit

## Scope
- Site chat, WhatsApp and Instagram only.
- Telegram remains out of scope for this rebuild.

## What was audited
- `server/messaging/service.ts`
- `server/messaging/assistantBrain.ts`
- `server/messaging/responseComposer.ts`
- `server/messaging/replyGeneration.ts`
- `server/messaging/publicResponseTools.ts`
- `server/messaging/chatContract.ts`

## Current shape of the public flow
- The public flow already uses the AI composer when the model is available.
- The AI planner still falls back to deterministic analysis when OpenAI fails, returns invalid JSON, or times out.
- The composer still receives a seed reply and may polish it, but the seed can still be deterministic in fallback scenarios.
- The remaining deterministic replies are now mostly safety and rescue paths, not the preferred voice.

## Deterministic fallback surfaces still present
### `assistantBrain.ts`
- `createDeterministicReply(...)` still builds the fallback reply for `handoff`, `clarify`, `complaint`, `suggestion`, `financial`, `purchases`, `commercial`, `hours`, `location`, `menu`, `events`, `faq`, and `other`.
- `buildDeterministicAnalysis(...)` still infers intent, house, service sector and reservation step when the model is unavailable.
- `analyzePublicMessage(...)` still returns deterministic analysis when OpenAI fails or the schema is invalid.

### `service.ts`
- `buildGeneralHelpPrompt(...)` still produces a deterministic opener when the contact name is generic.
- `buildPublicGeneralHelpReply()` is still used as the last-resort public fallback.
- `buildPublicLocationReply(...)`, `buildPublicInformationReply(...)` and related helpers remain deterministic by design for factual answers.
- `analysis.clarificationQuestion` is still used as a deterministic clarifier when the planner says clarification is needed.

### `replyGeneration.ts`
- The model still rewrites a `seedReply`, so the final text remains dependent on the upstream analysis and fallback state.
- If OpenAI is unavailable, the reply composer still degrades to the seed reply or deterministic base reply.

## What is acceptable to keep
- Deterministic factual replies for safety and resilience when the model is down.
- Deterministic house / hours / location / events answers only when they point to canonical data and still go through the AI composer when possible.
- Deterministic clarification only when the planner has already classified the missing field.

## What still needs reduction
- Any fallback that can become the public voice when the model is available and healthy.
- Any generic "help" reply that sounds like a robot instead of a premium host.
- Any clarifier that repeats the same question instead of evolving with context.
- Any route that chooses fallback before giving the AI a chance to speak.

## Decision from this audit
- Keep deterministic replies only as technical safety fallback.
- Move premium, consultive, and brand-led wording into the AI composer and shared voice guidance.
- Continue the next stage of the rebuild with contract and orchestration hardening, not with more tone-only patches.

## Progress note
- The brand knowledge file was normalized to remove broken character sequences.
- Brewery and house discovery replies now remain premium and consultative, with canonical links preserved.
- The analysis contract now exposes whether a decision came from OpenAI or from deterministic fallback.
- The composer now has an explicit rule to rephrase clarifications instead of echoing them verbatim.
- The conversation audit now records whether the final reply came from OpenAI or from the seed fallback.
- The public flow now adds a small contextual bridge when a clarification would otherwise repeat exactly.
- Brewery and house selection outputs now have regression coverage as well.
- Seed fallback conversations now emit a dedicated warning log line.
- The fallback helper file was rewritten cleanly to remove the last broken character artifact.
- The public reply pipeline now logs the source of both analysis and final response.
- The central operational UI now auto-scrolls the active conversation to the newest message, plays a tone for inbound messages, and uses polling as a backup for realtime updates.
- The same central UI patch was published to the VPS after the deploy script was fixed to include devDependencies, and the app/site services came back active with a green health check.
- The public flow now allows low-risk messages to bypass `needs_human` so cardapio, hours, location, events and general replies do not get silenced while a human handoff is parked.
- The public flow now prefers the AI `draftReply` before the deterministic seed for information, brewery and general fallback branches.
- The remaining public fallback branches for hours, location, menu, events, faq and other now prefer premium help wording instead of the old generic public help reply.
- The planner contract now exposes `missingFields`, `responseSummary` and `executionSummary`, and the audit consumes them before deriving its own summary text.
- Large reservations are no longer blocked merely for being large when there is still some capacity available; they now persist and notify the manager.
- The public reply composer now receives the planner summaries so the final AI rewrite stays aligned with the analyzed decision.
- The same public-flow patch was published to GitHub and deployed to the VPS, and the smoke returned `api/health` green with the live domains answering 200.
- Live smoke on `https://app.meugerenciador.pro/api/public/site-chat` returned `ok: true` with `deliveryState: sent` for `faq`, `reservation`, and `location`, confirming the public chat path is alive on the VPS.
- The service-sector urgency classifier was tightened so common words like "agora" and "ja" no longer trigger false urgency by themselves.
- Human handoff detection was narrowed so bare nouns such as "gerente" do not trigger a sector alert without an explicit request.
- Generic public messages no longer inherit a stale service sector from conversation state when the current text does not ask for service.
- Party-size wording like "somos 4 pessoas" no longer trips the human-handoff detector.
- The public handoff detector in `service.ts` was aligned with the analyzer so the bypass path no longer has broader triggers than the main decision path.
- The explicit human-handoff rule now lives in a shared helper so analyzer and public flow cannot drift again on this trigger set.
- Premium fallback wording was softened further so the last-resort text sounds less scripted and less robotic.
- The generic premium fallback now offers a clearer next step and a more consultive continuation.
- The house-aware premium fallback now suggests specific helpful paths like cardapio, horarios or events for the known unit.
- The generic fallback now closes with an explicit question so the conversation continues instead of stopping cold.
- The generic fallback now closes with a follow-up question to keep the conversation active and consultive.
- Public fallback wording for hours and location was made more consultive so the last-resort info path still feels premium.
- The public planner now makes a second AI attempt before accepting deterministic fallback analysis.
- The public composer now makes a second AI attempt before settling on the seed reply.
- The public generic help reply now points to the best next step instead of ending on a static help line.
- The generic public help reply now reuses the same premium fallback source of truth to avoid wording drift.
- The final service fallback now points directly to the shared public help source instead of a local wrapper.
- The public reply routing for site chat, WhatsApp and Instagram was extracted to `server/messaging/publicReplyRouting.ts`, making `service.ts` thinner and closer to the orchestrator/policy separation target.
- The new reply routing helper is covered by a focused test for information, clarification, brewery and fallback branches.
- `server/messaging/publicConversationOrchestrator.ts` now combines policy and reply routing into one plan object and `service.ts` delegates to it before composing the final reply.
- The final composer now prefers the AI-planned intent over the old message-text inference path, reducing one more deterministic branch.
- `finalizeReply` now follows the AI-planned intent when no explicit override exists, so the composer no longer infers intent from the raw text as its default path.
- Conversation audit now records `routeTag`, making the public decision trail easier to debug and compare.
- `messaging_action_outbox` was added as a persistent queue for manager notifications, and the Telegram manager notification path now drains through that outbox instead of sending directly from the write path.
- `server/messaging/settings.ts` now owns the settings-map loader, and `server/messaging/managerNotifications.ts` isolates the manager notification side effect from `service.ts`.
- The startup path now flushes the manager-notification outbox after channel sync so queued items can retry on boot as well.
- The central messaging UI continues to show real-time inbound updates, unread badges, auto-scroll and sound cues in the validated build.
- The outbound delivery layer with retry and delivery-state normalization was validated in its own test suite.
- Next focus remains the reduction of the remaining deterministic voice surfaces in the public orchestration layer.
- Shared conversation helpers, manager records, manager alerts, service context and service case handling were extracted into dedicated modules to keep `service.ts` thinner.
- Reservation reply text was extracted into `server/messaging/reservationReplies.ts` so the reservation conversation can reuse a single source of wording.
- Service capture and handoff reply text was extracted into `server/messaging/serviceCaptureReplies.ts` so the service-sector flow reuses a single wording source.
- Service capture draft parsing and state helpers were moved into `server/messaging/serviceCaptureDraft.ts` as another step toward a thinner orchestrator.
- The service-sector conversation itself was extracted into `server/messaging/serviceSectorConversation.ts`, leaving `service.ts` with one large reservation block and the public orchestration path.
- The reservation conversation itself was then extracted into `server/messaging/reservationConversation.ts`, leaving `service.ts` mostly as public orchestration, shared helpers and coordination glue.
- The reservation bridge context parsing and rendering were extracted into `server/messaging/reservationBridgeContext.ts`, shrinking the last large bridge helper from `service.ts`.
- The production server bundle now keeps Vite config out of runtime boot, so the app no longer depends on `@tailwindcss/vite` just to start in production.
- The VPS storage directories for Telegram uploads were recreated and validated with `holywater:holywater` ownership, clearing the `EACCES` boot failure on the site service.
- The live deploy came back with both `holyoficialcelso-app.service` and `holyoficialcelso-site.service` active, and the public site-chat smoke returned the cardápio reply with `deliveryState: sent`.
- The reservation bridge sync now checks whether the bridged `reservationId` exists before writing it into `messaging_conversations.reservation_id`, preventing the FK crash that was taking the hidden reservation-confirmation path to fallback.
- Live VPS smoke of the hidden reservation bridge now returns a premium confirmation reply with `ok: true`, preserves `lastReservationBridgeId` in metadata, and keeps `conversation.reservationId` null when the bridged id is not present in `reservations`.
- The planner and the composer now receive a short recent-conversation summary plus an explicit `shortConfirmationReply` signal so terse inputs like `sim`, `nao` and `ok` can use the active context instead of sounding disconnected.
- Informational reply routes now preserve the canonical system text in the final composer, preventing the AI rewrite from stripping real menu, hours, location, and event details.
- The shared menu dataset was normalized to remove mojibake in labels such as `Nao Alcoolicos`, `Hamburgueres`, `Jundiai`, and `Sao Caetano`.
- Live WhatsApp Meta smoke on the VPS now returns a factual cardapio reply with `deliveryState: sent` and a real `deliveryAck`.
- Live WhatsApp Meta smoke for reservations now asks for explicit confirmation before the write and only creates the reservation after the customer replies `sim`, with real `deliveryAck` on every turn.
- Live Instagram Meta smoke now confirms ingestion and reply composition through the same public orchestrator, but outbound still fails with `transport_http_401`, which leaves Instagram blocked on external Meta credentials rather than on local code.
- The full local test suite now passes again after isolating Telegram helper tests from the DB bootstrap requirement.
- A full local HTTP smoke remains blocked by local DB credentials even with the SSH tunnel to the VPS active; the app now reaches the forwarded MySQL port but still fails with `Access denied for user 'holywater'@'localhost'`, so the decisive end-to-end validation remains the live VPS smoke.
- The live Instagram settings on the VPS were inspected and the current values are explicit placeholders (`test-instagram-access-token`, `test-instagram-business-account-id`), which confirms the remaining Instagram block is configuration-only rather than a routing failure.
- WhatsApp Cloud API outbound now supports native interactive reply buttons, and live VPS smoke confirmed `interactive.button` delivery with real `deliveryAck`.
- A close-conversation intent (`encerrar conversa`) now produces a clean closing reply on WhatsApp with real `deliveryAck`.
- Channel diagnostics now treat placeholder credentials as missing config so the panel no longer shows Instagram as operational when it only has test values.
- Reservation drafts now pause when the user clearly changes topic, and the public analyzer no longer forces `reservation_continue` for unrelated informational requests.
- The reservation flow now has an explicit "solicitação em aberto" choice prompt when the draft is paused and the customer returns to reservation without asking to resume directly.





