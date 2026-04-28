# Holywater Respostas Tempo Real Central Handoff Manual

## Objective
Implement real-time responses for every public channel through the central attendance surface, with AI as the default responder and manual human replies available at any moment. Manual replies must not stay only in the database; they must reach the recipient through the same live conversation path.

## Real app baseline
The plan is based on the current code paths in the real app:

- `server/messaging/service.ts` owns inbound public ingestion, AI reply selection, reservation flow handling, human handoff logic, and outbound message recording.
- `server/routes/messaging.ts` exposes `/inbound`, `/outbound`, and manager tools.
- `server/routes/messaging-webhooks.ts` receives public webhook payloads for `whatsapp`, `instagram`, and `site_chat`.
- `server/routes/public.ts` receives the public site chat and reservation traffic.
- `server/routes/whatsapp.ts` already feeds the same public messaging engine.
- `site/server/routers.ts` proxies the site chat and reservation actions to Holywater.
- `site/client/src/components/ChatWidget.tsx` hydrates history once and currently has no live subscription.
- `site/client/src/pages/WhatsApp.tsx` sends manual replies through the central outbound endpoint.
- `server/_core/index.ts` already exposes Socket.IO and an `emitEvent(...)` stub, but the client side is not subscribed yet.

## Current gap
Today the app can record inbound and outbound messages in the same conversation, but the manual outbound path only guarantees persistence. It does not yet guarantee the external recipient receives the reply in real time through the same channel.

## Success criteria
- A public inbound message creates or updates the conversation, saves the customer, and appears live in the central.
- AI replies continue to work when the channel is in AI mode and OpenAI is available.
- A human can take over the same conversation from the central without opening a duplicate thread.
- A manual reply sent from the central is both persisted and delivered to the recipient through the correct channel transport.
- The site chat widget receives new replies live without requiring a refresh.
- WhatsApp and Instagram replies leave the system through a real provider adapter, not only as database records.
- Delivery state is visible and accurate: queued, sent, delivered, or failed.
- No duplicate public route is introduced while the new real-time path is added.

## Stage 0 - Baseline and route map
- Confirm the exact inbound and outbound paths for `site_chat`, `whatsapp`, and `instagram`.
- Confirm the current central reply surface and where the manual send action lives.
- Confirm the live events currently available in the server and which ones are missing.
- Document the current behavior of manual outbound: persisted in the same conversation, but not yet guaranteed as a live delivery to the customer-facing channel.
- Freeze the route map so the next stages do not invent a second chat stack.

## Stage 1 - Realtime event bus
- Reuse the existing Socket.IO server in `server/_core/index.ts`.
- Define a small event contract for message created, conversation updated, handoff requested, delivery changed, and channel status changed.
- Emit events from the real message write points, not from the UI.
- Add client subscriptions for the central attendance page and the site widget.
- Keep the current HTTP history fetch as fallback, but make the live stream the primary path after hydration.

## Stage 2 - Outbound delivery adapters
- Split persistence from transport so outbound messages do not stop at the database.
- Create one sender interface per public channel: site chat, WhatsApp, and Instagram.
- Route the central manual reply through the proper sender for the selected conversation.
- Persist the outbound message and its delivery state only after the transport path is known.
- Add explicit ack and failure handling so the UI can show what actually happened.

## Stage 3 - Human override and AI coexistence
- Keep AI as the default responder when the channel is not in human takeover mode.
- Allow the agent to switch the active conversation to manual mode from the central.
- Ensure the manual reply action uses the same `conversationId` as the AI thread.
- Prevent AI and manual replies from racing into the same conversation without clear state.
- Allow the agent to hand the conversation back to AI if the business rule permits it.

## Stage 4 - Live sync for site and central
- Make the site widget append incoming and outgoing messages in real time.
- Keep the input focused after each send and after each live append.
- Keep the visible thread synchronized with the conversation history in the central.
- Show live status changes so the same thread does not look split between AI and human.
- Ensure manual replies become visible to the visitor-facing surface without refresh.

## Stage 5 - Reliability, retries, and idempotency
- Guard against duplicate sends using external message IDs and conversation/message idempotency.
- Add retry handling for transient provider failures.
- Record queued, sent, delivered, and failed states consistently.
- Make sure a retry does not create a second visible user message.
- Preserve the current conversation thread even if the provider ack arrives late.

## Stage 6 - Validation and closure
- Test a site chat message and confirm the reply reaches the same live thread.
- Test a manual reply from the central and confirm it reaches the customer-facing conversation.
- Test WhatsApp and Instagram manual replies with the same delivery model.
- Test AI reply, human takeover, and handback without duplicate threads.
- Test the badge, alert, and live conversation updates in the central.
- Update docs, memory, and the validation report with the actual results.

## Guardrails
- Do not remove the existing routes until the new delivery path is proven.
- Do not create a second public chat stack.
- Do not store the manual reply as history only.
- Do not hide delivery failures behind a success toast.
- Do not change unrelated reservations, tables, or queue rules in this plan.
