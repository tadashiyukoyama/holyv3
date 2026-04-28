# Holywater Plano Final Tempo Real e Fluxos Operacionais

## Objective
Consolidate the real-time response work and the remaining operational improvements into a single master plan based on the real app. The plan must keep AI as the default responder, allow manual replies from the central, make those manual replies reach the customer-facing conversation in real time, and add the missing operational controls discovered in live review.

## Real app baseline
This master plan is grounded in the current code and UI:

- `server/messaging/service.ts` owns inbound public ingestion, AI reply selection, reservation flow handling, human handoff logic, and outbound message recording.
- `server/routes/messaging.ts` exposes `/inbound`, `/outbound`, and manager tools.
- `server/routes/messaging-webhooks.ts` receives public webhook payloads for `whatsapp`, `instagram`, and `site_chat`.
- `server/routes/public.ts` receives the public site chat and reservation traffic.
- `server/routes/whatsapp.ts` already feeds the same public messaging engine.
- `site/server/routers.ts` proxies the site chat and reservation actions to Holywater.
- `site/client/src/components/ChatWidget.tsx` hydrates history once and currently has no live subscription.
- `site/client/src/pages/WhatsApp.tsx` sends manual replies through the central outbound endpoint.
- `server/_core/index.ts` already exposes Socket.IO and an `emitEvent(...)` stub, but the client side is not subscribed yet.
- `client/src/pages/Reservas.tsx` shows reservation detail, daily list, and edit/cancel/delete actions, but no explicit arrival/check-in button.

## Execution map 0-100
This plan is now organized as a continuous delivery path from 0 to 100 based on the real app state:

- 0-10: baseline inventory and route map freeze.
- 10-20: realtime event bus and live subscriptions.
- 20-30: outbound delivery adapters per channel.
- 30-40: human override, AI coexistence, and stale draft control.
- 40-50: live sync between site widget and central attendance.
- 50-60: reservation controls, table elapsed time, and operational map fixes.
- 60-70: agenda view and large-salon layout refactor.
- 70-80: reliability, retries, idempotency, and duplicate-send protection.
- 80-88: surgical legacy sanitation with compatibility proof.
- 88-94: documentation and memory cleanup.
- 94-98: security hardening.
- 98-100: final validation, closure, and report alignment.

## Save protocol
Every stage ends with a save point before the next stage begins:

- save the updated plan file
- save the checklist progress
- save `memory.md`
- save `memory.json`
- if code changed, run check/build and store the validation result
- if a real product choice appears, stop and ask the user before moving forward

## Current gaps
- Manual outbound replies are recorded in the database, but the code does not yet prove delivery to the external recipient in real time.
- The site chat widget does not yet receive live updates from the central.
- The reservations screen does not yet have an explicit front-desk arrival confirmation button.
- A stale reservation draft can keep the public chat in the reservation branch and repeat the same prompt even when the customer changes topic, which must be detected and handled without inventing a hidden core fallback.
- Final live validation and closure still remain before the plan can be considered fully delivered.

## Success criteria
- A public inbound message creates or updates the conversation, saves the customer, and appears live in the central.
- AI replies continue to work when the channel is in AI mode and OpenAI is available.
- A human can take over the same conversation from the central without opening a duplicate thread.
- A manual reply sent from the central is both persisted and delivered to the recipient through the correct channel transport.
- The site chat widget receives new replies live without requiring a refresh.
- WhatsApp and Instagram replies leave the system through a real provider adapter, not only as database records.
- The reservations screen exposes a direct arrival/check-in action for the attendant.
- The attendant can see in real time how long a table has been allocated, so the waitlist can be evaluated for an operational fit.
- Broken accented characters in the operational panel must be traced to source, data, build, or deploy so the UI does not keep showing mojibake like `Salï¿½o principal`.
- The Mesas screen must stop wasting top canvas: the KPI cards should become much smaller and move into the empty header area so the floor map can grow larger for operational use.
- The app needs a new `Agenda` tab with a large central calendar that bolds days with reservations or events automatically and lets the attendant click a day to inspect the schedule for that date.
- The public chat must not keep answering the same reservation prompt when the user changes topic or the draft has become stale.
- The site chat should have a single canonical send path; if `chat.sendMessage` and `sitePublic.sendMessage` both remain, the plan must justify the compatibility path and remove it only when safe.
- The documentation and memory structure need a final professional cleanup so draft plans, superseded items, and active plans are clearly separated and easy to follow before delivery.
- Any new operational incoherence raised during live review is appended here before implementation.

## Decision gates
- If a stage requires choosing between two valid product behaviors, stop and ask the user before implementing.
- If a state name, button label, or channel delivery rule is ambiguous, stop and ask the user.
- If the real app baseline does not show a safe path, do not improvise.

## Encoding hygiene hardening
- Treat broken accented characters as a source-truth problem until source, generated bundle, and live runtime all agree.
- Fix only the owning file or owning record; do not mass-rewrite unrelated text.
- Re-run a UTF-8 and mojibake sweep before build and before VPS sync.
- If a live setting row or seeded value is corrupted, rewrite it from the authoritative source and revalidate the snapshot.
- Keep the runtime check separate from the source scan so the plan can tell apart source, build, and data issues.

## Stage 0 - Baseline and route map
- Confirm the exact inbound and outbound paths for `site_chat`, `whatsapp`, and `instagram`.
- Confirm the current central reply surface and where the manual send action lives.
- Confirm the live events currently available in the server and which ones are missing.
- Confirm the current reservation statuses, table assignment flow, and daily reservation surface.
- Document the current behavior of manual outbound: persisted in the same conversation, but not yet guaranteed as a live delivery to the customer-facing channel.
- Freeze the route map so the next stages do not invent a second chat stack.

## Stage 1 - Realtime event bus
- Reuse the existing Socket.IO server in `server/_core/index.ts`.
- Define a small event contract for message created, conversation updated, handoff requested, delivery changed, and channel status changed.
- Emit events from the real message write points, not from the UI.
- Add client subscriptions for the central attendance page and the site widget.
- Keep the current HTTP history fetch as fallback, but make the live stream the primary path after hydration.
- Mark the site chat send path as canonical and keep any second entrypoint only if a real consumer still depends on it.

Status: completed on 2026-04-16 after root and site `check`/`build` passed with the realtime bus, shared contract, and client subscriptions wired in.

## Stage 2 - Outbound delivery adapters
- Split persistence from transport so outbound messages do not stop at the database.
- Create one sender interface per public channel: site chat, WhatsApp, and Instagram.
- Route the central manual reply through the proper sender for the selected conversation.
- Persist the outbound message and its delivery state only after the transport path is known.
- Add explicit ack and failure handling so the UI can show what actually happened.

Status: completed on 2026-04-16 after the outbound transport adapters were introduced and both root and site `check`/`build` passed.

## Stage 3 - Human override and AI coexistence
- Keep AI as the default responder when the channel is not in human takeover mode.
- Allow the agent to switch the active conversation to manual mode from the central.
- Ensure the manual reply action uses the same `conversationId` as the AI thread.
- Prevent AI and manual replies from racing into the same conversation without clear state.
- Allow the agent to hand the conversation back to AI if the business rule permits it.
- Detect a stale reservation draft and stop it from hijacking unrelated messages or repeating the same reservation prompt forever.
- If a reservation draft is active but the user clearly changes topic, pause or clear the draft only through an explicit rule, not by improvisation.

Status: completed on 2026-04-16 after the manual takeover toggle, the handback action, the stale draft guard, and the build validation were wired in.

## Stage 4 - Live sync for site and central
- Make the site widget append incoming and outgoing messages in real time.
- Keep the input focused after each send and after each live append.
- Keep the visible thread synchronized with the conversation history in the central.
- Show live status changes so the same thread does not look split between AI and human.
- Ensure manual replies become visible to the visitor-facing surface without refresh.
Status: completed on 2026-04-16 after the live site widget and central were validated and the manual reply reached the customer-facing thread in realtime.

## Stage 5 - Operational reservation controls
- Add an explicit arrival/check-in action on the reservations screen for front-desk use.
- Keep the action near the existing edit/cancel/delete controls.
- Define how the arrival confirmation changes the reservation state.
- Preserve existing completed and cancelled behavior.
- Ensure the new action does not break the table occupancy logic or the daily list.
- Show the elapsed time since the table was allocated in real time so the attendant can judge whether the waitlist can fit.
- Trace and fix any remaining broken accented characters in the panel before the stage is closed.
- Rework the Mesas screen so the KPI cards become compact and the floor map uses the available top space instead of leaving a large empty area.
- Add any future reservation or attendance incoherences raised during live review to this stage.
Status: completed on 2026-04-17 after implementing checked_in, the table allocation timer, the compact Mesas header, and the UTF-8 hygiene pass, then validating with check, build, and vitest.

## Stage 5b - Agenda view
- Add a new `Agenda` tab in the operational navigation.
- Build a large central calendar as the primary surface.
- Bold the days that contain reservations or events automatically.
- Make the day click reveal the reservations and events scheduled for that date.
- Keep the daily agenda view synced with the real reservations and events data.
- Do not replace the existing reservations and events screens; the agenda is a global overview surface.
Status: completed on 2026-04-17 after wiring the new route, sidebar entry, calendar page, and real reservation/event aggregation, then validating the live browser smoke and the final checkpoint.

## Stage 6 - Reliability, retries, and idempotency
- Guard against duplicate sends using external message IDs and conversation/message idempotency.
- Add retry handling for transient provider failures.
- Record queued, sent, delivered, and failed states consistently.
- Make sure a retry does not create a second visible user message.
- Preserve the current conversation thread even if the provider ack arrives late.
Status: completed on 2026-04-17 after adding outbound retry handling, delivery-state normalization, a manual resend action for failed or queued replies, late-ack validation, and the security hardening follow-up that closed the remaining risk items.

## Stage 6b - Surgical legacy sanitation
- Inventory the legacy files, routes, components, and draft plans that still exist only for compatibility or historical reasons.
- Prove whether each legacy path still has a real consumer before removing it.
- Remove only dead code that is confirmed unused in the real app, GitHub, and VPS.
- Keep a compatibility alias if a real consumer still depends on the legacy path.
- Run check, build, and a live smoke after each removal batch.
- Do not delete active routes, adapters, or data paths before the replacement is live and validated.
Status: completed on 2026-04-17 after removing the dead site router aliases for `sitePublic.sendMessage` and `reservations.create`, then revalidating encoding, check, build, the messaging test suites, and a live smoke on the public app and site.

## Stage 6c - Documentation and memory cleanup
- Separate active plans, draft plans, and superseded plans in Docs and Memory without mixing them in the same live section.
- Remove repeated history lines that no longer add operational value.
- Keep the plan index and memory state short enough that the next stage is easy to find.
- Preserve evidence and checkpoints, but compress editorial noise.
- Do not hide any unresolved product gap during the cleanup.
Status: completed on 2026-04-17 after trimming the memory overview, keeping active/superseded separation in the plan index, and preserving the unresolved late-ack item as the last Stage 6 concern.

## Stage 6d - Security hardening
- Add rate limiting to login, public webhooks, public inbound chat, and sensitive outbound or admin write actions.
- Add security headers and a tight content security policy at the app boundary.
- Review the CSRF posture for cookie-authenticated site/admin routes and choose the safest production strategy before implementation.
- Restrict Socket.IO and public CORS origins to the real production hosts only.
- Keep webhook secrets mandatory and log repeated invalid secret attempts.
- Verify that no credential, session token, or API key is exposed in client storage or public responses.
- Run check, build, and live smoke after each security batch.
Status: completed on 2026-04-17 after hardening the backend and site boundaries with rate limiting, security headers, CSP, tighter cookie posture, socket origin restriction, webhook audit logging, and validation coverage.

## Stage 7 - Validation and closure
- Test a site chat message and confirm the reply reaches the same live thread.
- Test a manual reply from the central and confirm it reaches the customer-facing conversation.
- Test WhatsApp and Instagram manual replies with the same delivery model.
- Test AI reply, human takeover, and handback without duplicate threads.
- Test the badge, alert, live conversation updates, and the new reservation arrival action in the central.
- Update docs, memory, and the validation report with the actual results.
- Final live smoke confirmed the remaining room-name mojibake in `dining_rooms` and revalidated the cleaned `Sal?o principal` runtime value in Mesas.
Status: completed on 2026-04-17 after the final browser smoke on Agenda, Cupons, Clientes, Eventos, Configuracoes, Atendimento, and mobile Mesas, plus the source-record fix for the room name and the final runtime revalidation.

## Guardrails
- Do not remove the existing routes until the new delivery path is proven.
- Do not create a second public chat stack.
- Do not store the manual reply as history only.
- Do not hide delivery failures behind a success toast.
- Do not change unrelated reservations, tables, or queue rules in this plan.
- Do not delete legacy code without proving it has no consumer in the real app, GitHub, or VPS.

