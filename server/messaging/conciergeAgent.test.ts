import { afterEach, describe, expect, it, vi } from "vitest";

const { analyzeMock, deterministicMock } = vi.hoisted(() => ({
  analyzeMock: vi.fn(),
  deterministicMock: vi.fn(),
}));

vi.hoisted(() => {
  process.env.DATABASE_URL ??= "postgres://test:test@127.0.0.1:5432/test";
});

vi.mock("./assistantBrain", () => ({
  analyzePublicMessage: analyzeMock,
  buildDeterministicPublicAssistantAnalysis: deterministicMock,
}));

import { buildConciergeActionResult, buildConciergeProgressAck, buildConciergeTurnId, runConciergePlanner } from "./conciergeAgent";
import type { PublicAssistantAnalysis } from "./assistantBrain";

const baseAnalysis = (analysisSource: "openai" | "deterministic"): PublicAssistantAnalysis => ({
  analysisSource,
  intent: "faq",
  confidence: 0.74,
  house: {
    key: null,
    confidence: 0.42,
    evidence: [],
  },
  action: "reply",
  shouldClarify: false,
  clarificationType: "none",
  clarificationQuestion: null,
  reservation: {
    step: null,
    houseKey: null,
    name: null,
    phone: null,
    email: null,
    date: null,
    time: null,
    partySize: null,
    missing: [],
  },
  serviceSector: "general",
  serviceUrgent: false,
  missingFields: [],
  responseSummary: analysisSource === "deterministic" ? "Fallback deterministico" : "Resposta AI",
  executionSummary: "Analise concluida",
  customerCapture: {
    needsName: false,
    needsPhone: false,
    needsCompany: false,
    shouldConfirmPhone: false,
  },
  shouldHandoff: false,
  confirmationRequired: false,
  handoffReason: null,
  draftReply: "Posso ajudar com isso.",
  notes: null,
});

afterEach(() => {
  analyzeMock.mockReset();
  deterministicMock.mockReset();
});

describe("conciergeAgent", () => {
  it("builds stable turn ids and safe progress acks", () => {
    expect(
      buildConciergeTurnId({
        conversationId: "conv-1",
        externalId: "ext-1",
        messageId: "msg-1",
      })
    ).toBe("turn:conv-1:msg-1");

    const ack = buildConciergeProgressAck({
      turnId: "turn:conv-1:msg-1",
      channelCode: "site_chat",
      message: "quero falar com uma pessoa",
    });

    expect(ack.turnId).toBe("turn:conv-1:msg-1");
    expect(ack.channelCode).toBe("site_chat");
    expect(ack.kind).toBe("waiting_tool");
    expect(ack.text).toBe("Recebemos sua solicitacao, estou checando agora.");

    const whatsappAck = buildConciergeProgressAck({
      turnId: "turn:conv-1:msg-1",
      channelCode: "whatsapp",
      message: "quero falar com uma pessoa",
    });

    expect(whatsappAck.kind).toBe("waiting_tool");
    expect(whatsappAck.text).toBe("Recebi sua solicitacao, estou verificando com a equipe agora.");
    expect(whatsappAck.text).not.toContain("encaminhei");
    expect(whatsappAck.text).not.toMatch(/confirm|protocolo/i);
  });

  it("requires an explicit operational confirmation before marking handoff requested", () => {
    const failedHandoff = buildConciergeActionResult({
      turnId: "turn:conv-1:msg-1",
      route: "human_handoff",
      handler: "serviceSectorConversation",
      action: "handoff",
      status: "failure",
      success: false,
      conversationStatus: "open",
      handoffRequested: false,
      errorCode: "handoff_executor_failed",
      verifiedFacts: [],
    });

    expect(failedHandoff.status).toBe("failure");
    expect(failedHandoff.success).toBe(false);
    expect(failedHandoff.handoffRequested).toBe(false);
    expect(failedHandoff.conversationStatus).toBe("open");

    const confirmedHandoff = buildConciergeActionResult({
      turnId: "turn:conv-1:msg-1",
      route: "human_handoff",
      handler: "serviceSectorConversation",
      action: "handoff",
      status: "success",
      success: true,
      conversationStatus: "needs_human",
      handoffRequested: true,
      verifiedFacts: [],
    });

    expect(confirmedHandoff.status).toBe("success");
    expect(confirmedHandoff.success).toBe(true);
    expect(confirmedHandoff.handoffRequested).toBe(true);
    expect(confirmedHandoff.conversationStatus).toBe("needs_human");
  });

  it("marks clarification-driven action results as missing without inventing success", () => {
    const missingClarification = buildConciergeActionResult({
      turnId: "turn:conv-1:msg-2",
      route: "reservation",
      handler: "reservationConversation",
      action: "reply_only",
      status: "missing",
      success: false,
      conversationStatus: "open",
      handoffRequested: false,
      safeFallbackAction: "ask_clarification",
      reason: "missing_required_fields",
      missing: ["time"],
      verifiedFacts: [],
    });

    expect(missingClarification.status).toBe("missing");
    expect(missingClarification.ok).toBe(true);
    expect(missingClarification.success).toBe(false);
    expect(missingClarification.missing).toEqual(["time"]);
    expect(missingClarification.safeFallbackAction).toBe("ask_clarification");
  });

  it("falls back to the deterministic planner after timeout and emits a progress ack", async () => {
    vi.useFakeTimers();
    try {
      analyzeMock.mockImplementation(
        () =>
          new Promise<PublicAssistantAnalysis>(() => {
            // intentional stall to force timeout
          })
      );
      deterministicMock.mockReturnValue(baseAnalysis("deterministic"));

      const onProgressAck = vi.fn(async () => undefined);
      const plannerPromise = runConciergePlanner(
        {
          channelCode: "site_chat",
          contactName: "Cesar",
          message: "quero falar com uma pessoa",
          history: [],
          events: [],
          preferences: [],
        },
        {
          turnId: "turn:conv-1:msg-1",
          config: {
            progressAckEnabled: true,
            progressAckThresholdMs: 5,
            plannerTimeoutMs: 20,
          },
          onProgressAck,
        }
      );

      await vi.advanceTimersByTimeAsync(5);
      await Promise.resolve();
      expect(onProgressAck).toHaveBeenCalledTimes(1);

      await vi.advanceTimersByTimeAsync(20);
      const result = await plannerPromise;

      expect(result.turnId).toBe("turn:conv-1:msg-1");
      expect(result.plannerSource).toBe("deterministic");
      expect(result.timedOut).toBe(true);
      expect(result.staleDiscarded).toBe(true);
      expect(result.progressAckEmitted).toBe(true);
      expect(result.progressAck?.kind).toBe("waiting_tool");
      expect(result.progressAck?.text).toBe("Recebemos sua solicitacao, estou checando agora.");
      expect(analyzeMock).toHaveBeenCalledOnce();
      expect(deterministicMock).toHaveBeenCalledOnce();
    } finally {
      vi.useRealTimers();
    }
  });
});
