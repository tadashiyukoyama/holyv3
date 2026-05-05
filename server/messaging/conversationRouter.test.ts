import { describe, expect, it, vi } from "vitest";

vi.hoisted(() => {
  process.env.DATABASE_URL ??= "postgres://test:test@127.0.0.1:5432/test";
});
import { decideConversationRoute, buildConversationTurnFrame } from "./conversationRouter";

function buildAnalysis(overrides: Record<string, unknown> = {}) {
  return {
    analysisSource: "deterministic",
    intent: "other",
    confidence: 0.9,
    house: { key: null, confidence: 0.2, evidence: [] },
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
    responseSummary: "Resposta",
    executionSummary: "Resumo",
    customerCapture: {
      needsName: false,
      needsPhone: false,
      needsCompany: false,
      shouldConfirmPhone: false,
    },
    reservationChange: {
      action: "none",
      targetFields: [],
      values: {
        date: null,
        time: null,
        partySize: null,
        name: null,
        phone: null,
      },
      pendingChange: null,
      reason: "no_reservation_change",
    },
    shouldHandoff: false,
    confirmationRequired: false,
    handoffReason: null,
    draftReply: "Resposta",
    notes: null,
    ...overrides,
  } as const;
}

function buildFrame(message: string, overrides: Partial<Parameters<typeof buildConversationTurnFrame>[0]> = {}) {
  return buildConversationTurnFrame({
    conversationId: "conv-1",
    contactId: "contact-1",
    channelCode: "whatsapp",
    message,
    analysis: buildAnalysis(overrides.analysis as Record<string, unknown> | undefined),
    conversationMetadata: overrides.conversationMetadata ?? null,
    recentMessages: overrides.recentMessages ?? [],
    conversationHouseKey: overrides.conversationHouseKey ?? null,
    detectedHouseKey: overrides.detectedHouseKey ?? null,
    resolvedHouseKey: overrides.resolvedHouseKey ?? null,
    houseKnowledge: overrides.houseKnowledge ?? "",
    events: overrides.events ?? [],
    contactName: overrides.contactName ?? "Cesar",
    language: overrides.language ?? "pt",
    reservationDraft: overrides.reservationDraft ?? null,
    careerDraft: overrides.careerDraft ?? null,
  });
}

describe("conversation router", () => {
  it("asks for the house when a location is exact but no unit is known", () => {
    const decision = decideConversationRoute(buildFrame("Onde fica exatamente o restaurante?"));

    expect(decision.route).toBe("location_exact");
    expect(decision.action).toBe("ask_clarification");
    expect(decision.knowledgeGuard.status).toBe("needs_clarification");
  });

  it("routes large group questions to a service case", () => {
    const decision = decideConversationRoute(buildFrame("Tem capacidade para um evento com cem pessoas?"));

    expect(decision.route).toBe("large_group_event");
    expect(decision.action).toBe("pause_and_open_service_case");
    expect(decision.activeFlowPolicy).toBe("soft_pause");
  });

  it("routes vacancy questions to career", () => {
    const decision = decideConversationRoute(buildFrame("Tem vaga de cozinheiro?"));

    expect(decision.route).toBe("career");
    expect(decision.handler).toBe("careerConversation");
    expect(decision.activeFlowPolicy).toBe("pause_for_service");
  });

  it("routes lost-and-found questions to a conservative service path", () => {
    const decision = decideConversationRoute(buildFrame("Perdi minha bolsa aí"));

    expect(decision.route).toBe("lost_found");
    expect(decision.action).toBe("pause_and_open_service_case");
    expect(decision.activeFlowPolicy).toBe("pause_for_service");
  });

  it("routes billing issues to service", () => {
    const decision = decideConversationRoute(buildFrame("Fui cobrado duas vezes no cartão"));

    expect(decision.route).toBe("financial_issue");
    expect(decision.handler).toBe("serviceSectorConversation");
    expect(decision.activeFlowPolicy).toBe("pause_for_service");
  });

  it("routes holiday hours to manager confirmation", () => {
    const decision = decideConversationRoute(buildFrame("Vai abrir no feriado?"));

    expect(decision.route).toBe("hours_special_holiday");
    expect(decision.action).toBe("manager_check");
    expect(decision.activeFlowPolicy).toBe("soft_pause");
  });

  it("routes unknown operational questions to manager confirmation", () => {
    const decision = decideConversationRoute(buildFrame("Tem lugar para cadeirante?"));

    expect(decision.route).toBe("accessibility");
    expect(decision.action).toBe("manager_check");
    expect(decision.knowledgeGuard.status).toBe("manager_check");
  });

  it("keeps an active reservation on flow for a bare time reply", () => {
    const decision = decideConversationRoute(
      buildFrame("8", {
        reservationDraft: {
          active: true,
          pausedAt: null,
          confirmationPending: false,
          step: "time",
          houseKey: "jundiai",
          reservationId: null,
        },
        analysis: {
          intent: "reservation",
          action: "reservation_continue",
          reservation: {
            step: "time",
            houseKey: "jundiai",
            name: "Cesar",
            phone: "11999999999",
            email: null,
            date: "2026-05-02",
            time: null,
            partySize: 4,
            missing: ["time"],
          },
          serviceSector: "reservation",
          shouldClarify: false,
          shouldHandoff: false,
        } as Record<string, unknown>,
      })
    );

    expect(decision.route).toBe("reservation");
    expect(decision.activeFlowPolicy).toBe("stay_in_flow");
  });

  it("routes explicit reservation change requests to the reservation handler", () => {
    const decision = decideConversationRoute(
      buildFrame("quero mudar o horario", {
        reservationDraft: {
          active: true,
          pausedAt: null,
          confirmationPending: true,
          pendingChange: null,
          step: "completed",
          houseKey: "jundiai",
          reservationId: null,
        },
        analysis: {
          intent: "reservation",
          action: "reservation_continue",
          reservationChange: {
            action: "update_reservation_draft",
            targetFields: ["time"],
            values: {
              date: null,
              time: null,
              partySize: null,
              name: null,
              phone: null,
            },
            pendingChange: {
              field: "time",
              requestedAt: "2026-05-02T10:00:00.000Z",
              reason: "user_requested_change",
            },
            reason: "explicit_change_missing_value",
          },
          reservation: {
            step: "completed",
            houseKey: "jundiai",
            name: "Cesar",
            phone: "11999999999",
            email: null,
            date: "2026-05-02",
            time: "20:00:00",
            partySize: 4,
            missing: [],
          },
          serviceSector: "reservation",
          shouldClarify: true,
          clarificationType: "time",
          clarificationQuestion: "Qual horario voce prefere?",
          shouldHandoff: false,
        } as Record<string, unknown>,
      })
    );

    expect(decision.route).toBe("reservation");
    expect(decision.handler).toBe("reservationConversation");
    expect(decision.activeFlowPolicy).toBe("stay_in_flow");
  });

  it("routes side topics away from an active reservation instead of treating them like booking data", () => {
    const baseDraft = {
      active: true,
      pausedAt: null,
      confirmationPending: false,
      step: "time",
      houseKey: "jundiai",
      reservationId: null,
    } as const;

    const lostFound = decideConversationRoute(
      buildFrame("perdi minha bolsa", {
        reservationDraft: baseDraft,
        analysis: {
          intent: "other",
          action: "reply",
          reservation: {
            step: null,
            houseKey: "jundiai",
            name: "Cesar",
            phone: "11999999999",
            email: null,
            date: null,
            time: null,
            partySize: null,
            missing: [],
          },
          serviceSector: "general",
          shouldClarify: false,
          shouldHandoff: false,
        } as Record<string, unknown>,
      })
    );

    expect(lostFound.route).toBe("lost_found");
    expect(lostFound.activeFlowPolicy).toBe("pause_for_service");

    const financial = decideConversationRoute(
      buildFrame("fui cobrado duas vezes", {
        reservationDraft: baseDraft,
        analysis: {
          intent: "other",
          action: "reply",
          reservation: {
            step: null,
            houseKey: "jundiai",
            name: "Cesar",
            phone: "11999999999",
            email: null,
            date: null,
            time: null,
            partySize: null,
            missing: [],
          },
          serviceSector: "general",
          shouldClarify: false,
          shouldHandoff: false,
        } as Record<string, unknown>,
      })
    );

    expect(financial.route).toBe("financial_issue");
    expect(financial.activeFlowPolicy).toBe("pause_for_service");

    const career = decideConversationRoute(
      buildFrame("tem vaga de cozinheiro?", {
        reservationDraft: baseDraft,
        analysis: {
          intent: "other",
          action: "reply",
          reservation: {
            step: null,
            houseKey: "jundiai",
            name: "Cesar",
            phone: "11999999999",
            email: null,
            date: null,
            time: null,
            partySize: null,
            missing: [],
          },
          serviceSector: "general",
          shouldClarify: false,
          shouldHandoff: false,
        } as Record<string, unknown>,
      })
    );

    expect(career.route).toBe("career");
    expect(career.handler).toBe("careerConversation");
    expect(career.activeFlowPolicy).toBe("pause_for_service");
  });

  it("keeps event agenda questions out of reservation handling even with an active draft", () => {
    const decision = decideConversationRoute(
      buildFrame("Qual e a agenda de hoje?", {
        reservationDraft: {
          active: true,
          pausedAt: null,
          confirmationPending: false,
          step: "time",
          houseKey: "jundiai",
          reservationId: null,
        },
        analysis: {
          intent: "other",
          action: "reply",
          reservation: {
            step: null,
            houseKey: "jundiai",
            name: "Cesar",
            phone: "11999999999",
            email: null,
            date: null,
            time: null,
            partySize: null,
            missing: [],
          },
          serviceSector: "general",
          shouldClarify: false,
          shouldHandoff: false,
        } as Record<string, unknown>,
      })
    );

    expect(decision.route).toBe("event_schedule");
    expect(decision.activeFlowPolicy).toBe("answer_and_resume");
  });
});
