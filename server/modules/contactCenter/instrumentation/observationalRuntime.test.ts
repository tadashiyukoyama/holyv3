import fs from "node:fs";
import path from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { buildCoverageId } from "../../../../shared/contactCenter";
import { createDecisionTrace, type DecisionTrace } from "../../../../shared/contactCenterTrace";
import { createServiceCaseDraft } from "../../../../shared/contactCenterServiceCase";
import * as legacyServiceCaseAdapter from "./legacyServiceCaseAdapter";
import {
  isContactCenterObservationEnabled,
  runContactCenterObservation,
  safeRunContactCenterObservation,
  summarizeObservationForDebug,
} from "./observationalRuntime";

afterEach(() => {
  vi.restoreAllMocks();
});

describe("observationalRuntime", () => {
  it("returns observation_disabled by default", () => {
    expect(isContactCenterObservationEnabled()).toBe(false);
    expect(isContactCenterObservationEnabled({ enabled: true })).toBe(true);
    expect(isContactCenterObservationEnabled({ enabled: true, mode: "disabled" })).toBe(false);

    const output = safeRunContactCenterObservation({
      legacySignal: {
        conversationId: "conv-1",
        channel: "whatsapp",
        detectedIntent: "reservation",
        messageDirection: "inbound",
        messageText: "Quero reservar",
        coverageIds: [buildCoverageId("WA", "OBS_1")],
      },
      sourceComponent: "server/messaging/service.ingestPublicMessage",
      now: "2026-05-02T10:00:00.000Z",
    });

    expect(output.enabled).toBe(false);
    expect(output.droppedReason).toBe("observation_disabled");
    expect(output.decisionTrace).toBeUndefined();
    expect(output.serviceCaseDraft).toBeUndefined();
  });

  it("keeps disabled runs from creating trace or draft", () => {
    const buildSpy = vi.spyOn(legacyServiceCaseAdapter, "buildLegacyInstrumentationResult");
    const output = runContactCenterObservation({
      enabled: false,
      legacySignal: {
        conversationId: "conv-2",
        channel: "whatsapp",
        detectedIntent: "reservation",
        messageDirection: "inbound",
        messageText: "Quero reservar",
        coverageIds: [buildCoverageId("WA", "OBS_2")],
      },
      sourceComponent: "server/messaging/service.ingestPublicMessage",
      now: "2026-05-02T10:05:00.000Z",
      mode: "disabled",
    });

    expect(buildSpy).not.toHaveBeenCalled();
    expect(output.decisionTrace).toBeUndefined();
    expect(output.serviceCaseDraft).toBeUndefined();
    expect(output.droppedReason).toBe("observation_disabled");
  });

  it("creates a trace for reservation conversations when enabled", () => {
    const coverageIds = [buildCoverageId("WA", "OBS_3")];
    const output = runContactCenterObservation({
      enabled: true,
      legacySignal: {
        conversationId: "conv-3",
        customerId: "cust-3",
        channel: "whatsapp",
        channelInstanceKey: "wa-main",
        houseKey: "jundiai",
        detectedIntent: "reservation",
        confidence: 0.9,
        messageDirection: "inbound",
        messageText: "Quero reservar para sexta",
        coverageIds,
      },
      sourceComponent: "server/messaging/service.ingestPublicMessage",
      now: "2026-05-02T10:10:00.000Z",
    });

    expect(output.enabled).toBe(true);
    expect(output.decisionTrace?.channel).toBe("whatsapp");
    expect(output.decisionTrace?.primaryIntent).toBe("reservation");
    expect(output.decisionTrace?.channelInstanceKey).toBe("wa-main");
    expect(output.decisionTrace?.coverageIds).toEqual(coverageIds);
  });

  it("creates a service case draft for reservation signals", () => {
    const coverageIds = [buildCoverageId("RES", "OBS_4")];
    const output = runContactCenterObservation({
      enabled: true,
      legacySignal: {
        reservationId: "res-4",
        houseKey: "scs",
        customerId: "cust-4",
        conversationId: "conv-4",
        date: "2026-05-10",
        time: "20:00",
        partySize: 4,
        status: "open",
        sourceChannel: "whatsapp",
        coverageIds,
      },
      sourceComponent: "server/messaging/service.ingestPublicMessage",
      now: "2026-05-02T10:15:00.000Z",
    });

    expect(output.serviceCaseDraft?.type).toBe("reservation");
    expect(output.serviceCaseDraft?.coverageIds).toEqual(coverageIds);
  });

  it("creates a high priority complaint case for complaint signals", () => {
    const output = runContactCenterObservation({
      enabled: true,
      legacySignal: {
        conversationId: "conv-5",
        customerId: "cust-5",
        channel: "instagram",
        houseKey: "scs",
        detectedIntent: "complaint",
        confidence: 0.91,
        messageDirection: "inbound",
        messageText: "Quero reclamar",
        coverageIds: [buildCoverageId("CASE", "OBS_5")],
      },
      sourceComponent: "server/messaging/service.ingestPublicMessage",
      now: "2026-05-02T10:20:00.000Z",
    });

    expect(output.serviceCaseDraft?.type).toBe("complaint");
    expect(output.serviceCaseDraft?.priority).toBe("high");
  });

  it("safeRun returns observation_error when adapters fail", () => {
    vi.spyOn(legacyServiceCaseAdapter, "buildLegacyInstrumentationResult").mockImplementation(() => {
      throw new Error("boom");
    });

    const output = safeRunContactCenterObservation({
      enabled: true,
      legacySignal: {
        conversationId: "conv-6",
        channel: "site_chat",
        detectedIntent: "general_request",
        messageDirection: "inbound",
        messageText: "Oi",
        coverageIds: [buildCoverageId("SITE", "OBS_6")],
      },
      sourceComponent: "server/messaging/service.ingestPublicMessage",
      now: "2026-05-02T10:25:00.000Z",
    });

    expect(output.droppedReason).toBe("observation_error");
    expect(output.warnings).toContain("observation_error");
  });

  it("does not mutate the input", () => {
    const input = {
      enabled: true,
      legacySignal: {
        conversationId: "conv-7",
        customerId: "cust-7",
        channel: "whatsapp",
        houseKey: "jundiai",
        detectedIntent: "reservation",
        confidence: 0.88,
        messageDirection: "inbound",
        messageText: "Quero reservar sexta",
        coverageIds: [buildCoverageId("WA", "OBS_7")],
      },
      sourceComponent: "server/messaging/service.ingestPublicMessage",
      now: "2026-05-02T10:30:00.000Z",
    };
    const snapshot = structuredClone(input);

    runContactCenterObservation(input);

    expect(input).toEqual(snapshot);
  });

  it("summarizeObservationForDebug masks phone token and secret values", () => {
    const decisionTrace: DecisionTrace = createDecisionTrace({
      channel: "whatsapp",
      responseMode: "deterministic",
      primaryIntent: "complaint",
      owner: "system",
      confidence: 0.82,
      nextBestAction: "create_service_case",
      coverageIds: [buildCoverageId("CASE", "OBS_8")],
    });
    const serviceCaseDraft = createServiceCaseDraft({
      type: "complaint",
      title: "Telefone 5511999999999 token=abc123 secret=xyz456",
      summary: "Mensagem 5511999999999 token=abc123 secret=xyz456",
      sourceChannel: "whatsapp",
      priority: "high",
      coverageIds: [buildCoverageId("CASE", "OBS_8")],
    });

    const summary = summarizeObservationForDebug({
      enabled: true,
      decisionTrace,
      serviceCaseDraft,
      warnings: [],
      legacyComponents: ["legacyConversationSignal"],
    });

    expect(summary).not.toContain("5511999999999");
    expect(summary).not.toContain("token=abc123");
    expect(summary).not.toContain("secret=xyz456");
  });

  it("preserves legacy components and coverage ids", () => {
    const coverageIds = [buildCoverageId("WA", "OBS_9"), buildCoverageId("CRM", "OBS_10")];
    const output = runContactCenterObservation({
      enabled: true,
      legacySignal: {
        reservationId: "res-9",
        houseKey: "jundiai",
        customerId: "cust-9",
        conversationId: "conv-9",
        date: "2026-05-12",
        time: "20:30",
        partySize: 4,
        status: "open",
        sourceChannel: "whatsapp",
        coverageIds,
      },
      sourceComponent: "server/messaging/service.ingestPublicMessage",
      now: "2026-05-02T10:35:00.000Z",
    });

    expect(output.legacyComponents).toEqual(
      expect.arrayContaining([
        "server/messaging/service.ingestPublicMessage",
        "legacyReservationSignal",
      ])
    );
    expect(output.decisionTrace?.coverageIds).toEqual(coverageIds);
    expect(output.serviceCaseDraft?.coverageIds).toEqual(coverageIds);
    expect(output.timelineEvents?.every(event => event.coverageIds?.length === coverageIds.length)).toBe(true);
  });

  it("does not depend on server db env fetch axios or external APIs", () => {
    const files = [
      "server/modules/contactCenter/instrumentation/observationalRuntime.ts",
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
});
