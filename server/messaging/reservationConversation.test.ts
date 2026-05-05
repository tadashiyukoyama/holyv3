import { beforeEach, describe, expect, it, vi } from "vitest";
import * as schema from "../db/schema";

const { dbMock } = vi.hoisted(() => {
  const dbMock = {
    select: vi.fn(),
    insert: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
    query: {},
  };
  return { dbMock };
});

const { savePreferencesMock, mergeConversationMetadataMock, createReservationRecordMock } = vi.hoisted(() => ({
  savePreferencesMock: vi.fn(),
  mergeConversationMetadataMock: vi.fn(),
  createReservationRecordMock: vi.fn(),
}));

vi.mock("../db", () => ({
  db: dbMock,
  schema,
}));

vi.mock("./conversationHelpers", async () => {
  const actual = await vi.importActual<typeof import("./conversationHelpers")>("./conversationHelpers");
  return {
    ...actual,
    savePreferences: savePreferencesMock,
  };
});

vi.mock("./service", async () => {
  const actual = await vi.importActual<typeof import("./service")>("./service");
  return {
    ...actual,
    mergeConversationMetadata: mergeConversationMetadataMock,
  };
});

vi.mock("../reservations/service", () => ({
  createReservationRecord: createReservationRecordMock,
}));

import { buildLargeReservationTelegramMessage, decideActiveReservationFlowHandling, maybeHandleReservationConversation } from "./reservationConversation";

beforeEach(() => {
  dbMock.select.mockReset();
  dbMock.insert.mockReset();
  dbMock.update.mockReset();
  dbMock.delete.mockReset();
  savePreferencesMock.mockReset();
  mergeConversationMetadataMock.mockReset();
  createReservationRecordMock.mockReset();

  dbMock.update.mockReturnValue({
    set: vi.fn().mockReturnValue({
      where: vi.fn().mockResolvedValue(undefined),
    }),
  });
  dbMock.select.mockReturnValue({
    from: vi.fn().mockReturnValue({
      where: vi.fn().mockReturnValue({
        limit: vi.fn().mockResolvedValue([]),
      }),
    }),
  });
});

function buildActiveReservationDraft(step: "house" | "name" | "phone" | "date" | "time" | "partySize", overrides: Record<string, unknown> = {}) {
  return JSON.stringify({
    flowId: "draft-policy",
    active: true,
    pausedAt: null,
    step,
    stepAttempts: { house: 0, name: 0, phone: 0, date: 0, time: 0, partySize: 0 },
    houseKey: "jundiai",
    roomId: null,
    name: "Cesar",
    phone: "11999999999",
    email: null,
    date: "2026-05-02",
    time: null,
    partySize: null,
    waitlistOfferPending: false,
    waitlistEntryId: null,
    waitlistRequestedAt: null,
    waitlistRequestedDate: null,
    waitlistRequestedTime: null,
    waitlistAvailableSeats: null,
    rescheduleOfferPending: false,
    rescheduleMode: null,
    rescheduleAskedAt: null,
    confirmationPending: false,
    confirmationAskedAt: null,
    reservationId: null,
    startedAt: "2026-05-02T10:00:00.000Z",
    updatedAt: "2026-05-02T10:00:00.000Z",
    ...overrides,
  });
}

function buildActiveReservationAnalysis(overrides: Record<string, unknown> = {}) {
  return {
    analysisSource: "deterministic",
    intent: "reservation",
    confidence: 0.9,
    house: { key: "jundiai", confidence: 1, evidence: [] },
    action: "reservation_continue",
    shouldClarify: false,
    clarificationType: "none",
    clarificationQuestion: null,
    reservation: {
      step: "time",
      houseKey: "jundiai",
      name: "Cesar",
      phone: "11999999999",
      email: null,
      date: "2026-05-02",
      time: null,
      partySize: null,
      missing: ["time"],
    },
    serviceSector: "general",
    serviceUrgent: false,
    missingFields: ["time"],
    responseSummary: "Fluxo de reserva continuado",
    executionSummary: "Fluxo de reserva continuado",
    customerCapture: {
      needsName: false,
      needsPhone: false,
      needsCompany: false,
      shouldConfirmPhone: false,
    },
    shouldHandoff: false,
    confirmationRequired: false,
    handoffReason: null,
    draftReply: "Seguimos com a reserva.",
    notes: null,
    ...overrides,
  } as any;
}

function readSavedReservationDraft() {
  const lastCall = savePreferencesMock.mock.calls.at(-1);
  const payload = lastCall?.[1] as Record<string, string> | undefined;
  const draftJson = payload?.reservation_draft;
  return typeof draftJson === "string" ? JSON.parse(draftJson) : null;
}

describe("reservation conversation alerts", () => {
  it("formats large reservation alerts with the manager fields", () => {
    const message = buildLargeReservationTelegramMessage({
      name: "Cesar Yuhoyama",
      date: "2026-04-30",
      time: "20:30:00",
      phone: "11961240197",
      unit: "Holy Water Jundiai",
      partySize: 18,
      channelCode: "whatsapp",
    });

    expect(message).toContain("Reserva grande confirmada");
    expect(message).toContain("Nome: Cesar Yuhoyama");
    expect(message).toContain("Telefone: 11961240197");
    expect(message).toContain("Data: 2026-04-30");
    expect(message).toContain("Unidade: Holy Water Jundiai");
    expect(message).toContain("Quantidade de pessoas: 18");
    expect(message).toContain("Canal: WhatsApp");
  });

  it("creates the reservation when the client confirms an already completed draft", async () => {
    createReservationRecordMock.mockResolvedValue({
      reservation: {
        id: "res-1",
        code: "R-TESTE",
        partySize: 6,
      },
      tableAssigned: null,
      status: "pending",
    });

    const result = await maybeHandleReservationConversation({
      input: {
        channelCode: "site_chat",
        externalId: "site-thaise",
        displayName: "Thaise",
        phone: "11983663130",
        email: null,
        message: "Confirmado",
        intent: "other",
        partySize: null,
        metadata: null,
        preferences: null,
      },
      contact: {
        id: "contact-1",
        displayName: "Thaise",
        phone: "11983663130",
        customerId: null,
      },
      conversationId: "conv-1",
      conversationHouseKey: "scs",
      settings: {},
      preferenceRows: [
        {
          prefKey: "reservation_draft",
          prefValue: JSON.stringify({
            flowId: "draft-1",
            active: true,
            pausedAt: null,
            step: "partySize",
            stepAttempts: { name: 0, house: 0, phone: 0, partySize: 0 },
            houseKey: "scs",
            roomId: null,
            name: "Thaise",
            phone: "11983663130",
            email: null,
            date: "2026-04-24",
            time: "19:30:00",
            partySize: 6,
            waitlistOfferPending: false,
            waitlistEntryId: null,
            waitlistRequestedAt: null,
            waitlistRequestedDate: null,
            waitlistRequestedTime: null,
            waitlistAvailableSeats: null,
            rescheduleOfferPending: false,
            rescheduleMode: null,
            rescheduleAskedAt: null,
            confirmationPending: true,
            confirmationAskedAt: "2026-04-24T20:38:57.000Z",
            reservationId: null,
            startedAt: "2026-04-24T20:36:58.000Z",
            updatedAt: "2026-04-24T20:38:57.000Z",
          }),
        },
      ],
      analysis: {
        analysisSource: "deterministic",
        intent: "reservation",
        confidence: 0.9,
        house: { key: "scs", confidence: 1, evidence: [] },
        action: "reservation_continue",
        shouldClarify: false,
        clarificationType: "none",
        clarificationQuestion: null,
        reservation: {
          step: "completed",
          houseKey: "scs",
          name: "Thaise",
          phone: "11983663130",
          email: null,
          date: "2026-04-24",
          time: "19:30:00",
          partySize: 6,
          missing: [],
        },
        serviceSector: "general",
        serviceUrgent: false,
        missingFields: [],
        responseSummary: "Resposta premium com proximo passo",
        executionSummary: "Fluxo de reserva continuado",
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
    confirmationRequired: true,
    handoffReason: null,
        draftReply: "Thaise, sua reserva esta quase pronta.",
        notes: null,
      },
    });

    expect(createReservationRecordMock).toHaveBeenCalledOnce();
    expect(result?.reservationCreated).toBe(true);
    expect(result?.reservationId).toBe("res-1");
  });

  it("defers side topics to the public router when the route decision says answer and resume", async () => {
    const result = await maybeHandleReservationConversation({
      input: {
        channelCode: "site_chat",
        externalId: "site-side-topic",
        displayName: "Cesar",
        phone: "11999999999",
        email: null,
        message: "cardapio",
        intent: "other",
        partySize: null,
        metadata: null,
        preferences: null,
      },
      contact: {
        id: "contact-1",
        displayName: "Cesar",
        phone: "11999999999",
        customerId: null,
      },
      conversationId: "conv-side-topic",
      conversationHouseKey: "jundiai",
      settings: {},
      preferenceRows: [
        {
          prefKey: "reservation_draft",
          prefValue: buildActiveReservationDraft("time"),
        },
      ],
      analysis: buildActiveReservationAnalysis({
        intent: "other",
        action: "reply",
        reservation: {
          step: null,
          houseKey: "jundiai",
          name: "Cesar",
          phone: "11999999999",
          email: null,
          date: "2026-05-02",
          time: null,
          partySize: null,
          missing: [],
        },
      }) as any,
      preferredLanguage: "pt",
      events: [],
      routeDecision: {
        route: "menu",
        handler: "publicReplyRouting",
        action: "reply",
        confidence: 0.95,
        reason: "Menu question should resume the active reservation",
        priority: "normal",
        activeFlowPolicy: "answer_and_resume",
        requiredSlots: ["house"],
        knowledgeGuard: {
          status: "trusted",
          reason: "Supported route",
        },
        trace: {
          matchedSignals: ["menu"],
          blockedRoutes: [],
          notes: ["public reply should handle the side topic"],
        },
      } as any,
    });

    expect(result).toBeNull();
    expect(savePreferencesMock).not.toHaveBeenCalled();
  });

  it("pauses an active reservation when the route decision requires service handling", async () => {
    const result = await maybeHandleReservationConversation({
      input: {
        channelCode: "site_chat",
        externalId: "site-career-topic",
        displayName: "Cesar",
        phone: "11999999999",
        email: null,
        message: "Tem vaga de cozinheiro?",
        intent: "other",
        partySize: null,
        metadata: null,
        preferences: null,
      },
      contact: {
        id: "contact-1",
        displayName: "Cesar",
        phone: "11999999999",
        customerId: null,
      },
      conversationId: "conv-career-topic",
      conversationHouseKey: "jundiai",
      settings: {},
      preferenceRows: [
        {
          prefKey: "reservation_draft",
          prefValue: buildActiveReservationDraft("time"),
        },
      ],
      analysis: buildActiveReservationAnalysis({
        intent: "other",
        action: "reply",
        reservation: {
          step: null,
          houseKey: "jundiai",
          name: "Cesar",
          phone: "11999999999",
          email: null,
          date: "2026-05-02",
          time: null,
          partySize: null,
          missing: [],
        },
      }) as any,
      preferredLanguage: "pt",
      events: [],
      routeDecision: {
        route: "career",
        handler: "careerConversation",
        action: "start_flow",
        confidence: 0.94,
        reason: "Career question should pause the active reservation",
        priority: "normal",
        activeFlowPolicy: "pause_for_service",
        requiredSlots: ["name", "phone"],
        knowledgeGuard: {
          status: "trusted",
          reason: "Supported route",
        },
        trace: {
          matchedSignals: ["career"],
          blockedRoutes: ["reservation"],
          notes: ["reservation should be paused for career"],
        },
      } as any,
    });

    expect(result).toBeNull();
    expect(savePreferencesMock).toHaveBeenCalled();
    const savedDraft = readSavedReservationDraft();
    expect(savedDraft?.active).toBe(false);
    expect(savedDraft?.pausedAt).toBeTruthy();
  });

  it("prefers the explicit payload phone over digits parsed from the message", async () => {
    const setMock = vi.fn(() => ({
      where: vi.fn().mockResolvedValue(undefined),
    }));
    dbMock.update.mockReturnValue({
      set: setMock,
    });

    createReservationRecordMock.mockResolvedValue({
      reservation: {
        id: "res-3",
        code: "R-FIX",
        partySize: 2,
      },
      tableAssigned: null,
      status: "pending",
    });

    const result = await maybeHandleReservationConversation({
      input: {
        channelCode: "site_chat",
        externalId: "site-phone-fix",
        displayName: "Cliente",
        phone: "11 98765-4321",
        email: null,
        message: "Confirmado",
        intent: "reservation",
        partySize: 4,
        metadata: null,
        preferences: null,
      },
      contact: {
        id: "contact-1",
        displayName: "Cliente",
        phone: null,
        customerId: null,
      },
      conversationId: "conv-phone-fix",
      conversationHouseKey: "scs",
      settings: {},
      preferenceRows: [
        {
          prefKey: "reservation_draft",
          prefValue: JSON.stringify({
            flowId: "draft-phone-fix",
            active: true,
            pausedAt: null,
            step: "completed",
            stepAttempts: { name: 0, house: 0, phone: 0, partySize: 0 },
            houseKey: "scs",
            roomId: null,
            name: "Cliente",
            phone: null,
            email: null,
            date: "2026-05-02",
            time: "19:30:00",
            partySize: 2,
            waitlistOfferPending: false,
            waitlistEntryId: null,
            waitlistRequestedAt: null,
            waitlistRequestedDate: null,
            waitlistRequestedTime: null,
            waitlistAvailableSeats: null,
            rescheduleOfferPending: false,
            rescheduleMode: null,
            rescheduleAskedAt: null,
            confirmationPending: true,
            confirmationAskedAt: "2026-05-02T21:41:00.000Z",
            reservationId: null,
            startedAt: "2026-05-02T21:40:00.000Z",
            updatedAt: "2026-05-02T21:41:00.000Z",
          }),
        },
      ],
      analysis: {
        analysisSource: "deterministic",
        intent: "reservation",
        confidence: 0.9,
        house: { key: "scs", confidence: 1, evidence: [] },
        action: "reservation_continue",
        shouldClarify: false,
        clarificationType: "none",
        clarificationQuestion: null,
        reservation: {
          step: "completed",
          houseKey: "scs",
          name: "Cliente",
          phone: "5520260502214",
          email: null,
          date: "2026-05-02",
          time: "19:30:00",
          partySize: 2,
          missing: [],
        },
        serviceSector: "general",
        serviceUrgent: false,
        missingFields: [],
        responseSummary: "Resposta premium com proximo passo",
        executionSummary: "Fluxo de reserva continuado",
        customerCapture: {
          needsName: false,
          needsPhone: false,
          needsCompany: false,
          shouldConfirmPhone: false,
        },
        shouldHandoff: false,
        confirmationRequired: true,
        handoffReason: null,
        draftReply: "Cliente, sua reserva esta quase pronta.",
        notes: null,
      },
    });

    expect(createReservationRecordMock).toHaveBeenCalledWith(
      expect.objectContaining({
        customerPhone: "5511987654321",
      }),
      expect.any(Object)
    );
    expect(setMock.mock.calls.some(([patch]) => (patch as Record<string, unknown>)?.phone === "5511987654321")).toBe(true);
    expect(setMock.mock.calls.some(([patch]) => (patch as Record<string, unknown>)?.phone === "5520260502214")).toBe(false);
    expect(result?.reservationCreated).toBe(true);
    expect(result?.reservationId).toBe("res-3");
  });

  it("creates the reservation when the client answers sim to the confirmation prompt", async () => {
    createReservationRecordMock.mockResolvedValue({
      reservation: {
        id: "res-2",
        code: "R-SIM",
        partySize: 4,
      },
      tableAssigned: null,
      status: "pending",
    });

    const result = await maybeHandleReservationConversation({
      input: {
        channelCode: "instagram",
        externalId: "ig-thassia-sim",
        displayName: "Thassia Castro",
        phone: null,
        email: null,
        message: "sim",
        intent: "other",
        partySize: null,
        metadata: null,
        preferences: null,
      },
      contact: {
        id: "contact-1",
        displayName: "Thassia Castro",
        phone: "11971485057",
        customerId: null,
      },
      conversationId: "conv-2",
      conversationHouseKey: "scs",
      settings: {},
      preferenceRows: [
        {
          prefKey: "reservation_draft",
          prefValue: JSON.stringify({
            flowId: "draft-2",
            active: true,
            pausedAt: null,
            step: "phone",
            stepAttempts: { name: 0, house: 0, phone: 0, partySize: 0 },
            houseKey: "scs",
            roomId: null,
            name: "Thassia Castro",
            phone: "11971485057",
            email: null,
            date: "2026-04-25",
            time: "20:00:00",
            partySize: 4,
            waitlistOfferPending: false,
            waitlistEntryId: null,
            waitlistRequestedAt: null,
            waitlistRequestedDate: null,
            waitlistRequestedTime: null,
            waitlistAvailableSeats: null,
            rescheduleOfferPending: false,
            rescheduleMode: null,
            rescheduleAskedAt: null,
            confirmationPending: true,
            confirmationAskedAt: "2026-04-25T21:01:29.000Z",
            reservationId: null,
            startedAt: "2026-04-25T20:59:00.000Z",
            updatedAt: "2026-04-25T21:01:29.000Z",
          }),
        },
      ],
      analysis: {
        analysisSource: "deterministic",
        intent: "reservation",
        confidence: 0.9,
        house: { key: "scs", confidence: 1, evidence: [] },
        action: "reservation_continue",
        shouldClarify: false,
        clarificationType: "none",
        clarificationQuestion: null,
        reservation: {
          step: "completed",
          houseKey: "scs",
          name: "Thassia Castro",
          phone: "11971485057",
          email: null,
          date: "2026-04-25",
          time: "20:00:00",
          partySize: 4,
          missing: [],
        },
        serviceSector: "general",
        serviceUrgent: false,
        missingFields: [],
        responseSummary: "Resposta premium com proximo passo",
        executionSummary: "Fluxo de reserva continuado",
        customerCapture: {
          needsName: false,
          needsPhone: false,
          needsCompany: false,
          shouldConfirmPhone: false,
        },
        shouldHandoff: false,
        confirmationRequired: true,
        handoffReason: null,
        draftReply: "Thassia, sua reserva esta quase pronta.",
        notes: null,
      } as never,
    });

    expect(createReservationRecordMock).toHaveBeenCalledOnce();
    expect(result?.reservationCreated).toBe(true);
    expect(result?.reservationId).toBe("res-2");
  });

  it("ignores a premature clarification decision while confirmation is pending and the client answers sim", async () => {
    createReservationRecordMock.mockResolvedValue({
      reservation: {
        id: "res-confirm-sim",
        code: "R-SIM-2",
        partySize: 4,
      },
      tableAssigned: null,
      status: "pending",
    });

    const confirmationPendingDraft = JSON.parse(
      buildActiveReservationDraft("name", {
        step: "completed",
        confirmationPending: true,
        confirmationAskedAt: "2026-04-25T21:01:29.000Z",
      })
    );
    const prematureClarificationDecision = decideActiveReservationFlowHandling({
      draft: confirmationPendingDraft,
      step: "name",
      message: "sim",
      analysis: buildActiveReservationAnalysis({
        reservation: {
          step: "completed",
          houseKey: "scs",
          name: "Thassia Castro",
          phone: "11971485057",
          email: null,
          date: "2026-04-25",
          time: "20:00:00",
          partySize: 4,
          missing: [],
        },
        missingFields: [],
        confirmationRequired: true,
      }),
      houseKey: "scs",
      events: [],
      contactName: "Thassia Castro",
      language: "pt",
    });

    const result = await maybeHandleReservationConversation({
      input: {
        channelCode: "instagram",
        externalId: "ig-thassia-confirm-sim",
        displayName: "Thassia Castro",
        phone: null,
        email: null,
        message: "sim",
        intent: "other",
        partySize: null,
        metadata: null,
        preferences: null,
      },
      contact: {
        id: "contact-confirm-sim",
        displayName: "Thassia Castro",
        phone: "11971485057",
        customerId: null,
      },
      conversationId: "conv-confirm-sim",
      conversationHouseKey: "scs",
      settings: {},
      preferenceRows: [
        {
          prefKey: "reservation_draft",
          prefValue: JSON.stringify(confirmationPendingDraft),
        },
      ],
      analysis: buildActiveReservationAnalysis({
        reservation: {
          step: "completed",
          houseKey: "scs",
          name: "Thassia Castro",
          phone: "11971485057",
          email: null,
          date: "2026-04-25",
          time: "20:00:00",
          partySize: 4,
          missing: [],
        },
        missingFields: [],
        confirmationRequired: true,
      }),
      preferredLanguage: "pt",
      activeFlowDecision: prematureClarificationDecision,
    });

    expect(result?.handled).toBe(true);
    expect(result?.reservationCreated).toBe(true);
    expect(result?.reservationId).toBe("res-confirm-sim");
    expect(createReservationRecordMock).toHaveBeenCalledOnce();
  });

  it("stores a pending change and asks for the missing new time when the client asks to change the reservation without a value", async () => {
    const confirmationPendingDraft = JSON.parse(
      buildActiveReservationDraft("name", {
        step: "completed",
        confirmationPending: true,
        confirmationAskedAt: "2026-04-25T21:01:29.000Z",
      })
    );

    const result = await maybeHandleReservationConversation({
      input: {
        channelCode: "instagram",
        externalId: "ig-thassia-change-time",
        displayName: "Thassia Castro",
        phone: null,
        email: null,
        message: "quero mudar o horario",
        intent: "other",
        partySize: null,
        metadata: null,
        preferences: null,
      },
      contact: {
        id: "contact-change-time",
        displayName: "Thassia Castro",
        phone: "11971485057",
        customerId: null,
      },
      conversationId: "conv-change-time",
      conversationHouseKey: "scs",
      settings: {},
      preferenceRows: [
        {
          prefKey: "reservation_draft",
          prefValue: JSON.stringify(confirmationPendingDraft),
        },
      ],
      analysis: buildActiveReservationAnalysis({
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
            requestedAt: "2026-04-25T21:01:29.000Z",
            reason: "user_requested_change",
          },
          reason: "explicit_change_missing_value",
        },
        shouldClarify: true,
        clarificationType: "time",
        clarificationQuestion: "Qual horario voce prefere?",
      }),
      preferredLanguage: "pt",
    });

    expect(result?.handled).toBe(true);
    expect(result?.reply).toMatch(/Qual hor[aá]rio voc[êe] prefere/);
    const savedDraft = readSavedReservationDraft();
    expect(savedDraft?.pendingChange).toMatchObject({
      field: "time",
      reason: "user_requested_change",
    });
    expect(savedDraft?.confirmationPending).toBe(true);
  });

  it("updates only the requested field and reopens confirmation when the client sends the new value", async () => {
    const confirmationPendingDraft = JSON.parse(
      buildActiveReservationDraft("name", {
        step: "completed",
        confirmationPending: true,
        confirmationAskedAt: "2026-04-25T21:01:29.000Z",
        pendingChange: {
          field: "time",
          requestedAt: "2026-04-25T21:01:29.000Z",
          reason: "user_requested_change",
        },
      })
    );

    const result = await maybeHandleReservationConversation({
      input: {
        channelCode: "instagram",
        externalId: "ig-thassia-change-time-value",
        displayName: "Thassia Castro",
        phone: null,
        email: null,
        message: "21h",
        intent: "other",
        partySize: null,
        metadata: null,
        preferences: null,
      },
      contact: {
        id: "contact-change-time-value",
        displayName: "Thassia Castro",
        phone: "11971485057",
        customerId: null,
      },
      conversationId: "conv-change-time-value",
      conversationHouseKey: "scs",
      settings: {},
      preferenceRows: [
        {
          prefKey: "reservation_draft",
          prefValue: JSON.stringify(confirmationPendingDraft),
        },
      ],
      analysis: buildActiveReservationAnalysis({
        reservationChange: {
          action: "update_reservation_draft",
          targetFields: ["time"],
          values: {
            date: null,
            time: "21:00:00",
            partySize: null,
            name: null,
            phone: null,
          },
          pendingChange: null,
          reason: "pending_change_resolved",
        },
        shouldClarify: false,
        clarificationType: "none",
        clarificationQuestion: null,
      }),
      preferredLanguage: "pt",
    });

    expect(result?.handled).toBe(true);
    expect(result?.reply).toContain("posso confirmar a reserva");
    const savedDraft = readSavedReservationDraft();
    expect(savedDraft?.time).toBe("21:00:00");
    expect(savedDraft?.pendingChange).toBeNull();
    expect(savedDraft?.confirmationPending).toBe(true);
  });

  it("updates only the requested party size when the client sends the new count with children mentioned", async () => {
    const confirmationPendingDraft = JSON.parse(
      buildActiveReservationDraft("name", {
        step: "completed",
        confirmationPending: true,
        confirmationAskedAt: "2026-04-25T21:01:29.000Z",
      })
    );

    const result = await maybeHandleReservationConversation({
      input: {
        channelCode: "instagram",
        externalId: "ig-thassia-change-party",
        displayName: "Thassia Castro",
        phone: null,
        email: null,
        message: "quero mudar para 4 pessoas sendo 2 crianças",
        intent: "other",
        partySize: null,
        metadata: null,
        preferences: null,
      },
      contact: {
        id: "contact-change-party",
        displayName: "Thassia Castro",
        phone: "11971485057",
        customerId: null,
      },
      conversationId: "conv-change-party",
      conversationHouseKey: "scs",
      settings: {},
      preferenceRows: [
        {
          prefKey: "reservation_draft",
          prefValue: JSON.stringify(confirmationPendingDraft),
        },
      ],
      analysis: buildActiveReservationAnalysis({
        reservationChange: {
          action: "update_reservation_draft",
          targetFields: ["partySize"],
          values: {
            date: null,
            time: null,
            partySize: 4,
            name: null,
            phone: null,
          },
          pendingChange: null,
          reason: "explicit_change_with_value",
        },
        shouldClarify: false,
        clarificationType: "none",
        clarificationQuestion: null,
      }),
      preferredLanguage: "pt",
    });

    expect(result?.handled).toBe(true);
    expect(result?.reply).toContain("posso confirmar a reserva");
    const savedDraft = readSavedReservationDraft();
    expect(savedDraft?.partySize).toBe(4);
    expect(savedDraft?.pendingChange).toBeNull();
    expect(savedDraft?.confirmationPending).toBe(true);
  });

  it("keeps an explicit human handoff active while confirmation is pending", async () => {
    const confirmationPendingDraft = JSON.parse(
      buildActiveReservationDraft("name", {
        step: "completed",
        confirmationPending: true,
        confirmationAskedAt: "2026-04-25T21:01:29.000Z",
      })
    );
    const handoffDecision = decideActiveReservationFlowHandling({
      draft: confirmationPendingDraft,
      step: "name",
      message: "quero falar com humano",
      analysis: buildActiveReservationAnalysis({
        shouldHandoff: true,
        handoffReason: "user_request",
        serviceSector: "human",
      }),
      houseKey: "scs",
      events: [],
      contactName: "Thassia Castro",
      language: "pt",
    });

    const result = await maybeHandleReservationConversation({
      input: {
        channelCode: "instagram",
        externalId: "ig-thassia-handoff",
        displayName: "Thassia Castro",
        phone: null,
        email: null,
        message: "quero falar com humano",
        intent: "other",
        partySize: null,
        metadata: null,
        preferences: null,
      },
      contact: {
        id: "contact-handoff",
        displayName: "Thassia Castro",
        phone: "11971485057",
        customerId: null,
      },
      conversationId: "conv-handoff",
      conversationHouseKey: "scs",
      settings: {},
      preferenceRows: [
        {
          prefKey: "reservation_draft",
          prefValue: JSON.stringify(confirmationPendingDraft),
        },
      ],
      analysis: buildActiveReservationAnalysis({
        shouldHandoff: true,
        handoffReason: "user_request",
        serviceSector: "human",
      }),
      preferredLanguage: "pt",
      activeFlowDecision: handoffDecision,
    });

    expect(result?.handled).toBe(true);
    expect(result?.reply).toContain("encaminhar");
    expect(result?.handoffRequested).toBe(true);
    expect(result?.conversationStatus).toBe("needs_human");
  });

  it("keeps an indirect but strong human handoff active while confirmation is pending", () => {
    const confirmationPendingDraft = JSON.parse(
      buildActiveReservationDraft("name", {
        step: "completed",
        confirmationPending: true,
        confirmationAskedAt: "2026-04-25T21:01:29.000Z",
      })
    );
    const handoffDecision = decideActiveReservationFlowHandling({
      draft: confirmationPendingDraft,
      step: "name",
      message: "quero falar com uma pessoa",
      analysis: buildActiveReservationAnalysis({
        intent: "human_handoff",
        action: "handoff",
        shouldHandoff: true,
        handoffReason: "user_request",
        serviceSector: "human",
      }),
      houseKey: "scs",
      events: [],
      contactName: "Thassia Castro",
      language: "pt",
    });

    expect(handoffDecision?.outcome).toBe("handoff_to_human");
    expect(handoffDecision?.handoffRequested).toBe(true);
    expect(handoffDecision?.conversationStatus).toBe("needs_human");
  });

  it("keeps confirmation-pending cancel flow on the draft when there is no linked reservation", async () => {
    const confirmationPendingDraft = JSON.parse(
      buildActiveReservationDraft("name", {
        step: "completed",
        confirmationPending: true,
        confirmationAskedAt: "2026-04-25T21:01:29.000Z",
      })
    );
    const cancelDecision = decideActiveReservationFlowHandling({
      draft: confirmationPendingDraft,
      step: "name",
      message: "cancela essa reserva",
      analysis: buildActiveReservationAnalysis(),
      houseKey: "scs",
      events: [],
      contactName: "Thassia Castro",
      language: "pt",
    });
    dbMock.delete.mockReturnValueOnce({
      where: vi.fn(async () => undefined),
    });

    const result = await maybeHandleReservationConversation({
      input: {
        channelCode: "instagram",
        externalId: "ig-thassia-cancel",
        displayName: "Thassia Castro",
        phone: null,
        email: null,
        message: "cancela essa reserva",
        intent: "other",
        partySize: null,
        metadata: null,
        preferences: null,
      },
      contact: {
        id: "contact-cancel",
        displayName: "Thassia Castro",
        phone: "11971485057",
        customerId: null,
      },
      conversationId: "conv-cancel",
      conversationHouseKey: "scs",
      settings: {},
      preferenceRows: [
        {
          prefKey: "reservation_draft",
          prefValue: JSON.stringify(confirmationPendingDraft),
        },
      ],
      analysis: buildActiveReservationAnalysis(),
      preferredLanguage: "pt",
      activeFlowDecision: cancelDecision,
    });

    expect(result?.handled).toBe(true);
    expect(result?.reply).toContain("Cancelei o rascunho");
    expect(dbMock.delete).toHaveBeenCalledTimes(1);
  });

  it("routes a linked reservation cancel to human confirmation while confirmation is pending", async () => {
    const confirmationPendingDraft = JSON.parse(
      buildActiveReservationDraft("name", {
        step: "completed",
        confirmationPending: true,
        reservationId: "res-linked",
        confirmationAskedAt: "2026-04-25T21:01:29.000Z",
      })
    );
    const cancelDecision = decideActiveReservationFlowHandling({
      draft: confirmationPendingDraft,
      step: "name",
      message: "cancela essa reserva",
      analysis: buildActiveReservationAnalysis(),
      houseKey: "scs",
      events: [],
      contactName: "Thassia Castro",
      language: "pt",
    });

    const result = await maybeHandleReservationConversation({
      input: {
        channelCode: "instagram",
        externalId: "ig-thassia-cancel-linked",
        displayName: "Thassia Castro",
        phone: null,
        email: null,
        message: "cancela essa reserva",
        intent: "other",
        partySize: null,
        metadata: null,
        preferences: null,
      },
      contact: {
        id: "contact-cancel-linked",
        displayName: "Thassia Castro",
        phone: "11971485057",
        customerId: null,
      },
      conversationId: "conv-cancel-linked",
      conversationHouseKey: "scs",
      settings: {},
      preferenceRows: [
        {
          prefKey: "reservation_draft",
          prefValue: JSON.stringify(confirmationPendingDraft),
        },
      ],
      analysis: buildActiveReservationAnalysis(),
      preferredLanguage: "pt",
      activeFlowDecision: cancelDecision,
    });

    expect(result?.handled).toBe(true);
    expect(result?.reply).toContain("encaminhar");
    expect(result?.handoffRequested).toBe(true);
    expect(result?.conversationStatus).toBe("needs_human");
  });

  it("blocks SCS reservation attempts immediately when the temporary toggle is active", async () => {
    const result = await maybeHandleReservationConversation({
      input: {
        channelCode: "site_chat",
        externalId: "site-scs-blocked",
        displayName: "Marcos",
        phone: "11999988877",
        email: null,
        message: "quero reservar na Holy Water Sao Caetano do Sul",
        intent: "reservation",
        partySize: null,
        metadata: { selectedHouseKey: "scs" },
        preferences: null,
      },
      contact: {
        id: "contact-2",
        displayName: "Marcos",
        phone: "11999988877",
        customerId: null,
      },
      conversationId: "conv-2",
      conversationHouseKey: "scs",
      settings: {
        scs_reservations_blocked: "true",
      },
      preferenceRows: [],
      analysis: {
        analysisSource: "deterministic",
        intent: "reservation",
        confidence: 0.95,
        house: { key: "scs", confidence: 1, evidence: [] },
        action: "reservation_continue",
        shouldClarify: false,
        clarificationType: "none",
        clarificationQuestion: null,
        reservation: {
          step: "name",
          houseKey: "scs",
          name: null,
          phone: null,
          email: null,
          date: null,
          time: null,
          partySize: null,
          missing: ["name", "phone", "date", "time", "partySize"],
        },
        serviceSector: "general",
        serviceUrgent: false,
        missingFields: ["name", "phone", "date", "time", "partySize"],
        responseSummary: "Reserva em SCS",
        executionSummary: "Fluxo de reserva iniciado",
        customerCapture: {
          needsName: false,
          needsPhone: false,
          needsCompany: false,
          shouldConfirmPhone: false,
        },
        shouldHandoff: false,
        confirmationRequired: false,
        handoffReason: null,
        draftReply: "Posso seguir com a reserva em SCS.",
        notes: null,
      },
    });

    expect(createReservationRecordMock).not.toHaveBeenCalled();
    expect(result?.handled).toBe(true);
    expect(result?.reservationCreated).toBe(false);
    expect(result?.reply).toContain("Sinto muito");
    expect(result?.reply).toContain("temporariamente indisponiveis");
  });

  it("blocks Jundiai reservation attempts immediately when the temporary toggle is active", async () => {
    const result = await maybeHandleReservationConversation({
      input: {
        channelCode: "site_chat",
        externalId: "site-jundiai-blocked",
        displayName: "Marcos",
        phone: "11999988876",
        email: null,
        message: "quero reservar na Holy Water Jundiai",
        intent: "reservation",
        partySize: null,
        metadata: { selectedHouseKey: "jundiai" },
        preferences: null,
      },
      contact: {
        id: "contact-3",
        displayName: "Marcos",
        phone: "11999988876",
        customerId: null,
      },
      conversationId: "conv-3",
      conversationHouseKey: "jundiai",
      settings: {
        jundiai_reservations_blocked: "true",
      },
      preferenceRows: [],
      analysis: {
        analysisSource: "deterministic",
        intent: "reservation",
        confidence: 0.95,
        house: { key: "jundiai", confidence: 1, evidence: [] },
        action: "reservation_continue",
        shouldClarify: false,
        clarificationType: "none",
        clarificationQuestion: null,
        reservation: {
          step: "name",
          houseKey: "jundiai",
          name: null,
          phone: null,
          email: null,
          date: null,
          time: null,
          partySize: null,
          missing: ["name", "phone", "date", "time", "partySize"],
        },
        serviceSector: "general",
        serviceUrgent: false,
        missingFields: ["name", "phone", "date", "time", "partySize"],
        responseSummary: "Reserva em Jundiai",
        executionSummary: "Fluxo de reserva iniciado",
        customerCapture: {
          needsName: false,
          needsPhone: false,
          needsCompany: false,
          shouldConfirmPhone: false,
        },
        shouldHandoff: false,
        confirmationRequired: false,
        handoffReason: null,
        draftReply: "Posso seguir com a reserva em Jundiai.",
        notes: null,
      },
    });

    expect(createReservationRecordMock).not.toHaveBeenCalled();
    expect(result?.handled).toBe(true);
    expect(result?.reservationCreated).toBe(false);
    expect(result?.reply).toContain("Holy Water Jundiaí");
    expect(result?.reply).toContain("temporariamente indisponiveis");
  });
});

describe("active reservation flow policy", () => {
  it("classifies a bare hour reply as contextual clarification", () => {
    const decision = decideActiveReservationFlowHandling({
      draft: JSON.parse(buildActiveReservationDraft("time")),
      step: "time",
      message: "8",
      analysis: buildActiveReservationAnalysis({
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
        missingFields: ["time"],
      }),
      houseKey: "jundiai",
      events: [],
      contactName: "Cesar",
      language: "pt",
    });

    expect(decision?.outcome).toBe("continue_contextual_clarification");
    expect(decision?.reply).toContain("8h da manhã ou 20h");
  });

  it("classifies an explicit handoff request as handoff", () => {
    const decision = decideActiveReservationFlowHandling({
      draft: JSON.parse(buildActiveReservationDraft("partySize")),
      step: "partySize",
      message: "quero falar com humano",
      analysis: buildActiveReservationAnalysis({
        intent: "human_handoff",
        serviceSector: "human",
        shouldHandoff: true,
        action: "handoff",
      }),
      houseKey: "jundiai",
      events: [],
      contactName: "Cesar",
      language: "pt",
    });

    expect(decision?.outcome).toBe("handoff_to_human");
    expect(decision?.reply).toContain("encaminhar");
  });

  it("classifies an explicit cancel request as cancel flow", () => {
    const decision = decideActiveReservationFlowHandling({
      draft: JSON.parse(buildActiveReservationDraft("partySize")),
      step: "partySize",
      message: "cancela essa reserva",
      analysis: buildActiveReservationAnalysis(),
      houseKey: "jundiai",
      events: [],
      contactName: "Cesar",
      language: "pt",
    });

    expect(decision?.outcome).toBe("confirm_cancel_flow");
    expect(decision?.reply).toContain("Cancelei o rascunho");
  });

  it("routes an explicit cancel request with a linked reservation to human confirmation", () => {
    const decision = decideActiveReservationFlowHandling({
      draft: JSON.parse(buildActiveReservationDraft("partySize", { reservationId: "res-linked" })),
      step: "partySize",
      message: "cancela essa reserva",
      analysis: buildActiveReservationAnalysis(),
      houseKey: "jundiai",
      events: [],
      contactName: "Cesar",
      language: "pt",
    });

    expect(decision?.outcome).toBe("handoff_to_human");
    expect(decision?.handoffRequested).toBe(true);
    expect(decision?.conversationStatus).toBe("needs_human");
    expect(decision?.reply).toContain("encaminhar");
  });
});

describe("active reservation conversation handling", () => {
  it("keeps a time step inside the flow when the customer sends an ambiguous bare hour", async () => {
    const result = await maybeHandleReservationConversation({
      input: {
        channelCode: "whatsapp",
        externalId: "conv-time-ambiguous",
        displayName: "Cesar",
        phone: "11999999999",
        email: null,
        message: "8",
        intent: "reservation",
        partySize: 4,
        metadata: null,
        preferences: null,
      },
      contact: {
        id: "contact-time",
        displayName: "Cesar",
        phone: "11999999999",
        customerId: null,
      },
      conversationId: "conv-time",
      conversationHouseKey: "jundiai",
      settings: {},
      preferenceRows: [
        {
          prefKey: "reservation_draft",
          prefValue: buildActiveReservationDraft("time", { partySize: 4 }),
        },
      ],
      analysis: buildActiveReservationAnalysis(),
      preferredLanguage: "pt",
    });

    expect(result?.handled).toBe(true);
    expect(result?.reply).toContain("8h da manhã ou 20h");
    const savedDraft = readSavedReservationDraft();
    expect(savedDraft?.active).toBe(true);
    expect(savedDraft?.pausedAt).toBeNull();
    expect(savedDraft?.stepAttempts?.time).toBe(1);
  });

  it("asks the name again when the current name answer is invalid", async () => {
    const result = await maybeHandleReservationConversation({
      input: {
        channelCode: "whatsapp",
        externalId: "conv-name-invalid",
        displayName: "Cesar",
        phone: "11999999999",
        email: null,
        message: "sim",
        intent: "reservation",
        partySize: null,
        metadata: null,
        preferences: null,
      },
      contact: {
        id: "contact-name",
        displayName: "Cesar",
        phone: "11999999999",
        customerId: null,
      },
      conversationId: "conv-name",
      conversationHouseKey: "jundiai",
      settings: {},
      preferenceRows: [
        {
          prefKey: "reservation_draft",
          prefValue: buildActiveReservationDraft("name", {
            name: null,
            houseKey: null,
            date: null,
            time: null,
            partySize: null,
          }),
        },
      ],
      analysis: buildActiveReservationAnalysis({
        reservation: {
          step: "name",
          houseKey: null,
          name: null,
          phone: "11999999999",
          email: null,
          date: null,
          time: null,
          partySize: null,
          missing: ["name", "date", "time", "partySize"],
        },
        missingFields: ["name", "date", "time", "partySize"],
      }),
      preferredLanguage: "pt",
    });

    expect(result?.handled).toBe(true);
    expect(result?.reply).toContain("Qual nome devo usar na reserva");
    const savedDraft = readSavedReservationDraft();
    expect(savedDraft?.active).toBe(true);
    expect(savedDraft?.pausedAt).toBeNull();
    expect(savedDraft?.stepAttempts?.name).toBe(1);
  });

  it("asks for the number of people when the party size answer is vague", async () => {
    const result = await maybeHandleReservationConversation({
      input: {
        channelCode: "whatsapp",
        externalId: "conv-party-vague",
        displayName: "Cesar",
        phone: "11999999999",
        email: null,
        message: "eu e minha familia",
        intent: "reservation",
        partySize: null,
        metadata: null,
        preferences: null,
      },
      contact: {
        id: "contact-party",
        displayName: "Cesar",
        phone: "11999999999",
        customerId: null,
      },
      conversationId: "conv-party",
      conversationHouseKey: "jundiai",
      settings: {},
      preferenceRows: [
        {
          prefKey: "reservation_draft",
          prefValue: buildActiveReservationDraft("partySize", {
            date: "2026-05-02",
            time: "19:30:00",
            partySize: null,
          }),
        },
      ],
      analysis: buildActiveReservationAnalysis({
        reservation: {
          step: "partySize",
          houseKey: "jundiai",
          name: "Cesar",
          phone: "11999999999",
          email: null,
          date: "2026-05-02",
          time: "19:30:00",
          partySize: null,
          missing: ["partySize"],
        },
        missingFields: ["partySize"],
      }),
      preferredLanguage: "pt",
    });

    expect(result?.handled).toBe(true);
    expect(result?.reply).toContain("Para quantas pessoas será a reserva");
    const savedDraft = readSavedReservationDraft();
    expect(savedDraft?.active).toBe(true);
    expect(savedDraft?.pausedAt).toBeNull();
    expect(savedDraft?.stepAttempts?.partySize).toBe(1);
  });

  it("continues the flow when the customer provides the house name", async () => {
    const result = await maybeHandleReservationConversation({
      input: {
        channelCode: "whatsapp",
        externalId: "conv-house-recognized",
        displayName: "Cesar",
        phone: "11999999999",
        email: null,
        message: "Jundiaí",
        intent: "reservation",
        partySize: null,
        metadata: null,
        preferences: null,
      },
      contact: {
        id: "contact-house",
        displayName: "Cesar",
        phone: "11999999999",
        customerId: null,
      },
      conversationId: "conv-house",
      conversationHouseKey: null,
      settings: {},
      preferenceRows: [
        {
          prefKey: "reservation_draft",
          prefValue: buildActiveReservationDraft("house", {
            houseKey: null,
            time: "19:30:00",
            partySize: 4,
          }),
        },
      ],
      analysis: buildActiveReservationAnalysis({
        reservation: {
          step: "house",
          houseKey: null,
          name: "Cesar",
          phone: "11999999999",
          email: null,
          date: "2026-05-02",
          time: "19:30:00",
          partySize: 4,
          missing: ["house"],
        },
        missingFields: ["house"],
        responseSummary: "Escolha da unidade",
        executionSummary: "Continua o fluxo",
      }),
      preferredLanguage: "pt",
    });

    expect(result?.handled).toBe(true);
    const savedDraft = readSavedReservationDraft();
    expect(savedDraft?.houseKey).toBe("jundiai");
    expect(savedDraft?.active).toBe(true);
    expect(savedDraft?.pausedAt).toBeNull();
    expect(result?.reply).not.toContain("pausar");
  });

  it("keeps the reservation active when the customer asks for the menu", async () => {
    const result = await maybeHandleReservationConversation({
      input: {
        channelCode: "whatsapp",
        externalId: "conv-side-menu",
        displayName: "Cesar",
        phone: "11999999999",
        email: null,
        message: "quero o cardapio",
        intent: "menu",
        partySize: null,
        metadata: null,
        preferences: null,
      },
      contact: {
        id: "contact-menu",
        displayName: "Cesar",
        phone: "11999999999",
        customerId: null,
      },
      conversationId: "conv-menu",
      conversationHouseKey: "jundiai",
      settings: {},
      preferenceRows: [
        {
          prefKey: "reservation_draft",
          prefValue: buildActiveReservationDraft("partySize", {
            date: "2026-05-02",
            time: null,
            partySize: null,
          }),
        },
      ],
      analysis: buildActiveReservationAnalysis({
        intent: "menu",
        action: "reply",
        reservation: {
          step: "partySize",
          houseKey: "jundiai",
          name: "Cesar",
          phone: "11999999999",
          email: null,
          date: "2026-05-02",
          time: null,
          partySize: null,
          missing: ["partySize", "time"],
        },
        missingFields: ["partySize", "time"],
        responseSummary: "Pedido de cardapio",
        executionSummary: "Pedido lateral",
        draftReply: "Segue o cardapio.",
      }),
      preferredLanguage: "pt",
    });

    expect(result?.handled).toBe(true);
    expect(result?.reply).toContain("Depois seguimos sua reserva de onde parou");
    const savedDraft = readSavedReservationDraft();
    expect(savedDraft?.active).toBe(true);
    expect(savedDraft?.pausedAt).toBeNull();
  });

  it("soft-pauses the reservation when the customer clearly changes the subject", async () => {
    const result = await maybeHandleReservationConversation({
      input: {
        channelCode: "whatsapp",
        externalId: "conv-topic-shift",
        displayName: "Cesar",
        phone: "11999999999",
        email: null,
        message: "quero falar de evento agora",
        intent: "events",
        partySize: null,
        metadata: null,
        preferences: null,
      },
      contact: {
        id: "contact-event",
        displayName: "Cesar",
        phone: "11999999999",
        customerId: null,
      },
      conversationId: "conv-event",
      conversationHouseKey: "jundiai",
      settings: {},
      preferenceRows: [
        {
          prefKey: "reservation_draft",
          prefValue: buildActiveReservationDraft("partySize", {
            date: "2026-05-02",
            time: null,
            partySize: null,
          }),
        },
      ],
      analysis: buildActiveReservationAnalysis({
        intent: "events",
        action: "reply",
        reservation: {
          step: "partySize",
          houseKey: "jundiai",
          name: "Cesar",
          phone: "11999999999",
          email: null,
          date: "2026-05-02",
          time: null,
          partySize: null,
          missing: ["partySize", "time"],
        },
        missingFields: ["partySize", "time"],
        responseSummary: "Mudanca de assunto",
        executionSummary: "Pausa suave",
        draftReply: "Se quiser, posso falar de evento.",
      }),
      preferredLanguage: "pt",
    });

    expect(result?.handled).toBe(true);
    expect(result?.reply).toContain("Vou pausar sua reserva por enquanto");
    const savedDraft = readSavedReservationDraft();
    expect(savedDraft?.active).toBe(false);
    expect(savedDraft?.pausedAt).toEqual(expect.any(String));
  });

  it("resumes a paused draft when the customer asks to continue", async () => {
    const result = await maybeHandleReservationConversation({
      input: {
        channelCode: "whatsapp",
        externalId: "conv-paused-resume",
        displayName: "Cesar",
        phone: "11999999999",
        email: null,
        message: "continuar",
        intent: "reservation",
        partySize: null,
        metadata: null,
        preferences: null,
      },
      contact: {
        id: "contact-paused",
        displayName: "Cesar",
        phone: "11999999999",
        customerId: null,
      },
      conversationId: "conv-paused",
      conversationHouseKey: "jundiai",
      settings: {},
      preferenceRows: [
        {
          prefKey: "reservation_draft",
          prefValue: JSON.stringify({
            flowId: "draft-paused",
            active: false,
            pausedAt: "2026-05-02T10:10:00.000Z",
            step: "time",
            stepAttempts: { house: 0, name: 0, phone: 0, date: 0, time: 0, partySize: 0 },
            houseKey: "jundiai",
            roomId: null,
            name: "Cesar",
            phone: "11999999999",
            email: null,
            date: "2026-05-02",
            time: null,
            partySize: 4,
            waitlistOfferPending: false,
            waitlistEntryId: null,
            waitlistRequestedAt: null,
            waitlistRequestedDate: null,
            waitlistRequestedTime: null,
            waitlistAvailableSeats: null,
            rescheduleOfferPending: false,
            rescheduleMode: null,
            rescheduleAskedAt: null,
            confirmationPending: false,
            confirmationAskedAt: null,
            reservationId: null,
            startedAt: "2026-05-02T10:00:00.000Z",
            updatedAt: "2026-05-02T10:10:00.000Z",
          }),
        },
      ],
      analysis: buildActiveReservationAnalysis({
        intent: "reservation",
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
        missingFields: ["time"],
        responseSummary: "Retomada da reserva",
        executionSummary: "Retomada de draft pausado",
      }),
      preferredLanguage: "pt",
    });

    expect(result?.handled).toBe(true);
    expect(result?.reply).toContain("Qual horario voce prefere");
    const savedDraft = readSavedReservationDraft();
    expect(savedDraft?.active).toBe(true);
    expect(savedDraft?.pausedAt).toBeNull();
  });

  it("returns null when there is no active reservation draft", async () => {
    const result = await maybeHandleReservationConversation({
      input: {
        channelCode: "whatsapp",
        externalId: "conv-no-draft",
        displayName: "Cesar",
        phone: "11999999999",
        email: null,
        message: "oi",
        intent: "other",
        partySize: null,
        metadata: null,
        preferences: null,
      },
      contact: {
        id: "contact-no-draft",
        displayName: "Cesar",
        phone: "11999999999",
        customerId: null,
      },
      conversationId: "conv-no-draft",
      conversationHouseKey: "jundiai",
      settings: {},
      preferenceRows: [],
      analysis: buildActiveReservationAnalysis({
        intent: "other",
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
        missingFields: [],
        responseSummary: "Atendimento geral",
        executionSummary: "Sem fluxo de reserva",
        draftReply: "Posso ajudar com algo?",
      }),
      preferredLanguage: "pt",
    });

    expect(result).toBeNull();
  });
});
