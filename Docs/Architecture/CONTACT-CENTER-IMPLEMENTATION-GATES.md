# Contact Center Implementation Gates

This document defines the sequence of implementation.
Codex must read the whole plan, but execute only the gate explicitly authorized by the user.

## Gate 1 - Documentation official

- objective: define the product and architecture
- scope: docs only
- tests: none beyond doc validation
- acceptance: the master plan is clear and traceable

## Gate 2 - Shared contracts

- objective: add shared types and helpers
- scope: contract files only
- forbidden: UI and runtime behavior changes

## Gate 3 - Trace of decision

- objective: record intent, state, risk, and ownership
- scope: orchestrator trace model, legacy migration map, and anti-parallelism rules
- status: started
- deliverables:
  - Decision Trace contracts
  - legacy migration map
  - anti-parallelism rule
- references:
  - [shared/contactCenterTrace.ts](../../shared/contactCenterTrace.ts)
  - [CONTACT-CENTER-LEGACY-MIGRATION-MAP.md](CONTACT-CENTER-LEGACY-MIGRATION-MAP.md)

## Gate 4A - Service case / protocol minimum contract

- objective: define the shared protocol model without creating runtime behavior
- scope: shared service case contracts and pure helpers
- status: started
- deliverables:
  - Service Case contracts
  - service case helpers
  - trace and legacy-link compatibility
- references:
  - [shared/contactCenterServiceCase.ts](../../shared/contactCenterServiceCase.ts)

## Gate 4B-1 - Observational runtime instrumentation

- objective: map legacy runtime signals into official trace and service-case contracts without wiring runtime behavior
- scope: pure observational adapters only
- status: started
- deliverables:
  - legacy decision-trace adapter
  - legacy service-case adapter
  - pure instrumentation index
- references:
  - [server/modules/contactCenter/instrumentation/index.ts](../../server/modules/contactCenter/instrumentation/index.ts)
  - [CONTACT-CENTER-LEGACY-MIGRATION-MAP.md](CONTACT-CENTER-LEGACY-MIGRATION-MAP.md)

## Gate 4B-2 - Safe observational runtime wiring

- objective: wire observational adapters into a safe runtime ingress point without changing customer-facing behavior
- scope: minimal runtime hook, default-off observation, no persistence
- status: started
- deliverables:
  - observational runtime contract
  - safe off-switch defaulting to OFF
  - regression proof that runtime behavior stays neutral
- references:
  - [server/modules/contactCenter/instrumentation/index.ts](../../server/modules/contactCenter/instrumentation/index.ts)
  - [server/modules/contactCenter/instrumentation/observationalRuntime.ts](../../server/modules/contactCenter/instrumentation/observationalRuntime.ts)
  - [CONTACT-CENTER-LEGACY-MIGRATION-MAP.md](CONTACT-CENTER-LEGACY-MIGRATION-MAP.md)

## Gate 4B-3 - Observational runtime smoke / regression

- objective: prove the runtime hook is neutral when observation stays OFF
- scope: validation-only tests and smoke evidence, no runtime wiring changes
- status: approved for execution
- deliverables:
  - neutral smoke regression for `ingestPublicMessage`
  - channel parity smoke for public channels
  - proof that the observational output is ignored by the main flow
  - no delivery, persistence, state, or reply change
- references:
  - [server/messaging/service.test.ts](../../server/messaging/service.test.ts)
  - [server/modules/contactCenter/instrumentation/observationalRuntime.test.ts](../../server/modules/contactCenter/instrumentation/observationalRuntime.test.ts)
  - [CONTACT-CENTER-LEGACY-MIGRATION-MAP.md](CONTACT-CENTER-LEGACY-MIGRATION-MAP.md)

## Gate 4 - Minimum service case / protocol

- objective: make protocol a first-class entity
- scope: case model, list, and lookup

## Gate 4C-0 - Service case / protocol spec lock

- objective: freeze the official protocol and service-case contract before any read model or runtime implementation
- scope: docs only, spec lock only
- status: started
- deliverables:
  - service case / protocol spec lock
  - derived vs canonical contract boundary
  - protocol code rules
  - anti-improviso rules
  - read-model planning constraints
- references:
  - [CONTACT-CENTER-SERVICE-CASE-PROTOCOL-SPEC.md](CONTACT-CENTER-SERVICE-CASE-PROTOCOL-SPEC.md)
  - [shared/contactCenterServiceCase.ts](../../shared/contactCenterServiceCase.ts)

## Gate 4C-1 - Pure service case read model

- objective: build the pure derived read model from fixtures only, without endpoint, runtime, or database access
- scope: backend module only, pure functions and fixtures tests
- status: started
- deliverables:
  - local read model types
  - protocol code builder
  - status, type, priority and timeline mappings
  - list and lookup helpers
  - module README
- references:
  - [server/modules/contactCenter/serviceCases/README.md](../../server/modules/contactCenter/serviceCases/README.md)
  - [CONTACT-CENTER-SERVICE-CASE-PROTOCOL-SPEC.md](CONTACT-CENTER-SERVICE-CASE-PROTOCOL-SPEC.md)

## Gate 4C-2 - Query adapter read-only

- objective: adapt existing conversation, contact, message, reservation and alert rows into pure read-model inputs
- scope: backend module only, read-only query adapter, fixtures tests
- status: started
- deliverables:
  - read-only query adapter
  - row-to-input mappers
  - list and lookup helpers over projected cases
  - deterministic filtering and pagination limits
- references:
  - [server/modules/contactCenter/serviceCases/README.md](../../server/modules/contactCenter/serviceCases/README.md)
  - [server/modules/contactCenter/serviceCases/index.ts](../../server/modules/contactCenter/serviceCases/index.ts)
  - [CONTACT-CENTER-SERVICE-CASE-PROTOCOL-SPEC.md](CONTACT-CENTER-SERVICE-CASE-PROTOCOL-SPEC.md)

## Gate 4C-3A - Read-only endpoint contract spec

- objective: freeze the official read-only endpoint contract before any implementation
- scope: docs only, spec lock only
- status: started
- deliverables:
  - endpoint contract spec
  - authorization rules
  - query param contract
  - response and error shapes
  - security and anti-improviso rules
- references:
  - [CONTACT-CENTER-SERVICE-CASE-ENDPOINTS-SPEC.md](CONTACT-CENTER-SERVICE-CASE-ENDPOINTS-SPEC.md)
  - [CONTACT-CENTER-SERVICE-CASE-PROTOCOL-SPEC.md](CONTACT-CENTER-SERVICE-CASE-PROTOCOL-SPEC.md)
  - [server/modules/contactCenter/serviceCases/index.ts](../../server/modules/contactCenter/serviceCases/index.ts)

## Gate 4C-3B - Read-only service case endpoints

- objective: implement GET-only service case endpoints on top of the spec-locked read model
- scope: backend route wiring and endpoint adapter only, read-only
- status: started
- deliverables:
  - `GET /api/messaging/service-cases`
  - `GET /api/messaging/service-cases/by-protocol/:protocolCode`
  - `GET /api/messaging/service-cases/:id`
  - endpoint service adapter
  - route-level validation and RBAC reuse
- references:
  - [CONTACT-CENTER-SERVICE-CASE-ENDPOINTS-SPEC.md](CONTACT-CENTER-SERVICE-CASE-ENDPOINTS-SPEC.md)
  - [CONTACT-CENTER-SERVICE-CASE-PROTOCOL-SPEC.md](CONTACT-CENTER-SERVICE-CASE-PROTOCOL-SPEC.md)
  - [server/modules/contactCenter/serviceCases/endpointService.ts](../../server/modules/contactCenter/serviceCases/endpointService.ts)
  - [server/routes/messaging.ts](../../server/routes/messaging.ts)

## Gate 4C-4 - Read-only endpoint smoke / regression

- objective: prove the read-only service case endpoints are neutral and do not change product behavior
- scope: validation-only tests and regression evidence, no runtime or route changes
- status: started
- deliverables:
  - auth and role smoke coverage
  - list and lookup smoke coverage
  - no-write / no-dispatch / no-telemetry regression proof
  - reservation-scope regression proof
- references:
  - [server/routes/messaging.test.ts](../../server/routes/messaging.test.ts)
  - [server/modules/contactCenter/serviceCases/endpointService.test.ts](../../server/modules/contactCenter/serviceCases/endpointService.test.ts)
  - [CONTACT-CENTER-SERVICE-CASE-ENDPOINTS-SPEC.md](CONTACT-CENTER-SERVICE-CASE-ENDPOINTS-SPEC.md)

## Gate 5 - Notification and reminder

- objective: confirmations, reminders, retries, and delivery status
- scope: outbox and policy

## Gate 6 - Extraction / validation / confirmation

- objective: candidate fields, confidence, and immediate rejection
- scope: parsing and validation helpers

## Gate 7 - Conversation Orchestrator

- objective: route intent and ownership
- scope: orchestration engine

## Gate 8 - Telegram Manager Experience

- objective: premium managerial surface
- scope: Telegram approval and takeover UI

## Gate 9 - CRM / Customer 360

- objective: unify customer identity and history
- scope: customer profile and filters

## Gate 10 - Operator Inbox Premium

- objective: resolution-first inbox
- scope: operator UI and filters

## Gate 11 - Segmentation and campaigns

- objective: target audiences by behavior and unit
- scope: campaign selection and delivery

## Gate 12 - Metrics

- objective: measure resolution, handoff, delivery, and campaign effectiveness
- scope: analytics and reports
