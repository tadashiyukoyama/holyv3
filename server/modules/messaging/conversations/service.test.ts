import { beforeEach, describe, expect, it, vi } from "vitest";

const {
  createConversationMock,
  emitRealtimeEventMock,
  findConversationByContactAndChannelMock,
  findConversationByIdMock,
  listMessagingConversationsRepositoryMock,
  loadConversationBundleMock,
  loadConversationMessagesRepositoryMock,
  loadConversationRotationReservationMock,
  mergeConversationMetadataRepositoryMock,
  updateConversationRepositoryMock,
  clearPreferencesMock,
} = vi.hoisted(() => {
  return {
    createConversationMock: vi.fn(),
    emitRealtimeEventMock: vi.fn(),
    findConversationByContactAndChannelMock: vi.fn(),
    findConversationByIdMock: vi.fn(),
    listMessagingConversationsRepositoryMock: vi.fn(),
    loadConversationBundleMock: vi.fn(),
    loadConversationMessagesRepositoryMock: vi.fn(),
    loadConversationRotationReservationMock: vi.fn(),
    mergeConversationMetadataRepositoryMock: vi.fn(),
    updateConversationRepositoryMock: vi.fn(),
    clearPreferencesMock: vi.fn(),
  };
});

vi.mock("../../../messaging/conversationHelpers", () => ({
  clearPreferences: clearPreferencesMock,
}));

vi.mock("../../../messaging/conversationLifecycle", () => ({
  shouldRotateConversationSession: ({ reservation }: { reservation?: { status?: string | null; reservationDate?: string | Date | null; reservationTime?: string | null } | null }) =>
    Boolean(reservation?.reservationDate),
}));

vi.mock("../../../messaging/conversationState", () => ({
  buildClosedConversationMetadata: (metadata: Record<string, unknown> | null, closedAt: string, reason: string) => ({
    ...(metadata ?? {}),
    conversationClosedAt: closedAt,
    conversationClosedReason: reason,
  }),
}));

vi.mock("../../../realtime", () => ({
  REALTIME_EVENTS: { conversationUpdated: "conversationUpdated" },
  createRealtimeEnvelope: (source: string) => ({ source }),
  emitRealtimeEvent: emitRealtimeEventMock,
}));

vi.mock("./repository", () => ({
  createConversation: createConversationMock,
  findConversationByContactAndChannel: findConversationByContactAndChannelMock,
  findConversationById: findConversationByIdMock,
  listMessagingConversations: listMessagingConversationsRepositoryMock,
  loadConversationBundle: loadConversationBundleMock,
  loadConversationMessages: loadConversationMessagesRepositoryMock,
  loadConversationRotationReservation: loadConversationRotationReservationMock,
  mergeConversationMetadata: mergeConversationMetadataRepositoryMock,
  updateConversation: updateConversationRepositoryMock,
}));

const { findOrCreateConversation, listMessagingConversations, updateConversationStatus, mergeConversationMetadata, loadConversationMessages, getConversationBundle } = await import("./service");

beforeEach(() => {
  vi.clearAllMocks();
});

describe("conversation service", () => {
  it("rotates a stale conversation into a new open session", async () => {
    findConversationByContactAndChannelMock.mockResolvedValueOnce({
      id: "conversation-1",
      contactId: "contact-1",
      channelCode: "whatsapp",
      status: "open",
      serviceSector: null,
      priority: "normal",
      summary: "old",
      assignedUserId: null,
      reservationId: "reservation-1",
      lastMessageAt: null,
      lastIncomingAt: null,
      lastOutgoingAt: null,
      metadata: null,
      createdAt: new Date("2026-04-01T12:00:00.000Z"),
      updatedAt: new Date("2026-04-01T12:00:00.000Z"),
    });
    loadConversationRotationReservationMock.mockResolvedValueOnce({
      status: "confirmed",
      reservationDate: "2026-04-01",
      reservationTime: "08:00",
    });
    updateConversationRepositoryMock.mockResolvedValueOnce(undefined);
    createConversationMock.mockResolvedValueOnce({
      id: "conversation-2",
      contactId: "contact-1",
      channelCode: "whatsapp",
      status: "open",
      serviceSector: null,
      priority: "normal",
      summary: "",
      assignedUserId: null,
      reservationId: null,
      lastMessageAt: null,
      lastIncomingAt: null,
      lastOutgoingAt: null,
      metadata: null,
      createdAt: new Date("2026-04-30T12:00:00.000Z"),
      updatedAt: new Date("2026-04-30T12:00:00.000Z"),
    });

    const result = await findOrCreateConversation("contact-1", "whatsapp");

    expect(updateConversationRepositoryMock).toHaveBeenCalledTimes(1);
    expect(createConversationMock).toHaveBeenCalledTimes(1);
    expect(result?.id).toBe("conversation-2");
  });

  it("keeps the public conversation status update path intact", async () => {
    findConversationByIdMock.mockResolvedValue({
      id: "conversation-1",
      contactId: "contact-1",
      channelCode: "instagram",
      status: "open",
      serviceSector: "general",
      priority: "normal",
      summary: "hello",
      assignedUserId: null,
      reservationId: null,
      lastMessageAt: null,
      lastIncomingAt: null,
      lastOutgoingAt: null,
      metadata: null,
      createdAt: new Date("2026-04-01T12:00:00.000Z"),
      updatedAt: new Date("2026-04-01T12:00:00.000Z"),
    });
    updateConversationRepositoryMock.mockResolvedValueOnce(undefined);

    const result = await updateConversationStatus({
      conversationId: "conversation-1",
      status: "needs_human",
      summary: "handoff",
      clearReservationDraft: true,
      source: "central",
    });

    expect(clearPreferencesMock).not.toHaveBeenCalled();
    expect(updateConversationRepositoryMock).toHaveBeenCalledTimes(1);
    expect(emitRealtimeEventMock).toHaveBeenCalled();
    expect(result).toEqual({ conversationId: "conversation-1", status: "needs_human" });
  });

  it("keeps the conversation read helpers as thin facades", async () => {
    listMessagingConversationsRepositoryMock.mockResolvedValueOnce([{ id: "conversation-1" }]);
    loadConversationMessagesRepositoryMock.mockResolvedValueOnce([{ id: "message-1" }]);
    mergeConversationMetadataRepositoryMock.mockResolvedValueOnce({ foo: "bar" });
    loadConversationBundleMock.mockResolvedValueOnce({ conversation: { id: "conversation-1" }, contact: null, identities: [], preferences: [], messages: [], alerts: [] });

    await expect(listMessagingConversations(50, { q: "mesa" })).resolves.toEqual([{ id: "conversation-1" }]);
    await expect(loadConversationMessages("conversation-1", 8)).resolves.toEqual([{ id: "message-1" }]);
    await expect(mergeConversationMetadata("conversation-1", { foo: "bar" })).resolves.toEqual({ foo: "bar" });
    await expect(getConversationBundle("conversation-1")).resolves.toEqual({ conversation: { id: "conversation-1" }, contact: null, identities: [], preferences: [], messages: [], alerts: [] });
  });
});
