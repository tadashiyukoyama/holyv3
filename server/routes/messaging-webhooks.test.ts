import express from "express";
import { createHmac } from "node:crypto";
import type { AddressInfo } from "node:net";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as schema from "../db/schema";

const { dbMock, enqueuePublicInboundMessageMock, flushPublicInboundMessageQueueSoonMock, ingestPublicMessageMock, ingestTelegramEventMock } = vi.hoisted(() => {
  const dbMock = {
    select: vi.fn(),
  };

  return {
    dbMock,
    enqueuePublicInboundMessageMock: vi.fn(),
    flushPublicInboundMessageQueueSoonMock: vi.fn(),
    ingestPublicMessageMock: vi.fn(),
    ingestTelegramEventMock: vi.fn(),
  };
});

vi.mock("../db", () => ({
  db: dbMock,
  schema,
}));

vi.mock("../messaging/service", () => ({
  ingestPublicMessage: ingestPublicMessageMock,
  ingestTelegramEvent: ingestTelegramEventMock,
}));

vi.mock("../messaging/publicInboundQueue", () => ({
  enqueuePublicInboundMessage: enqueuePublicInboundMessageMock,
  flushPublicInboundMessageQueueSoon: flushPublicInboundMessageQueueSoonMock,
}));

import { messagingWebhookRouter } from "./messaging-webhooks";

beforeEach(() => {
  dbMock.select.mockReset();
  enqueuePublicInboundMessageMock.mockReset();
  flushPublicInboundMessageQueueSoonMock.mockReset();
  ingestPublicMessageMock.mockReset();
  ingestTelegramEventMock.mockReset();
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function createApp() {
  const app = express();
  app.use(
    express.json({
      verify: (req, _res, buffer) => {
        (req as express.Request & { rawBody?: string }).rawBody = buffer.toString("utf8");
      },
    })
  );
  app.use("/webhooks/messaging", messagingWebhookRouter());
  return app;
}

async function request(app: express.Express, method: string, path: string, body?: unknown, headers?: Record<string, string>) {
  const server = app.listen(0);
  await new Promise<void>(resolve => server.once("listening", resolve));

  try {
    const address = server.address();
    if (!address || typeof address === "string") throw new Error("test server address unavailable");
    const response = await fetch(`http://127.0.0.1:${(address as AddressInfo).port}${path}`, {
      method,
      headers: {
        ...(body === undefined ? {} : { "content-type": "application/json" }),
        ...(headers ?? {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const text = await response.text();
    const parsed = text ? JSON.parse(text) : null;
    return { response, body: parsed };
  } finally {
    await new Promise<void>(resolve => server.close(() => resolve()));
  }
}

function mockSettingsRows(settings: Record<string, string>) {
  dbMock.select.mockReturnValueOnce({
    from: vi.fn(async () =>
      Object.entries(settings).map(([key, value]) => ({
        key,
        value,
      }))
    ),
  });
}

function mockInstagramChannelRows(rows: Array<Record<string, unknown>>) {
  dbMock.select.mockReturnValueOnce({
    from: vi.fn(() => ({
      where: vi.fn(() => ({
        limit: vi.fn(async () => rows),
      })),
    })),
  });
}

describe("messaging webhook router", () => {
  it("rejects WhatsApp Meta webhooks with invalid signatures", async () => {
    mockSettingsRows({
      whatsapp_app_secret: "synthetic-whatsapp-meta-secret-1234567890",
    });
    const body = {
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

    const unauthorized = await request(createApp(), "POST", "/webhooks/messaging/whatsapp", body, {
      "x-hub-signature-256": "sha256=deadbeef",
    });

    expect(unauthorized.response.status).toBe(401);
    expect(unauthorized.body).toEqual({ error: "invalid_meta_signature" });
    expect(enqueuePublicInboundMessageMock).not.toHaveBeenCalled();
    expect(flushPublicInboundMessageQueueSoonMock).not.toHaveBeenCalled();
  });

  it("accepts WhatsApp Meta webhooks with a valid signature", async () => {
    const secret = "synthetic-whatsapp-meta-secret-1234567890";
    mockSettingsRows({
      whatsapp_app_secret: secret,
    });
    const body = {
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
    const rawBody = JSON.stringify(body);
    const signature = `sha256=${createHmac("sha256", secret).update(rawBody, "utf8").digest("hex")}`;
    enqueuePublicInboundMessageMock.mockResolvedValueOnce({ id: "outbox-1" });

    const accepted = await request(createApp(), "POST", "/webhooks/messaging/whatsapp", body, {
      "x-hub-signature-256": signature,
    });

    expect(accepted.response.status).toBe(200);
    expect(accepted.body).toMatchObject({
      ok: true,
      meta: true,
      queued: true,
      count: 1,
    });
    expect(enqueuePublicInboundMessageMock).toHaveBeenCalledTimes(1);
    expect(flushPublicInboundMessageQueueSoonMock).toHaveBeenCalledTimes(1);
  });

  it("accepts Instagram Meta webhooks with a valid signature and preserves multi-instance metadata", async () => {
    const secret = "synthetic-instagram-meta-secret-1234567890";
    mockSettingsRows({
      instagram_app_secret: secret,
    });
    mockInstagramChannelRows([
      {
        config: {
          defaultInstanceKey: "instagram_jundiai",
          instances: [
            {
              instanceKey: "instagram_scs",
              houseKey: "scs",
              username: "cervejariaholywater",
              businessAccountId: "17841449236124079",
              accessToken: "token-scs",
              appSecret: secret,
              webhookUrl: "https://app.meugerenciador.pro/webhooks/messaging/instagram",
              enabled: true,
            },
            {
              instanceKey: "instagram_jundiai",
              houseKey: "jundiai",
              username: "cervejariaholywater_jundiai",
              businessAccountId: "27284142694523111",
              accessToken: "token-jundiai",
              appSecret: secret,
              webhookUrl: "https://app.meugerenciador.pro/webhooks/messaging/instagram",
              enabled: true,
            },
          ],
        },
      },
    ]);

    const realFetch = globalThis.fetch.bind(globalThis);
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: any, init?: any) => {
        const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
        if (url.includes("graph.facebook.com")) {
          return new Response(
            JSON.stringify({
              id: "ig-sender-1",
              username: "cliente.instagram",
              name: "Cliente Instagram",
            }),
            {
              status: 200,
              headers: { "content-type": "application/json" },
            }
          );
        }
        return realFetch(input, init);
      })
    );

    const body = {
      object: "instagram",
      entry: [
        {
          id: "ig-entry-1",
          messaging: [
            {
              sender: {
                id: "ig-sender-1",
                username: "cliente.instagram",
              },
              recipient: {
                id: "27284142694523111",
              },
              timestamp: "1710000001",
              message: {
                mid: "mid.1",
                text: "Oi, queria saber do horario",
              },
            },
          ],
        },
      ],
    };
    const rawBody = JSON.stringify(body);
    const signature = `sha256=${createHmac("sha256", secret).update(rawBody, "utf8").digest("hex")}`;
    enqueuePublicInboundMessageMock.mockResolvedValueOnce({ id: "outbox-ig-1" });

    const accepted = await request(createApp(), "POST", "/webhooks/messaging/instagram", body, {
      "x-hub-signature-256": signature,
    });

    expect(accepted.response.status).toBe(200);
    expect(accepted.body).toMatchObject({
      ok: true,
      meta: true,
      queued: true,
      count: 1,
    });
    expect(enqueuePublicInboundMessageMock).toHaveBeenCalledTimes(1);
    expect(enqueuePublicInboundMessageMock).toHaveBeenCalledWith(
      expect.objectContaining({
        channelCode: "instagram",
        externalId: "instagram_jundiai:ig-sender-1",
        metadata: expect.objectContaining({
          instagramInstanceKey: "instagram_jundiai",
          instagramHouseKey: "jundiai",
          instagramBusinessAccountId: "27284142694523111",
          instagramSenderId: "ig-sender-1",
          instagramExternalId: "instagram_jundiai:ig-sender-1",
        }),
      })
    );
    expect(flushPublicInboundMessageQueueSoonMock).toHaveBeenCalledTimes(1);
  });
});
