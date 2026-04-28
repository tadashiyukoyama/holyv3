# Holywater Remediacao Fluxos Publicos Handoff Dedupe Suporte Legado

## Objective
Remediate the exact inconsistencies found in the real app review without inventing new routes, new stacks, or unrelated flows. The plan must keep the current route map intact, preserve email DNS and mail transport boundaries, and give any future agent a deterministic path from baseline to closure.
This plan applies to the existing public channels already in the app: WhatsApp, Instagram, and site chat.
It also applies to the three real houses served by the same WhatsApp number: Cervejaria Holy Water, Holy Water Jundiai, and Holy Water Sao Caetano do Sul.

## Status
- Implementation: completed in the workspace.
- Validation: `cmd /c npm run check`, `cmd /c npm run build`, `cd site && cmd /c npm test`, and `cd site && cmd /c npm run build` all passed.
- Scope kept intact: no new routes, no second chat stack, and no email DNS changes.
- Current operational rule: the same public-flow design now serves WhatsApp, Instagram, and site chat across the three houses with production-grade no-mock behavior.
- Reservation, waitlist, and table assignment are room-scoped by house; only Jundiai and Sao Caetano do Sul are reservable, while the brewery remains contextual but non-reservable.

## Real app baseline
These are the source files and current behaviors that define the work:

- `server/messaging/service.ts` owns public message ingestion, handoff logic, reservation branching, AI fallback, and recent-history loading.
- `client/src/pages/WhatsApp.tsx` is the central human reply surface and currently forces `needs_human` before posting a manual outbound reply.
- `site/server/routers.ts` relays site chat to the Holywater backend and currently enriches the local site session after the relay call.
- `site/server/holywater.ts` is only the bridge from the site app to the Holywater app; it must stay a bridge, not become a second chat engine.
- `server/routes/messaging-webhooks.ts` receives `whatsapp`, `instagram`, and `site_chat` public webhooks.
- `server/routes/public.ts` receives the public site chat and public reservations.
- `server/routes/messaging.ts` exposes internal messaging tools and public inbound helpers.
- `server/routes/support.ts` returns `503 openai_not_configured` when `OPENAI_API_KEY` is missing.
- `client/src/pages/Suporte.tsx` still says the chat can respond in offline mode.
- `server/_core/index.ts`, `package.json`, `package-lock.json`, and `.github/workflows/deploy_appservice.yml` still contain Azure-era residue.

Observed inconsistencies that the plan must cover:

- A conversation already in `needs_human` still triggers an automatic handoff-style reply instead of becoming silent to automation after takeover.
- `buildReplyForPublicMessage` currently loads history from the most recent conversation in the contact context, not necessarily the active conversation.
- The site chat session enrichment is written after the Holywater relay call, so first-turn identity enrichment can miss the backend reply.
- Public inbound dedupe falls back to `externalId` when `messageId` is missing, which can collapse distinct messages if `externalId` is being used as a contact/session identity.
- The support UI promises offline behavior that the route does not actually provide.
- Azure-era naming still leaks into package metadata and workflow artifacts.
- The `Agenda` surface still needs Portuguese-only copy normalization in the existing `/agenda` flow and related navigation labels; change text only, not behavior or routes.

## Scope
### In scope
- All existing public channels: WhatsApp, Instagram, and site chat.
- All three houses served by the same WhatsApp number, each with its own factual menu, address, and hours.
- Human takeover semantics for public chat.
- Conversation-history binding for the active thread.
- Site session enrichment order before relaying the message to Holywater.
- Public inbound idempotency and message identity hygiene.
- Support UI truth alignment with the actual backend behavior.
- Agenda tab and related operational copy normalized to Portuguese only.
- Azure residue cleanup only where it does not change the production flow.
- Documentation, checklist, memory, and plan index synchronization.

### Out of scope
- Email DNS, MX, SPF, DKIM, DMARC, mail, SMTP, IMAP, POP, or webmail records.
- New routes, new webhook endpoints, or a second chat stack.
- Visual redesign of the public site or admin shell.
- Changes to reservation/table business rules unless an affected stage explicitly needs them.
- Any provider integration rewrite that would require a new delivery architecture.

## Guardrails
- Do not invent a new route when an existing route can carry the same data.
- Do not split WhatsApp, Instagram, and site chat into separate automation designs unless the user explicitly asks for that.
- Do not merge the three houses into one fake shared menu or one fake shared address.
- Do not invent a new WhatsApp number; the same number must serve all three houses.
- Do not use mocks, placeholder house data, or toy replies in any live decision path.
- Do not answer house-specific questions unless the source of truth is real and current.
- Do not replace a contact/session id with a message id.
- Do not delete Azure artifacts until it is proven that no real consumer still depends on them.
- Do not change the current AI-last fallback order except where the plan explicitly says to stop repeated automation after takeover.
- Do not touch mail transport or domain ownership while executing this plan.
- If a fix would require a new endpoint or a second chat stack, stop and ask the user before moving forward.
- If the provider payload does not expose a stable unique message id, stop and ask before changing dedupe semantics.

## Execution Map 0-100
This plan runs as one continuous path with save points between stages:

- 0-15: baseline freeze, route map confirmation, and decision lock.
- 15-35: human takeover semantics and active-conversation history binding.
- 35-55: site session enrichment before the Holywater relay.
- 55-75: public inbound idempotency and message identity hygiene.
- 75-88: support truth alignment and Azure residue cleanup.
- 88-100: validation, docs, memory, and closure.

## House coverage
- Cervejaria Holy Water: factory coverage, with commercial-hours handling only.
- Holy Water Jundiai: its own menu and address, used as the current fallback factual base when the user does not specify a house.
- Holy Water Sao Caetano do Sul: its own menu and address, with hours temporarily treated the same as Jundiai until the user changes that rule.
- Reservation capacity is isolated per house room, so Jundiai reservations never consume Sao Caetano capacity and vice versa, and the brewery does not consume salon capacity.
- One WhatsApp number serves all three houses, so channel routing must choose the correct factual house context without inventing new contact numbers or routes.
- If the user asks for a house-specific topic and the house is not clear, ask a short clarification instead of guessing.
- Every house-specific answer must come from a real approved source of truth, not from a mock or placeholder dataset.

## Save Protocol
At the end of every stage:

- save the updated plan file
- save the checklist progress
- save `Memory/memory.md`
- save `Memory/memory.json`
- if code changed, run the relevant tests before moving on
- if a product choice or consumer check is required, stop and ask the user instead of improvising

## Stage 0 - Baseline freeze and route map
### What changes
- No code changes.
- Confirm the exact file-level baseline and the exact behavior that triggered this remediation plan.
- Lock the route map so later work does not grow a new endpoint, a new provider stack, or a new fallback branch.

### What to confirm
- `server/messaging/service.ts` is the source of truth for public reply selection.
- `server/messaging/service.ts` currently reads recent messages from `context.conversations[0]`, which is the most recent conversation for the contact context.
- `site/server/routers.ts` currently calls the Holywater relay before writing local session enrichment from the message text.
- The same remediation rules must cover WhatsApp, Instagram, and site chat because all three enter through the existing public channel flow.
- The same public chat must choose between Cervejaria Holy Water, Holy Water Jundiai, and Holy Water Sao Caetano do Sul using real factual sources for menu, address, and hours.
- `server/routes/messaging-webhooks.ts` currently accepts public inbound without a guaranteed per-message id in the schema.
- `server/routes/support.ts` returns `503 openai_not_configured` when the API key is absent.
- `client/src/pages/Suporte.tsx` still claims offline behavior that the backend does not provide.
- Azure residue still exists in package metadata and the deploy workflow.

### How to test
- Source inspection only.
- Confirm the existing file list and the current branch of each flow.
- Confirm no new endpoint is needed for any item in this plan.

### How to validate
- The baseline is written down with no assumptions.
- Every issue is tied to a real file and a real line of behavior.
- The no-new-route rule is explicit before execution starts.

### Docs and memory
- Save the baseline checkpoint.
- Update the checklist with the confirmed file map.
- Update memory with the new active remediation plan and the read-only rule.

## Stage 1 - Human takeover semantics and active-conversation binding
### What changes
- Keep the existing AI-last order, but stop repeated automated handoff replies once a conversation is already in `needs_human`.
- Preserve the first takeover transition as the only automatic handoff notification.
- Bind reply history to the active conversation thread instead of the newest conversation for the contact.
- Keep the manual reply path in `client/src/pages/WhatsApp.tsx` as the human control surface; do not add a new admin route.

### Files likely touched
- `server/messaging/service.ts`
- `client/src/pages/WhatsApp.tsx`
- `server/routes/messaging.ts` only if a test or schema assertion needs to reflect the same status contract

### What to test
- First inbound message that triggers takeover still produces the takeover alert and the takeover reply exactly once.
- Subsequent inbound messages while the conversation stays in `needs_human` do not create a second automated handoff reply.
- The reply context uses the current conversation thread, not another conversation from the same contact.

### How to validate
- Manual takeover stays explicit.
- AI remains downstream, not a competing branch.
- Conversation history no longer crosses into the wrong channel or thread.

### Docs and memory
- Save the stage checkpoint.
- Record the intended takeover rule and the active-thread history rule.

## Stage 2 - Site session enrichment before relay
### What changes
- In `site/server/routers.ts`, write the extracted client name and phone to the local session before calling `sendHolywaterPublicChat`.
- Keep the existing `sendMessage` mutation and the existing Holywater bridge.
- Do not add a new endpoint, a second site chat path, or a new session store.

### Files likely touched
- `site/server/routers.ts`
- `site/server/db.ts` only if the existing helper needs a small ordering-safe adjustment
- `site/server/holywater.ts` only if a test needs a stricter payload assertion

### What to test
- A message like `me chamo ...` or a phone-bearing first turn is persisted locally before the relay call.
- The Holywater relay sees the enriched session data on the first turn, not only on the next message.
- The existing site chat reply path still returns the same assistant response shape.

### How to validate
- The first-turn enrichment affects the backend reply context.
- The site still uses the same route and the same bridge.
- No new UI or route is introduced to solve the ordering issue.

### Docs and memory
- Save the stage checkpoint.
- Record that the fix is an order correction, not a flow rewrite.

## Stage 3 - Public inbound idempotency and message identity hygiene
### What changes
- Keep `externalId` as the contact/session identity.
- Use a true per-message id for dedupe and retry safety.
- Do not use contact ids, session ids, or channel ids as message ids.
- Propagate the existing message-id contract through the current public routes only if the provider payload already exposes a unique id.
- If a provider payload does not expose a stable unique id, stop and ask before inventing a surrogate.

### Files likely touched
- `server/routes/messaging-webhooks.ts`
- `server/routes/public.ts`
- `server/routes/messaging.ts`
- `site/server/holywater.ts`
- `server/messaging/service.ts`

### What to test
- The same inbound message id is deduped and does not create a second visible message.
- Distinct message ids with the same external contact/session identity remain distinct.
- The site chat keeps its existing message-id behavior and does not regress.

### How to validate
- Dedupe is keyed by message identity, not by contact/session identity.
- Duplicate transport retries do not create duplicate user-visible messages.
- The route map stays the same.

### Docs and memory
- Save the stage checkpoint.
- Record the exact identity rule so future agents do not reintroduce the fallback to `externalId`.

## Stage 4 - Support truth alignment and Azure residue cleanup
### What changes
- Align the support UI copy with the actual backend behavior.
- Default target: keep the current backend `503 openai_not_configured` behavior and remove the claim that the chat works offline.
- Normalize the `Agenda` tab label and related operational copy to Portuguese only; change text, not behavior or routes.
- Clean Azure residue only in the existing metadata and workflow files.
- Keep or remove the Azure workflow only after proving whether it still has a real consumer.

### Files likely touched
- `client/src/pages/Suporte.tsx`
- `server/routes/support.ts`
- `client/src/pages/Agenda.tsx`
- `client/src/components/DashboardLayout.tsx`
- `client/src/pages/Dashboard.tsx`
- `server/_core/index.ts`
- `package.json`
- `package-lock.json`
- `.github/workflows/deploy_appservice.yml`

### What to test
- The support page wording matches the backend truth.
- The `Agenda` tab and related labels are rendered in Portuguese without changing the route or calendar behavior.
- The support route still returns the documented 503 when the API key is absent.
- Azure wording is removed or neutralized without changing the production flow.

### How to validate
- The UI does not promise a mode the backend does not support.
- Azure residue is either removed or explicitly retained as a proven live consumer.
- No unrelated route or email behavior changes.

### Docs and memory
- Save the stage checkpoint.
- Record whether the Azure workflow was removed, retained, or moved to superseded status.

## Stage 5 - Validation, docs, memory, and closure
### What changes
- Run the relevant checks and tests for the touched surfaces.
- Update docs, memory, checklist, and plan index so they all say the same thing.
- Close the plan only when every item is either fixed or intentionally deferred with the decision recorded.

### Validation commands
- Root app: `npm run check`
- Root app: `npm run build`
- Root app tests: focused `vitest` coverage for the messaging and security paths that changed, if the touched code has a dedicated test target
- Site app: `cd site && npm run check`
- Site app: `cd site && npm run build`
- Site app tests: `cd site && npm run test` for the site-side router or bridge changes

### What to validate
- Human takeover no longer replays automation after it has already been assigned to a human.
- History binding stays on the active conversation.
- Site session enrichment reaches the backend before the first reply is created.
- Public inbound dedupe uses message identity, not session identity.
- Support text matches support route behavior.
- Azure residue is gone or deliberately documented.
- House-specific factual replies use the correct house context: Cervejaria Holy Water, Holy Water Jundiai, or Holy Water Sao Caetano do Sul.
- No mock, toy, or placeholder reply path is reachable from any live public channel.

### Docs and memory
- Save the final checkpoint.
- Update this plan, the checklist, `Memory/memory.md`, `Memory/memory.json`, and `Docs/Plans/README.md`.
- Mark the plan complete only after the documented state matches the validated state.

## Completion criteria
- The human takeover branch is deterministic and does not keep auto-replying after `needs_human` is already set.
- The reply context stays bound to the active conversation.
- Site chat enrichment is written before relay, not after it.
- Public inbound dedupe is based on message identity, not contact/session identity.
- Support UI and backend truth agree.
- Agenda copy is Portuguese-only in the existing `/agenda` surface and navigation labels.
- The three-house coverage is explicit and factual, with no invented shared menu or invented shared address.
- The same WhatsApp number can answer for all three houses using the right house context.
- No mock data, placeholder house data, or toy replies are used in live customer-facing flows.
- Every live house-specific answer resolves against an approved real source of truth.
- Azure residue is removed or explicitly preserved as a proven live consumer.
- No new route or second chat stack was introduced.
- Email DNS and mail transport remain untouched.
- Docs, checklist, and memory all agree with the saved plan and the current codebase state.
