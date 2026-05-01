import { beforeEach, describe, expect, it, vi } from "vitest";

const { ingestPublicMessageMock, listMessagingChannelsMock } = vi.hoisted(() => {
  return {
    ingestPublicMessageMock: vi.fn(),
    listMessagingChannelsMock: vi.fn(),
  };
});

vi.mock("../../../messaging/service", () => ({
  ingestPublicMessage: ingestPublicMessageMock,
  listMessagingChannels: listMessagingChannelsMock,
}));

import { loadWhatsAppDiagnostics } from "./diagnostics";
import { parseWhatsAppSendTestBody, sendWhatsAppTestMessage } from "./service";

beforeEach(() => {
  ingestPublicMessageMock.mockReset();
  listMessagingChannelsMock.mockReset();
});

describe("whatsapp module service", () => {
  it("loads diagnostics without exposing secrets", async () => {
    listMessagingChannelsMock.mockResolvedValueOnce([{ code: "whatsapp", provider: "meta", enabled: true }]);

    const result = await loadWhatsAppDiagnostics();

    expect(result).toEqual({
      enabled: true,
      mode: "meta",
      message: "WhatsApp integrado ao motor unificado de mensagens.",
    });
    expect(listMessagingChannelsMock).toHaveBeenCalledTimes(1);
  });

  it("parses and sends the WhatsApp test message through messaging-core", async () => {
    const parsed = parseWhatsAppSendTestBody({
      displayName: "Teste",
      phone: "11999990000",
      message: "Mensagem de teste",
    });
    expect(parsed.success).toBe(true);

    ingestPublicMessageMock.mockResolvedValueOnce({
      reply: "ok",
      conversation: { id: "conv-1" },
      contact: { id: "contact-1" },
    });

    if (!parsed.success) throw new Error("expected parse success");
    const result = await sendWhatsAppTestMessage(parsed.data);

    expect(result).toEqual({
      ok: true,
      synthetic: true,
      reply: "ok",
      conversationId: "conv-1",
      contactId: "contact-1",
    });
    expect(ingestPublicMessageMock).toHaveBeenCalledTimes(1);
    expect(ingestPublicMessageMock).toHaveBeenCalledWith(
      expect.objectContaining({
        channelCode: "whatsapp",
        displayName: "Teste",
        phone: "11999990000",
        message: "Mensagem de teste",
        metadata: expect.objectContaining({
          source: "whatsapp_test",
          synthetic: true,
          testMode: "send_test",
        }),
      })
    );
  });
});
