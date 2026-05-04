import { describe, expect, it, vi } from "vitest";

vi.hoisted(() => {
  process.env.DATABASE_URL ??= "postgres://test:test@127.0.0.1:5432/test";
});

import type { PublicAssistantAnalysis } from "./assistantBrain";
import { resolvePublicConversationReplySeed } from "./publicReplyRouting";

function buildAnalysis(overrides: Partial<PublicAssistantAnalysis> = {}): PublicAssistantAnalysis {
  return {
    analysisSource: "openai",
    intent: "other",
    confidence: 0.9,
    house: { key: null, confidence: 0.1, evidence: [] },
    action: "reply",
    shouldClarify: false,
    clarificationType: "none",
    clarificationQuestion: null,
    serviceSector: "general",
    serviceUrgent: false,
    missingFields: [],
    responseSummary: "Resposta premium",
    executionSummary: "Nenhuma acao mutavel executada",
    customerCapture: {
      needsName: false,
      needsPhone: false,
      needsCompany: false,
      shouldConfirmPhone: false,
    },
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
    shouldHandoff: false,
    confirmationRequired: false,
    handoffReason: null,
    draftReply: "",
    notes: null,
    ...overrides,
  };
}

describe("publicReplyRouting", () => {
  it("keeps information replies on the information route", () => {
    const resolution = resolvePublicConversationReplySeed({
      analysis: buildAnalysis({
        intent: "menu",
        draftReply: "",
      }),
      message: "cardapio",
      detectedHouseKey: "jundiai",
      resolvedHouseKey: "jundiai",
      conversationHouseKey: null,
      events: [],
      contactName: "Cesar",
    });

    expect(resolution.routeTag).toBe("information");
    expect(resolution.seedReply).toContain("cardapio");
    expect(resolution.conversationSummary).toContain("Cardapio");
  });

  it("does not trust AI draft text for official menu replies", () => {
    const resolution = resolvePublicConversationReplySeed({
      analysis: buildAnalysis({
        intent: "menu",
        draftReply: "Perfeito, Quero reservar. Para quantas pessoas sera a reserva?",
      }),
      message: "Ver cardapio",
      detectedHouseKey: null,
      resolvedHouseKey: "jundiai",
      conversationHouseKey: null,
      events: [],
      contactName: "Cesar",
    });

    expect(resolution.routeTag).toBe("information");
    expect(resolution.seedReply).toContain("https://holywaterbeer.com/cardapio-hw");
    expect(resolution.seedReply).not.toContain("Para quantas pessoas");
    expect(resolution.seedReply).not.toContain("Quero reservar");
  });

  it("does not trust AI draft text for official hours replies", () => {
    const resolution = resolvePublicConversationReplySeed({
      analysis: buildAnalysis({
        intent: "hours",
        draftReply: "Perfeito, Quero reservar. Para quantas pessoas sera a reserva?",
      }),
      message: "Ver horarios",
      detectedHouseKey: null,
      resolvedHouseKey: "jundiai",
      conversationHouseKey: null,
      events: [],
      contactName: "Cesar",
    });

    expect(resolution.routeTag).toBe("information");
    expect(resolution.seedReply).toContain("Holy Water Jundia");
    expect(resolution.seedReply).toContain("11h30");
    expect(resolution.seedReply).not.toContain("Para quantas pessoas");
  });

  it("keeps clarifications direct and specific", () => {
    const resolution = resolvePublicConversationReplySeed({
      analysis: buildAnalysis({
        action: "clarify",
        clarificationQuestion: "Voce prefere Jundiai ou Sao Caetano do Sul?",
      }),
      message: "reserva",
      detectedHouseKey: null,
      resolvedHouseKey: null,
      conversationHouseKey: null,
      events: [],
      contactName: "Cesar",
    });

    expect(resolution.routeTag).toBe("clarify");
    expect(resolution.seedReply).toContain("Jundiai");
  });

  it("keeps brewery questions on the brewery route", () => {
    const resolution = resolvePublicConversationReplySeed({
      analysis: buildAnalysis(),
      message: "quais cervejas voces tem?",
      detectedHouseKey: "brewery",
      resolvedHouseKey: null,
      conversationHouseKey: null,
      events: [],
      contactName: "Cesar",
    });

    expect(resolution.routeTag).toBe("brewery");
    expect(resolution.seedReply).toContain("fabrica");
  });

  it("asks for the house when the router classifies an exact location without a unit", () => {
    const resolution = resolvePublicConversationReplySeed({
      analysis: buildAnalysis(),
      message: "onde fica exatamente o restaurante?",
      detectedHouseKey: null,
      resolvedHouseKey: null,
      conversationHouseKey: null,
      events: [],
      contactName: "Cesar",
      routeDecision: {
        route: "location_exact",
        handler: "publicReplyRouting",
        action: "ask_clarification",
        confidence: 0.88,
        reason: "Location requires house clarification",
        priority: "normal",
        activeFlowPolicy: "answer_and_resume",
        requiredSlots: ["house"],
        knowledgeGuard: {
          status: "needs_clarification",
          reason: "House not identified",
        },
        trace: {
          matchedSignals: ["location"],
          blockedRoutes: [],
          notes: ["house clarification needed"],
        },
      } as any,
    });

    expect(resolution.routeTag).toBe("clarify");
    expect(resolution.seedReply).toContain("Qual unidade voce prefere");
  });

  it("routes holiday hours to manager confirmation instead of guessing", () => {
    const resolution = resolvePublicConversationReplySeed({
      analysis: buildAnalysis({
        intent: "hours",
        draftReply: "",
      }),
      message: "vai abrir no feriado?",
      detectedHouseKey: "jundiai",
      resolvedHouseKey: "jundiai",
      conversationHouseKey: null,
      events: [],
      contactName: "Cesar",
      routeDecision: {
        route: "hours_special_holiday",
        handler: "publicReplyRouting",
        action: "manager_check",
        confidence: 0.7,
        reason: "Holiday hours need confirmation",
        priority: "high",
        activeFlowPolicy: "soft_pause",
        requiredSlots: ["house"],
        knowledgeGuard: {
          status: "manager_check",
          reason: "Holiday hours need explicit confirmation",
        },
        trace: {
          matchedSignals: ["holiday_hours"],
          blockedRoutes: [],
          notes: ["holiday hours are not trusted without explicit source"],
        },
      } as any,
    });

    expect(resolution.routeTag).toBe("manager-check");
    expect(resolution.seedReply).toContain("gerente");
  });

  it("routes unsupported operational questions to manager confirmation instead of guessing", () => {
    const resolution = resolvePublicConversationReplySeed({
      analysis: buildAnalysis({
        intent: "faq",
        draftReply: "",
      }),
      message: "voce sao pet friendly?",
      detectedHouseKey: "jundiai",
      resolvedHouseKey: "jundiai",
      conversationHouseKey: null,
      houseKnowledge: "Casas oficiais:\n- Jundiai: Horario: todos os dias. Cardapio digital.",
      events: [],
      contactName: "Cesar",
    });

    expect(resolution.routeTag).toBe("manager-check");
    expect(resolution.seedReply).toContain("gerente");
    expect(resolution.seedReply).toContain("Telegram");
    expect(resolution.conversationSummary).toContain("confirmacao");
  });

  it("uses the house-aware premium fallback when a house is already known", () => {
    const resolution = resolvePublicConversationReplySeed({
      analysis: buildAnalysis(),
      message: "oi",
      detectedHouseKey: null,
      resolvedHouseKey: "jundiai",
      conversationHouseKey: null,
      events: [],
      contactName: "Cesar",
    });

    expect(resolution.routeTag).toBe("fallback-house");
    expect(resolution.seedReply).toContain("Holy Water");
  });

  it("falls back to the premium general help reply when no house is known", () => {
    const resolution = resolvePublicConversationReplySeed({
      analysis: buildAnalysis(),
      message: "oi",
      detectedHouseKey: null,
      resolvedHouseKey: null,
      conversationHouseKey: null,
      events: [],
      contactName: "Cesar",
    });

    expect(resolution.routeTag).toBe("fallback-general");
    expect(resolution.seedReply).toContain("Holy Water");
  });
});
