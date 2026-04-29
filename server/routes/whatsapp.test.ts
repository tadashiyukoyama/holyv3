import express from "express";
import type { AddressInfo } from "node:net";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { ingestPublicMessageMock, listMessagingChannelsMock } = vi.hoisted(() => {
  return {
    ingestPublicMessageMock: vi.fn(),
    listMessagingChannelsMock: vi.fn(),
  };
});

vi.mock("../messaging/service", () => ({
  ingestPublicMessage: ingestPublicMessageMock,
  listMessagingChannels: listMessagingChannelsMock,
}));

import { whatsappRouter } from "./whatsapp";

type RouteRole = "admin" | "manager" | "support" | "viewer";

beforeEach(() => {
  ingestPublicMessageMock.mockReset();
  listMessagingChannelsMock.mockReset();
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

  app.use("/api/whatsapp", whatsappRouter());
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

describe("whatsapp router auth", () => {
  it("protects GET /api/whatsapp/status", async () => {
    const unauthenticated = await request(createApp(), "GET", "/api/whatsapp/status");
    expect(unauthenticated.response.status).toBe(401);
    expect(unauthenticated.body).toEqual({ error: "missing_token" });

    const viewer = await request(createApp("viewer"), "GET", "/api/whatsapp/status");
    expect(viewer.response.status).toBe(403);
    expect(viewer.body).toEqual({ error: "forbidden" });

    listMessagingChannelsMock.mockResolvedValueOnce([
      { code: "whatsapp", provider: "meta", enabled: true },
    ]);
    const allowed = await request(createApp("manager"), "GET", "/api/whatsapp/status");
    expect(allowed.response.status).toBe(200);
    expect(allowed.body).toEqual({
      enabled: true,
      mode: "meta",
      message: "WhatsApp integrado ao motor unificado de mensagens.",
    });
    expect(listMessagingChannelsMock).toHaveBeenCalledTimes(1);
  });

  it("protects POST /api/whatsapp/send-test", async () => {
    const unauthenticated = await request(createApp(), "POST", "/api/whatsapp/send-test", {
      displayName: "Teste",
    });
    expect(unauthenticated.response.status).toBe(401);
    expect(unauthenticated.body).toEqual({ error: "missing_token" });

    const viewer = await request(createApp("viewer"), "POST", "/api/whatsapp/send-test", {
      displayName: "Teste",
    });
    expect(viewer.response.status).toBe(403);
    expect(viewer.body).toEqual({ error: "forbidden" });

    const invalidBody = await request(createApp("support"), "POST", "/api/whatsapp/send-test", {
      displayName: "Teste",
      phone: "11",
      message: "",
    });
    expect(invalidBody.response.status).toBe(400);
    expect(invalidBody.body.error).toBe("invalid_body");

    ingestPublicMessageMock.mockResolvedValueOnce({
      reply: "ok",
      conversation: { id: "conv-1" },
      contact: { id: "contact-1" },
    });
    const allowed = await request(createApp("support"), "POST", "/api/whatsapp/send-test", {
      displayName: "Teste",
      phone: "11999990000",
      message: "Mensagem de teste",
    });
    expect(allowed.response.status).toBe(200);
    expect(allowed.body).toEqual({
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
