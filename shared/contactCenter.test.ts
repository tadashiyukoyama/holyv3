import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  AI_RESPONSE_MODES,
  COVERAGE_ID_PREFIXES,
  CONTACT_CENTER_CHANNELS,
  MANAGER_ACTIONS,
  NOTIFICATION_DELIVERY_STATUSES,
  PROTOCOL_CODE_PREFIXES,
  PUBLIC_CUSTOMER_CHANNELS,
  SERVICE_CASE_STATUSES,
  buildCoverageId,
  buildProtocolCode,
  getAiResponseModeLabel,
  getManagerActionLabel,
  getNotificationStatusLabel,
  getServiceCaseStatusLabel,
  isCriticalField,
  isManagerChannel,
  isPublicCustomerChannel,
  isRetryableNotificationStatus,
  isProtocolCode,
  isProtocolCodePrefix,
  isTerminalServiceCaseStatus,
  requiresHumanReadableLabel,
  shouldConfirmFieldCandidate,
} from "./contactCenter";

describe("contact center shared contracts", () => {
  it("treats whatsapp, instagram, and site chat as public customer channels", () => {
    for (const channel of PUBLIC_CUSTOMER_CHANNELS) {
      expect(isPublicCustomerChannel(channel)).toBe(true);
    }

    expect(isPublicCustomerChannel("telegram_manager")).toBe(false);
  });

  it("treats telegram_manager as a managerial channel only", () => {
    expect(isManagerChannel("telegram_manager")).toBe(true);
    for (const channel of PUBLIC_CUSTOMER_CHANNELS) {
      expect(isManagerChannel(channel)).toBe(false);
    }
  });

  it("requires confirmation for ambiguous critical candidates", () => {
    expect(
      shouldConfirmFieldCandidate({
        field: "date",
        value: "segunda",
        confidence: 0.92,
        evidence: "cliente falou segunda",
        source: "message",
        needsConfirmation: true,
        validationStatus: "ambiguous",
      }),
    ).toBe(true);
    expect(isCriticalField("date")).toBe(true);
  });

  it("requires confirmation for low confidence critical candidates", () => {
    expect(
      shouldConfirmFieldCandidate({
        field: "phone",
        value: "11 77770-0123",
        confidence: 0.42,
        evidence: "telefone informado no texto",
        source: "message",
        needsConfirmation: false,
        validationStatus: "candidate",
      }),
    ).toBe(true);
  });

  it("does not require confirmation for a non-critical high confidence candidate", () => {
    expect(
      shouldConfirmFieldCandidate({
        field: "requestType",
        value: "cupom",
        confidence: 0.95,
        evidence: "cliente pediu cupom",
        source: "message",
        needsConfirmation: false,
        validationStatus: "valid",
      }),
    ).toBe(false);
  });

  it("treats resolved and cancelled as terminal service case statuses", () => {
    expect(isTerminalServiceCaseStatus("resolved")).toBe(true);
    expect(isTerminalServiceCaseStatus("cancelled")).toBe(true);
    expect(isTerminalServiceCaseStatus("in_progress")).toBe(false);
  });

  it("treats queued and failed as retryable notification statuses", () => {
    expect(isRetryableNotificationStatus("queued")).toBe(true);
    expect(isRetryableNotificationStatus("failed")).toBe(true);
    expect(isRetryableNotificationStatus("sent")).toBe(false);
  });

  it("uses human labels instead of raw technical terms", () => {
    expect(getAiResponseModeLabel("deterministic")).toBe("Determinístico");
    expect(getAiResponseModeLabel("ai")).toBe("IA");
    expect(getServiceCaseStatusLabel("waiting_human")).toBe("Aguardando atendimento humano");
    expect(getNotificationStatusLabel("failed")).toBe("Falhou");
    expect(getManagerActionLabel("assume_conversation")).toBe("Assumir conversa");
    expect(requiresHumanReadableLabel("outside_business_hours")).toBe(true);
    expect(requiresHumanReadableLabel("Aguardando gerente")).toBe(false);
  });

  it("covers all AI response modes", () => {
    expect(AI_RESPONSE_MODES).toEqual(["deterministic", "ai", "hybrid", "fallback"]);
  });

  it("covers all manager actions", () => {
    expect(MANAGER_ACTIONS).toEqual(
      expect.arrayContaining([
        "assume_conversation",
        "leave_conversation",
        "reply_to_customer",
        "enable_reservations",
        "disable_reservations",
        "consult_protocol",
        "send_campaign",
      ]),
    );
  });

  it("accepts the required coverage id prefixes", () => {
    const ids = [
      buildCoverageId("WA", "RES_001"),
      buildCoverageId("IG", "SCS_001"),
      buildCoverageId("SITE", "CONCIERGE_001"),
      buildCoverageId("TG", "MANAGER_001"),
      buildCoverageId("RES", "FLOW_001"),
      buildCoverageId("QUEUE", "WAITLIST_001"),
      buildCoverageId("CASE", "PROTO_001"),
      buildCoverageId("JOB", "WORK_001"),
      buildCoverageId("COUPON", "BIRTHDAY_001"),
      buildCoverageId("CRM", "SEGMENT_001"),
      buildCoverageId("EDGE", "AMBIGUOUS_001"),
      buildCoverageId("METRIC", "TIME_TO_RESOLUTION_001"),
    ];

    expect(ids).toEqual([
      "WA-RES_001",
      "IG-SCS_001",
      "SITE-CONCIERGE_001",
      "TG-MANAGER_001",
      "RES-FLOW_001",
      "QUEUE-WAITLIST_001",
      "CASE-PROTO_001",
      "JOB-WORK_001",
      "COUPON-BIRTHDAY_001",
      "CRM-SEGMENT_001",
      "EDGE-AMBIGUOUS_001",
      "METRIC-TIME_TO_RESOLUTION_001",
    ]);
  });

  it("accepts the required protocol code prefixes", () => {
    expect(PROTOCOL_CODE_PREFIXES).toEqual(["RES", "REC", "ELO", "SOL", "EVT", "JOB", "TEC", "GER"]);
    expect(isProtocolCodePrefix("res")).toBe(true);
    expect(isProtocolCodePrefix("GER")).toBe(true);
    expect(buildProtocolCode("RES", "123")).toBe("RES-123");
    expect(buildProtocolCode("GER", "MARIO_SILVA")).toBe("GER-MARIO_SILVA");
    expect(isProtocolCode("RES-123")).toBe(true);
    expect(isProtocolCode("GER-MARIO_SILVA")).toBe(true);
  });

  it("does not depend on db, env, or external api imports", () => {
    const source = readFileSync(new URL("./contactCenter.ts", import.meta.url), "utf8");
    expect(source).not.toMatch(/server\/db/i);
    expect(source).not.toMatch(/process\.env/i);
    expect(source).not.toMatch(/\bfetch\s*\(/i);
    expect(source).not.toMatch(/\baxios\b/i);
  });

  it("keeps the public channel list limited to the customer-facing channels", () => {
    expect(CONTACT_CENTER_CHANNELS).toEqual([
      "whatsapp",
      "instagram",
      "site_chat",
      "telegram_manager",
    ]);
  });

  it("keeps service case status labels readable", () => {
    expect(SERVICE_CASE_STATUSES).toContain("waiting_manager");
    expect(getServiceCaseStatusLabel("waiting_manager")).toBe("Aguardando gerente");
    expect(NOTIFICATION_DELIVERY_STATUSES).toContain("viewed");
  });
});
