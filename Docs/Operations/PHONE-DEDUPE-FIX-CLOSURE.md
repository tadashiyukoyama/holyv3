# Phone Dedupe Fix Closure

## Summary

The medium-severity Brazilian phone identity bug is now closed by two merged fixes:

- PR #63 centralized Brazilian phone canonicalization across customers, reservations, waitlist, messaging and Telegram manager.
- PR #64 preserved `input.phone` as the authoritative identity in the site-chat / reservationConversation flow.

## References

- PR #63: `fix(customers): canonicalize Brazilian phone matching`
- Merge commit: `72a0f41e2106639c01063c981e8db2f5b492bba5`
- PR #64: `fix(messaging): preserve site-chat phone identity`
- Merge commit: `b55a6b8ec0d6eafa3da73540b2b9d1a60219ea86`
- LAB commit validated in the final smoke: `b55a6b8ec0d6eafa3da73540b2b9d1a60219ea86`

## Final LAB Smoke

- Host: `holywater-lab-v2` / `45.39.210.196`
- Root: `/opt/holiwater-lab`
- App: healthy
- DB: healthy
- Route: `POST /api/public/site-chat`
- Smoke prefix: `SITE_CHAT_PHONE_FIX_2026_05_02_234500`

Equivalent BR phone formats tested:

- `+5511987654321`
- `5511987654321`
- `11 98765-4321`
- `11987654321`

Outcome:

- Same `customerId`: `85bd554c-0f10-4e4a-bf42-b1bec857390c`
- Same `contactId`: `35e1c608-1329-4c88-ad2d-557fb6f195ad`
- Same `conversationId`: `8d5b420f-1f63-414f-a71c-cbd52c83ebd9`
- Canonical phone stored: `5511987654321`
- Message digits in the text did not override `input.phone`
- No new duplicate customer was created

## Guardrails

- Existing duplicate LAB data was intentionally left untouched.
- Any cleanup of historic duplicates requires a separate approved gate.
- No migration, schema change, deploy outside the controlled LAB, Klaus access, real database access or secret exposure occurred.
