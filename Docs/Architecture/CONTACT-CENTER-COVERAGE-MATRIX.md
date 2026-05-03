# Contact Center Coverage Matrix

This matrix is a traceable inventory of the contact-center behavior that the Central Premium / AI Concierge Core must cover.

Status baseline for every row: `Planejado`.

Legend for short values:

- UI = should appear in the operational UI
- TG = should appear in Telegram
- CRM = should enrich Customer 360 / CRM
- Proto = needs a protocol / service case
- Notify = needs a notification / reminder / delivery event
- Smoke = needs a dedicated test or smoke

## A. WhatsApp

| ID | Area | Description | Channel | Risk | Expected experience | UI? | TG? | CRM? | Proto? | Notify? | Smoke? | Planned phase | Initial status |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| A01 | WhatsApp | Inbound transport, intent detection, and conversation opening for confirmations, reservations, queue, praise, and complaints. | whatsapp | High | Human, clear, no technical error strings. | Yes | Yes | Yes | Yes | No | Yes | Gate 3-4 | Planejado |
| A02 | WhatsApp | Outbound confirmation and reminder lifecycle with delivery tracking, retry, and viewed state when available. | whatsapp | High | Confirmation feels natural and safe, never fire-and-forget. | Yes | Yes | Yes | Yes | Yes | Yes | Gate 5 | Planejado |
| A03 | WhatsApp | Customer replies to a reminder or confirmation to change/cancel the reservation from the same thread. | whatsapp | High | Reply is understood as follow-up on the same case. | Yes | Yes | Yes | Yes | Yes | Yes | Gate 5-6 | Planejado |
| A04 | WhatsApp | Segmented campaigns, birthday nudges, recurrence offers, and global viewed semantics for the broadcast path. | whatsapp | Medium | Useful, respectful, no spammy technical content. | Yes | Yes | Yes | No | Yes | Yes | Gate 11 | Planejado |

## B. Instagram

| ID | Area | Description | Channel | Risk | Expected experience | UI? | TG? | CRM? | Proto? | Notify? | Smoke? | Planned phase | Initial status |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| B01 | Instagram | SCS and Jundiai must be distinguishable even if the channel code is the same. | instagram | High | The user and operator see a clear badge and unit context. | Yes | Yes | Yes | Yes | No | Yes | Gate 3-4 | Planejado |
| B02 | Instagram | Same customer can write from both instances; outbound must use the correct instanceKey / houseKey. | instagram | High | The journey stays consistent across instances. | Yes | Yes | Yes | Yes | Yes | Yes | Gate 4-6 | Planejado |
| B03 | Instagram | Misconfiguration or channel error must be visible without leaking internal technical details. | instagram | High | Operational error is translated to clear status. | Yes | Yes | No | No | Yes | Yes | Gate 5 | Planejado |
| B04 | Instagram | Inbox filters and badges must separate SCS and Jundiai conversations cleanly. | instagram | Medium | Manager can route and prioritize by unit. | Yes | Yes | Yes | No | No | Yes | Gate 8-10 | Planejado |

## C. Site Chat / Concierge

| ID | Area | Description | Channel | Risk | Expected experience | UI? | TG? | CRM? | Proto? | Notify? | Smoke? | Planned phase | Initial status |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| C01 | Site Chat | Anonymous visitor starts a concierge session and can ask about unit, hours, menu, and events. | site-chat | Medium | Feels like a helpful public concierge. | Yes | No | Yes | No | No | Yes | Gate 3-4 | Planejado |
| C02 | Site Chat | Visitor becomes identified by phone and can continue the journey into CRM / WhatsApp. | site-chat | High | Gentle phone capture, no hard technical language. | Yes | Yes | Yes | Yes | Yes | Yes | Gate 4-6 | Planejado |
| C03 | Site Chat | Quick replies, offline handling, and sent != viewed behavior. | site-chat | High | The UX stays honest about delivery and visibility. | Yes | Yes | Yes | Yes | Yes | Yes | Gate 5 | Planejado |
| C04 | Site Chat | Public reservation and protocol creation from the concierge flow. | site-chat | High | The concierge resolves or opens a real case, not a fake text reply. | Yes | Yes | Yes | Yes | Yes | Yes | Gate 4-6 | Planejado |

## D. Telegram Manager

| ID | Area | Description | Channel | Risk | Expected experience | UI? | TG? | CRM? | Proto? | Notify? | Smoke? | Planned phase | Initial status |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| D01 | Telegram | Alerts for complaints, human handoff, unanswered questions, docs, reports, and approvals. | telegram | High | Premium control room with cards, not raw logs. | Yes | Yes | Yes | Yes | Yes | Yes | Gate 8 | Planejado |
| D02 | Telegram | Manager takes over a conversation, replies through the original customer channel, and leaves the case later. | telegram | High | Ownership is explicit and reversible. | Yes | Yes | Yes | Yes | Yes | Yes | Gate 8-10 | Planejado |
| D03 | Telegram | Activate / deactivate reservations by unit, with Jundiai and SCS separated. | telegram | High | Action buttons are clear and governed. | Yes | Yes | Yes | Yes | Yes | Yes | Gate 8 | Planejado |
| D04 | Telegram | Consult protocol by code, customer name, or phone, and inspect the case timeline. | telegram | High | Search is fast and operationally useful. | Yes | Yes | Yes | Yes | No | Yes | Gate 9-10 | Planejado |
| D05 | Telegram | Segment campaigns: customer X on WhatsApp, birthdays, recurring customers, coupon holders, event audiences. | telegram | High | Manager can launch focused actions without guessing. | Yes | Yes | Yes | No | Yes | Yes | Gate 11 | Planejado |

## E. Reservations

| ID | Area | Description | Channel | Risk | Expected experience | UI? | TG? | CRM? | Proto? | Notify? | Smoke? | Planned phase | Initial status |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| E01 | Reservations | Create reservation with unit/date/time validation during collection, not only at the end. | multi | High | Clear, immediate feedback and alternatives. | Yes | Yes | Yes | Yes | Yes | Yes | Gate 2-6 | Planejado |
| E02 | Reservations | Update or cancel reservation with the same engine, same policy, and same audit path. | multi | High | The journey remains consistent after changes. | Yes | Yes | Yes | Yes | Yes | Yes | Gate 2-6 | Planejado |
| E03 | Reservations | Offer alternatives or queue when the reservation cannot be accepted. | multi | High | The customer still gets a path to resolution. | Yes | Yes | Yes | Yes | Yes | Yes | Gate 4-6 | Planejado |
| E04 | Reservations | Respect unit availability, capacity by tables, and max party size. | multi | High | No false promise is made. | Yes | Yes | Yes | Yes | Yes | Yes | Gate 2-6 | Planejado |
| E05 | Reservations | Confirmations and reminders are tied to the reservation identity and rescheduled when needed. | multi | High | No duplicate reminders. | Yes | Yes | Yes | Yes | Yes | Yes | Gate 5 | Planejado |

## F. Queue

| ID | Area | Description | Channel | Risk | Expected experience | UI? | TG? | CRM? | Proto? | Notify? | Smoke? | Planned phase | Initial status |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| F01 | Queue | Enter queue, check status, get called, or desist. | multi | High | Queue feels like a real alternative, not a dead end. | Yes | Yes | Yes | Yes | Yes | Yes | Gate 4-6 | Planejado |
| F02 | Queue | Queue must be unit-aware and linked to the customer record. | multi | High | The queue preserves context. | Yes | Yes | Yes | Yes | Yes | Yes | Gate 4-6 | Planejado |
| F03 | Queue | Queue is offered when reservation is blocked by policy or capacity. | multi | High | The system suggests the next best option. | Yes | Yes | Yes | Yes | Yes | Yes | Gate 4-6 | Planejado |
| F04 | Queue | Queue status should be visible in the operational inbox and, when relevant, Telegram. | multi | Medium | Operators and manager know what is waiting. | Yes | Yes | Yes | Yes | Yes | Yes | Gate 8-10 | Planejado |

## G. Protocols / Service Cases

| ID | Area | Description | Channel | Risk | Expected experience | UI? | TG? | CRM? | Proto? | Notify? | Smoke? | Planned phase | Initial status |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| G01 | Protocols | Reservation, complaint, praise, request, event, and budget cases. | multi | High | The case is searchable and resolvable. | Yes | Yes | Yes | Yes | Yes | Yes | Gate 4 | Planejado |
| G02 | Protocols | Work with us flow with application collection and confirmation. | multi | High | The candidate gets a clear response. | Yes | Yes | Yes | Yes | Yes | Yes | Gate 4-6 | Planejado |
| G03 | Protocols | Technical problem or talk-to-manager case with escalation and ownership. | multi | High | The customer sees a real path to help. | Yes | Yes | Yes | Yes | Yes | Yes | Gate 4-8 | Planejado |
| G04 | Protocols | Protocol search by code, name, or phone from UI and Telegram. | multi | Medium | Search must be fast and practical. | Yes | Yes | Yes | Yes | No | Yes | Gate 4-10 | Planejado |
| G05 | Protocols | Lifecycle and timeline visible until resolution or cancellation. | multi | High | Every case has a state and a next step. | Yes | Yes | Yes | Yes | Yes | Yes | Gate 4-6 | Planejado |

## H. Trabalhe Conosco

| ID | Area | Description | Channel | Risk | Expected experience | UI? | TG? | CRM? | Proto? | Notify? | Smoke? | Planned phase | Initial status |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| H01 | Trabalhe Conosco | Collect name, phone, area, and optional experience. | multi | Medium | Simple and respectful form-like dialogue. | Yes | Yes | Yes | Yes | Yes | Yes | Gate 4-6 | Planejado |
| H02 | Trabalhe Conosco | Create a protocol and send confirmation to the candidate. | multi | High | Candidate knows their application was received. | Yes | Yes | Yes | Yes | Yes | Yes | Gate 4-6 | Planejado |
| H03 | Trabalhe Conosco | Notify Telegram manager and preserve a future candidate list. | multi | High | Hiring intake becomes operationally visible. | Yes | Yes | Yes | Yes | Yes | Yes | Gate 8-11 | Planejado |

## I. Coupons

| ID | Area | Description | Channel | Risk | Expected experience | UI? | TG? | CRM? | Proto? | Notify? | Smoke? | Planned phase | Initial status |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| I01 | Coupons | Customer asks for a coupon by unit or campaign. | multi | High | The answer is helpful and does not invent a coupon. | Yes | Yes | Yes | No | No | Yes | Gate 9-11 | Planejado |
| I02 | Coupons | Active vs expired coupons and recurring / birthday offers. | multi | High | The customer gets a valid offer or a clear no. | Yes | Yes | Yes | No | Yes | Yes | Gate 9-11 | Planejado |
| I03 | Coupons | Coupon used in reservation or campaign must enrich CRM. | multi | Medium | Marketing and operations stay connected. | Yes | Yes | Yes | Yes | Yes | Yes | Gate 9-11 | Planejado |
| I04 | Coupons | AI must never invent coupon values, rules, or scope. | multi | High | The response stays trustworthy. | Yes | Yes | Yes | No | No | Yes | Gate 7-12 | Planejado |

## J. CRM / Customer 360

| ID | Area | Description | Channel | Risk | Expected experience | UI? | TG? | CRM? | Proto? | Notify? | Smoke? | Planned phase | Initial status |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| J01 | CRM | Unique customer identity across WhatsApp, Instagram SCS, Instagram Jundiai, and Site Chat. | multi | High | No duplicate identity by channel. | Yes | Yes | Yes | No | No | Yes | Gate 9 | Planejado |
| J02 | CRM | History of reservations, queue, complaints, praise, and protocols. | multi | High | The profile explains the relationship. | Yes | Yes | Yes | Yes | Yes | Yes | Gate 9 | Planejado |
| J03 | CRM | Filters by unit, recurrence, birthday, tags, coupon, event, and last visit. | multi | Medium | The manager can segment quickly. | Yes | Yes | Yes | No | No | Yes | Gate 9-11 | Planejado |
| J04 | CRM | Preferred unit, restrictions, notes, and last support touch. | multi | Medium | The next interaction is smarter. | Yes | Yes | Yes | No | No | Yes | Gate 9 | Planejado |
| J05 | CRM | Campaigns received and used coupons must be visible in the same profile. | multi | Medium | Marketing data and service data stay together. | Yes | Yes | Yes | No | Yes | Yes | Gate 9-11 | Planejado |

## K. Situations not so common

| ID | Area | Description | Channel | Risk | Expected experience | UI? | TG? | CRM? | Proto? | Notify? | Smoke? | Planned phase | Initial status |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| K01 | Weird cases | Name confused with time, time confused with quantity, and bare "8" that needs confirmation. | multi | High | Ask, do not assume. | Yes | Yes | Yes | Yes | No | Yes | Gate 6 | Planejado |
| K02 | Weird cases | Tomorrow near midnight, Friday without date, and date / hour ambiguity. | multi | High | The system validates immediately and gently. | Yes | Yes | Yes | Yes | No | Yes | Gate 6 | Planejado |
| K03 | Weird cases | Customer changes unit or time after collecting the first choice. | multi | High | The flow updates without losing context. | Yes | Yes | Yes | Yes | Yes | Yes | Gate 4-7 | Planejado |
| K04 | Weird cases | Customer cancels after reminder or says "ok" without context. | multi | High | The orchestrator asks for confirmation instead of guessing. | Yes | Yes | Yes | Yes | Yes | Yes | Gate 5-7 | Planejado |
| K05 | Weird cases | Audio, image, WhatsApp + Instagram at the same time. | multi | High | The system keeps one customer and one resolution path. | Yes | Yes | Yes | Yes | Yes | Yes | Gate 3-9 | Planejado |
| K06 | Weird cases | Duplicate webhook, AI and human answering together, late manager approval. | multi | High | Ownership stays single and auditable. | Yes | Yes | Yes | Yes | Yes | Yes | Gate 3-10 | Planejado |
| K07 | Weird cases | Channel loses configuration, confirmation fails, reminder fails. | multi | High | The failure is visible and recoverable. | Yes | Yes | Yes | Yes | Yes | Yes | Gate 5-8 | Planejado |
| K08 | Weird cases | Aggressive customer or customer asking for a human outside business hours. | multi | High | The response stays respectful and safe. | Yes | Yes | Yes | Yes | Yes | Yes | Gate 3-8 | Planejado |
| K09 | Weird cases | Technical terms, provider errors, and channel-not-ready states. | multi | High | Users see operational language, not raw internals. | Yes | Yes | No | No | No | Yes | Gate 3-8 | Planejado |
| K10 | Weird cases | Dual-channel identity conflicts across public channels. | multi | High | The profile remains deduplicated. | Yes | Yes | Yes | Yes | Yes | Yes | Gate 3-9 | Planejado |

## L. Metrics

| ID | Area | Description | Channel | Risk | Expected experience | UI? | TG? | CRM? | Proto? | Notify? | Smoke? | Planned phase | Initial status |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| L01 | Metrics | Conversations received, resolved by AI, escalated to human, and assumed by manager. | multi | Medium | The team sees resolution performance, not vanity metrics. | Yes | Yes | Yes | No | No | Yes | Gate 12 | Planejado |
| L02 | Metrics | Time to first response and time to resolution. | multi | Medium | Operations can see bottlenecks. | Yes | Yes | No | No | No | Yes | Gate 12 | Planejado |
| L03 | Metrics | Reservations by channel, cancellations, queues, and protocols opened. | multi | Medium | The business sees where demand comes from. | Yes | Yes | Yes | Yes | Yes | Yes | Gate 12 | Planejado |
| L04 | Metrics | Confirmations, reminders, viewed, failed delivery, campaigns, and coupon usage. | multi | Medium | Delivery and marketing become measurable. | Yes | Yes | Yes | No | Yes | Yes | Gate 12 | Planejado |
| L05 | Metrics | Unusual cases, reopens, and unresolved conversations. | multi | Medium | Risk surfaces early. | Yes | Yes | Yes | Yes | Yes | Yes | Gate 12 | Planejado |
