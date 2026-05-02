import { beforeEach, describe, expect, it, vi } from "vitest";
import * as schema from "../db/schema";

const { dbMock } = vi.hoisted(() => {
  const dbMock = {
    select: vi.fn(),
    insert: vi.fn(),
    update: vi.fn(),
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

import { buildLargeReservationTelegramMessage, maybeHandleReservationConversation } from "./reservationConversation";

beforeEach(() => {
  dbMock.select.mockReset();
  dbMock.insert.mockReset();
  dbMock.update.mockReset();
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
        partySize: null,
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

  it("creates the reservation when the client answers ok to the confirmation prompt", async () => {
    createReservationRecordMock.mockResolvedValue({
      reservation: {
        id: "res-2",
        code: "R-OK",
        partySize: 4,
      },
      tableAssigned: null,
      status: "pending",
    });

    const result = await maybeHandleReservationConversation({
      input: {
        channelCode: "instagram",
        externalId: "ig-thassia-ok",
        displayName: "Thassia Castro",
        phone: null,
        email: null,
        message: "Ok",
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
