import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  createDecisionTrace,
  hasAmbiguity,
  isAiInvolved,
  isFallbackTrace,
  redactDecisionTraceForLog,
  shouldAskClarification,
  shouldNotifyHuman,
  shouldNotifyManager,
  summarizeDecisionTrace,
} from "./contactCenterTrace";
import { buildCoverageId, isManagerChannel, isPublicCustomerChannel } from "./contactCenter";

describe("contact center decision trace contracts", () => {
  it("creates safe defaults", () => {
    const trace = createDecisionTrace({ channel: "whatsapp" });

    expect(trace.channel).toBe("whatsapp");
    expect(trace.owner).toBe("ai");
    expect(trace.responseMode).toBe("deterministic");
    expect(trace.primaryIntent).toBe("unknown");
    expect(trace.confidence).toBe(0);
    expect(trace.nextBestAction).toBe("no_action");
    expect(trace.fieldCandidates).toEqual([]);
    expect(trace.ambiguityFlags).toEqual([]);
    expect(trace.coverageIds).toEqual([]);
    expect(trace.notes).toBeNull();
    expect(trace.id.startsWith("DT-whatsapp-")).toBe(true);
  });

  it("asks for clarification when a critical field is ambiguous", () => {
    const trace = createDecisionTrace({
      channel: "whatsapp",
      primaryIntent: "reservation",
      confidence: 0.94,
      fieldCandidates: [
        {
          field: "time",
          value: "segunda",
          confidence: 0.94,
          evidence: "cliente falou segunda",
          source: "message",
          needsConfirmation: true,
          validationStatus: "ambiguous",
        },
      ],
      ambiguityFlags: ["ambiguous_time"],
      nextBestAction: "ask_clarification",
    });

    expect(hasAmbiguity(trace)).toBe(true);
    expect(shouldAskClarification(trace)).toBe(true);
  });

  it("asks for clarification when confidence is too low", () => {
    const trace = createDecisionTrace({
      channel: "whatsapp",
      confidence: 0.42,
      nextBestAction: "reply_with_answer",
    });

    expect(shouldAskClarification(trace)).toBe(true);
  });

  it("marks AI involvement for ai and hybrid response modes", () => {
    expect(isAiInvolved(createDecisionTrace({ channel: "whatsapp", responseMode: "ai" }))).toBe(true);
    expect(isAiInvolved(createDecisionTrace({ channel: "whatsapp", responseMode: "hybrid" }))).toBe(true);
    expect(isAiInvolved(createDecisionTrace({ channel: "whatsapp", responseMode: "deterministic" }))).toBe(false);
  });

  it("detects fallback traces by mode and fallback reason", () => {
    expect(isFallbackTrace(createDecisionTrace({ channel: "whatsapp", responseMode: "fallback" }))).toBe(true);
    expect(
      isFallbackTrace(
        createDecisionTrace({
          channel: "whatsapp",
          responseMode: "deterministic",
          fallbackReason: "provider_error",
        }),
      ),
    ).toBe(true);
  });

  it("routes human handoff and manager handoff correctly", () => {
    expect(
      shouldNotifyHuman(
        createDecisionTrace({
          channel: "whatsapp",
          handoffReason: "customer_requested_human",
        }),
      ),
    ).toBe(true);

    expect(
      shouldNotifyManager(
        createDecisionTrace({
          channel: "telegram_manager",
          handoffReason: "manager_required",
        }),
      ),
    ).toBe(true);

    expect(
      shouldNotifyManager(
        createDecisionTrace({
          channel: "telegram_manager",
          managerAction: "assume_conversation",
        }),
      ),
    ).toBe(true);
  });

  it("summarizes the trace in human language without technical raw terms", () => {
    const trace = createDecisionTrace({
      channel: "whatsapp",
      owner: "ai",
      responseMode: "hybrid",
      primaryIntent: "reservation",
      flowState: "validating_availability",
      nextBestAction: "validate_reservation_window",
      fallbackReason: "provider_error",
      handoffReason: "customer_requested_human",
      notes: "provider_error outside_business_hours metadata token=abc123",
    });

    const summary = summarizeDecisionTrace(trace);

    expect(summary).toContain("IA");
    expect(summary).toContain("reserva");
    expect(summary).not.toMatch(/provider_error/i);
    expect(summary).not.toMatch(/outside_business_hours/i);
    expect(summary).not.toMatch(/metadata/i);
  });

  it("redacts sensitive content from logs", () => {
    const trace = createDecisionTrace({
      channel: "whatsapp",
      fieldCandidates: [
        {
          field: "phone",
          value: "+55 11 98765-4321",
          confidence: 0.61,
          evidence: "cliente informou +55 11 98765-4321 token=abc123 secret=xyz987",
          source: "message",
          needsConfirmation: true,
          validationStatus: "ambiguous",
          reason: "token=abc123 secret=xyz987",
        },
      ],
      notes: "contacte +55 11 98765-4321 token=abc123 secret=xyz987 metadata",
    });

    const redacted = redactDecisionTraceForLog(trace);
    const redactedEvidence = redacted.fieldCandidates[0]?.evidence ?? "";
    const redactedReason = redacted.fieldCandidates[0]?.reason ?? "";
    const redactedNotes = redacted.notes ?? "";

    expect(redactedNotes).not.toMatch(/98765|abc123|xyz987|metadata/i);
    expect(redactedEvidence).not.toMatch(/98765|abc123|xyz987/i);
    expect(redactedReason).not.toMatch(/abc123|xyz987/i);
    expect(redactedEvidence.length).toBeLessThanOrEqual(120);
  });

  it("preserves traceability coverage ids", () => {
    const trace = createDecisionTrace({
      channel: "telegram_manager",
      coverageIds: [
        buildCoverageId("TG", "DECISION_TRACE_001"),
        buildCoverageId("CRM", "CUSTOMER_360_002"),
      ],
    });

    expect(trace.coverageIds).toEqual([
      "TG-DECISION_TRACE_001",
      "CRM-CUSTOMER_360_002",
    ]);
  });

  it("does not depend on server db, env, or external api calls", () => {
    const source = readFileSync(new URL("./contactCenterTrace.ts", import.meta.url), "utf8");

    expect(source).not.toMatch(/server\/db/i);
    expect(source).not.toMatch(/process\.env/i);
    expect(source).not.toMatch(/\bfetch\s*\(/i);
    expect(source).not.toMatch(/\baxios\b/i);
  });

  it("keeps public and manager channels distinct", () => {
    expect(isPublicCustomerChannel("whatsapp")).toBe(true);
    expect(isManagerChannel("telegram_manager")).toBe(true);
  });
});
