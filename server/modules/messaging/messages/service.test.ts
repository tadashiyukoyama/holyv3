import { beforeEach, describe, expect, it, vi } from "vitest";

const {
  emitRealtimeEventMock,
  findConversationByIdMock,
  findMessageByExternalIdMock,
  findMessageByIdMock,
  insertMessageMock,
  listConversationMessagesMock,
  touchConversationAfterMessageMock,
  updateMessageMock,
} = vi.hoisted(() => ({
  emitRealtimeEventMock: vi.fn(),
  findConversationByIdMock: vi.fn(),
  findMessageByExternalIdMock: vi.fn(),
  findMessageByIdMock: vi.fn(),
  insertMessageMock: vi.fn(),
  listConversationMessagesMock: vi.fn(),
  touchConversationAfterMessageMock: vi.fn(),
  updateMessageMock: vi.fn(),
}));

vi.mock("../../../realtime", () => ({
  REALTIME_EVENTS: {
    messageCreated: "messageCreated",
    conversationUpdated: "conversationUpdated",
    deliveryChanged: "deliveryChanged",
  },
  createRealtimeEnvelope: (source: string) => ({ source }),
  emitRealtimeEvent: emitRealtimeEventMock,
}));

vi.mock("../conversations/repository", () => ({
  findConversationById: findConversationByIdMock,
}));

vi.mock("./repository", () => ({
  findMessageByExternalId: findMessageByExternalIdMock,
  findMessageById: findMessageByIdMock,
  insertMessage: insertMessageMock,
  listConversationMessages: listConversationMessagesMock,
  touchConversationAfterMessage: touchConversationAfterMessageMock,
  updateMessage: updateMessageMock,
}));

const {
  appendMessage,
  getOutboundMessageRetryState,
  loadConversationMessages,
  loadMessageByExternalId,
  loadMessageById,
  recordPublicOutboundMessage,
  retryPublicOutboundMessage,
} = await import("./service");

beforeEach(() => {
  vi.clearAllMocks();
});

describe("messages service", () => {
  it("keeps the lookup helpers on the messages boundary", async () => {
    listConversationMessagesMock.mockResolvedValueOnce([{ id: "msg-1" }]);
    findMessageByExternalIdMock.mockResolvedValueOnce({ id: "msg-ext-1" });
    findMessageByIdMock.mockResolvedValueOnce({ id: "msg-2" });

    await expect(loadConversationMessages("conv-1", 20)).resolves.toEqual([{ id: "msg-1" }]);
    await expect(loadMessageByExternalId("wamid-1")).resolves.toEqual({ id: "msg-ext-1" });
    await expect(loadMessageById("msg-2")).resolves.toEqual({ id: "msg-2" });
  });

  it("appends a message and emits realtime updates for the conversation", async () => {
    const conversation = {
      id: "conv-1",
      contactId: "contact-1",
      channelCode: "whatsapp",
      status: "open",
      summary: "summary",
      reservationId: null,
      metadata: {
        publicSessionId: "hw_session",
      },
    };
    const message = {
      id: "msg-1",
      conversationId: "conv-1",
      direction: "inbound",
      role: "customer",
      externalMessageId: "wamid-1",
      content: "oi",
      payload: {
        channelCode: "whatsapp",
      },
      status: "received",
      createdAt: new Date("2026-04-30T12:00:00.000Z"),
    };

    insertMessageMock.mockResolvedValueOnce(message);
    touchConversationAfterMessageMock.mockResolvedValueOnce(undefined);
    findConversationByIdMock.mockResolvedValueOnce(conversation);

    const result = await appendMessage({
      conversationId: "conv-1",
      direction: "inbound",
      role: "customer",
      content: "oi",
      payload: { channelCode: "whatsapp" },
      externalMessageId: " wamid-1 ",
      realtimeSource: "site",
      publicSessionId: "hw_session",
    });

    expect(result).toEqual(message);
    expect(insertMessageMock).toHaveBeenCalledWith({
      conversationId: "conv-1",
      direction: "inbound",
      role: "customer",
      content: "oi",
      payload: { channelCode: "whatsapp" },
      externalMessageId: "wamid-1",
      status: undefined,
      realtimeSource: "site",
      publicSessionId: "hw_session",
    });
    expect(touchConversationAfterMessageMock).toHaveBeenCalledWith("conv-1", "inbound");
    expect(emitRealtimeEventMock).toHaveBeenCalledWith(
      "messageCreated",
      expect.objectContaining({
        source: "site",
        conversationId: "conv-1",
        contactId: "contact-1",
        channelCode: "whatsapp",
        messageId: "msg-1",
        direction: "inbound",
        role: "customer",
        content: "oi",
        status: "received",
        externalMessageId: "wamid-1",
        publicSessionId: "hw_session",
      })
    );
    expect(emitRealtimeEventMock).toHaveBeenCalledWith(
      "conversationUpdated",
      expect.objectContaining({
        source: "site",
        conversationId: "conv-1",
        contactId: "contact-1",
        channelCode: "whatsapp",
        status: "open",
        summary: "summary",
        reservationId: null,
        publicSessionId: "hw_session",
      })
    );
  });

  it("persists outbound delivery metadata through the module boundary", async () => {
    const conversation = {
      id: "conv-1",
      contactId: "contact-1",
      channelCode: "whatsapp",
      status: "open",
      summary: "summary",
      reservationId: null,
      metadata: {
        publicSessionId: "hw_session",
      },
    };
    const message = {
      id: "msg-2",
      conversationId: "conv-1",
      direction: "outbound",
      role: "restaurant",
      externalMessageId: "wamid-2",
      content: "oi",
      payload: {
        channelCode: "whatsapp",
        deliveryState: "sent",
        deliveryProvider: "meta",
        deliveryReason: "ok",
        deliveryAck: "ack-1",
        deliveryProviderError: null,
        deliveryRetryCount: 0,
      },
      status: "sent",
      createdAt: new Date("2026-04-30T12:01:00.000Z"),
    };

    findMessageByExternalIdMock.mockResolvedValueOnce(null);
    insertMessageMock.mockImplementationOnce(async input => ({
      ...message,
      ...input,
      payload: input.payload ?? null,
    }));
    touchConversationAfterMessageMock.mockResolvedValueOnce(undefined);
    findConversationByIdMock.mockResolvedValueOnce(conversation);

    const result = await recordPublicOutboundMessage({
      conversationId: "conv-1",
      content: "oi",
      payload: { source: "whatsapp_test" },
      externalMessageId: " wamid-2 ",
      delivery: {
        conversation,
        channel: { provider: "meta" },
        channelConfig: { phoneNumberId: "123" },
        publicSessionId: "hw_session",
        recipientPhone: "11999999999",
        recipientExternalId: "external-1",
      },
      transport: {
        deliveryState: "sent",
        deliveryProvider: "meta",
        deliveryReason: "ok",
        transportAck: "ack-1",
        providerError: null,
      },
    });

    expect(result.id).toBe("msg-2");
    expect(insertMessageMock).toHaveBeenCalledWith(
      expect.objectContaining({
        conversationId: "conv-1",
        direction: "outbound",
        role: "restaurant",
        content: "oi",
        externalMessageId: "wamid-2",
        status: "sent",
        payload: expect.objectContaining({
          source: "whatsapp_test",
          channelCode: "whatsapp",
          publicSessionId: "hw_session",
          deliveryState: "sent",
          deliveryProvider: "meta",
          deliveryReason: "ok",
          deliveryAck: "ack-1",
          deliveryProviderError: null,
          deliveryRetryCount: 0,
        }),
      })
    );
    expect(emitRealtimeEventMock).toHaveBeenCalledWith(
      "deliveryChanged",
      expect.objectContaining({
        source: "central",
        conversationId: "conv-1",
        contactId: "contact-1",
        channelCode: "whatsapp",
        messageId: "msg-2",
        deliveryState: "sent",
        deliveryProvider: "meta",
        deliveryReason: "ok",
        publicSessionId: "hw_session",
      })
    );
  });

  it("retries the same outbound message row with delivery metadata preserved", async () => {
    const conversation = {
      id: "conv-1",
      contactId: "contact-1",
      channelCode: "whatsapp",
      status: "open",
      summary: "summary",
      reservationId: null,
      metadata: {
        publicSessionId: "hw_session",
      },
    };
    const existing = {
      id: "msg-3",
      conversationId: "conv-1",
      direction: "outbound",
      role: "restaurant",
      externalMessageId: "wamid-3",
      content: "oi",
      payload: {
        channelCode: "whatsapp",
        deliveryState: "failed",
        deliveryProvider: "meta",
        deliveryReason: "transport_http_500",
        deliveryAck: null,
        deliveryProviderError: "timeout",
        deliveryRetryCount: 1,
        deliveryRetryNextAvailableAt: "2026-04-29T11:00:00.000Z",
      },
      status: "failed",
      createdAt: new Date("2026-04-30T12:00:00.000Z"),
    } as any;
    const updated = {
      ...existing,
      status: "sent",
      payload: {
        channelCode: "whatsapp",
        deliveryState: "sent",
        deliveryProvider: "meta",
        deliveryReason: null,
        deliveryAck: "ack-2",
        deliveryProviderError: null,
        deliveryRetriedAt: "2026-04-30T12:10:00.000Z",
        deliveryRetryCount: 2,
        retryOfMessageId: "msg-3",
      },
    };

    findMessageByIdMock.mockResolvedValueOnce(updated);
    updateMessageMock.mockResolvedValueOnce(undefined);

    const result = await retryPublicOutboundMessage({
      existing,
      delivery: {
        conversation,
        channel: { provider: "meta" },
        channelConfig: { phoneNumberId: "123" },
        publicSessionId: "hw_session",
        recipientPhone: "11999999999",
        recipientExternalId: "external-1",
      },
      transport: {
        deliveryState: "sent",
        deliveryProvider: "meta",
        deliveryReason: null,
        transportAck: "ack-2",
        providerError: null,
      },
    });

    expect(updateMessageMock).toHaveBeenCalledWith(
      "msg-3",
      expect.objectContaining({
        status: "sent",
        payload: expect.objectContaining({
          channelCode: "whatsapp",
          deliveryState: "sent",
          deliveryProvider: "meta",
          deliveryReason: null,
          deliveryAck: "ack-2",
          deliveryProviderError: null,
          deliveryRetryCount: 2,
          retryOfMessageId: "msg-3",
        }),
      })
    );
    expect(result).toEqual(updated);
    expect(emitRealtimeEventMock).toHaveBeenCalledWith(
      "deliveryChanged",
      expect.objectContaining({
        source: "central",
        conversationId: "conv-1",
        contactId: "contact-1",
        channelCode: "whatsapp",
        messageId: "msg-3",
        deliveryState: "sent",
        deliveryProvider: "meta",
        deliveryReason: null,
        publicSessionId: "hw_session",
      })
    );
  });

  it("derives retry state from message payload metadata", () => {
    const retryState = getOutboundMessageRetryState({
      id: "msg-4",
      conversationId: "conv-1",
      direction: "outbound",
      role: "restaurant",
      externalMessageId: null,
      content: "oi",
      payload: {
        deliveryRetryCount: 3,
        deliveryRetryNextAvailableAt: "2026-04-30T12:15:00.000Z",
      },
      status: "queued",
      createdAt: new Date(),
    } as any);

    expect(retryState.retryCount).toBe(3);
    expect(retryState.maxAttempts).toBe(5);
    expect(retryState.nextAvailableAt?.toISOString()).toBe("2026-04-30T12:15:00.000Z");
  });
});
