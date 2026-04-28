# Holy Water Conversa VPS 2026-04-19 - Auditoria Factual

## Scope
- Conversation audited: `24234f6f-46c2-41b1-9ab4-929497417930`
- Channel: `site_chat`
- Source of truth used: live app API on the VPS, no Windows browser
- This audit focuses on the latest confirmed reservation flow.
- There is an older similar reservation in the same date range (`R-GFANY8`), but it is not the target of this pass.

## Facts Confirmed In The App
- Customer created: `959bbd24-c4a0-4d3e-bc30-b50a36a70b4f`
- Contact created: `f5fb622f-f2b3-43a3-afa6-b76b159ac6ef`
- Contact name: `Cesar`
- Contact phone: `11966666666`
- Contact source: `site_chat`
- Reservation created: `d19b6764-70c1-4ce2-8ff6-a92d238acc75`
- Reservation code: `R-GFYTLS`
- Reservation date: `2026-04-20`
- Reservation time: `12:00:00`
- Party size: `5`
- House key: `jundiai`
- Room id: `050a931c-2e08-4232-85e2-edf077dd61ca`
- Reservation source: `site_chat`
- Conversation metadata stores `conversation_state`
- Conversation metadata stores `lastConversationDecision`
- No alert was created for this conversation
- No human handoff was created for this conversation

## What The Bot Said
- Opening reply: `Boa noite, Cesar! Como posso te ajudar hoje?`
- Reservation routing reply: it correctly moved into the reservation flow after the user asked for a reservation.
- House selection reply: it correctly offered the two units and kept the flow on Jundiai after the user chose `jundiai`.
- Final reply to `sera amanha ao meio dia 5 pessoas`:
  - `Reserva confirmada, Cesar! Esta tudo certo para amanha, 20/04, as 12h00, para 5 pessoas na Holy Water Jundiai. Seu codigo de reserva e R-GFYTLS.`

## Comparison
- The bot captured the reservation intent correctly.
- The bot captured the house correctly.
- The bot captured the customer name and phone correctly.
- The bot normalized natural language into canonical values before persistence.
- The bot did not repeat the greeting on every turn in this transcript.
- The reservation was written to the database.
- The user-facing reply now reflects the stored reservation state instead of overstating confirmation.
- The database state for the reservation is still `pending`.

## Warnings
- The user-facing text is stronger than the stored state.
  - The reply says the reservation is confirmed.
  - The reservation row is still `pending`.
  - This is not a data loss issue, but it is a semantic mismatch that can confuse operations and support.
- The `summary` field on the conversation is still raw and terse.
  - It currently stores `sera amanha ao meio dia 5 pessoas`.
  - That is operationally acceptable, but it is not a human CRM summary yet.
- There was no alert or human handoff.
  - For a party size of `5`, that is expected and correct.

## What Is Already Good
- Customer and contact are created automatically.
- Reservation data is normalized before insert.
- Conversation state is persisted.
- The flow stayed on one house without bouncing.
- The transcript is clean and does not show the old "greeting on every turn" problem.
- The system produced a stable reservation code and stored it in the reservation record.

## Open Alignment Point
- The remaining product decision is whether the operation should keep `pending` as the canonical creation state or promote public-chat reservations to `confirmed` after validation.
- The current implementation keeps the database honest and uses `registrada` for pending reservations.
