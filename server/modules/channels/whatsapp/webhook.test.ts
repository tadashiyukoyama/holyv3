import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import {
  isWhatsAppWebhookPayload,
  parseWhatsAppWebhookMessages,
  resolveWhatsAppWebhookConfig,
  verifyWhatsAppWebhookChallenge,
  verifyWhatsAppWebhookSignature,
} from "./webhook";

describe("whatsapp module webhook", () => {
  it("resolves challenge, signature and payload parsing through the WhatsApp boundary", () => {
    const settings = {
      whatsapp_verify_token: "verify-token",
      whatsapp_app_secret: "synthetic-whatsapp-meta-secret-1234567890",
      whatsapp_webhook_url: "https://example.test/webhooks/messaging/whatsapp",
    };

    const config = resolveWhatsAppWebhookConfig(settings);
    expect(config.verifyToken).toBe("verify-token");
    expect(config.appSecret).toBe("synthetic-whatsapp-meta-secret-1234567890");
    expect(config.webhookUrl).toBe("https://example.test/webhooks/messaging/whatsapp");

    const challenge = verifyWhatsAppWebhookChallenge(
      {
        "hub.mode": "subscribe",
        "hub.challenge": "challenge-1",
        "hub.verify_token": "verify-token",
      },
      config.verifyToken
    );
    expect(challenge).toEqual({ ok: true, error: null, challenge: "challenge-1" });

    const payload = {
      object: "whatsapp_business_account",
      entry: [
        {
          id: "waba-1",
          changes: [
            {
              field: "messages",
              value: {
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
                      body: "Oi",
                    },
                  },
                ],
              },
            },
          ],
        },
      ],
    };

    const rawBody = JSON.stringify(payload);
    const signature = `sha256=${createHmac("sha256", config.appSecret).update(rawBody, "utf8").digest("hex")}`;

    expect(verifyWhatsAppWebhookSignature(rawBody, signature, config.appSecret)).toEqual({
      ok: true,
      skipped: false,
      error: null,
    });
    expect(isWhatsAppWebhookPayload(payload)).toBe(true);
    expect(parseWhatsAppWebhookMessages(payload)).toHaveLength(1);
    expect(parseWhatsAppWebhookMessages(payload)[0]).toMatchObject({
      externalId: "5511999999999",
      messageId: "wamid-1",
      displayName: "Maria",
      message: "Oi",
    });
  });
});
