import { beforeEach, describe, expect, it, vi } from "vitest";
import * as schema from "../db/schema";
import { analyzePublicMessage } from "./assistantBrain";
import { isTruthlike } from "./conversationHelpers";
import * as conversationHelpers from "./conversationHelpers";
import * as houseDirectory from "./houseDirectory";
import { detectHouseFromMessage } from "./houseDirectory";
import * as managerAlerts from "./managerAlerts";
import * as serviceCases from "./serviceCases";
import * as serviceContext from "./serviceContext";
import { detectServiceSectorFromMessage, isExplicitHumanHandoffRequest, isServiceSectorUrgent } from "./serviceTaxonomy";
import { maybeHandleServiceSectorConversation } from "./serviceSectorConversation";

const { dbMock, realtimeMock, outboundMock, instrumentationMock } = vi.hoisted(() => {
  const dbMock = {
    select: vi.fn(),
    insert: vi.fn(),
    update: vi.fn(),
    $count: vi.fn(),
  };

  const realtimeMock = {
    REALTIME_EVENTS: {},
    createRealtimeEnvelope: vi.fn(),
    emitRealtimeEvent: vi.fn(),
  };

  const outboundMock = {
    dispatchOutboundDelivery: vi.fn(),
  };

  const instrumentationMock = {
    safeRunContactCenterObservation: vi.fn(),
  };

  return { dbMock, realtimeMock, outboundMock, instrumentationMock };
});

function createSelectResult(rows: unknown[]) {
  const result: Record<string, unknown> & { then: (resolve: (value: unknown[]) => unknown, reject?: (reason: unknown) => unknown) => unknown } = {
    where: vi.fn(() => result),
    orderBy: vi.fn(() => result),
    leftJoin: vi.fn(() => result),
    limit: vi.fn(() => result),
    then: (resolve, reject) => Promise.resolve(rows).then(resolve, reject),
  };
  return {
    from: vi.fn(() => result),
  };
}

vi.mock("../db", () => ({
  db: dbMock,
  schema,
}));

vi.mock("../realtime", () => realtimeMock);

vi.mock("./outbound", () => outboundMock);

vi.mock("../modules/contactCenter/instrumentation", () => instrumentationMock);

import {
  buildFreshReservationDraft,
  buildReservationExecutionConfirmationQuestion,
  buildChannelDiagnostics,
  extractReservationDraft,
  formatReservationConfirmationLabel,
  isReservationDraftExpired,
  isReservationResumeIntent,
  parseReservationPhone,
  isReservationStepAnswerValid,
  shouldPauseReservationDraftForMessage,
  shouldEvaluateActiveReservationFlowDecision,
  shouldAutoReleaseHumanHandoff,
  shouldBypassHumanHandoffForMessage,
  isWaitlistAcceptanceReply,
  isWaitlistDeclineReply,
  isDuplicateMessageError,
  summarizeChannelActivity,
  summarizeChannelDelivery,
  buildCompoundInformationLead,
  listMessagingChannels,
  ingestPublicMessage,
  recordPublicOutboundMessage,
  retryPublicOutboundMessage,
  upsertInstagramChannelConfig,
} from "./service";

beforeEach(() => {
  dbMock.select.mockReset();
  dbMock.select.mockImplementation(() => createSelectResult([]));
  dbMock.insert.mockReset();
  dbMock.update.mockReset();
  dbMock.$count.mockReset();
  outboundMock.dispatchOutboundDelivery.mockReset();
  realtimeMock.emitRealtimeEvent.mockReset();
  instrumentationMock.safeRunContactCenterObservation.mockReset();
});

function mockSelectRowsOnce(rows: unknown[]) {
  dbMock.select.mockReturnValueOnce(createSelectResult(rows));
}

function mockSelectDirectRowsOnce(rows: unknown[]) {
  dbMock.select.mockReturnValueOnce(createSelectResult(rows));
}

describe("isReservationStepAnswerValid", () => {
  it("extracts a phone number from a mixed reservation message", () => {
    expect(parseReservationPhone("11971485057 As 20 horas 4 pessoas")).toBe("5511971485057");
    expect(parseReservationPhone("Meu telefone e (11) 97148-5057, as 20h")).toBe("5511971485057");
  });

  it("treats ok as a truthlike confirmation", () => {
    expect(isTruthlike("ok")).toBe(true);
  });

  it("accepts reservable houses in the house step", () => {
    expect(isReservationStepAnswerValid("house", "Jundiai")).toBe(true);
    expect(isReservationStepAnswerValid("house", "Sao Caetano do Sul")).toBe(true);
  });

  it("rejects non-reservable houses in the house step", () => {
    expect(isReservationStepAnswerValid("house", "Cervejaria Holy Water")).toBe(false);
    expect(isReservationStepAnswerValid("house", "fabrica")).toBe(false);
  });

  it("rejects house names as reservation names", () => {
    expect(isReservationStepAnswerValid("name", "Sao Caetano")).toBe(false);
    expect(isReservationStepAnswerValid("name", "Jundiai")).toBe(false);
  });

  it("accepts party size written as digits", () => {
    expect(isReservationStepAnswerValid("partySize", "4 pessoas")).toBe(true);
  });

  it("accepts party size written by extenso", () => {
    expect(isReservationStepAnswerValid("partySize", "quatro")).toBe(true);
    expect(isReservationStepAnswerValid("partySize", "somos quatro")).toBe(true);
  });

  it("accepts party size with the customer included", () => {
    expect(isReservationStepAnswerValid("partySize", "eu e mais 4 amigos")).toBe(true);
  });

  it("accepts midday as a valid time answer", () => {
    expect(isReservationStepAnswerValid("time", "ao meio dia")).toBe(true);
  });

  it("rejects unrelated replies for party size", () => {
    expect(isReservationStepAnswerValid("partySize", "cancelar")).toBe(false);
    expect(isReservationStepAnswerValid("partySize", "depois eu vejo")).toBe(false);
  });

  it("detects resume intents", () => {
    expect(isReservationResumeIntent("continuar a reserva")).toBe(true);
    expect(isReservationResumeIntent("onde paramos?")).toBe(true);
    expect(isReservationResumeIntent("quero saber o cardapio")).toBe(false);
  });

  it("detects waitlist confirmations and declines", () => {
    expect(isWaitlistAcceptanceReply("sim")).toBe(true);
    expect(isWaitlistAcceptanceReply("sim.")).toBe(true);
    expect(isWaitlistAcceptanceReply("claro, pode colocar")).toBe(true);
    expect(isWaitlistAcceptanceReply("sim, por favor")).toBe(true);
    expect(isWaitlistDeclineReply("nao")).toBe(true);
    expect(isWaitlistDeclineReply("prefiro outro horario")).toBe(true);
    expect(isWaitlistAcceptanceReply("amanha as 20h")).toBe(false);
  });

  it("builds an explicit confirmation question before writing the reservation", () => {
    expect(
      buildReservationExecutionConfirmationQuestion({
        name: "Cesar",
        houseKey: "jundiai",
        date: "2026-04-24",
        time: "20:30:00",
        partySize: 2,
      })
    ).toContain("posso confirmar a reserva");
  });

  it("preserves reservation confirmation state in the saved draft", () => {
    const draft = buildFreshReservationDraft("2026-04-22T12:00:00.000Z");
    draft.confirmationPending = true;
    draft.confirmationAskedAt = "2026-04-22T12:05:00.000Z";

    const restored = extractReservationDraft(JSON.stringify(draft));

    expect(restored?.confirmationPending).toBe(true);
    expect(restored?.confirmationAskedAt).toBe("2026-04-22T12:05:00.000Z");
  });

  it("preserves reschedule offer state in the saved draft", () => {
    const draft = buildFreshReservationDraft("2026-04-22T12:00:00.000Z");
    draft.rescheduleOfferPending = true;
    draft.rescheduleMode = "time";
    draft.rescheduleAskedAt = "2026-04-22T12:06:00.000Z";

    const restored = extractReservationDraft(JSON.stringify(draft));

    expect(restored?.rescheduleOfferPending).toBe(true);
    expect(restored?.rescheduleMode).toBe("time");
    expect(restored?.rescheduleAskedAt).toBe("2026-04-22T12:06:00.000Z");
  });

  it("expires stale reservation drafts but keeps completed history", () => {
    expect(
      isReservationDraftExpired(
        {
          step: "partySize",
          updatedAt: "2026-04-22T10:00:00.000Z",
        },
        new Date("2026-04-22T17:00:01.000Z")
      )
    ).toBe(true);

    expect(
      isReservationDraftExpired(
        {
          step: "completed",
          updatedAt: "2026-04-20T10:00:00.000Z",
        },
        new Date("2026-04-22T17:00:01.000Z")
      )
    ).toBe(false);
  });
});

describe("message idempotency", () => {
  it("detects duplicate database errors wrapped by Drizzle", () => {
    const error = new Error("Failed query") as Error & { cause?: unknown };
    error.cause = {
      code: "ER_DUP_ENTRY",
      errno: 1062,
      sqlMessage: "Duplicate entry 'wamid.test' for key 'messaging_messages_external_uq'",
    };

    expect(isDuplicateMessageError(error)).toBe(true);
  });
});

describe("observational runtime wiring", () => {
  it("keeps ingestPublicMessage neutral when observation is off", async () => {
    instrumentationMock.safeRunContactCenterObservation.mockReturnValue({
      enabled: false,
      warnings: ["observation_disabled"],
      legacyComponents: ["server/messaging/service.ingestPublicMessage"],
      droppedReason: "observation_disabled",
    });

    const existingInbound = {
      id: "msg-1",
      conversationId: "conv-1",
      externalMessageId: "msg-1",
      direction: "inbound",
      role: "customer",
      content: "Oi",
      payload: null,
      status: "received",
      createdAt: new Date("2026-05-01T10:00:00.000Z"),
      updatedAt: new Date("2026-05-01T10:00:00.000Z"),
    };
    const conversation = {
      id: "conv-1",
      contactId: "contact-1",
      channelCode: "whatsapp",
      status: "open",
      summary: null,
      metadata: null,
      reservationId: null,
      createdAt: new Date("2026-05-01T10:00:00.000Z"),
      updatedAt: new Date("2026-05-01T10:00:00.000Z"),
      lastMessageAt: null,
      lastIncomingAt: null,
      lastOutgoingAt: null,
    };
    const contact = {
      id: "contact-1",
      customerId: null,
      displayName: "Cliente teste",
      phone: null,
      email: null,
      notes: null,
      profile: null,
      lastSeenAt: new Date("2026-05-01T10:00:00.000Z"),
      sourceChannel: "whatsapp",
      contactType: "customer",
    };

    mockSelectRowsOnce([existingInbound]);
    mockSelectRowsOnce([conversation]);
    mockSelectRowsOnce([contact]);
    mockSelectRowsOnce([]);
    mockSelectRowsOnce([]);
    mockSelectRowsOnce([]);
    mockSelectRowsOnce([]);

    const result = await ingestPublicMessage({
      channelCode: "whatsapp",
      externalId: "web-1",
      messageId: "msg-1",
      displayName: "Cliente teste",
      message: "Oi",
    });

    expect(instrumentationMock.safeRunContactCenterObservation).toHaveBeenCalledTimes(1);
    expect(instrumentationMock.safeRunContactCenterObservation).toHaveBeenCalledWith(
      expect.objectContaining({
        enabled: false,
        mode: "disabled",
        sourceComponent: "server/messaging/service.ingestPublicMessage",
      })
    );
    expect(result.reply).toBeNull();
    expect(result.outgoing).toBeNull();
    expect(result.conversation.id).toBe("conv-1");
    expect(dbMock.update).not.toHaveBeenCalled();
    expect(outboundMock.dispatchOutboundDelivery).not.toHaveBeenCalled();
  });

  it.each([
    ["whatsapp", "conv-w", "msg-w", "contact-w"],
    ["instagram", "conv-i", "msg-i", "contact-i"],
    ["site_chat", "conv-s", "msg-s", "contact-s"],
  ] as const)(
    "keeps ingestPublicMessage neutral across %s when observation is off",
    async (channelCode, conversationId, messageId, contactId) => {
      instrumentationMock.safeRunContactCenterObservation.mockReturnValue({
        enabled: false,
        warnings: ["observation_disabled"],
        legacyComponents: ["server/messaging/service.ingestPublicMessage"],
        droppedReason: "observation_disabled",
      });

      mockSelectRowsOnce([
        {
          id: messageId,
          conversationId,
          externalMessageId: messageId,
          direction: "inbound",
          role: "customer",
          content: "Oi",
          payload: null,
          status: "received",
          createdAt: new Date("2026-05-01T10:00:00.000Z"),
          updatedAt: new Date("2026-05-01T10:00:00.000Z"),
        },
      ]);
      mockSelectRowsOnce([
        {
          id: conversationId,
          contactId,
          channelCode,
          status: "open",
          summary: null,
          metadata: null,
          reservationId: null,
          createdAt: new Date("2026-05-01T10:00:00.000Z"),
          updatedAt: new Date("2026-05-01T10:00:00.000Z"),
          lastMessageAt: null,
          lastIncomingAt: null,
          lastOutgoingAt: null,
        },
      ]);
      mockSelectRowsOnce([
        {
          id: contactId,
          customerId: null,
          displayName: "Cliente teste",
          phone: null,
          email: null,
          notes: null,
          profile: null,
          lastSeenAt: new Date("2026-05-01T10:00:00.000Z"),
          sourceChannel: channelCode,
          contactType: "customer",
        },
      ]);
      mockSelectRowsOnce([]);
      mockSelectRowsOnce([]);
      mockSelectRowsOnce([]);
      mockSelectRowsOnce([]);

      const result = await ingestPublicMessage({
        channelCode,
        externalId: `web-${channelCode}`,
        messageId,
        displayName: "Cliente teste",
        message: "Oi",
      });

      expect(instrumentationMock.safeRunContactCenterObservation).toHaveBeenCalledTimes(1);
      expect(instrumentationMock.safeRunContactCenterObservation).toHaveBeenCalledWith(
        expect.objectContaining({
          enabled: false,
          mode: "disabled",
          sourceComponent: "server/messaging/service.ingestPublicMessage",
          legacySignal: expect.objectContaining({
            channel: channelCode,
          }),
        })
      );
      expect(result.reply).toBeNull();
      expect(result.outgoing).toBeNull();
      expect(result.conversation.id).toBe(conversationId);
      expect(dbMock.update).not.toHaveBeenCalled();
      expect(outboundMock.dispatchOutboundDelivery).not.toHaveBeenCalled();
    }
  );

  it("keeps ingestPublicMessage neutral when house detection throws during observation setup", async () => {
    const houseSpy = vi.spyOn(houseDirectory, "detectHouseFromMessage").mockImplementation(() => {
      throw new Error("boom");
    });

    try {
      instrumentationMock.safeRunContactCenterObservation.mockReturnValue({
        enabled: false,
        warnings: ["observation_disabled"],
        legacyComponents: ["server/messaging/service.ingestPublicMessage"],
        droppedReason: "observation_disabled",
      });

      const existingInbound = {
        id: "msg-2",
        conversationId: "conv-2",
        externalMessageId: "msg-2",
        direction: "inbound",
        role: "customer",
        content: "Oi",
        payload: null,
        status: "received",
        createdAt: new Date("2026-05-01T10:00:00.000Z"),
        updatedAt: new Date("2026-05-01T10:00:00.000Z"),
      };
      const conversation = {
        id: "conv-2",
        contactId: "contact-2",
        channelCode: "whatsapp",
        status: "open",
        summary: null,
        metadata: null,
        reservationId: null,
        createdAt: new Date("2026-05-01T10:00:00.000Z"),
        updatedAt: new Date("2026-05-01T10:00:00.000Z"),
        lastMessageAt: null,
        lastIncomingAt: null,
        lastOutgoingAt: null,
      };
      const contact = {
        id: "contact-2",
        customerId: null,
        displayName: "Cliente teste",
        phone: null,
        email: null,
        notes: null,
        profile: null,
        lastSeenAt: new Date("2026-05-01T10:00:00.000Z"),
        sourceChannel: "whatsapp",
        contactType: "customer",
      };

      mockSelectRowsOnce([existingInbound]);
      mockSelectRowsOnce([conversation]);
      mockSelectRowsOnce([contact]);
      mockSelectRowsOnce([]);
      mockSelectRowsOnce([]);
      mockSelectRowsOnce([]);
      mockSelectRowsOnce([]);

      const result = await ingestPublicMessage({
        channelCode: "whatsapp",
        externalId: "web-2",
        messageId: "msg-2",
        displayName: "Cliente teste",
        message: "Oi",
      });

      expect(result.reply).toBeNull();
      expect(result.outgoing).toBeNull();
      expect(result.conversation.id).toBe("conv-2");
      expect(dbMock.update).not.toHaveBeenCalled();
      expect(outboundMock.dispatchOutboundDelivery).not.toHaveBeenCalled();
    } finally {
      houseSpy.mockRestore();
    }
  });
});

describe("service sector handoff", () => {
  it("hands off an explicit human request with a complete service profile", async () => {
    const alertSpy = vi.spyOn(managerAlerts, "createTelegramAlertSafe").mockResolvedValue({ id: "alert-1" } as never);
    const snapshotSpy = vi.spyOn(serviceContext, "updateCustomerServiceSnapshot").mockResolvedValue(undefined as never);
    const caseSpy = vi.spyOn(serviceCases, "ensureServiceCaseRecord").mockResolvedValue(undefined as never);
    const savePrefsSpy = vi.spyOn(conversationHelpers, "savePreferences").mockResolvedValue(undefined as never);

    dbMock.update.mockImplementation(() => ({
      set: vi.fn(() => ({
        where: vi.fn(async () => []),
      })),
    }));

    try {
      const result = await maybeHandleServiceSectorConversation({
        input: {
          channelCode: "site_chat",
          externalId: "public-1",
          message: "quero falar com uma pessoa",
          displayName: "Cesar Yukoyama",
          phone: "11999999999",
          email: null,
          intent: "other",
          partySize: null,
          attachments: [],
          metadata: null,
          preferences: null,
        },
        contact: {
          id: "contact-1",
          displayName: "Cesar Yukoyama",
          phone: "11999999999",
          customerId: "customer-1",
        },
        customer: {
          id: "customer-1",
          company: null,
          phone: "11999999999",
        },
        conversationId: "conv-1",
        conversationMetadata: null,
        preferenceRows: [],
        analysis: {
          intent: "human_handoff",
          action: "handoff",
          serviceSector: "human",
          customerCapture: {
            needsName: false,
            needsPhone: false,
            needsCompany: false,
            shouldConfirmPhone: false,
          },
          draftReply: null,
          serviceUrgent: false,
        } as never,
      });

      expect(result).toMatchObject({
        handled: true,
        handoffRequested: true,
        conversationStatus: "needs_human",
      });
      expect(result.reply).toContain("Cesar Yukoyama");
      expect(alertSpy).toHaveBeenCalledTimes(1);
      expect(snapshotSpy).toHaveBeenCalledTimes(1);
      expect(caseSpy).toHaveBeenCalledTimes(1);
      expect(savePrefsSpy).toHaveBeenCalledTimes(1);
    } finally {
      alertSpy.mockRestore();
      snapshotSpy.mockRestore();
      caseSpy.mockRestore();
      savePrefsSpy.mockRestore();
    }
  });
});

describe("human handoff auto release", () => {
  it("releases needs_human conversations after ten minutes", () => {
    const now = new Date("2026-04-21T20:00:00Z");

    expect(
      shouldAutoReleaseHumanHandoff(
        {
          status: "needs_human",
          metadata: {
            handoffRequestedAt: "2026-04-21T19:49:59Z",
          },
        },
        now
      ).shouldRelease
    ).toBe(true);

    expect(
      shouldAutoReleaseHumanHandoff(
        {
          status: "needs_human",
          metadata: {
            handoffRequestedAt: "2026-04-21T19:55:30Z",
          },
        },
        now
      ).shouldRelease
    ).toBe(false);
  });

  it("does not release conversations that are not in human handoff", () => {
    expect(
      shouldAutoReleaseHumanHandoff(
        {
          status: "open",
          metadata: {
            handoffRequestedAt: "2026-04-21T19:49:59Z",
          },
        },
        new Date("2026-04-21T20:00:00Z")
      ).reason
    ).toBe("not_needs_human");
  });
});

describe("human handoff bypass", () => {
  it("allows low-risk questions to keep getting AI replies even when the conversation is on hold", () => {
    expect(shouldBypassHumanHandoffForMessage("quero ver o cardapio", null)).toBe(true);
    expect(shouldBypassHumanHandoffForMessage("oi", null)).toBe(true);
  });

  it("keeps sensitive sectors on the human handoff path", () => {
    expect(shouldBypassHumanHandoffForMessage("preciso falar com financeiro", null)).toBe(false);
    expect(shouldBypassHumanHandoffForMessage("quero falar com humano", null)).toBe(false);
  });
});

describe("active reservation flow gate", () => {
  it("lets a strong analysis handoff through during confirmation pending even when the phrase is indirect", () => {
    expect(isExplicitHumanHandoffRequest("quero falar com uma pessoa")).toBe(false);
    expect(
      shouldEvaluateActiveReservationFlowDecision({
        active: true,
        confirmationPending: true,
        message: "quero falar com uma pessoa",
        analysis: {
          shouldHandoff: true,
          intent: "human_handoff",
          action: "handoff",
          serviceSector: "human",
        } as never,
      })
    ).toBe(true);
  });

  it("keeps confirmation sim protected when there is no strong handoff signal", () => {
    expect(
      shouldEvaluateActiveReservationFlowDecision({
        active: true,
        confirmationPending: true,
        message: "sim",
        analysis: {
          shouldHandoff: false,
          intent: "reservation",
          action: "confirm",
          serviceSector: "reservation",
        } as never,
      })
    ).toBe(false);
  });
});

describe("reservation draft pausing", () => {
  it("pauses an open reservation draft when the customer changes to a clear informational topic", () => {
    expect(shouldPauseReservationDraftForMessage("quero o cardapio", null)).toBe(true);
    expect(shouldPauseReservationDraftForMessage("Ver horarios", null)).toBe(true);
    expect(shouldPauseReservationDraftForMessage("onde fica a unidade?", null)).toBe(true);
  });

  it("pauses an open reservation draft for side topics that should leave the booking flow", () => {
    expect(shouldPauseReservationDraftForMessage("perdi minha bolsa", null)).toBe(true);
    expect(shouldPauseReservationDraftForMessage("fui cobrado duas vezes", null)).toBe(true);
    expect(shouldPauseReservationDraftForMessage("tem vaga de cozinheiro?", null)).toBe(true);
  });

  it("keeps the reservation draft active for real reservation continuity signals", () => {
    expect(shouldPauseReservationDraftForMessage("sim", null)).toBe(false);
    expect(shouldPauseReservationDraftForMessage("confirmo", null)).toBe(false);
    expect(shouldPauseReservationDraftForMessage("confirmar", null)).toBe(false);
    expect(shouldPauseReservationDraftForMessage("continuar a reserva", null)).toBe(false);
    expect(shouldPauseReservationDraftForMessage("4 pessoas", null)).toBe(false);
  });
});

describe("compound public questions", () => {
  it("keeps product information when a reservation request is in the same message", () => {
    const lead = buildCompoundInformationLead({
      message: "voces fazem cerveja e quero reservar para hoje",
      primaryIntent: "reservation",
      houseKey: "jundiai",
      events: [],
    });

    expect(lead).toContain("Holy Water");
    expect(lead).toContain("https://holywaterbeer.com/fabrica");
    expect(lead).not.toContain("Para quantas pessoas");
  });

  it("keeps menu information when a reservation request is in the same message", () => {
    const lead = buildCompoundInformationLead({
      message: "quero ver o cardapio e reservar uma mesa",
      primaryIntent: "reservation",
      houseKey: "jundiai",
      events: [],
    });

    expect(lead).toContain("https://holywaterbeer.com/cardapio-hw");
  });
});

describe("house detection", () => {
  it("does not fall back to the global brand settings", () => {
    expect(
      detectHouseFromMessage("oi", null, {
        brand_name: "Holy Water Jundiai",
        restaurant_location: "Jundiai",
      })
    ).toBeNull();
  });

  it("detects explicit house mentions from the message", () => {
    expect(detectHouseFromMessage("quero falar de Sao Caetano", null, null)?.key).toBe("scs");
  });
});

describe("assistant analysis", () => {
  it("detects service sectors and urgency from explicit signals", () => {
    expect(detectServiceSectorFromMessage("quero reclamar de uma cobranca indevida")).toBe("complaint");
    expect(detectServiceSectorFromMessage("tenho uma sugestao importante")).toBe("suggestion");
    expect(detectServiceSectorFromMessage("preciso falar com financeiro")).toBe("financial");
    expect(detectServiceSectorFromMessage("quero falar com o atendente")).toBe("human");
    expect(detectServiceSectorFromMessage("gerente")).toBe("general");
    expect(isServiceSectorUrgent("isso e urgente, chama o gerente")).toBe(true);
    expect(isServiceSectorUrgent("quero ver o cardapio agora")).toBe(false);
  });

  it("does not escalate bare nouns to human handoff", async () => {
    const previousKey = process.env.OPENAI_API_KEY;
    delete process.env.OPENAI_API_KEY;

    try {
      const analysis = await analyzePublicMessage({
        channelCode: "site_chat",
        contactName: "Visitante do site",
        message: "gerente",
        intentHint: "other",
        history: [],
        events: [],
        preferences: [],
        currentHouseKey: null,
        reservationDraft: null,
        explicitHouseKey: null,
        restaurantLabel: "Holy Water",
      });

      expect(analysis.serviceSector).toBe("general");
      expect(analysis.shouldHandoff).toBe(false);
    } finally {
      process.env.OPENAI_API_KEY = previousKey;
    }
  });

  it("keeps explicit human requests and ignores party-size chatter", () => {
    expect(isExplicitHumanHandoffRequest("quero falar com o gerente")).toBe(true);
    expect(isExplicitHumanHandoffRequest("somos 4 pessoas")).toBe(false);
  });

  it("does not confuse party size mentions with human handoff", async () => {
    const previousKey = process.env.OPENAI_API_KEY;
    delete process.env.OPENAI_API_KEY;

    try {
      const analysis = await analyzePublicMessage({
        channelCode: "site_chat",
        contactName: "Visitante do site",
        message: "somos 4 pessoas",
        intentHint: "reservation",
        history: [],
        events: [],
        preferences: [],
        currentHouseKey: null,
        reservationDraft: null,
        explicitHouseKey: null,
        restaurantLabel: "Holy Water",
      });

      expect(analysis.intent).toBe("reservation");
      expect(analysis.shouldHandoff).toBe(false);
    } finally {
      process.env.OPENAI_API_KEY = previousKey;
    }
  });

  it("keeps reservation date, time and party size aligned with the runtime parser", async () => {
    const previousKey = process.env.OPENAI_API_KEY;
    delete process.env.OPENAI_API_KEY;
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-04-24T12:00:00-03:00"));

    try {
      const analysis = await analyzePublicMessage({
        channelCode: "site_chat",
        contactName: "Marcos",
        message: "2 pessoas 25/04 20:30",
        intentHint: "reservation",
        history: [],
        events: [],
        preferences: [],
        currentHouseKey: "jundiai",
        reservationDraft: {
          active: true,
          step: "date",
          houseKey: "jundiai",
          name: "Marcos",
          phone: "11980000127",
          email: null,
          date: null,
          time: null,
          partySize: null,
        },
        explicitHouseKey: "jundiai",
        restaurantLabel: "Holy Water",
      });

      expect(analysis.intent).toBe("reservation");
      expect(analysis.reservation.date).toBe("2026-04-25");
      expect(analysis.reservation.time).toBe("20:30:00");
      expect(analysis.reservation.partySize).toBe(2);
      expect(analysis.reservation.missing).not.toContain("date");
      expect(analysis.reservation.missing).not.toContain("time");
      expect(analysis.reservation.missing).not.toContain("partySize");
    } finally {
      vi.useRealTimers();
      process.env.OPENAI_API_KEY = previousKey;
    }
  });

  it("reuses a valid site-chat display name instead of asking for name again", async () => {
    const previousKey = process.env.OPENAI_API_KEY;
    delete process.env.OPENAI_API_KEY;

    try {
      const analysis = await analyzePublicMessage({
        channelCode: "site_chat",
        contactName: "Marcos",
        message: "2 pessoas 25/04 20:30",
        intentHint: "reservation",
        history: [],
        events: [],
        preferences: [],
        currentHouseKey: "jundiai",
        reservationDraft: {
          active: true,
          step: "date",
          houseKey: "jundiai",
          name: null,
          phone: null,
          email: null,
          date: null,
          time: null,
          partySize: null,
        },
        explicitHouseKey: "jundiai",
        restaurantLabel: "Holy Water",
        customerSnapshot: {
          name: "Visitante do site",
          phone: null,
          company: null,
        },
      });

      expect(analysis.intent).toBe("reservation");
      expect(analysis.reservation.name).toBe("Marcos");
      expect(analysis.customerCapture.needsName).toBe(false);
      expect(analysis.clarificationType).not.toBe("name");
      expect(analysis.reservation.missing).not.toContain("name");
    } finally {
      process.env.OPENAI_API_KEY = previousKey;
    }
  });

  it("asks for name before unit in reservation context", async () => {
    const previousKey = process.env.OPENAI_API_KEY;
    delete process.env.OPENAI_API_KEY;

    try {
      const analysis = await analyzePublicMessage({
        channelCode: "site_chat",
        contactName: "Visitante",
        message: "Sao Caetano",
        intentHint: "reservation",
        history: [],
        events: [],
        preferences: [],
        currentHouseKey: null,
        reservationDraft: null,
        explicitHouseKey: null,
        restaurantLabel: "Holy Water",
      });

      expect(analysis.intent).toBe("reservation");
      expect(analysis.house.key).toBe("scs");
      expect(analysis.shouldClarify).toBe(true);
      expect(analysis.clarificationType).toBe("name");
    } finally {
      process.env.OPENAI_API_KEY = previousKey;
    }
  });

  it("asks for company when the financial sector needs a human handoff", async () => {
    const previousKey = process.env.OPENAI_API_KEY;
    delete process.env.OPENAI_API_KEY;

    try {
      const analysis = await analyzePublicMessage({
        channelCode: "site_chat",
        contactName: "Cesar",
        message: "preciso falar com financeiro",
        intentHint: "other",
        history: [],
        events: [],
        preferences: [],
        currentHouseKey: null,
        reservationDraft: null,
        explicitHouseKey: null,
        restaurantLabel: "Holy Water",
        customerSnapshot: {
          name: "Cesar",
          phone: "11999999999",
          company: null,
        },
      });

      expect(analysis.serviceSector).toBe("financial");
      expect(analysis.customerCapture.needsCompany).toBe(true);
      expect(analysis.clarificationType).toBe("company");
      expect(analysis.shouldClarify).toBe(true);
      expect(analysis.shouldHandoff).toBe(true);
    } finally {
      process.env.OPENAI_API_KEY = previousKey;
    }
  });

  it("registers complaints and suggestions with premium replies", async () => {
    const previousKey = process.env.OPENAI_API_KEY;
    delete process.env.OPENAI_API_KEY;

    try {
      const complaint = await analyzePublicMessage({
        channelCode: "site_chat",
        contactName: "Cesar",
        message: "tenho uma reclamacao urgente",
        intentHint: "other",
        history: [],
        events: [],
        preferences: [],
        currentHouseKey: null,
        reservationDraft: null,
        explicitHouseKey: null,
        restaurantLabel: "Holy Water",
        customerSnapshot: {
          name: "Cesar",
          phone: "11999999999",
          company: null,
        },
      });

      expect(complaint.serviceSector).toBe("complaint");
      expect(complaint.serviceUrgent).toBe(true);
      expect(complaint.shouldHandoff).toBe(true);
      expect(complaint.draftReply).toContain("gerente");

      const suggestion = await analyzePublicMessage({
        channelCode: "site_chat",
        contactName: "Cesar",
        message: "tenho uma sugestao para melhorar o atendimento",
        intentHint: "other",
        history: [],
        events: [],
        preferences: [],
        currentHouseKey: null,
        reservationDraft: null,
        explicitHouseKey: null,
        restaurantLabel: "Holy Water",
        customerSnapshot: {
          name: "Cesar",
          phone: "11999999999",
          company: null,
        },
      });

      expect(suggestion.serviceSector).toBe("suggestion");
      expect(suggestion.shouldClarify).toBe(false);
      expect(suggestion.draftReply.toLowerCase()).toContain("sugest");
    } finally {
      process.env.OPENAI_API_KEY = previousKey;
    }
  });

  it("prefers the detected purchases sector when the model drifts", async () => {
    const previousKey = process.env.OPENAI_API_KEY;
    process.env.OPENAI_API_KEY = "test-openai-key";

    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        choices: [
          {
            message: {
              content: JSON.stringify({
                intent: "other",
                confidence: 0.92,
                house: { key: null, confidence: 0.1, evidence: [] },
                action: "handoff",
                shouldClarify: false,
                clarificationType: "none",
                clarificationQuestion: null,
                serviceSector: "commercial",
                serviceUrgent: false,
                customerCapture: {
                  needsName: false,
                  needsPhone: false,
                  needsCompany: true,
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
                shouldHandoff: true,
                handoffReason: "setor comercial",
                draftReply: "Preciso falar com o setor comercial.",
                notes: null,
              }),
            },
          },
        ],
      }),
    });

    vi.stubGlobal("fetch", fetchMock);

    try {
      const analysis = await analyzePublicMessage({
        channelCode: "site_chat",
        contactName: "Cesar",
        message: "pedido de compra e cotacao de fornecedor",
        intentHint: "other",
        history: [],
        events: [],
        preferences: [],
        currentHouseKey: null,
        reservationDraft: null,
        explicitHouseKey: null,
        restaurantLabel: "Holy Water",
        serviceSectorHint: "purchases",
        customerSnapshot: {
          name: "Cesar",
          phone: "11999999999",
          company: null,
        },
      });

      expect(analysis.serviceSector).toBe("purchases");
      expect(analysis.shouldHandoff).toBe(true);
    } finally {
      process.env.OPENAI_API_KEY = previousKey;
      vi.unstubAllGlobals();
    }
  });

  it("answers menu requests directly without forcing a name", async () => {
    const previousKey = process.env.OPENAI_API_KEY;
    delete process.env.OPENAI_API_KEY;

    try {
      const analysis = await analyzePublicMessage({
        channelCode: "site_chat",
        contactName: "Visitante do site",
        message: "quero ver o cardapio",
        intentHint: "other",
        history: [],
        events: [],
        preferences: [],
        currentHouseKey: null,
        reservationDraft: null,
        explicitHouseKey: null,
        restaurantLabel: "Holy Water",
      });

      expect(analysis.intent).toBe("menu");
      expect(analysis.shouldClarify).toBe(false);
      expect(analysis.responseSummary).toContain("Cardapio");
      expect(analysis.executionSummary).toMatch(/Resposta informativa|Nenhuma acao mutavel executada/i);
      expect(Array.isArray(analysis.missingFields)).toBe(true);
      expect(analysis.draftReply.toLowerCase()).toContain("cardapio");
      expect(analysis.draftReply).toContain("https://holywaterbeer.com/cardapio-hw");
    } finally {
      process.env.OPENAI_API_KEY = previousKey;
    }
  });

  it("opens greetings with a premium help reply instead of an echo", async () => {
    const previousKey = process.env.OPENAI_API_KEY;
    delete process.env.OPENAI_API_KEY;

    try {
      const analysis = await analyzePublicMessage({
        channelCode: "site_chat",
        contactName: "Visitante do site",
        message: "oi",
        intentHint: "other",
        history: [],
        events: [],
        preferences: [],
        currentHouseKey: null,
        reservationDraft: null,
        explicitHouseKey: null,
        restaurantLabel: "Holy Water",
      });

      expect(analysis.intent).toBe("faq");
      expect(analysis.shouldClarify).toBe(false);
      expect(analysis.draftReply).toContain("Holy Water");
      expect(analysis.draftReply).toMatch(/cardapio|horarios|localizacao|reservas|eventos|cervejas/i);
    } finally {
      process.env.OPENAI_API_KEY = previousKey;
    }
  });

  it("answers brewery beer questions with the factory catalog instead of generic help", async () => {
    const previousKey = process.env.OPENAI_API_KEY;
    delete process.env.OPENAI_API_KEY;

    try {
      const analysis = await analyzePublicMessage({
        channelCode: "site_chat",
        contactName: "Visitante do site",
        message: "quais cervejas a fabrica tem?",
        intentHint: "other",
        history: [],
        events: [],
        preferences: [],
        currentHouseKey: null,
        reservationDraft: null,
        explicitHouseKey: "brewery",
        restaurantLabel: "Holy Water",
      });

      expect(analysis.shouldClarify).toBe(false);
      expect(analysis.draftReply).toContain("Premium Lager");
      expect(analysis.draftReply).toContain("https://holywaterbeer.com/fabrica");
      expect(analysis.draftReply.toLowerCase()).not.toContain("consulte o site");
    } finally {
      process.env.OPENAI_API_KEY = previousKey;
    }
  });

  it("answers location and hours requests with the official units page when no house is known", async () => {
    const previousKey = process.env.OPENAI_API_KEY;
    delete process.env.OPENAI_API_KEY;

    try {
      const location = await analyzePublicMessage({
        channelCode: "site_chat",
        contactName: "Visitante do site",
        message: "onde fica",
        intentHint: "other",
        history: [],
        events: [],
        preferences: [],
        currentHouseKey: null,
        reservationDraft: null,
        explicitHouseKey: null,
        restaurantLabel: "Holy Water",
      });

      const hours = await analyzePublicMessage({
        channelCode: "site_chat",
        contactName: "Visitante do site",
        message: "qual horario de funcionamento",
        intentHint: "other",
        history: [],
        events: [],
        preferences: [],
        currentHouseKey: null,
        reservationDraft: null,
        explicitHouseKey: null,
        restaurantLabel: "Holy Water",
      });

      expect(location.intent).toBe("location");
      expect(location.shouldClarify).toBe(false);
      expect(location.draftReply).toContain("Qual unidade voce prefere");
      expect(location.draftReply).toContain("endereco exato");

      expect(hours.intent).toBe("hours");
      expect(hours.shouldClarify).toBe(false);
      expect(hours.draftReply).toContain("Qual unidade voce prefere");
      expect(hours.draftReply).toContain("horario exato");
    } finally {
      process.env.OPENAI_API_KEY = previousKey;
    }
  });

  it("keeps an explicit hours request outside the reservation flow even when a draft is active", async () => {
    const previousKey = process.env.OPENAI_API_KEY;
    delete process.env.OPENAI_API_KEY;

    try {
      const analysis = await analyzePublicMessage({
        channelCode: "whatsapp",
        contactName: "Cesar",
        message: "Ver horarios",
        intentHint: "other",
        history: [],
        events: [],
        preferences: [],
        currentHouseKey: null,
        reservationDraft: {
          active: true,
          step: "partySize",
          houseKey: "jundiai",
          name: "Cesar",
          phone: "11999999999",
          email: null,
          date: "2026-04-24",
          time: null,
          partySize: null,
        },
        explicitHouseKey: null,
        restaurantLabel: "Holy Water",
      });

      expect(analysis.intent).toBe("hours");
      expect(analysis.action).toBe("reply");
      expect(analysis.shouldClarify).toBe(false);
      expect(analysis.draftReply).toContain("Qual unidade voce prefere");
      expect(analysis.draftReply).toContain("horario exato");
      expect(analysis.draftReply).not.toContain("Para quantas pessoas");
    } finally {
      process.env.OPENAI_API_KEY = previousKey;
    }
  });

  it("keeps an explicit menu request outside the reservation flow even when a draft is active", async () => {
    const previousKey = process.env.OPENAI_API_KEY;
    delete process.env.OPENAI_API_KEY;

    try {
      const analysis = await analyzePublicMessage({
        channelCode: "site_chat",
        contactName: "Visitante do site",
        message: "quero ver o cardapio",
        intentHint: "other",
        history: [],
        events: [],
        preferences: [],
        currentHouseKey: null,
        reservationDraft: {
          active: true,
          step: "partySize",
          houseKey: "jundiai",
          name: "Cesar",
          phone: "11999999999",
          date: "2026-04-25",
          time: "20:30:00",
          partySize: 4,
        },
        explicitHouseKey: null,
        restaurantLabel: "Holy Water",
      });

      expect(analysis.intent).toBe("menu");
      expect(analysis.action).toBe("reply");
      expect(analysis.shouldClarify).toBe(false);
      expect(analysis.draftReply).toContain("https://holywaterbeer.com/cardapio-hw");
      expect(analysis.draftReply).not.toContain("Para quantas pessoas");
    } finally {
      process.env.OPENAI_API_KEY = previousKey;
    }
  });
});

describe("reservation confirmation wording", () => {
  it("keeps the user-facing wording aligned with the stored reservation status", () => {
    expect(formatReservationConfirmationLabel("confirmed")).toBe("confirmada");
    expect(formatReservationConfirmationLabel("pending")).toBe("registrada");
    expect(formatReservationConfirmationLabel("cancelled")).toBe("registrada");
  });
});

describe("messaging channel diagnostics", () => {
  it("marks channels with inbound activity as connected", () => {
    const activity = summarizeChannelActivity([
      {
        channelCode: "whatsapp",
        lastMessageAt: new Date("2026-04-21T19:26:48.000Z"),
        lastIncomingAt: new Date("2026-04-21T19:24:28.000Z"),
        lastOutgoingAt: new Date("2026-04-21T19:26:48.000Z"),
      },
    ]);

    const diagnostic = buildChannelDiagnostics({
      code: "whatsapp",
      name: "WhatsApp",
      kind: "public",
      provider: "meta",
      enabled: true,
      config: {
        phoneNumberId: "1050988041423726",
        accessToken: "token",
        businessAccountId: "waba",
        webhookUrl: "https://app.meugerenciador.pro/webhooks/messaging/whatsapp",
        verifyToken: "olacesar",
      },
    }, activity.get("whatsapp"));

    expect(diagnostic.status).toBe("ready");
    expect(diagnostic.liveStatus).toBe("connected");
    expect(diagnostic.lastInboundAt).toBe("2026-04-21T19:24:28.000Z");
  });

  it("summarizes outbound delivery failures with provider details per channel", () => {
    const delivery = summarizeChannelDelivery([
      {
        status: "failed",
        payload: {
          channelCode: "whatsapp",
          deliveryReason: "transport_http_401",
          deliveryProviderError: "Invalid OAuth access token | code=190",
        },
        createdAt: new Date("2026-04-22T20:00:00.000Z"),
      },
      {
        status: "sent",
        payload: {
          channelCode: "whatsapp",
        },
        createdAt: new Date("2026-04-22T19:59:00.000Z"),
      },
    ]);

    const diagnostic = buildChannelDiagnostics(
      {
        code: "whatsapp",
        name: "WhatsApp",
        kind: "public",
        provider: "meta",
        enabled: true,
        config: {
          phoneNumberId: "1050988041423726",
          accessToken: "token",
          businessAccountId: "waba",
          webhookUrl: "https://app.meugerenciador.pro/webhooks/messaging/whatsapp",
          verifyToken: "olacesar",
        },
      },
      null,
      delivery.get("whatsapp")
    );

    expect(diagnostic.delivery.outboundCount).toBe(2);
    expect(diagnostic.delivery.failedCount).toBe(1);
    expect(diagnostic.delivery.sentCount).toBe(1);
    expect(diagnostic.delivery.lastFailureReason).toBe("transport_http_401");
    expect(diagnostic.delivery.lastProviderError).toContain("Invalid OAuth access token");
  });

  it("keeps configured channels without inbound activity awaiting an event", () => {
    const diagnostic = buildChannelDiagnostics({
      code: "instagram",
      name: "Instagram",
      kind: "public",
      provider: "meta",
      enabled: true,
      config: {
        username: "holywater",
        accessToken: "token",
        businessAccountId: "waba",
        webhookUrl: "https://app.meugerenciador.pro/webhooks/messaging/instagram",
      },
    });

    expect(diagnostic.status).toBe("ready");
    expect(diagnostic.liveStatus).toBe("awaiting_event");
    expect(diagnostic.lastInboundAt).toBeNull();
  });

  it("treats placeholder Instagram credentials as pending config", () => {
    const diagnostic = buildChannelDiagnostics({
      code: "instagram",
      name: "Instagram",
      kind: "public",
      provider: "meta",
      enabled: true,
      config: {
        username: "holywater",
        accessToken: "test-instagram-access-token",
        businessAccountId: "test-instagram-business-account-id",
        webhookUrl: "https://app.meugerenciador.pro/webhooks/messaging/instagram",
      },
    });

    expect(diagnostic.status).toBe("needs_config");
    expect(diagnostic.missingKeys).toContain("accessToken");
    expect(diagnostic.missingKeys).toContain("businessAccountId");
  });
});

  describe("outbound retry persistence", () => {
    it("retries by updating the same outbound message instead of creating a duplicate", async () => {
      const existingMessage = {
        id: "msg-1",
      conversationId: "conv-1",
      direction: "outbound",
      role: "restaurant",
      content: "Oi, posso ajudar?",
      payload: {
        channelCode: "site_chat",
        deliveryState: "queued",
        deliveryReason: "channel_not_ready",
        deliveryRetryCount: 0,
      },
      status: "queued",
      createdAt: new Date("2026-04-22T20:00:00.000Z"),
    };
    const updatedMessage = {
      ...existingMessage,
      status: "sent",
      payload: {
        channelCode: "site_chat",
        deliveryState: "sent",
        deliveryProvider: "web",
        deliveryReason: null,
        deliveryAck: "hw_test",
        deliveryProviderError: null,
        deliveryRetriedAt: "2026-04-22T20:01:00.000Z",
        deliveryRetryCount: 1,
        retryOfMessageId: "msg-1",
      },
    };
    const conversation = {
      id: "conv-1",
      contactId: "contact-1",
      channelCode: "site_chat",
      status: "open",
      summary: null,
      metadata: {
        publicSessionId: "hw_test",
      },
    };
    const contact = {
      id: "contact-1",
      displayName: "Cesar",
      phone: null,
      profile: null,
      notes: null,
    };
    const channel = {
      id: "channel-1",
      code: "site_chat",
      name: "Site",
      kind: "public",
      provider: "web",
      enabled: true,
      config: null,
    };

    mockSelectRowsOnce([existingMessage]);
    mockSelectRowsOnce([]);
    mockSelectRowsOnce([conversation]);
    mockSelectRowsOnce([conversation]);
    mockSelectRowsOnce([contact]);
    mockSelectRowsOnce([]);
    mockSelectRowsOnce([channel]);
    mockSelectRowsOnce([contact]);
    mockSelectRowsOnce([]);
    mockSelectRowsOnce([updatedMessage]);
    mockSelectRowsOnce([conversation]);
    mockSelectRowsOnce([updatedMessage]);
    mockSelectRowsOnce([updatedMessage]);

    const whereMock = vi.fn(async () => []);
    const setMock = vi.fn(() => ({ where: whereMock }));
    dbMock.update.mockReturnValueOnce({ set: setMock });
    outboundMock.dispatchOutboundDelivery.mockResolvedValueOnce({
      deliveryState: "sent",
      deliveryProvider: "web",
      deliveryReason: null,
      transportAck: "hw_test",
      providerError: null,
    });

    const result = await retryPublicOutboundMessage({ messageId: "msg-1" });

    expect(result.id).toBe("msg-1");
    expect(dbMock.insert).not.toHaveBeenCalled();
    expect(dbMock.update).toHaveBeenCalledTimes(1);
    expect(outboundMock.dispatchOutboundDelivery).toHaveBeenCalledTimes(1);
    expect(setMock.mock.calls[0]?.[0]).toMatchObject({
      status: "sent",
    });
      expect(setMock.mock.calls[0]?.[0].payload).toMatchObject({
        deliveryState: "sent",
        retryOfMessageId: "msg-1",
        deliveryRetryCount: 1,
      });
    });
  });

  describe("synthetic outbound messages", () => {
    it("bypasses external dispatch for whatsapp test payloads", async () => {
      mockSelectDirectRowsOnce([]);
      mockSelectRowsOnce([
        {
          id: "conv-1",
          contactId: "contact-1",
          channelCode: "whatsapp",
          status: "open",
          summary: null,
          metadata: {
            publicSessionId: "hw_test",
          },
          reservationId: null,
        },
      ]);
      mockSelectRowsOnce([
        {
          id: "conv-1",
          contactId: "contact-1",
          channelCode: "whatsapp",
          status: "open",
          summary: null,
          metadata: {
            publicSessionId: "hw_test",
          },
          reservationId: null,
        },
      ]);
      mockSelectRowsOnce([
        {
          id: "contact-1",
          phone: "11999990000",
          displayName: "Cliente Teste",
          profile: null,
          notes: null,
          customerId: null,
        },
      ]);
      mockSelectRowsOnce([
        {
          id: "identity-1",
          contactId: "contact-1",
          channelCode: "whatsapp",
          externalPhone: null,
          externalId: null,
          metadata: null,
          isPrimary: true,
          updatedAt: new Date(),
        },
      ]);
      mockSelectRowsOnce([
        {
          id: "channel-1",
          code: "whatsapp",
          enabled: true,
          provider: "meta",
          config: {
            phoneNumberId: "123456789012345",
            accessToken: "access-token",
          },
        },
      ]);
      mockSelectRowsOnce([
        {
          id: "contact-1",
          phone: "11999990000",
          displayName: "Cliente Teste",
          profile: null,
          notes: null,
          customerId: null,
        },
      ]);
      mockSelectRowsOnce([
        {
          id: "identity-1",
          contactId: "contact-1",
          channelCode: "whatsapp",
          externalPhone: null,
          externalId: null,
          metadata: null,
          isPrimary: true,
          updatedAt: new Date(),
        },
      ]);
      dbMock.insert.mockReturnValueOnce({
        values: vi.fn(() => ({
          $returningId: vi.fn(async () => [{ id: "msg-1" }]),
        })),
      });
      mockSelectRowsOnce([
        {
          id: "msg-1",
          conversationId: "conv-1",
          direction: "outbound",
          role: "restaurant",
          externalMessageId: null,
          content: "Mensagem de teste",
          payload: {
            channelCode: "whatsapp",
            deliveryState: "sent",
            deliveryProvider: "synthetic",
            deliveryReason: "synthetic_test_message",
            deliveryAck: null,
            deliveryProviderError: null,
            deliveryRetryCount: 0,
            source: "whatsapp_test",
            synthetic: true,
            testMode: "send_test",
          },
          status: "sent",
        },
      ]);
      dbMock.update.mockReturnValueOnce({
        set: vi.fn(() => ({
          where: vi.fn(async () => undefined),
        })),
      });
      mockSelectRowsOnce([
        {
          id: "conv-1",
          contactId: "contact-1",
          channelCode: "whatsapp",
          status: "open",
          summary: null,
          metadata: {
            publicSessionId: "hw_test",
          },
          reservationId: null,
        },
      ]);
      mockSelectRowsOnce([
        {
          id: "conv-1",
          contactId: "contact-1",
          channelCode: "whatsapp",
          status: "open",
          summary: null,
          metadata: {
            publicSessionId: "hw_test",
          },
          reservationId: null,
        },
      ]);
      mockSelectRowsOnce([
        {
          id: "msg-1",
          conversationId: "conv-1",
          direction: "outbound",
          role: "restaurant",
          externalMessageId: null,
          content: "Mensagem de teste",
          payload: {
            channelCode: "whatsapp",
            deliveryState: "sent",
            deliveryProvider: "synthetic",
            deliveryReason: "synthetic_test_message",
            deliveryAck: null,
            deliveryProviderError: null,
            deliveryRetryCount: 0,
            source: "whatsapp_test",
            synthetic: true,
            testMode: "send_test",
          },
          status: "sent",
        },
      ]);

      const result = await recordPublicOutboundMessage({
        conversationId: "conv-1",
        content: "Mensagem de teste",
        payload: {
          source: "whatsapp_test",
          synthetic: true,
          testMode: "send_test",
        },
      });

      expect(outboundMock.dispatchOutboundDelivery).not.toHaveBeenCalled();
      expect(result.payload).toMatchObject({
        deliveryProvider: "synthetic",
        deliveryReason: "synthetic_test_message",
        source: "whatsapp_test",
        synthetic: true,
        testMode: "send_test",
      });
    });
  });

describe("instagram channel writer", () => {
  it("persists a normalized multi-instance config without dropping the selected enabled state", async () => {
    const current = {
      id: "channel-instagram",
      code: "instagram",
      name: "Instagram",
      kind: "public",
      provider: "meta",
      enabled: true,
      config: null,
    };
    const saved = {
      ...current,
      enabled: false,
      config: {
        defaultInstanceKey: "instagram_jundiai",
        instances: [
          {
            instanceKey: "instagram_scs",
            houseKey: "scs",
            username: "cervejariaholywater",
            businessAccountId: "17841449236124079",
            accessToken: "token-scs",
            appSecret: "app-secret",
            webhookUrl: "https://app.meugerenciador.pro/webhooks/messaging/instagram",
            enabled: true,
          },
          {
            instanceKey: "instagram_jundiai",
            houseKey: "jundiai",
            username: "cervejariaholywater_jundiai",
            businessAccountId: "27284142694523111",
            accessToken: "token-jundiai",
            appSecret: "app-secret",
            webhookUrl: "https://app.meugerenciador.pro/webhooks/messaging/instagram",
            enabled: false,
          },
        ],
      },
    };
    const insertedValues = vi.fn(() => ({ onDuplicateKeyUpdate: vi.fn(async () => undefined) }));

    mockSelectRowsOnce([]);
    mockSelectRowsOnce([current]);
    mockSelectRowsOnce([saved]);
    dbMock.insert.mockReturnValueOnce({ values: insertedValues });

    const result = await upsertInstagramChannelConfig({
      enabled: false,
      config: {
        defaultInstanceKey: "instagram_jundiai",
        instances: saved.config.instances,
      },
    });

    expect(result).toMatchObject({
      code: "instagram",
      enabled: false,
      config: {
        defaultInstanceKey: "instagram_jundiai",
      },
    });
    expect(insertedValues).toHaveBeenCalledTimes(1);
    expect(insertedValues.mock.calls[0]?.[0]).toMatchObject({
      code: "instagram",
      enabled: false,
      config: {
        defaultInstanceKey: "instagram_jundiai",
        instances: [
          expect.objectContaining({
            instanceKey: "instagram_scs",
            houseKey: "scs",
          }),
          expect.objectContaining({
            instanceKey: "instagram_jundiai",
            houseKey: "jundiai",
          }),
        ],
      },
    });
  });

  it("preserves existing Instagram secrets when the browser submits blank secret fields", async () => {
    const current = {
      id: "channel-instagram",
      code: "instagram",
      name: "Instagram",
      kind: "public",
      provider: "meta",
      enabled: true,
      config: {
        defaultInstanceKey: "instagram_scs",
        instances: [
          {
            instanceKey: "instagram_scs",
            houseKey: "scs",
            username: "cervejariaholywater",
            businessAccountId: "17841449236124079",
            accessToken: "token-current-scs",
            appSecret: "app-secret-current-scs",
            webhookUrl: "https://app.meugerenciador.pro/webhooks/messaging/instagram",
            enabled: true,
          },
          {
            instanceKey: "instagram_jundiai",
            houseKey: "jundiai",
            username: "cervejariaholywater_jundiai",
            businessAccountId: "27284142694523111",
            accessToken: "token-current-jundiai",
            appSecret: "app-secret-current-jundiai",
            webhookUrl: "https://app.meugerenciador.pro/webhooks/messaging/instagram",
            enabled: false,
          },
        ],
      },
    };
    const saved = {
      ...current,
      enabled: false,
      config: {
        defaultInstanceKey: "instagram_jundiai",
        instances: [
          {
            instanceKey: "instagram_scs",
            houseKey: "scs",
            username: "cervejariaholywater",
            businessAccountId: "17841449236124079",
            accessToken: "token-current-scs",
            appSecret: "app-secret-current-scs",
            webhookUrl: "https://app.meugerenciador.pro/webhooks/messaging/instagram",
            enabled: true,
          },
          {
            instanceKey: "instagram_jundiai",
            houseKey: "jundiai",
            username: "cervejariaholywater_jundiai",
            businessAccountId: "27284142694523111",
            accessToken: "token-current-jundiai",
            appSecret: "app-secret-current-jundiai",
            webhookUrl: "https://app.meugerenciador.pro/webhooks/messaging/instagram",
            enabled: false,
          },
        ],
      },
    };
    const insertedValues = vi.fn(() => ({ onDuplicateKeyUpdate: vi.fn(async () => undefined) }));

    mockSelectRowsOnce([]);
    mockSelectRowsOnce([current]);
    mockSelectRowsOnce([saved]);
    dbMock.insert.mockReturnValueOnce({ values: insertedValues });

    const result = await upsertInstagramChannelConfig({
      enabled: false,
      config: {
        defaultInstanceKey: "instagram_jundiai",
        instances: [
          {
            instanceKey: "instagram_scs",
            houseKey: "scs",
            username: "cervejariaholywater",
            businessAccountId: "17841449236124079",
            accessToken: "__configured__",
            appSecret: "__configured__",
            webhookUrl: "https://app.meugerenciador.pro/webhooks/messaging/instagram",
            enabled: true,
          },
          {
            instanceKey: "instagram_jundiai",
            houseKey: "jundiai",
            username: "cervejariaholywater_jundiai",
            businessAccountId: "27284142694523111",
            accessToken: "__configured__",
            appSecret: "__configured__",
            webhookUrl: "https://app.meugerenciador.pro/webhooks/messaging/instagram",
            enabled: false,
          },
        ],
      },
    });

    expect(result).toMatchObject({
      code: "instagram",
      enabled: false,
      config: {
        defaultInstanceKey: "instagram_jundiai",
        instances: [
          expect.objectContaining({
            instanceKey: "instagram_scs",
            accessToken: "token-current-scs",
            appSecret: "app-secret-current-scs",
          }),
          expect.objectContaining({
            instanceKey: "instagram_jundiai",
            accessToken: "token-current-jundiai",
            appSecret: "app-secret-current-jundiai",
          }),
        ],
      },
    });

    expect(insertedValues).toHaveBeenCalledTimes(1);
    expect(insertedValues.mock.calls[0]?.[0]).toMatchObject({
      code: "instagram",
      enabled: false,
      config: {
        defaultInstanceKey: "instagram_jundiai",
        instances: [
          expect.objectContaining({
            instanceKey: "instagram_scs",
            accessToken: "token-current-scs",
            appSecret: "app-secret-current-scs",
          }),
          expect.objectContaining({
            instanceKey: "instagram_jundiai",
            accessToken: "token-current-jundiai",
            appSecret: "app-secret-current-jundiai",
          }),
        ],
      },
    });
  });

  it("returns a public channel list without raw config payloads", async () => {
    const rows = [
      {
        id: "channel-instagram",
        code: "instagram",
        name: "Instagram",
        kind: "public",
        provider: "meta",
        enabled: true,
        config: {
          defaultInstanceKey: "instagram_scs",
          instances: [
            {
              instanceKey: "instagram_scs",
              accessToken: "token-live",
              appSecret: "app-secret-live",
            },
          ],
        },
      },
    ];
    dbMock.select.mockReturnValueOnce({
      from: vi.fn(() => ({
        orderBy: vi.fn(async () => rows),
      })),
    });

    const channels = await listMessagingChannels();

    expect(channels).toEqual([
      {
        code: "instagram",
        name: "Instagram",
        kind: "public",
        provider: "meta",
        enabled: true,
      },
    ]);
    expect(JSON.stringify(channels)).not.toContain("token-live");
    expect(JSON.stringify(channels)).not.toContain("app-secret-live");
    expect(JSON.stringify(channels)).not.toContain("config");
  });
});

