import { describe, expect, it } from "vitest";
import { buildConversationDecisionAudit } from "./conversationAudit";

describe("conversation audit", () => {
  it("includes planner contract fields in the audit payload", () => {
    const audit = buildConversationDecisionAudit({
      conversationId: "conv-1",
      contactId: "contact-1",
      channelCode: "whatsapp",
      route: "reservation",
      routeTag: "analysis",
      houseKey: "jundiai",
      serviceSector: "reservation",
      intent: "reservation",
      action: "reservation_create",
      analysis: {
        analysisSource: "openai",
        reservation: { missing: ["date"] },
        missingFields: ["date"],
        responseSummary: "Reserva em andamento no balcao premium",
        executionSummary: "Fluxo de reserva avancou",
        shouldClarify: false,
        clarificationQuestion: null,
        draftReply: "Perfeito, vamos seguir.",
        confirmationRequired: true,
      } as any,
      replySource: "openai",
      shouldUseGreeting: true,
      hasPriorAssistantReply: false,
      reply: "Perfeito, vamos seguir.",
      state: null,
      conciergeTurnId: "turn-1",
      conciergePipelineEnabled: true,
      conciergePlannerSource: "openai",
      conciergePlannerTimedOut: false,
      conciergePlannerStaleDiscarded: false,
      conciergeProgressAckEmitted: true,
      conciergeProgressAckKind: "planning",
      conciergeProgressAckText: "Recebemos sua solicitacao, estou checando agora.",
      conciergeShadowAudited: true,
      routeDecision: {
        route: "reservation",
        handler: "reservationConversation",
        action: "continue_flow",
        confidence: 0.97,
        reason: "Reservation flow already active",
        priority: "high",
        activeFlowPolicy: "stay_in_flow",
        requiredSlots: ["date"],
        knowledgeGuard: {
          status: "trusted",
          reason: "Supported route",
        },
        trace: {
          matchedSignals: ["reservation_signal"],
          blockedRoutes: [],
          notes: ["active reservation preserved"],
        },
      } as any,
    });

    expect(audit.responseSummary).toBe("Reserva em andamento no balcao premium");
    expect(audit.executionSummary).toBe("Fluxo de reserva avancou");
    expect(audit.confirmationRequired).toBe(true);
    expect(audit.analysisSource).toBe("openai");
    expect(audit.replySource).toBe("openai");
    expect(audit.fallbackTriggered).toBe(false);
    expect(audit.fallbackReason).toBeNull();
    expect(audit.missingFields).toContain("date");
    expect(audit.routeTag).toBe("analysis");
    expect(audit.routeV2).toBe("reservation");
    expect(audit.routeV2Handler).toBe("reservationConversation");
    expect(audit.routeV2GuardStatus).toBe("trusted");
    expect(audit.conciergeTurnId).toBe("turn-1");
    expect(audit.conciergePipelineEnabled).toBe(true);
    expect(audit.conciergePlannerSource).toBe("openai");
    expect(audit.conciergeProgressAckEmitted).toBe(true);
    expect(audit.conciergeProgressAckKind).toBe("planning");
    expect(audit.conciergeProgressAckText).toBe("Recebemos sua solicitacao, estou checando agora.");
    expect(audit.conciergeShadowAudited).toBe(true);
  });

  it("marks deterministic or seed decisions as technical fallback", () => {
    const audit = buildConversationDecisionAudit({
      conversationId: "conv-1",
      contactId: "contact-1",
      channelCode: "whatsapp",
      route: "fallback",
      routeTag: "analysis",
      houseKey: null,
      serviceSector: "general",
      intent: "faq",
      action: "reply",
      analysis: {
        analysisSource: "deterministic",
        reservation: { missing: [] },
        missingFields: [],
        responseSummary: "Ajuda geral",
        executionSummary: "Nenhuma acao mutavel executada",
        shouldClarify: false,
        clarificationQuestion: null,
        draftReply: "Posso ajudar com cardapio, horarios e reservas.",
        confirmationRequired: false,
      } as any,
      replySource: "seed",
      shouldUseGreeting: false,
      hasPriorAssistantReply: true,
      reply: "Posso ajudar com cardapio, horarios e reservas.",
      state: null,
    });

    expect(audit.fallbackTriggered).toBe(true);
    expect(audit.fallbackReason).toBe("analysis_and_reply_fallback");
  });
});
