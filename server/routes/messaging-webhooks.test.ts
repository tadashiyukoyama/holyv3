import express from "express";
import { createHmac } from "node:crypto";
import type { AddressInfo } from "node:net";
import { beforeEach, describe, expect, it, vi } from "vitest";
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
});
