import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as schema from "../db/schema";
import { buildDeterministicPublicAssistantAnalysis } from "./assistantBrain";
import * as careerConversation from "./careerConversation";
import * as conciergeAgent from "./conciergeAgent";
import * as contactsModule from "../modules/messaging/contacts";
import * as conversationRouter from "./conversationRouter";
import * as conversationsModule from "../modules/messaging/conversations";
import * as publicConversationOrchestrator from "./publicConversationOrchestrator";
import * as messagesModule from "../modules/messaging/messages";
import * as reservationConversation from "./reservationConversation";
import * as responseComposer from "./responseComposer";
import * as serviceSectorConversation from "./serviceSectorConversation";
import * as settingsModule from "./settings";

const { dbMock, outboundMock, instrumentationMock } = vi.hoisted(() => {
  const dbMock = {
    select: vi.fn(),
    insert: vi.fn(),
    update: vi.fn(),
    $count: vi.fn(),
  };

  const outboundMock = {
    dispatchOutboundDelivery: vi.fn(),
  };

  const instrumentationMock = {
    safeRunContactCenterObservation: vi.fn(),
  };

  return { dbMock, outboundMock, instrumentationMock };
});

vi.mock("../db", () => ({
  db: dbMock,
  schema,
}));

vi.mock("./outbound", () => outboundMock);

vi.mock("../modules/contactCenter/instrumentation", () => instrumentationMock);

vi.mock("./settings", () => ({
  getSettingsMap: vi.fn(async () => ({})),
}));

import { ingestPublicMessage } from "./service";

function createSelectResult(getRows: (table: unknown) => unknown[]) {
  let rows: unknown[] = [];
  const result: Record<string, unknown> & {
    then: (resolve: (value: unknown[]) => unknown, reject?: (reason: unknown) => unknown) => unknown;
  } = {
    where: vi.fn(() => result),
    orderBy: vi.fn(() => result),
    leftJoin: vi.fn(() => result),
    limit: vi.fn(() => result),
    then: (resolve, reject) => Promise.resolve(rows).then(resolve, reject),
  };

  return {
    from: vi.fn((table: unknown) => {
      rows = getRows(table);
      return result;
    }),
  };
}

const outboundConversation = {
  id: "conv-1",
  contactId: "contact-1",
  channelCode: "whatsapp",
  status: "open",
  summary: null,
  metadata: null,
  reservationId: null,
};

const outboundContact = {
  id: "contact-1",
  phone: "11999990000",
  displayName: "Cliente teste",
  profile: null,
  notes: null,
  customerId: null,
};

const outboundIdentity = {
  id: "identity-1",
  contactId: "contact-1",
  channelCode: "whatsapp",
  externalPhone: "11999990000",
  externalId: "whatsapp:11999990000",
  metadata: null,
  isPrimary: true,
  updatedAt: new Date("2026-05-05T10:00:00.000Z"),
};

describe("concierge delivery orchestration", () => {
  beforeEach(() => {
    dbMock.select.mockReset();
    dbMock.select.mockImplementation(() =>
      createSelectResult(table => {
        if (table === schema.settings) return [];
        if (table === schema.coupons) return [];
        if (table === schema.restaurantEvents) return [];
        if (table === schema.messagingConversations) return [outboundConversation];
        if (table === schema.messagingChannels) {
          return [
            {
              id: "channel-1",
              code: "whatsapp",
              enabled: true,
              provider: "meta",
              config: {
                phoneNumberId: "123456789012345",
                accessToken: "access-token",
                businessAccountId: "business-1",
                webhookUrl: "https://example.com/webhook",
                verifyToken: "verify-token",
              },
            },
          ];
        }
        if (table === schema.messagingContacts) return [outboundContact];
        if (table === schema.messagingChannelIdentities) return [outboundIdentity];
        return [];
      })
    );
    dbMock.insert.mockReset();
    dbMock.update.mockReset();
    dbMock.$count.mockReset();
    outboundMock.dispatchOutboundDelivery.mockReset();
    instrumentationMock.safeRunContactCenterObservation.mockReset();
    vi.mocked(settingsModule.getSettingsMap).mockClear();
    vi.mocked(settingsModule.getSettingsMap).mockResolvedValue({});
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
  });

  it("emits one progress ack and one final reply for a single inbound concierge turn", async () => {
    vi.stubEnv("CONCIERGE_PIPELINE_ENABLED", "true");
    vi.stubEnv("CONCIERGE_PROGRESS_ACK_ENABLED", "true");

    dbMock.update.mockImplementation(() => ({
      set: vi.fn(() => ({
        where: vi.fn(async () => []),
      })),
    }));
    outboundMock.dispatchOutboundDelivery.mockResolvedValue({
      deliveryState: "sent",
      deliveryProvider: "synthetic",
      deliveryReason: null,
      transportAck: "ack-1",
      providerError: null,
    });

    const contact = {
      id: "contact-1",
      customerId: null,
      displayName: "Cliente teste",
      phone: "11999990000",
      email: null,
      notes: null,
      profile: null,
      lastSeenAt: new Date("2026-05-05T10:00:00.000Z"),
      sourceChannel: "whatsapp",
      contactType: "customer",
    };
    const customer = null;
    const conversation = {
      ...outboundConversation,
      createdAt: new Date("2026-05-05T10:00:00.000Z"),
      updatedAt: new Date("2026-05-05T10:00:00.000Z"),
      lastMessageAt: null,
      lastIncomingAt: null,
      lastOutgoingAt: null,
    };
    const inboundMessage = {
      id: "msg-in-1",
      conversationId: "conv-1",
      externalMessageId: "msg-in-1",
      direction: "inbound",
      role: "customer",
      content: "Oi",
      payload: null,
      status: "received",
      createdAt: new Date("2026-05-05T10:00:00.000Z"),
      updatedAt: new Date("2026-05-05T10:00:00.000Z"),
    };

    const conciergePlannerSpy = vi.spyOn(conciergeAgent, "runConciergePlanner").mockImplementation(async (input, options) => {
      const ack = {
        turnId: options.turnId,
        channelCode: input.channelCode,
        kind: "planning" as const,
        text: "Recebi sua solicitacao, estou checando agora.",
        emittedAt: "2026-05-05T10:00:00.000Z",
      };

      await options.onProgressAck?.(ack);

      return {
        turnId: options.turnId,
        analysis: buildDeterministicPublicAssistantAnalysis(input),
        plannerSource: "deterministic" as const,
        timedOut: true,
        staleDiscarded: true,
        progressAckEmitted: true,
        progressAck: ack,
        elapsedMs: 2501,
      };
    });
    const conversationPlanSpy = vi.spyOn(publicConversationOrchestrator, "buildPublicConversationPlan").mockReturnValue({
      replyResolution: {
        seedReply: "Perfeito, estou checando isso para voce.",
        routeTag: "analysis",
        conversationSummary: null,
      },
      policy: {
        shouldUseGreeting: false,
      },
    } as never);
    const routeDecisionSpy = vi.spyOn(conversationRouter, "decideConversationRoute").mockReturnValue({
      route: "general_help",
      handler: "publicReplyRouting",
      action: "reply",
      confidence: 1,
      reason: "test-route-reply",
      priority: "normal",
      activeFlowPolicy: "not_applicable",
      requiredSlots: [],
      knowledgeGuard: {
        status: "trusted",
        reason: null,
      },
      trace: {
        matchedSignals: [],
        blockedRoutes: [],
        notes: [],
      },
    } as never);
    const composerSpy = vi.spyOn(responseComposer, "composePublicReply").mockImplementation(async input => input.seedReply);
    const ensureSpy = vi.spyOn(contactsModule, "ensureCustomerAndContact").mockResolvedValue(contact as never);
    const loadContextSpy = vi.spyOn(contactsModule, "loadContactContext").mockResolvedValue({
      contact,
      customer,
      identities: [],
      preferences: [],
      conversations: [],
    } as never);
    const findConversationSpy = vi.spyOn(conversationsModule, "findOrCreateConversation").mockResolvedValue(conversation as never);
    const mergeMetadataSpy = vi.spyOn(conversationsModule, "mergeConversationMetadata").mockResolvedValue(undefined as never);
    const snapshotSpy = vi.spyOn(conversationsModule, "emitConversationSnapshot").mockResolvedValue(undefined as never);
    const resolveSessionSpy = vi.spyOn(conversationsModule, "resolveConversationPublicSessionId").mockResolvedValue(null as never);
    const appendMessageSpy = vi.spyOn(messagesModule, "appendMessage").mockResolvedValue(inboundMessage as never);
    const inboundLookupSpy = vi.spyOn(messagesModule, "loadMessageByExternalId").mockResolvedValue(null as never);
    const persistOutboundSpy = vi.spyOn(messagesModule, "recordPublicOutboundMessage").mockImplementation(async input => ({
      id: input.payload?.progressAck ? "msg-ack-1" : "msg-out-1",
      conversationId: input.conversationId,
      direction: "outbound",
      role: "restaurant",
      content: input.content,
      payload: input.payload ?? null,
      externalMessageId: input.externalMessageId ?? null,
      status: "sent",
      createdAt: new Date("2026-05-05T10:00:00.000Z"),
      updatedAt: new Date("2026-05-05T10:00:00.000Z"),
    } as never));
    const reservationSpy = vi.spyOn(reservationConversation, "maybeHandleReservationConversation").mockResolvedValue(null as never);
    const serviceSectorSpy = vi.spyOn(serviceSectorConversation, "maybeHandleServiceSectorConversation").mockResolvedValue(null as never);
    const careerSpy = vi.spyOn(careerConversation, "maybeHandleCareerConversation").mockResolvedValue(null as never);

    try {
      const result = await ingestPublicMessage({
        channelCode: "whatsapp",
        externalId: "wa-1",
        messageId: "msg-in-1",
        displayName: "Cliente teste",
        message: "Oi",
        intent: "other",
      });

      expect(conciergePlannerSpy).toHaveBeenCalledTimes(1);
      expect(conversationPlanSpy).toHaveBeenCalledTimes(1);
      expect(routeDecisionSpy).toHaveBeenCalledTimes(1);
      expect(composerSpy).toHaveBeenCalledTimes(1);
      expect(settingsModule.getSettingsMap).toHaveBeenCalledTimes(3);
      expect(ensureSpy).toHaveBeenCalledTimes(1);
      expect(loadContextSpy).toHaveBeenCalledTimes(1);
      expect(findConversationSpy).toHaveBeenCalledTimes(1);
      expect(mergeMetadataSpy).toHaveBeenCalledTimes(2);
      expect(snapshotSpy).toHaveBeenCalledTimes(1);
      expect(resolveSessionSpy).toHaveBeenCalledTimes(2);
      expect(appendMessageSpy).toHaveBeenCalledTimes(1);
      expect(inboundLookupSpy).toHaveBeenCalledTimes(2);
      expect(persistOutboundSpy).toHaveBeenCalledTimes(2);
      expect(reservationSpy).toHaveBeenCalledTimes(1);
      expect(serviceSectorSpy).toHaveBeenCalledTimes(1);
      expect(careerSpy).toHaveBeenCalledTimes(1);

      expect(outboundMock.dispatchOutboundDelivery).toHaveBeenCalledTimes(2);
      const payloads = outboundMock.dispatchOutboundDelivery.mock.calls.map(([input]) => input.payload as Record<string, unknown> | null);
      expect(payloads.filter(payload => payload?.progressAck === true)).toHaveLength(1);
      expect(payloads.filter(payload => payload?.autoReply === true && payload?.progressAck !== true)).toHaveLength(1);
      expect(result.reply).toBeDefined();
      expect(result.outgoing).not.toBeNull();
      expect(result.reply).toBe(result.outgoing?.content);
    } finally {
      conciergePlannerSpy.mockRestore();
      conversationPlanSpy.mockRestore();
      routeDecisionSpy.mockRestore();
      composerSpy.mockRestore();
      ensureSpy.mockRestore();
      loadContextSpy.mockRestore();
      findConversationSpy.mockRestore();
      mergeMetadataSpy.mockRestore();
      snapshotSpy.mockRestore();
      resolveSessionSpy.mockRestore();
      appendMessageSpy.mockRestore();
      inboundLookupSpy.mockRestore();
      persistOutboundSpy.mockRestore();
      reservationSpy.mockRestore();
      serviceSectorSpy.mockRestore();
      careerSpy.mockRestore();
    }
  });
});
