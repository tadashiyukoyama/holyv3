import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  buildCoverageId,
  isPublicCustomerChannel,
} from "../../../../shared/contactCenter";
import {
  hasAmbiguity,
  isFallbackTrace,
  shouldAskClarification,
  shouldNotifyHuman,
  shouldNotifyManager,
} from "../../../../shared/contactCenterTrace";
import {
  mapLegacyConversationSignalToDecisionTrace,
  mapLegacyHandoffSignalToDecisionTrace,
  mapLegacyOperationalErrorSignalToDecisionTrace,
  mapLegacyReservationSignalToDecisionTrace,
} from "./legacyDecisionTraceAdapter";

describe("legacyDecisionTraceAdapter", () => {
  it("maps WhatsApp reservation conversations as public channel traces", () => {
    const trace = mapLegacyConversationSignalToDecisionTrace({
      conversationId: "conv-1",
      customerId: "cust-1",
      channel: "whatsapp",
      houseKey: "jundiai",
      detectedIntent: "reservation",
      confidence: 0.86,
      messageDirection: "inbound",
      messageText: "Quero reservar para sexta",
      coverageIds: [buildCoverageId("WA", "LEGACY_1")],
    });

    expect(trace.channel).toBe("whatsapp");
    expect(isPublicCustomerChannel(trace.channel)).toBe(true);
    expect(trace.primaryIntent).toBe("reservation");
  });

  it("preserves Instagram channel instance keys", () => {
    const trace = mapLegacyConversationSignalToDecisionTrace({
      conversationId: "conv-2",
      channel: "instagram",
      channelInstanceKey: "ig-scs",
      houseKey: "scs",
      detectedIntent: "general_request",
      confidence: 0.81,
      messageDirection: "inbound",
      messageText: "Tem horario hoje?",
      coverageIds: [buildCoverageId("IG", "LEGACY_2")],
    });

    expect(trace.channel).toBe("instagram");
    expect(trace.channelInstanceKey).toBe("ig-scs");
    expect(trace.houseKey).toBe("scs");
  });

  it("handles Site Chat without phone without breaking the trace", () => {
    const trace = mapLegacyConversationSignalToDecisionTrace({
      conversationId: "conv-3",
      channel: "site_chat",
      detectedIntent: "general_request",
      messageDirection: "inbound",
      messageText: "oi",
      coverageIds: [buildCoverageId("SITE", "LEGACY_3")],
    });

    expect(trace.channel).toBe("site_chat");
    expect(trace.customerId ?? null).toBeNull();
    expect(trace.primaryIntent).toBe("general_request");
  });

  it("uses unknown intent with warning when detectedIntent is absent", () => {
    const trace = mapLegacyConversationSignalToDecisionTrace({
      conversationId: "conv-4",
      channel: "whatsapp",
      messageDirection: "inbound",
      messageText: "Quero falar de algo",
      coverageIds: [buildCoverageId("WA", "LEGACY_4")],
    });

    expect(trace.primaryIntent).toBe("unknown");
    expect(trace.notes).toContain("intent_unknown");
  });

  it("defaults response mode to deterministic with warning when metadata is absent", () => {
    const trace = mapLegacyConversationSignalToDecisionTrace({
      conversationId: "conv-5",
      channel: "whatsapp",
      detectedIntent: "general_request",
      confidence: 0.9,
      messageDirection: "inbound",
      messageText: "Oi",
      coverageIds: [buildCoverageId("WA", "LEGACY_5")],
    });

    expect(trace.responseMode).toBe("deterministic");
    expect(trace.notes).toContain("response_mode_unknown");
  });

  it("marks low confidence traces for clarification", () => {
    const trace = mapLegacyConversationSignalToDecisionTrace({
      conversationId: "conv-6",
      channel: "whatsapp",
      detectedIntent: "general_request",
      confidence: 0.4,
      messageDirection: "inbound",
      messageText: "Tenho uma duvida",
      coverageIds: [buildCoverageId("WA", "LEGACY_6")],
    });

    expect(trace.ambiguityFlags).toContain("low_confidence_intent");
    expect(shouldAskClarification(trace)).toBe(true);
  });

  it("detects the ambiguous 8 pattern as clarification needed", () => {
    const trace = mapLegacyConversationSignalToDecisionTrace({
      conversationId: "conv-7",
      channel: "whatsapp",
      detectedIntent: "reservation",
      confidence: 0.86,
      messageDirection: "inbound",
      messageText: "Quero mesa 8",
      coverageIds: [buildCoverageId("WA", "LEGACY_7")],
    });

    expect(hasAmbiguity(trace)).toBe(true);
    expect(trace.ambiguityFlags).toEqual(expect.arrayContaining(["ambiguous_party_size"]));
  });

  it("flags reservation traces without houseKey", () => {
    const trace = mapLegacyReservationSignalToDecisionTrace({
      reservationId: "res-1",
      date: "2026-05-10",
      time: "20:00",
      partySize: 4,
      sourceChannel: "whatsapp",
      coverageIds: [buildCoverageId("RES", "LEGACY_1")],
    });

    expect(trace.ambiguityFlags).toContain("missing_house");
    expect(shouldAskClarification(trace)).toBe(true);
  });

  it("treats needs_human as human ownership and human handoff", () => {
    const trace = mapLegacyConversationSignalToDecisionTrace({
      conversationId: "conv-8",
      channel: "site_chat",
      detectedIntent: "general_request",
      status: "needs_human",
      messageDirection: "inbound",
      messageText: "Preciso de ajuda",
      coverageIds: [buildCoverageId("SITE", "LEGACY_8")],
    });

    expect(trace.owner).toBe("human");
    expect(shouldNotifyHuman(trace)).toBe(true);
  });

  it("treats manager_required as manager notification", () => {
    const trace = mapLegacyConversationSignalToDecisionTrace({
      conversationId: "conv-9",
      channel: "site_chat",
      detectedIntent: "manager_request",
      status: "manager_required",
      messageDirection: "inbound",
      messageText: "Quero gerente",
      coverageIds: [buildCoverageId("SITE", "LEGACY_9")],
    });

    expect(shouldNotifyManager(trace)).toBe(true);
  });

  it("maps provider errors to fallback traces", () => {
    const trace = mapLegacyOperationalErrorSignalToDecisionTrace({
      component: "messaging-provider",
      channel: "whatsapp",
      reason: "provider error on dispatch",
      providerStatus: "failed",
      customerFacingImpact: "cliente sem resposta",
      coverageIds: [buildCoverageId("EDGE", "LEGACY_1")],
    });

    expect(isFallbackTrace(trace)).toBe(true);
    expect(trace.fallbackReason).toBe("provider_error");
  });

  it("preserves coverage ids in the trace", () => {
    const coverageIds = [buildCoverageId("CRM", "LEGACY_2"), buildCoverageId("METRIC", "LEGACY_3")];
    const trace = mapLegacyHandoffSignalToDecisionTrace({
      conversationId: "conv-10",
      customerId: "cust-10",
      channel: "telegram_manager",
      requestedBy: "manager",
      reason: "manager_required",
      coverageIds,
    });

    expect(trace.coverageIds).toEqual(coverageIds);
  });

  it("does not depend on db env or external API in the module", () => {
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
});
