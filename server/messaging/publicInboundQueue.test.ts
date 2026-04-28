import { beforeEach, describe, expect, it, vi } from "vitest";

const { enqueueMock, drainMock, ingestMock } = vi.hoisted(() => ({
  enqueueMock: vi.fn(),
  drainMock: vi.fn(),
  ingestMock: vi.fn(),
}));

vi.mock("./actionOutbox", () => ({
  enqueueMessagingActionOutbox: enqueueMock,
  drainMessagingActionOutbox: drainMock,
}));

vi.mock("./service", () => ({
  ingestPublicMessage: ingestMock,
}));

import {
  PUBLIC_INBOUND_MESSAGE_ACTION,
  buildPublicInboundDedupeKey,
  enqueuePublicInboundMessage,
  flushPublicInboundMessageQueue,
  parsePublicInboundQueuePayload,
} from "./publicInboundQueue";

describe("publicInboundQueue", () => {
  beforeEach(() => {
    enqueueMock.mockReset();
    drainMock.mockReset();
    ingestMock.mockReset();
  });

  it("builds a stable dedupe key per channel message", () => {
    expect(buildPublicInboundDedupeKey({ channelCode: "whatsapp", messageId: "wamid.1" })).toBe(
      "public_inbound_message:whatsapp:wamid.1"
    );
  });

  it("enqueues normalized inbound messages into the action outbox", async () => {
    enqueueMock.mockResolvedValueOnce({ id: "outbox-1" });

    await enqueuePublicInboundMessage({
      channelCode: "whatsapp",
      externalId: " 5511999999999 ",
      messageId: " wamid.1 ",
      displayName: " Maria ",
      phone: "5511999999999",
      message: " Oi ",
      intent: null,
      metadata: { source: "meta" },
    });

    expect(enqueueMock).toHaveBeenCalledWith(
      expect.objectContaining({
        actionType: PUBLIC_INBOUND_MESSAGE_ACTION,
        dedupeKey: "public_inbound_message:whatsapp:wamid.1",
        payload: expect.objectContaining({
          channelCode: "whatsapp",
          externalId: "5511999999999",
          messageId: "wamid.1",
          displayName: "Maria",
          message: "Oi",
        }),
      })
    );
  });

  it("parses queued payloads back to the public message contract", () => {
    expect(
      parsePublicInboundQueuePayload({
        channelCode: "instagram",
        externalId: "ig-user",
        messageId: "mid.1",
        displayName: "Cliente",
        message: "ola",
      })
    ).toMatchObject({
      channelCode: "instagram",
      externalId: "ig-user",
      messageId: "mid.1",
      displayName: "Cliente",
      message: "ola",
    });
  });

  it("rejects invalid queued payloads before ingestion", () => {
    expect(() => parsePublicInboundQueuePayload({ channelCode: "telegram", message: "oi" })).toThrow(
      "public_inbound_channel_invalid"
    );
  });

  it("drains queued inbound messages through ingestPublicMessage", async () => {
    drainMock.mockImplementationOnce(async ({ handleItem }) => {
      await handleItem({
        id: "outbox-1",
        actionType: PUBLIC_INBOUND_MESSAGE_ACTION,
        status: "queued",
        dedupeKey: "dedupe",
        payload: {
          channelCode: "site_chat",
          externalId: "session-1",
          messageId: "msg-1",
          displayName: "Visitante",
          message: "quero o cardapio",
        },
        attemptCount: 0,
        lastError: null,
        availableAt: new Date(),
        processedAt: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      });
      return 1;
    });

    await expect(flushPublicInboundMessageQueue(1)).resolves.toBe(1);
    expect(ingestMock).toHaveBeenCalledWith(
      expect.objectContaining({
        channelCode: "site_chat",
        externalId: "session-1",
        messageId: "msg-1",
        message: "quero o cardapio",
      })
    );
  });

  it("keeps queue order delegated to the action outbox drain order", async () => {
    const messages = ["primeira", "segunda"];
    drainMock.mockImplementationOnce(async ({ handleItem }) => {
      for (const [index, message] of messages.entries()) {
        await handleItem({
          id: `outbox-${index + 1}`,
          actionType: PUBLIC_INBOUND_MESSAGE_ACTION,
          status: "queued",
          dedupeKey: `dedupe-${index + 1}`,
          payload: {
            channelCode: "whatsapp",
            externalId: "5511999999999",
            messageId: `wamid.${index + 1}`,
            displayName: "Cliente",
            message,
          },
          attemptCount: 0,
          lastError: null,
          availableAt: new Date(),
          processedAt: null,
          createdAt: new Date(),
          updatedAt: new Date(),
        });
      }
      return 2;
    });

    await expect(flushPublicInboundMessageQueue(2)).resolves.toBe(2);
    expect(ingestMock.mock.calls.map(call => call[0].message)).toEqual(["primeira", "segunda"]);
  });
});
