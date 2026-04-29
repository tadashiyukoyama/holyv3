import express from "express";
import type { AddressInfo } from "node:net";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { requirePermission } from "../auth/permissions";
import * as actualSchema from "../db/schema";

const { dbMock, createWaitlistRecordMock, loadWaitlistByIdMock } = vi.hoisted(() => {
  return {
    dbMock: {
      select: vi.fn(),
      update: vi.fn(),
    },
    createWaitlistRecordMock: vi.fn(),
    loadWaitlistByIdMock: vi.fn(),
  };
});

vi.mock("../db", () => ({
  db: dbMock,
  schema: actualSchema,
}));

vi.mock("../waitlist/service", () => ({
  createWaitlistRecord: createWaitlistRecordMock,
  loadWaitlistById: loadWaitlistByIdMock,
}));

import { waitlistRouter } from "./waitlist";

type RouteRole = "admin" | "manager" | "support" | "viewer";

beforeEach(() => {
  dbMock.select.mockReset();
  dbMock.update.mockReset();
  createWaitlistRecordMock.mockReset();
  loadWaitlistByIdMock.mockReset();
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

  app.use("/api/waitlist", waitlistRouter());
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

function mockWaitlistUpdateChain() {
  const where = vi.fn(async () => undefined);
  const set = vi.fn(() => ({ where }));
  dbMock.update.mockReturnValue({ set });
}

function createMockReq(role?: RouteRole) {
  return {
    user: role ? { id: "user-1", email: "user@example.com", role } : undefined,
  };
}

function createMockRes() {
  const res = {
    statusCode: 200,
    body: null as unknown,
    json(payload: unknown) {
      res.body = payload;
      return res;
    },
    status(code: number) {
      res.statusCode = code;
      return res;
    },
  };

  return res;
}

describe("waitlist router auth", () => {
  it("protects GET /api/waitlist", () => {
    const unauthenticatedRes = createMockRes();
    const unauthenticatedNext = vi.fn();
    requirePermission("waitlist:read")(createMockReq() as never, unauthenticatedRes as never, unauthenticatedNext);
    expect(unauthenticatedRes.statusCode).toBe(401);
    expect(unauthenticatedRes.body).toEqual({ error: "missing_token" });
    expect(unauthenticatedNext).not.toHaveBeenCalled();

    const allowedRes = createMockRes();
    const allowedNext = vi.fn();
    requirePermission("waitlist:read")(createMockReq("manager") as never, allowedRes as never, allowedNext);
    expect(allowedRes.statusCode).toBe(200);
    expect(allowedNext).toHaveBeenCalledTimes(1);
  });

  it("protects POST /api/waitlist", async () => {
    const body = { customerName: "Ana", roomId: "11111111-1111-4111-8111-111111111111", partySize: 4 };

    const unauthenticated = await request(createApp(), "POST", "/api/waitlist", body);
    expect(unauthenticated.response.status).toBe(401);
    expect(unauthenticated.body).toEqual({ error: "missing_token" });

    const viewer = await request(createApp("viewer"), "POST", "/api/waitlist", body);
    expect(viewer.response.status).toBe(403);
    expect(viewer.body).toEqual({ error: "forbidden" });

    createWaitlistRecordMock.mockResolvedValueOnce({ id: "wait-1", customerName: "Ana" });
    const allowed = await request(createApp("manager"), "POST", "/api/waitlist", body);
    expect(allowed.response.status).toBe(200);
    expect(allowed.body).toEqual({ entry: { id: "wait-1", customerName: "Ana" } });
  });

  it("protects POST /api/waitlist/:id/cancel", async () => {
    const unauthenticated = await request(createApp(), "POST", "/api/waitlist/wait-1/cancel");
    expect(unauthenticated.response.status).toBe(401);
    expect(unauthenticated.body).toEqual({ error: "missing_token" });

    const viewer = await request(createApp("viewer"), "POST", "/api/waitlist/wait-1/cancel");
    expect(viewer.response.status).toBe(403);
    expect(viewer.body).toEqual({ error: "forbidden" });

    mockWaitlistUpdateChain();
    loadWaitlistByIdMock.mockResolvedValueOnce({ id: "wait-1", status: "cancelled" });
    const allowed = await request(createApp("admin"), "POST", "/api/waitlist/wait-1/cancel");
    expect(allowed.response.status).toBe(200);
    expect(allowed.body).toEqual({ entry: { id: "wait-1", status: "cancelled" } });
  });
});
