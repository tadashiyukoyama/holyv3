import { createHmac } from "node:crypto";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  enrichInstagramWebhookMessages,
  parseMetaWebhookMessages,
  resolveMetaWebhookConfig,
  summarizeMetaWebhookPayload,
  verifyMetaWebhookChallenge,
  verifyMetaWebhookSignature,
} from "./meta";

afterEach(() => {
  vi.restoreAllMocks();
});

describe("meta webhook helpers", () => {
  it("accepts a valid webhook challenge", () => {
    const result = verifyMetaWebhookChallenge(
      {
        "hub.mode": "subscribe",
        "hub.verify_token": "holywater-token",
        "hub.challenge": "123456",
      },
      "holywater-token"
    );

    expect(result.ok).toBe(true);
    expect(result.challenge).toBe("123456");
  });

  it("verifies a valid signature when app secret exists", () => {
    const body = JSON.stringify({ hello: "world" });
    const secret = "meta-secret";
    const signature = `sha256=${createHmac("sha256", secret).update(body, "utf8").digest("hex")}`;

    expect(verifyMetaWebhookSignature(body, signature, secret).ok).toBe(true);
  });

  it("parses whatsapp inbound messages into normalized public messages", () => {
    const messages = parseMetaWebhookMessages("whatsapp", {
      object: "whatsapp_business_account",
      entry: [
        {
          id: "waba-1",
          changes: [
            {
              field: "messages",
              value: {
                messaging_product: "whatsapp",
                metadata: {
                  display_phone_number: "5511970000000",
                  phone_number_id: "phone-number-id-1",
                },
                contacts: [
                  {
                    wa_id: "5511999999999",
                    profile: { name: "Maria" },
                  },
                ],
                messages: [
                  {
                    from: "5511999999999",
                    id: "wamid-1",
                    timestamp: "1710000000",
                    type: "text",
                    text: {
                      body: "Quero reservar para 4 pessoas",
                    },
                  },
                ],
              },
            },
          ],
        },
      ],
    });

    expect(messages).toHaveLength(1);
    expect(messages[0].externalId).toBe("5511999999999");
    expect(messages[0].messageId).toBe("wamid-1");
    expect(messages[0].displayName).toBe("Maria");
    expect(messages[0].message).toBe("Quero reservar para 4 pessoas");
    expect(messages[0].attachments).toEqual([]);
    expect(messages[0].metadata?.provider).toBe("whatsapp");
  });

  it("normalizes whatsapp attachments from Meta payloads", () => {
    const messages = parseMetaWebhookMessages("whatsapp", {
      object: "whatsapp_business_account",
      entry: [
        {
          id: "waba-1",
          changes: [
            {
              field: "messages",
              value: {
                metadata: {
                  phone_number_id: "phone-number-id-1",
                },
                contacts: [{ wa_id: "5511999999999", profile: { name: "Maria" } }],
                messages: [
                  {
                    from: "5511999999999",
                    id: "wamid-media-1",
                    type: "image",
                    image: {
                      id: "media-1",
                      mime_type: "image/jpeg",
                      caption: "Foto do prato",
                    },
                  },
                ],
              },
            },
          ],
        },
      ],
    });

    expect(messages[0].message).toBe("Foto do prato");
    expect(messages[0].attachments[0]).toMatchObject({
      kind: "image",
      providerId: "media-1",
      mimeType: "image/jpeg",
      caption: "Foto do prato",
    });
  });

  it("parses whatsapp quick reply button payloads from Meta", () => {
    const messages = parseMetaWebhookMessages("whatsapp", {
      object: "whatsapp_business_account",
      entry: [
        {
          id: "waba-1",
          changes: [
            {
              field: "messages",
              value: {
                metadata: {
                  phone_number_id: "phone-number-id-1",
                },
                contacts: [{ wa_id: "5511999999999", profile: { name: "Maria" } }],
                messages: [
                  {
                    from: "5511999999999",
                    id: "wamid-button-1",
                    type: "button",
                    button: {
                      payload: "show_menu",
                      text: "Ver cardapio",
                    },
                  },
                ],
              },
            },
          ],
        },
      ],
    });

    expect(messages).toHaveLength(1);
    expect(messages[0].message).toBe("Ver cardapio");
    expect(messages[0].metadata).toMatchObject({
      buttonReplyId: "show_menu",
      buttonReplyTitle: "Ver cardapio",
    });
  });

  it("parses whatsapp interactive replies from Meta", () => {
    const messages = parseMetaWebhookMessages("whatsapp", {
      object: "whatsapp_business_account",
      entry: [
        {
          id: "waba-1",
          changes: [
            {
              field: "messages",
              value: {
                metadata: {
                  phone_number_id: "phone-number-id-1",
                },
                contacts: [{ wa_id: "5511999999999", profile: { name: "Maria" } }],
                messages: [
                  {
                    from: "5511999999999",
                    id: "wamid-interactive-1",
                    type: "interactive",
                    interactive: {
                      type: "button_reply",
                      button_reply: {
                        id: "show_hours",
                        title: "Ver horarios",
                      },
                    },
                  },
                ],
              },
            },
          ],
        },
      ],
    });

    expect(messages).toHaveLength(1);
    expect(messages[0].message).toBe("Ver horarios");
    expect(messages[0].metadata).toMatchObject({
      buttonReplyId: "show_hours",
      buttonReplyTitle: "Ver horarios",
    });
  });

  it("parses instagram inbound messages into normalized public messages", () => {
    const messages = parseMetaWebhookMessages("instagram", {
      object: "instagram",
      entry: [
        {
          id: "ig-entry-1",
          messaging: [
            {
              sender: { id: "ig-sender-1", name: "Cliente Instagram" },
              recipient: { id: "ig-recipient-1" },
              timestamp: "1710000001",
              message: {
                mid: "mid.1",
                text: "Oi, queria saber do horario",
              },
            },
          ],
        },
      ],
    });

    expect(messages).toHaveLength(1);
    expect(messages[0].externalId).toBe("ig-sender-1");
    expect(messages[0].messageId).toBe("mid.1");
    expect(messages[0].displayName).toBe("Cliente Instagram");
    expect(messages[0].message).toBe("Oi, queria saber do horario");
    expect(messages[0].metadata?.provider).toBe("instagram");
  });

  it("enriches instagram inbound messages with sender profile data", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          id: "857897094007757",
          username: "bellarte.pinturas",
          name: "Cesar Tadashi Yukoyama",
        }),
      })
    );

    const [message] = parseMetaWebhookMessages("instagram", {
      object: "instagram",
      entry: [
        {
          id: "ig-entry-1",
          messaging: [
            {
              sender: { id: "857897094007757" },
              recipient: { id: "ig-recipient-1" },
              message: {
                mid: "mid.2",
                text: "bom dia",
              },
            },
          ],
        },
      ],
    });

    const [enriched] = await enrichInstagramWebhookMessages([message], "ig-token");
    expect(enriched.displayName).toBe("Cesar Tadashi Yukoyama");
    expect(enriched.metadata).toMatchObject({
      senderName: "Cesar Tadashi Yukoyama",
      senderUsername: "bellarte.pinturas",
      contactName: "Cesar Tadashi Yukoyama",
    });
  });

  it("summarizes unmapped instagram webhook payloads for diagnostics", () => {
    const summary = summarizeMetaWebhookPayload({
      object: "instagram",
      entry: [
        {
          id: "17841449236124079",
          messaging: [
            {
              sender: { id: "user-1" },
              recipient: { id: "ig-1" },
              reaction: { emoji: "love" },
            },
          ],
          changes: [
            {
              field: "messages",
              value: {
                statuses: [{ id: "status-1" }],
              },
            },
          ],
        },
      ],
    });

    expect(summary).toMatchObject({
      object: "instagram",
      entryCount: 1,
      entries: [
        {
          id: "17841449236124079",
          messagingCount: 1,
          changeCount: 1,
          messagingKinds: [
            {
              hasMessage: false,
              hasReaction: true,
              senderId: "user-1",
              recipientId: "ig-1",
            },
          ],
          changeKinds: [
            {
              field: "messages",
              hasMessages: false,
              hasStatuses: true,
            },
          ],
        },
      ],
    });
  });

  it("prefers the dedicated verify token over legacy webhook secrets", () => {
    const config = resolveMetaWebhookConfig(
      {
        webhook_ingest_secret: "shared-secret",
        whatsapp_webhook_secret: "legacy-secret",
        whatsapp_verify_token: "dedicated-secret",
        whatsapp_webhook_url: "https://example.com/webhooks/messaging/whatsapp",
      },
      "whatsapp"
    );

    expect(config.verifyToken).toBe("dedicated-secret");
    expect(config.webhookUrl).toBe("https://example.com/webhooks/messaging/whatsapp");
  });

  it("disables signature verification when the app secret looks like a placeholder", () => {
    const config = resolveMetaWebhookConfig(
      {
        whatsapp_app_secret: "short-secret",
        whatsapp_webhook_url: "https://example.com/webhooks/messaging/whatsapp",
      },
      "whatsapp"
    );

    expect(config.appSecret).toBe("");
  });

  it("falls back to the legacy webhook secret and shared ingest secret", () => {
    const config = resolveMetaWebhookConfig(
      {
        webhook_ingest_secret: "shared-secret",
        whatsapp_webhook_secret: "",
        whatsapp_webhook_url: "https://example.com/webhooks/messaging/whatsapp",
      },
      "whatsapp"
    );

    expect(config.verifyToken).toBe("shared-secret");
    expect(config.webhookUrl).toBe("https://example.com/webhooks/messaging/whatsapp");
  });
});
