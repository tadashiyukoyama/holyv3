import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { buildCoverageId } from "../../../../shared/contactCenter";
import { shouldNotifyManagerForServiceCase } from "../../../../shared/contactCenterServiceCase";
import {
  buildLegacyInstrumentationResult,
  createLegacyLinkedTimelineEvent,
  mapLegacyConversationSignalToServiceCaseDraft,
  mapLegacyHandoffSignalToServiceCaseDraft,
  mapLegacyOperationalErrorSignalToServiceCaseDraft,
  mapLegacyReservationSignalToServiceCaseDraft,
  shouldCreateServiceCaseDraftFromLegacySignal,
} from "./legacyServiceCaseAdapter";

describe("legacyServiceCaseAdapter", () => {
  it("creates a reservation draft from a reservation signal", () => {
    const coverageIds = [buildCoverageId("RES", "LEGACY_1")];
    const result = buildLegacyInstrumentationResult({
      signal: {
        reservationId: "res-1",
        houseKey: "jundiai",
        customerId: "cust-1",
        conversationId: "conv-1",
        date: "2026-05-10",
        time: "20:00",
        partySize: 4,
        sourceChannel: "whatsapp",
        coverageIds,
        messageText: "Quero reservar",
      },
      at: "2026-05-01T10:00:00.000Z",
    });

    expect(result.serviceCaseDraft?.type).toBe("reservation");
    expect(result.serviceCaseDraft?.coverageIds).toEqual(coverageIds);
    expect(result.timelineEvents?.[0].type).toBe("legacy_component_linked");
  });

  it("creates a high priority complaint draft that notifies manager", () => {
    const result = buildLegacyInstrumentationResult({
      signal: {
        conversationId: "conv-2",
        customerId: "cust-2",
        channel: "whatsapp",
        houseKey: "scs",
        detectedIntent: "complaint",
        confidence: 0.88,
        messageDirection: "inbound",
        messageText: "Quero reclamar",
        coverageIds: [buildCoverageId("CASE", "LEGACY_2")],
      },
      at: "2026-05-01T10:05:00.000Z",
    });

    expect(result.serviceCaseDraft?.type).toBe("complaint");
    expect(result.serviceCaseDraft?.priority).toBe("high");
    expect(shouldNotifyManagerForServiceCase({
      type: result.serviceCaseDraft!.type,
      priority: result.serviceCaseDraft!.priority,
      status: "new",
      currentFlowState: null,
      metadata: null,
    })).toBe(true);
  });

  it("creates a praise draft with non-high priority", () => {
    const result = buildLegacyInstrumentationResult({
      signal: {
        conversationId: "conv-3",
        channel: "instagram",
        houseKey: "jundiai",
        detectedIntent: "praise",
        confidence: 0.9,
        messageDirection: "inbound",
        messageText: "Parabens pelo atendimento",
        coverageIds: [buildCoverageId("CASE", "LEGACY_3")],
      },
      at: "2026-05-01T10:10:00.000Z",
    });

    expect(result.serviceCaseDraft?.type).toBe("praise");
    expect(result.serviceCaseDraft?.priority).toBe("normal");
  });

  it("creates a job application draft", () => {
    const result = buildLegacyInstrumentationResult({
      signal: {
        conversationId: "conv-4",
        channel: "site_chat",
        detectedIntent: "job_application",
        confidence: 0.84,
        messageDirection: "inbound",
        messageText: "Quero trabalhar ai",
        coverageIds: [buildCoverageId("JOB", "LEGACY_4")],
      },
      at: "2026-05-01T10:15:00.000Z",
    });

    expect(result.serviceCaseDraft?.type).toBe("job_application");
  });

  it("creates a manager request draft that notifies manager", () => {
    const result = buildLegacyInstrumentationResult({
      signal: {
        conversationId: "conv-5",
        channel: "telegram_manager",
        requestedBy: "manager",
        reason: "manager_required",
        coverageIds: [buildCoverageId("TG", "LEGACY_5")],
      },
      at: "2026-05-01T10:20:00.000Z",
    });

    expect(result.serviceCaseDraft?.type).toBe("manager_request");
    expect(shouldNotifyManagerForServiceCase({
      type: result.serviceCaseDraft!.type,
      priority: result.serviceCaseDraft!.priority,
      status: "new",
      currentFlowState: "awaiting_manager",
      metadata: null,
    })).toBe(true);
  });

  it("creates a high priority technical issue draft when customer impact exists", () => {
    const result = buildLegacyInstrumentationResult({
      signal: {
        component: "messaging-provider",
        channel: "whatsapp",
        reason: "provider error",
        providerStatus: "failed",
        customerFacingImpact: "cliente sem retorno",
        coverageIds: [buildCoverageId("EDGE", "LEGACY_6")],
      },
      at: "2026-05-01T10:25:00.000Z",
    });

    expect(result.serviceCaseDraft?.type).toBe("technical_issue");
    expect(result.serviceCaseDraft?.priority).toBe("high");
  });

  it("does not create a draft for a harmless unknown conversation", () => {
    const result = buildLegacyInstrumentationResult({
      signal: {
        conversationId: "conv-7",
        channel: "site_chat",
        messageDirection: "inbound",
        messageText: "oi",
        coverageIds: [buildCoverageId("SITE", "LEGACY_7")],
      },
      at: "2026-05-01T10:30:00.000Z",
    });

    expect(result.serviceCaseDraft).toBeNull();
    expect(result.warnings).toContain("signal_incomplete");
  });

  it("preserves coverage ids in the draft", () => {
    const coverageIds = [buildCoverageId("CRM", "LEGACY_8"), buildCoverageId("METRIC", "LEGACY_9")];
    const draft = mapLegacyReservationSignalToServiceCaseDraft({
      reservationId: "res-8",
      houseKey: "scs",
      date: "2026-05-10",
      time: "20:30",
      partySize: 4,
      sourceChannel: "whatsapp",
      coverageIds,
    });

    expect(draft?.coverageIds).toEqual(coverageIds);
  });

  it("includes legacy component linked events when a draft is created", () => {
    const result = buildLegacyInstrumentationResult({
      signal: {
        reservationId: "res-9",
        houseKey: "jundiai",
        date: "2026-05-10",
        time: "20:30",
        partySize: 4,
        sourceChannel: "whatsapp",
        coverageIds: [buildCoverageId("RES", "LEGACY_10")],
      },
      at: "2026-05-01T10:35:00.000Z",
    });

    expect(result.timelineEvents?.some(event => event.type === "legacy_component_linked")).toBe(true);
  });

  it("creates a handoff event for a human handoff", () => {
    const result = buildLegacyInstrumentationResult({
      signal: {
        conversationId: "conv-10",
        channel: "site_chat",
        requestedBy: "customer",
        reason: "cliente pediu humano",
        coverageIds: [buildCoverageId("QUEUE", "LEGACY_11")],
      },
      at: "2026-05-01T10:40:00.000Z",
    });

    expect(result.timelineEvents?.some(event => event.type === "human_handoff_requested")).toBe(true);
  });

  it("creates a notification failure event for operational delivery errors", () => {
    const result = buildLegacyInstrumentationResult({
      signal: {
        component: "outbound-dispatch",
        channel: "whatsapp",
        reason: "delivery error",
        providerStatus: "failed",
        customerFacingImpact: "cliente sem aviso",
        coverageIds: [buildCoverageId("EDGE", "LEGACY_12")],
      },
      at: "2026-05-01T10:45:00.000Z",
    });

    expect(result.timelineEvents?.some(event => event.type === "notification_failed")).toBe(true);
  });

  it("redacts phone, token, and secret values in service case output", () => {
    const result = buildLegacyInstrumentationResult({
      signal: {
        conversationId: "conv-11",
        channel: "whatsapp",
        detectedIntent: "complaint",
        confidence: 0.9,
        messageDirection: "inbound",
        messageText: "me liga no 5511999999999 token=abc123 secret=xyz456",
        coverageIds: [buildCoverageId("CASE", "LEGACY_13")],
      },
      at: "2026-05-01T10:50:00.000Z",
    });

    const output = JSON.stringify(result);
    expect(output).not.toContain("5511999999999");
    expect(output).not.toContain("token=abc123");
    expect(output).not.toContain("secret=xyz456");
  });

  it("does not mutate the input signal", () => {
    const signal = {
      conversationId: "conv-12",
      channel: "whatsapp",
      detectedIntent: "general_request",
      confidence: 0.82,
      messageDirection: "inbound",
      messageText: "oi",
      coverageIds: [buildCoverageId("CRM", "LEGACY_14")],
    };
    const snapshot = structuredClone(signal);

    buildLegacyInstrumentationResult({
      signal,
      at: "2026-05-01T10:55:00.000Z",
    });

    expect(signal).toEqual(snapshot);
  });

  it("exposes the pure timeline event helper", () => {
    const event = createLegacyLinkedTimelineEvent(
      "legacyConversationSignal",
      "Componente legado observado",
      [buildCoverageId("EDGE", "LEGACY_15")],
      { at: "2026-05-01T11:00:00.000Z" },
    );

    expect(event.type).toBe("legacy_component_linked");
    expect(event.coverageIds).toEqual([buildCoverageId("EDGE", "LEGACY_15")]);
  });

  it("does not depend on db env fetch axios or external APIs", () => {
    const files = [
      "server/modules/contactCenter/instrumentation/legacyDecisionTraceAdapter.ts",
      "server/modules/contactCenter/instrumentation/legacyServiceCaseAdapter.ts",
      "server/modules/contactCenter/instrumentation/legacyInstrumentationTypes.ts",
      "server/modules/contactCenter/instrumentation/index.ts",
    ];

    for (const file of files) {
      const source = fs.readFileSync(path.join(process.cwd(), file), "utf8");
      expect(source).not.toMatch(/server\/db/);
      expect(source).not.toMatch(/process\.env/);
      expect(source).not.toMatch(/\bfetch\s*\(/);
      expect(source).not.toMatch(/\baxios\b/i);
    }
  });

  it("keeps coverage ids on timeline events", () => {
    const coverageIds = [buildCoverageId("WA", "LEGACY_16")];
    const result = buildLegacyInstrumentationResult({
      signal: {
        reservationId: "res-16",
        houseKey: "scs",
        date: "2026-05-10",
        time: "19:00",
        partySize: 2,
        sourceChannel: "whatsapp",
        coverageIds,
      },
      at: "2026-05-01T11:05:00.000Z",
    });

    expect(result.timelineEvents?.every(event => event.coverageIds?.length === coverageIds.length)).toBe(true);
  });
});
