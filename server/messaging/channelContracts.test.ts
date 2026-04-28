import { describe, expect, it } from "vitest";
import { getChannelCapabilities, normalizeInboundMessage, normalizeOutboundQuickReplies } from "./channelContracts";

describe("channelContracts", () => {
  it("normalizes inbound messages into the shared public contract", () => {
    const normalized = normalizeInboundMessage({
      channelCode: "whatsapp",
      externalId: " 5511999999999 ",
      messageId: " wamid.1 ",
      displayName: " Maria  Silva ",
      phone: " 5511999999999 ",
      message: "  Quero   ver o cardapio  ",
      intent: "faq",
      metadata: { source: "meta" },
    });

    expect(normalized).toMatchObject({
      channelCode: "whatsapp",
      externalId: "5511999999999",
      messageId: "wamid.1",
      displayName: "Maria Silva",
      phone: "5511999999999",
      message: "Quero ver o cardapio",
      intent: "faq",
    });
  });

  it("enforces required inbound ids and content", () => {
    expect(() =>
      normalizeInboundMessage({
        channelCode: "site_chat",
        externalId: "",
        displayName: "Visitante",
        message: "oi",
      })
    ).toThrow("normalized_inbound_external_id_required");
  });

  it("describes channel capabilities", () => {
    expect(getChannelCapabilities("whatsapp").supportsQuickReplies).toBe(true);
    expect(getChannelCapabilities("site_chat").supportsButtons).toBe(true);
    expect(getChannelCapabilities("instagram").preferredResponseLength).toBe("short");
  });

  it("normalizes Instagram direct messages with the same inbound contract", () => {
    const normalized = normalizeInboundMessage({
      channelCode: "instagram",
      externalId: " ig-user-1 ",
      messageId: " mid.1 ",
      displayName: " Instagram Cliente ",
      message: "  Oi, queria saber o horario ",
      metadata: { provider: "instagram" },
    });

    expect(normalized.channelCode).toBe("instagram");
    expect(normalized.externalId).toBe("ig-user-1");
    expect(normalized.messageId).toBe("mid.1");
    expect(normalized.phone).toBeNull();
    expect(normalized.message).toBe("Oi, queria saber o horario");
  });

  it("normalizes attachment contracts without coupling to a provider", () => {
    const normalized = normalizeInboundMessage({
      channelCode: "whatsapp",
      externalId: "5511999999999",
      displayName: "Maria",
      message: "[image]",
      attachments: [
        {
          kind: "image",
          providerId: "media-1",
          fileName: "foto.jpg",
          mimeType: "image/jpeg",
          caption: "Foto do prato",
          metadata: { width: 1200 },
        },
      ],
    });

    expect(normalized.attachments).toEqual([
      {
        kind: "image",
        providerId: "media-1",
        fileName: "foto.jpg",
        mimeType: "image/jpeg",
        caption: "Foto do prato",
        metadata: { width: 1200 },
      },
    ]);
  });

  it("limits WhatsApp quick replies according to provider rules", () => {
    expect(
      normalizeOutboundQuickReplies("whatsapp", [
        { id: "show_menu", title: "Ver cardapio completo" },
        { id: "reservation_start", title: "Quero reservar" },
        { id: "show_location", title: "Onde fica" },
        { id: "extra", title: "Extra" },
      ])
    ).toEqual([
      { id: "show_menu", title: "Ver cardapio complet" },
      { id: "reservation_start", title: "Quero reservar" },
      { id: "show_location", title: "Onde fica" },
    ]);
  });

  it("removes quick replies from channels that do not support them", () => {
    expect(normalizeOutboundQuickReplies("instagram", [{ id: "a", title: "A" }])).toBeNull();
  });

  it("keeps site chat quick replies for the embedded widget", () => {
    expect(
      normalizeOutboundQuickReplies("site_chat", [
        { id: "show_menu", title: "Ver cardapio" },
        { id: "show_hours", title: "Ver horarios" },
        { id: "close_conversation", title: "Encerrar conversa" },
      ])
    ).toEqual([
      { id: "show_menu", title: "Ver cardapio" },
      { id: "show_hours", title: "Ver horarios" },
      { id: "close_conversation", title: "Encerrar conversa" },
    ]);
  });
});
