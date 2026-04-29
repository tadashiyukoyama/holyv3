import { beforeEach, describe, expect, it, vi } from "vitest";
import { dispatchOutboundDelivery, fetchTextWithTimeout } from "./outbound";

describe("dispatchOutboundDelivery", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("does not call fetch for site chat and returns sent", async () => {
    const fetchSpy = vi.fn();
    vi.stubGlobal("fetch", fetchSpy as unknown as typeof fetch);

    const result = await dispatchOutboundDelivery({
      channelCode: "site_chat",
      provider: "web",
      config: null,
      publicSessionId: "hw_test",
      conversationId: "conv-1",
      contactId: "contact-1",
      recipientPhone: null,
      content: "olá",
    });

    expect(result.deliveryState).toBe("sent");
    expect(result.transportAck).toBe("hw_test");
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("sends WhatsApp messages directly through the Cloud API when phoneNumberId exists", async () => {
    const fetchSpy = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      text: async () => JSON.stringify({ messages: [{ id: "wamid-direct-1" }], contacts: [{ wa_id: "5511999999999" }] }),
    });

    vi.stubGlobal("fetch", fetchSpy as unknown as typeof fetch);

    const result = await dispatchOutboundDelivery({
      channelCode: "whatsapp",
      provider: "meta",
      config: {
        phoneNumberId: "123456789012345",
        accessToken: "access-token",
        businessAccountId: "waba-1",
        webhookUrl: "https://app.example.com/webhooks/messaging/whatsapp",
        verifyToken: "verify-token",
        appSecret: "app-secret",
      },
      publicSessionId: "hw_test",
      conversationId: "conv-1",
      contactId: "contact-1",
      recipientPhone: "+5511999999999",
      content: "oi",
    });

    expect(fetchSpy).toHaveBeenCalledTimes(1);
    const [url, init] = fetchSpy.mock.calls[0] as [string, RequestInit];
    expect(url).toContain("/123456789012345/messages");
    expect(init.headers).toMatchObject({
      authorization: "Bearer access-token",
    });
    expect(JSON.parse(String(init.body))).toMatchObject({
      messaging_product: "whatsapp",
      recipient_type: "individual",
      to: "5511999999999",
      type: "text",
      text: {
        preview_url: false,
        body: "oi",
      },
    });
    expect(result.deliveryState).toBe("sent");
    expect(result.transportAck).toBe("wamid-direct-1");
  });

  it("sends WhatsApp interactive reply buttons when quick replies are provided", async () => {
    const fetchSpy = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      text: async () => JSON.stringify({ messages: [{ id: "wamid-interactive-1" }] }),
    });

    vi.stubGlobal("fetch", fetchSpy as unknown as typeof fetch);

    const result = await dispatchOutboundDelivery({
      channelCode: "whatsapp",
      provider: "meta",
      config: {
        phoneNumberId: "123456789012345",
        accessToken: "access-token",
      },
      publicSessionId: "hw_test",
      conversationId: "conv-1",
      contactId: "contact-1",
      recipientPhone: "+5511999999999",
      content: "Como prefere seguir?",
      payload: {
        quickReplies: [
          { id: "show_menu", title: "Ver cardapio" },
          { id: "reservation_start", title: "Quero reservar" },
          { id: "close_conversation", title: "Encerrar" },
        ],
      },
    });

    expect(fetchSpy).toHaveBeenCalledTimes(1);
    const [url, init] = fetchSpy.mock.calls[0] as [string, RequestInit];
    expect(url).toContain("/123456789012345/messages");
    expect(JSON.parse(String(init.body))).toMatchObject({
      messaging_product: "whatsapp",
      recipient_type: "individual",
      to: "5511999999999",
      type: "interactive",
      interactive: {
        type: "button",
        body: {
          text: "Como prefere seguir?",
        },
      },
    });
    expect(result.deliveryState).toBe("sent");
    expect(result.transportAck).toBe("wamid-interactive-1");
  });

  it("stores the Meta provider error when the WhatsApp token is invalid", async () => {
    const fetchSpy = vi.fn().mockResolvedValue({
      ok: false,
      status: 401,
      text: async () =>
        JSON.stringify({
          error: {
            message: "Invalid OAuth access token",
            type: "OAuthException",
            code: 190,
            fbtrace_id: "A-test",
          },
        }),
    });

    vi.stubGlobal("fetch", fetchSpy as unknown as typeof fetch);

    const result = await dispatchOutboundDelivery({
      channelCode: "whatsapp",
      provider: "meta",
      config: {
        phoneNumberId: "123456789012345",
        accessToken: "bad-token",
      },
      publicSessionId: "hw_test",
      conversationId: "conv-1",
      contactId: "contact-1",
      recipientPhone: "+5511999999999",
      content: "oi",
    });

    expect(fetchSpy).toHaveBeenCalledTimes(1);
    expect(result.deliveryState).toBe("failed");
    expect(result.deliveryReason).toBe("transport_http_401");
    expect(result.providerError).toContain("Invalid OAuth access token");
    expect(result.providerError).toContain("code=190");
  });

  it("aborts outbound fetches when the timeout elapses", async () => {
    const fetchSpy = vi.fn((_url, init) => {
      const signal = init && typeof init === "object" ? (init as RequestInit).signal : undefined;
      const request = new Promise((_resolve, reject) => {
        if (!signal) {
          reject(new Error("missing_signal"));
          return;
        }
        if (signal.aborted) {
          reject(Object.assign(new Error("request timed out"), { name: "AbortError" }));
          return;
        }
        signal.addEventListener(
          "abort",
          () => {
            reject(Object.assign(new Error("request timed out"), { name: "AbortError" }));
          },
          { once: true }
        );
      });
      request.catch(() => undefined);
      return request;
    });

    vi.stubGlobal("fetch", fetchSpy as unknown as typeof fetch);
    vi.useFakeTimers();

    try {
      const promise = fetchTextWithTimeout("https://example.test/webhook", { method: "POST" }, 1);
      const rejection = expect(promise).rejects.toMatchObject({ name: "AbortError" });
      await vi.advanceTimersByTimeAsync(1);
      await rejection;
      expect(fetchSpy).toHaveBeenCalledTimes(1);
    } finally {
      vi.useRealTimers();
    }
  });

  it("retries transient webhook failures and normalizes delivered ack", async () => {
    const fetchSpy = vi
      .fn()
      .mockResolvedValueOnce({
        ok: false,
        status: 503,
        text: async () => "temporarily unavailable",
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        text: async () => JSON.stringify({ deliveryState: "delivered", ackId: "ack-1" }),
      });

    vi.stubGlobal("fetch", fetchSpy as unknown as typeof fetch);

    const result = await dispatchOutboundDelivery({
      channelCode: "whatsapp",
      provider: "meta",
      config: {
        webhookUrl: "https://example.test/webhook",
        webhookSecret: "secret",
      },
      publicSessionId: "hw_test",
      conversationId: "conv-1",
      contactId: "contact-1",
      recipientPhone: null,
      content: "oi",
    });

    expect(fetchSpy).toHaveBeenCalledTimes(2);
    expect(result.deliveryState).toBe("delivered");
    expect(result.transportAck).toBe("ack-1");
    expect(fetchSpy.mock.calls[0]?.[1]).toMatchObject({
      headers: expect.objectContaining({
        "x-holywater-ingest-secret": "secret",
      }),
    });
  });

  it("returns failed when the webhook is unreachable after retries", async () => {
    const fetchSpy = vi.fn().mockRejectedValue(new Error("network down"));
    vi.stubGlobal("fetch", fetchSpy as unknown as typeof fetch);

    const result = await dispatchOutboundDelivery({
      channelCode: "whatsapp",
      provider: "meta",
      config: {
        webhookUrl: "https://example.test/webhook",
        webhookSecret: "secret",
      },
      publicSessionId: "hw_test",
      conversationId: "conv-1",
      contactId: "contact-1",
      recipientPhone: null,
      content: "oi",
    });

    expect(fetchSpy).toHaveBeenCalledTimes(2);
    expect(result.deliveryState).toBe("failed");
    expect(result.deliveryReason).toBe("transport_unreachable");
    expect(result.providerError).toContain("network down");
  });

  it("does not retry permanent provider failures inside one dispatch", async () => {
    const fetchSpy = vi.fn().mockResolvedValue({
      ok: false,
      status: 400,
      text: async () => JSON.stringify({ error: { message: "Bad recipient", code: 100 } }),
    });

    vi.stubGlobal("fetch", fetchSpy as unknown as typeof fetch);

    const result = await dispatchOutboundDelivery({
      channelCode: "instagram",
      provider: "meta",
      config: {
        accessToken: "ig-access-token",
        businessAccountId: "ig-ba-1",
      },
      publicSessionId: "ig_test",
      conversationId: "conv-1",
      contactId: "contact-1",
      recipientPhone: null,
      recipientExternalId: "17841400000000000",
      content: "oi no instagram",
    });

    expect(fetchSpy).toHaveBeenCalledTimes(1);
    expect(result.deliveryState).toBe("failed");
    expect(result.deliveryReason).toBe("transport_http_400");
    expect(result.providerError).toContain("Bad recipient");
  });

  it("sends Instagram direct messages through the Meta Send API when accessToken and recipient id exist", async () => {
    const fetchSpy = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      text: async () => JSON.stringify({ recipient_id: "ig-user-1", message_id: "ig-mid-1" }),
    });

    vi.stubGlobal("fetch", fetchSpy as unknown as typeof fetch);

    const result = await dispatchOutboundDelivery({
      channelCode: "instagram",
      provider: "meta",
      config: {
        accessToken: "ig-access-token",
        businessAccountId: "ig-ba-1",
      },
      publicSessionId: "ig_test",
      conversationId: "conv-1",
      contactId: "contact-1",
      recipientPhone: null,
      recipientExternalId: "17841400000000000",
      content: "oi no instagram",
    });

    expect(fetchSpy).toHaveBeenCalledTimes(1);
    const [url, init] = fetchSpy.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("https://graph.instagram.com/v25.0/ig-ba-1/messages");
    expect(init.headers).toMatchObject({
      authorization: "Bearer ig-access-token",
    });
    expect(JSON.parse(String(init.body))).toMatchObject({
      recipient: {
        id: "17841400000000000",
      },
      messaging_type: "RESPONSE",
      message: {
        text: "oi no instagram",
      },
    });
    expect(result.deliveryState).toBe("sent");
    expect(result.transportAck).toBe("ig-mid-1");
  });

  it("falls back to the Instagram me id when the configured account id is not valid", async () => {
    const fetchSpy = vi
      .fn()
      .mockResolvedValueOnce({
        ok: false,
        status: 400,
        text: async () =>
          JSON.stringify({
            error: {
              message: "Unsupported post request. Object with ID 'bad-ig-id' does not exist",
              type: "IGApiException",
              code: 100,
              error_subcode: 33,
            },
          }),
      })
      .mockResolvedValueOnce({
        ok: false,
        status: 400,
        text: async () =>
          JSON.stringify({
            error: {
              message: "Unsupported get request. Object with ID 'bad-ig-id' does not exist",
              type: "IGApiException",
              code: 100,
              error_subcode: 33,
            },
          }),
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        text: async () => JSON.stringify({ id: "35267042676274802", username: "cervejariaholywater" }),
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        text: async () => JSON.stringify({ recipient_id: "ig-user-1", message_id: "ig-mid-2" }),
      });

    vi.stubGlobal("fetch", fetchSpy as unknown as typeof fetch);

    const result = await dispatchOutboundDelivery({
      channelCode: "instagram",
      provider: "meta",
      config: {
        accessToken: "ig-access-token",
        businessAccountId: "bad-ig-id",
      },
      publicSessionId: "ig_test",
      conversationId: "conv-1",
      contactId: "contact-1",
      recipientPhone: null,
      recipientExternalId: "17841400000000000",
      content: "oi no instagram",
    });

    expect(fetchSpy).toHaveBeenCalledTimes(4);
    const [firstUrl] = fetchSpy.mock.calls[0] as [string, RequestInit];
    const [probeUrl] = fetchSpy.mock.calls[1] as [string, RequestInit];
    const [meUrl] = fetchSpy.mock.calls[2] as [string, RequestInit];
    const [secondUrl] = fetchSpy.mock.calls[3] as [string, RequestInit];
    expect(firstUrl).toBe("https://graph.instagram.com/v25.0/bad-ig-id/messages");
    expect(probeUrl).toBe("https://graph.instagram.com/v25.0/bad-ig-id?fields=id,username");
    expect(meUrl).toBe("https://graph.instagram.com/v25.0/me?fields=id,username");
    expect(secondUrl).toBe("https://graph.instagram.com/v25.0/35267042676274802/messages");
    expect(result.deliveryState).toBe("sent");
    expect(result.transportAck).toBe("ig-mid-2");
  });
});
