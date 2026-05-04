import express from "express";
import type { AddressInfo } from "node:net";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { dbMock, syncMessagingChannelsMock, syncTelegramWebhookMock } = vi.hoisted(() => {
  const dbMock = {
    select: vi.fn(),
    insert: vi.fn(),
  };

  const syncMessagingChannelsMock = vi.fn();
  const syncTelegramWebhookMock = vi.fn();

  return { dbMock, syncMessagingChannelsMock, syncTelegramWebhookMock };
});

vi.mock("../db", () => ({
  db: dbMock,
  schema: { settings: { tableName: "settings" } },
}));

vi.mock("../messaging/service", () => ({
  syncMessagingChannelsFromSettings: syncMessagingChannelsMock,
  syncTelegramWebhookFromSettings: syncTelegramWebhookMock,
}));

import { settingsRouter } from "./settings";

type RouteRole = "admin" | "manager" | "support" | "viewer";

beforeEach(() => {
  dbMock.select.mockReset();
  dbMock.insert.mockReset();
  syncMessagingChannelsMock.mockReset();
  syncTelegramWebhookMock.mockReset();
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

  app.use("/api/settings", settingsRouter());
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

function mockSettingsRows(rows: Array<{ key: string; value: string | null }>) {
  dbMock.select.mockReturnValueOnce({
    from: vi.fn(async () => rows),
  });
}

function mockSettingsInsert() {
  const onDuplicateKeyUpdate = vi.fn(async () => undefined);
  const values = vi.fn(() => ({ onDuplicateKeyUpdate }));

  dbMock.insert.mockImplementation(() => ({
    values,
  }));

  return { values, onDuplicateKeyUpdate };
}

describe("settings router auth", () => {
  it("protects GET /api/settings", async () => {
    const unauthenticated = await request(createApp(), "GET", "/api/settings");
    expect(unauthenticated.response.status).toBe(401);
    expect(unauthenticated.body).toEqual({ error: "missing_token" });

    const viewer = await request(createApp("viewer"), "GET", "/api/settings");
    expect(viewer.response.status).toBe(403);
    expect(viewer.body).toEqual({ error: "forbidden" });

    mockSettingsRows([
      { key: "restaurant_name", value: "Holi Water" },
      { key: "openai_api_key", value: "sk-live-secret" },
      { key: "openai_model", value: "gpt-4.1-mini" },
    ]);
    const allowed = await request(createApp("manager"), "GET", "/api/settings");
    expect(allowed.response.status).toBe(200);
    expect(allowed.body).toEqual({
      settings: {
        restaurant_name: "Holi Water",
        openai_api_key: "__configured__",
        openai_model: "gpt-4.1-mini",
      },
    });
  });

  it("protects POST /api/settings", async () => {
    const unauthenticated = await request(createApp(), "POST", "/api/settings", {
      restaurant_name: "Holi Water",
      openai_api_key: "__configured__",
    });
    expect(unauthenticated.response.status).toBe(401);
    expect(unauthenticated.body).toEqual({ error: "missing_token" });

    const viewer = await request(createApp("viewer"), "POST", "/api/settings", {
      restaurant_name: "Holi Water",
      openai_api_key: "__configured__",
    });
    expect(viewer.response.status).toBe(403);
    expect(viewer.body).toEqual({ error: "forbidden" });

    mockSettingsRows([]);
    const chain = mockSettingsInsert();
    const allowed = await request(createApp("admin"), "POST", "/api/settings", {
      restaurant_name: "Holi Water",
      openai_api_key: "__configured__",
    });

    expect(allowed.response.status).toBe(200);
    expect(allowed.body).toEqual({ ok: true });
    expect(dbMock.insert).toHaveBeenCalledTimes(1);
    expect(chain.values).toHaveBeenCalledTimes(1);
    expect(chain.values.mock.calls[0]?.[0]).toEqual({ key: "restaurant_name", value: "Holi Water" });
    expect(chain.onDuplicateKeyUpdate).toHaveBeenCalledTimes(1);
    expect(syncMessagingChannelsMock).toHaveBeenCalledTimes(1);
    expect(syncTelegramWebhookMock).toHaveBeenCalledTimes(1);
  });
});
