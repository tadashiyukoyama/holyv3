import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { buildCoverageId } from "./contactCenter";
import type { DecisionTraceId } from "./contactCenterTrace";
import {
  appendServiceCaseTimelineEvent,
  buildServiceCaseId,
  buildServiceCaseTimelineEventId,
  canTransitionServiceCaseStatus,
  createServiceCaseDraft,
  createServiceCaseFromDraft,
  createServiceCaseTimelineEvent,
  getServiceCasePriorityLabel,
  getServiceCaseTimelineEventLabel,
  getServiceCaseTypeLabel,
  isClosedServiceCaseStatus,
  isOpenServiceCaseStatus,
  linkDecisionTraceToServiceCase,
  linkLegacyComponentToServiceCase,
  redactServiceCaseForLog,
  shouldCreateServiceCaseForIntent,
  shouldNotifyManagerForServiceCase,
  summarizeServiceCase,
  transitionServiceCaseStatus,
} from "./contactCenterServiceCase";

describe("contact center service case contracts", () => {
  const createdAt = "2026-05-03T12:00:00.000Z";
  const updatedAt = "2026-05-03T12:05:00.000Z";
  const draftCoverageIds = [buildCoverageId("CASE", "RESERVA_001"), buildCoverageId("CRM", "CUSTOMER_001")];

  const draft = createServiceCaseDraft({
    type: "complaint",
    sourceChannel: "whatsapp",
    coverageIds: draftCoverageIds,
    initialTimelineEvent: {
      type: "case_created",
      at: createdAt,
      actor: "system",
      summary: "Protocolo criado",
      coverageIds: draftCoverageIds,
    },
  });

  const protocol = {
    code: "REC-20260503-0001",
    prefix: "REC" as const,
    sequence: 1,
    dateKey: "20260503",
    humanLabel: "Reclamação",
  };

  it("creates safe defaults for draft", () => {
    expect(draft.type).toBe("complaint");
    expect(draft.title).toBe("Reclamação");
    expect(draft.priority).toBe("normal");
    expect(draft.primaryIntent).toBe("unknown");
    expect(draft.coverageIds).toEqual(draftCoverageIds);
    expect(draft.initialTimelineEvent?.type).toBe("case_created");
  });

  it("creates a full service case from draft with protocol and initial timeline", () => {
    const serviceCase = createServiceCaseFromDraft({
      id: "case-001",
      draft,
      protocol,
      createdAt,
      updatedAt,
      owner: "system",
      currentFlowState: "collecting_details",
      metadata: {
        note: "context ok",
      },
    });

    expect(serviceCase.id).toBe(buildServiceCaseId("case-001"));
    expect(serviceCase.protocol.code).toBe("REC-20260503-0001");
    expect(serviceCase.protocol.prefix).toBe("REC");
    expect(serviceCase.timeline).toHaveLength(1);
    expect(serviceCase.timeline[0]?.type).toBe("case_created");
    expect(serviceCase.coverageIds).toEqual(draftCoverageIds);
    expect(serviceCase.createdAt).toBe(createdAt);
    expect(serviceCase.updatedAt).toBe(updatedAt);
    expect(serviceCase.owner).toBe("system");
  });

  it("does not mutate the original case when appending timeline events", () => {
    const serviceCase = createServiceCaseFromDraft({
      id: "case-002",
      draft,
      protocol,
      createdAt,
      updatedAt,
    });

    const event = createServiceCaseTimelineEvent({
      type: "internal_note_added",
      at: "2026-05-03T12:10:00.000Z",
      actor: "human",
      summary: "Nota interna adicionada",
      details: "Acompanhamento",
      coverageIds: draftCoverageIds,
    });

    const next = appendServiceCaseTimelineEvent(serviceCase, event);

    expect(serviceCase.timeline).toHaveLength(1);
    expect(next.timeline).toHaveLength(2);
    expect(next.timeline[1]).toEqual(event);
    expect(next.updatedAt).toBe(event.at);
  });

  it("accepts valid status transitions and blocks invalid ones", () => {
    const serviceCase = createServiceCaseFromDraft({
      id: "case-003",
      draft,
      protocol,
      createdAt,
      updatedAt,
    });

    expect(canTransitionServiceCaseStatus("new", "in_progress")).toBe(true);
    expect(canTransitionServiceCaseStatus("resolved", "in_progress")).toBe(false);

    const progressed = transitionServiceCaseStatus(serviceCase, "in_progress", {
      at: "2026-05-03T12:15:00.000Z",
      actor: "human",
      summary: "Caso em andamento",
      coverageIds: draftCoverageIds,
    });

    expect(progressed.status).toBe("in_progress");
    expect(progressed.timeline.at(-1)?.type).toBe("status_changed");

    expect(() =>
      transitionServiceCaseStatus(progressed, "new", {
        at: "2026-05-03T12:20:00.000Z",
        actor: "human",
      }),
    ).toThrow(/Invalid service case status transition/);
  });

  it("keeps resolved and cancelled as closed statuses, and the open set intact", () => {
    expect(isClosedServiceCaseStatus("resolved")).toBe(true);
    expect(isClosedServiceCaseStatus("cancelled")).toBe(true);
    expect(isClosedServiceCaseStatus("new")).toBe(false);

    expect(isOpenServiceCaseStatus("new")).toBe(true);
    expect(isOpenServiceCaseStatus("in_progress")).toBe(true);
    expect(isOpenServiceCaseStatus("waiting_customer")).toBe(true);
    expect(isOpenServiceCaseStatus("waiting_human")).toBe(true);
    expect(isOpenServiceCaseStatus("waiting_manager")).toBe(true);
    expect(isOpenServiceCaseStatus("reopened")).toBe(true);
    expect(isOpenServiceCaseStatus("resolved")).toBe(false);
  });

  it("notifies the manager for the expected high-priority cases", () => {
    expect(
      shouldNotifyManagerForServiceCase({
        type: "complaint",
        priority: "high",
        status: "new",
        currentFlowState: null,
        metadata: null,
      }),
    ).toBe(true);

    expect(
      shouldNotifyManagerForServiceCase({
        type: "manager_request",
        priority: "normal",
        status: "new",
        currentFlowState: null,
        metadata: null,
      }),
    ).toBe(true);

    expect(
      shouldNotifyManagerForServiceCase({
        type: "event_quote",
        priority: "urgent",
        status: "in_progress",
        currentFlowState: null,
        metadata: null,
      }),
    ).toBe(true);

    expect(
      shouldNotifyManagerForServiceCase({
        type: "job_application",
        priority: "normal",
        status: "new",
        currentFlowState: null,
        metadata: { requiresManager: true },
      }),
    ).toBe(true);

    expect(
      shouldNotifyManagerForServiceCase({
        type: "reservation",
        priority: "normal",
        status: "new",
        currentFlowState: null,
        metadata: null,
      }),
    ).toBe(false);
  });

  it("creates cases for the expected intents", () => {
    expect(shouldCreateServiceCaseForIntent("reservation")).toBe(true);
    expect(shouldCreateServiceCaseForIntent("reservation_change")).toBe(true);
    expect(shouldCreateServiceCaseForIntent("reservation_cancel")).toBe(true);
    expect(shouldCreateServiceCaseForIntent("complaint")).toBe(true);
    expect(shouldCreateServiceCaseForIntent("praise")).toBe(true);
    expect(shouldCreateServiceCaseForIntent("general_request")).toBe(true);
    expect(shouldCreateServiceCaseForIntent("event_quote")).toBe(true);
    expect(shouldCreateServiceCaseForIntent("job_application")).toBe(true);
    expect(shouldCreateServiceCaseForIntent("technical_issue")).toBe(true);
    expect(shouldCreateServiceCaseForIntent("manager_request")).toBe(true);
    expect(shouldCreateServiceCaseForIntent("waitlist")).toBe(false);
  });

  it("uses human labels instead of raw technical terms", () => {
    expect(getServiceCaseTypeLabel("technical_issue")).toBe("Problema técnico");
    expect(getServiceCasePriorityLabel("urgent")).toBe("Urgente");
    expect(getServiceCaseTimelineEventLabel("legacy_component_linked")).toBe("Componente legado vinculado");

    const summary = summarizeServiceCase({
      id: buildServiceCaseId("case-004"),
      protocol,
      type: "complaint",
      status: "waiting_manager",
      priority: "high",
      title: "Reclamação",
      sourceChannel: "whatsapp",
      owner: "system",
      coverageIds: draftCoverageIds,
      timeline: [],
      createdAt,
      updatedAt,
      houseKey: "scs",
      currentFlowState: "awaiting_manager",
      metadata: null,
    });

    expect(summary).toContain("Reclamação");
    expect(summary).toContain("SCS");
    expect(summary).toContain("aguardando gerente");
    expect(summary).not.toMatch(/provider_error|metadata|outside_business_hours|needs_human/i);
  });

  it("redacts phone, token, secret, and long metadata in logs", () => {
    const serviceCase = createServiceCaseFromDraft({
      id: "case-005",
      draft,
      protocol,
      createdAt,
      updatedAt,
      metadata: {
        phone: "+55 11 98765-4321",
        token: "abc123",
        secret: "xyz987",
        notes: `Linha longa ${"x".repeat(220)}`,
        nested: {
          details: "provider_error outside_business_hours metadata",
        },
      },
    });

    const redacted = redactServiceCaseForLog(serviceCase);
    const redactedJson = JSON.stringify(redacted);

    expect(redactedJson).not.toMatch(/98765|abc123|xyz987|provider_error|outside_business_hours|metadata/i);
    expect(JSON.stringify(redacted.metadata ?? {})).toContain("redacted");
  });

  it("links the decision trace and legacy components to the case", () => {
    const serviceCase = createServiceCaseFromDraft({
      id: "case-006",
      draft,
      protocol,
      createdAt,
      updatedAt,
    });

    const traceId = "DT-whatsapp-20260503" as DecisionTraceId;
    const withTrace = linkDecisionTraceToServiceCase(serviceCase, traceId, "Trace vinculado");
    const withLegacy = linkLegacyComponentToServiceCase(withTrace, "server/messaging/service.ts", "Legado rastreado");

    expect(withTrace.timeline.at(-1)?.type).toBe("decision_trace_linked");
    expect(withTrace.timeline.at(-1)?.decisionTraceId).toBe(traceId);
    expect(withLegacy.timeline.at(-1)?.type).toBe("legacy_component_linked");
    expect(withLegacy.timeline.at(-1)?.summary).toBe("Legado rastreado");
  });

  it("keeps coverage ids in the case and in timeline events", () => {
    const serviceCase = createServiceCaseFromDraft({
      id: "case-007",
      draft,
      protocol,
      createdAt,
      updatedAt,
    });

    const traceId = "DT-whatsapp-20260503" as DecisionTraceId;
    const linked = linkDecisionTraceToServiceCase(serviceCase, traceId, "Trace vinculado");
    const event = linked.timeline.at(-1);

    expect(linked.coverageIds).toEqual(draftCoverageIds);
    expect(event?.coverageIds).toEqual(draftCoverageIds);
  });

  it("does not depend on db, env, fetch, axios, or external api calls", () => {
    const source = readFileSync(new URL("./contactCenterServiceCase.ts", import.meta.url), "utf8");
    expect(source).not.toMatch(/server\/db/i);
    expect(source).not.toMatch(/process\.env/i);
    expect(source).not.toMatch(/\bfetch\s*\(/i);
    expect(source).not.toMatch(/\baxios\b/i);
  });

  it("keeps helper ids branded and deterministic", () => {
    expect(buildServiceCaseId("case-x")).toBe("case-x");
    expect(buildServiceCaseTimelineEventId("event-x")).toBe("event-x");
  });
});
