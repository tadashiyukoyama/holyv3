import express from "express";
import type { AddressInfo } from "node:net";
import { beforeEach, describe, expect, it, vi } from "vitest";

const {
  createTelegramAlertMock,
  createTelegramDocumentMock,
  createTelegramTaskMock,
  getConversationBundleMock,
  getMessagingStatusMock,
  ingestPublicMessageMock,
  listManagerContactsMock,
  listManagerDocumentsMock,
  listManagerTasksMock,
  listMessagingAlertsMock,
  listMessagingChannelsMock,
  listMessagingContactsMock,
  listMessagingConversationsMock,
  recordPublicOutboundMessageMock,
  retryPublicOutboundMessageMock,
  upsertInstagramChannelConfigMock,
  updateConversationStatusMock,
} = vi.hoisted(() => {
  return {
    createTelegramAlertMock: vi.fn(),
    createTelegramDocumentMock: vi.fn(),
    createTelegramTaskMock: vi.fn(),
    getConversationBundleMock: vi.fn(),
    getMessagingStatusMock: vi.fn(),
    ingestPublicMessageMock: vi.fn(),
    listManagerContactsMock: vi.fn(),
    listManagerDocumentsMock: vi.fn(),
    listManagerTasksMock: vi.fn(),
    listMessagingAlertsMock: vi.fn(),
    listMessagingChannelsMock: vi.fn(),
    listMessagingContactsMock: vi.fn(),
    listMessagingConversationsMock: vi.fn(),
    recordPublicOutboundMessageMock: vi.fn(),
    retryPublicOutboundMessageMock: vi.fn(),
    upsertInstagramChannelConfigMock: vi.fn(),
    updateConversationStatusMock: vi.fn(),
  };
});

vi.mock("../messaging/service", () => ({
  createTelegramAlert: createTelegramAlertMock,
  createTelegramDocument: createTelegramDocumentMock,
  createTelegramTask: createTelegramTaskMock,
  getConversationBundle: getConversationBundleMock,
  getMessagingStatus: getMessagingStatusMock,
  ingestPublicMessage: ingestPublicMessageMock,
  listManagerContacts: listManagerContactsMock,
  listManagerDocuments: listManagerDocumentsMock,
  listManagerTasks: listManagerTasksMock,
  listMessagingAlerts: listMessagingAlertsMock,
  listMessagingChannels: listMessagingChannelsMock,
  listMessagingContacts: listMessagingContactsMock,
  listMessagingConversations: listMessagingConversationsMock,
  recordPublicOutboundMessage: recordPublicOutboundMessageMock,
  retryPublicOutboundMessage: retryPublicOutboundMessageMock,
  updateConversationStatus: updateConversationStatusMock,
}));

vi.mock("../modules/channels/instagram", () => ({
  upsertInstagramChannelConfig: upsertInstagramChannelConfigMock,
}));

import { messagingRouter } from "./messaging";

type RouteRole = "admin" | "manager" | "support" | "viewer";

beforeEach(() => {
  getMessagingStatusMock.mockReset();
  listMessagingChannelsMock.mockReset();
  upsertInstagramChannelConfigMock.mockReset();
});

function createApp(role?: RouteRole) {
  const app = express();
  app.use(express.json());

  if (role) {
    app.use((req, _res, next) => {
      (req as any).user = { id: "user-1", email: "user@example.com", role };
      next();
    });
  }

  app.use("/api/messaging", messagingRouter());
  return app;
}

async function request(app: express.Express, method: string, path: string, body?: unknown) {
  const server = app.listen(0);
  await new Promise<void>(resolve => server.once("listening", resolve));

  try {
    const address = server.address();
    if (!address || typeof address === "string") throw new Error("test server address unavailable");
    const response = await fetch(`http://127.0.0.1:${(address as AddressInfo).port}${path}`, {
      method,
      headers: body === undefined ? undefined : { "content-type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const text = await response.text();
    const parsed = text ? JSON.parse(text) : null;
    return { response, body: parsed };
  } finally {
    await new Promise<void>(resolve => server.close(() => resolve()));
  }
}

describe("messaging router auth", () => {
  it("protects GET /api/messaging/status", async () => {
    const unauthenticated = await request(createApp(), "GET", "/api/messaging/status");
    expect(unauthenticated.response.status).toBe(401);
    expect(unauthenticated.body).toEqual({ error: "missing_token" });

    const viewer = await request(createApp("viewer"), "GET", "/api/messaging/status");
    expect(viewer.response.status).toBe(403);
    expect(viewer.body).toEqual({ error: "forbidden" });

    getMessagingStatusMock.mockResolvedValueOnce({ ok: true, route: "status" });
    const allowed = await request(createApp("manager"), "GET", "/api/messaging/status");
    expect(allowed.response.status).toBe(200);
    expect(allowed.body).toEqual({ ok: true, route: "status" });
    expect(getMessagingStatusMock).toHaveBeenCalledTimes(1);
  });

  it("protects GET /api/messaging/channels", async () => {
    const unauthenticated = await request(createApp(), "GET", "/api/messaging/channels");
    expect(unauthenticated.response.status).toBe(401);
    expect(unauthenticated.body).toEqual({ error: "missing_token" });

    const viewer = await request(createApp("viewer"), "GET", "/api/messaging/channels");
    expect(viewer.response.status).toBe(403);
    expect(viewer.body).toEqual({ error: "forbidden" });

    listMessagingChannelsMock.mockResolvedValueOnce([
      { code: "whatsapp", name: "WhatsApp", kind: "channel", provider: "meta", enabled: true },
    ]);
    const allowed = await request(createApp("support"), "GET", "/api/messaging/channels");
    expect(allowed.response.status).toBe(200);
    expect(allowed.body).toEqual({
      channels: [
        { code: "whatsapp", name: "WhatsApp", kind: "channel", provider: "meta", enabled: true },
      ],
    });
    expect(listMessagingChannelsMock).toHaveBeenCalledTimes(1);
  });

  it("protects PATCH /api/messaging/channels/instagram", async () => {
    const payload = {
      enabled: true,
      config: {
        instances: [],
      },
    };

    const unauthenticated = await request(createApp(), "PATCH", "/api/messaging/channels/instagram", payload);
    expect(unauthenticated.response.status).toBe(401);
    expect(unauthenticated.body).toEqual({ error: "missing_token" });

    const viewer = await request(createApp("viewer"), "PATCH", "/api/messaging/channels/instagram", payload);
    expect(viewer.response.status).toBe(403);
    expect(viewer.body).toEqual({ error: "forbidden" });

    upsertInstagramChannelConfigMock.mockResolvedValueOnce({ code: "instagram", enabled: true });
    const allowed = await request(createApp("admin"), "PATCH", "/api/messaging/channels/instagram", payload);
    expect(allowed.response.status).toBe(200);
    expect(allowed.body).toEqual({
      ok: true,
      channel: { code: "instagram", enabled: true },
    });
    expect(upsertInstagramChannelConfigMock).toHaveBeenCalledTimes(1);
    expect(upsertInstagramChannelConfigMock).toHaveBeenCalledWith(payload);
  });
});
