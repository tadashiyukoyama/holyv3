# AI Hybrid Response Policy

The contact center uses a hybrid model: engine + AI + backend tools + guardrails.

## Modes

- deterministic
- ai
- hybrid
- fallback

## Rules

- the engine validates the rule
- AI humanizes and interprets
- backend executes the action
- the guard validates the final response
- every response must record the mode used
- every AI call must be traceable
- every fallback must include a fallbackReason

## Not allowed

- dry templates as the main experience
- invisible AI
- untraced responses
- "instant answer to everything"
- AI inventing coupon, menu, price, or hours
- AI promising an unvalidated reservation
- AI performing a critical action alone

## Design intent

Deterministic responses are allowed for safety and fallback, but they must not pretend to be AI when they are not.
