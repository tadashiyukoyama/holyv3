import express from "express";
import type { AddressInfo } from "node:net";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { requirePermission } from "../auth/permissions";
import * as actualSchema from "../db/schema";

const { dbMock } = vi.hoisted(() => {
  return {
    dbMock: {
      select: vi.fn(),
      insert: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
    },
  };
});

vi.mock("../db", () => ({
  db: dbMock,
  schema: actualSchema,
}));

import { customersRouter } from "./customers";

type RouteRole = "admin" | "manager" | "support" | "viewer";

beforeEach(() => {
  dbMock.select.mockReset();
  dbMock.insert.mockReset();
  dbMock.update.mockReset();
  dbMock.delete.mockReset();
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

  app.use("/api/customers", customersRouter());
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

function mockCustomerSelectRows(rows: Array<Record<string, unknown>>) {
  const terminal = {
    limit: vi.fn(async () => rows),
  };
  const fromResult = {
    where: vi.fn(() => terminal),
    orderBy: vi.fn(async () => rows),
    limit: vi.fn(async () => rows),
  };
  dbMock.select.mockReturnValue({
    from: vi.fn(() => fromResult),
  });
}

function mockCustomerSelectRowsSequence(...rowSets: Array<Array<Record<string, unknown>>>) {
  for (const rows of rowSets) {
    const terminal = {
      limit: vi.fn(async () => rows),
    };
    const fromResult = {
      where: vi.fn(() => terminal),
      orderBy: vi.fn(async () => rows),
      limit: vi.fn(async () => rows),
    };
    dbMock.select.mockImplementationOnce(() => ({
      from: vi.fn(() => fromResult),
    }));
  }
}

function mockCustomerInsertReturningId(id = "customer-1") {
  const returningId = vi.fn(async () => [{ id }]);
  const values = vi.fn(() => ({ $returningId: returningId }));
  dbMock.insert.mockReturnValue({
    values,
  });
  return { values, returningId };
}

function mockCustomerMutationChain() {
  const where = vi.fn(async () => undefined);
  const set = vi.fn(() => ({ where }));
  dbMock.update.mockReturnValue({ set });
  dbMock.delete.mockReturnValue({ where });
}

describe("customers router auth", () => {
  it("protects GET /api/customers", () => {
    const unauthenticatedRes = createMockRes();
    const unauthenticatedNext = vi.fn();
    requirePermission("customers:read")(createMockReq() as never, unauthenticatedRes as never, unauthenticatedNext);
    expect(unauthenticatedRes.statusCode).toBe(401);
    expect(unauthenticatedRes.body).toEqual({ error: "missing_token" });
    expect(unauthenticatedNext).not.toHaveBeenCalled();

    const allowedRes = createMockRes();
    const allowedNext = vi.fn();
    requirePermission("customers:read")(createMockReq("manager") as never, allowedRes as never, allowedNext);
    expect(allowedRes.statusCode).toBe(200);
    expect(allowedNext).toHaveBeenCalledTimes(1);
  });

  it("protects POST /api/customers", async () => {
    const body = { name: "Ana", company: "Acme", phone: "11 99999-0000", notes: "VIP" };

    const unauthenticated = await request(createApp(), "POST", "/api/customers", body);
    expect(unauthenticated.response.status).toBe(401);
    expect(unauthenticated.body).toEqual({ error: "missing_token" });

    const viewer = await request(createApp("viewer"), "POST", "/api/customers", body);
    expect(viewer.response.status).toBe(403);
    expect(viewer.body).toEqual({ error: "forbidden" });

    mockCustomerInsertReturningId();
    mockCustomerSelectRowsSequence(
      [],
      [{ id: "cust-1", name: "Ana", company: "Acme", phone: "5511999990000", notes: "VIP", historySummary: null }]
    );
    const allowed = await request(createApp("manager"), "POST", "/api/customers", body);
    expect(allowed.response.status).toBe(200);
    expect(allowed.body).toEqual({
      customer: { id: "cust-1", name: "Ana", company: "Acme", phone: "5511999990000", notes: "VIP", historySummary: null },
    });
  });

  it("reuses an existing customer when the phone is equivalent", async () => {
    mockCustomerSelectRowsSequence(
      [
        { id: "cust-1", name: "Ana", company: "Acme", phone: "11777700123", notes: "VIP", historySummary: null },
      ],
      [
        { id: "cust-1", name: "Ana Souza", company: "Acme", phone: "5511777700123", notes: "VIP", historySummary: null },
      ]
    );

    const set = vi.fn(() => ({
      where: vi.fn(async () => undefined),
    }));
    dbMock.update.mockReturnValue({ set });

    const body = { name: "Ana Souza", company: "Acme", phone: "11 77770-0123", notes: "VIP" };
    const allowed = await request(createApp("manager"), "POST", "/api/customers", body);

    expect(allowed.response.status).toBe(200);
    expect(allowed.body).toEqual({
      customer: { id: "cust-1", name: "Ana Souza", company: "Acme", phone: "5511777700123", notes: "VIP", historySummary: null },
    });
    expect(dbMock.insert).not.toHaveBeenCalled();
    expect(set).toHaveBeenCalledWith({
      name: "Ana Souza",
      company: "Acme",
      phone: "5511777700123",
      notes: "VIP",
      updatedAt: expect.any(Date),
    });
  });

  it("protects DELETE /api/customers/:id", async () => {
    const unauthenticated = await request(createApp(), "DELETE", "/api/customers/cust-1");
    expect(unauthenticated.response.status).toBe(401);
    expect(unauthenticated.body).toEqual({ error: "missing_token" });

    const viewer = await request(createApp("viewer"), "DELETE", "/api/customers/cust-1");
    expect(viewer.response.status).toBe(403);
    expect(viewer.body).toEqual({ error: "forbidden" });

    mockCustomerSelectRows([
      { id: "cust-1", name: "Ana", company: null, phone: null, notes: null, historySummary: null },
    ]);
    mockCustomerMutationChain();
    const allowed = await request(createApp("admin"), "DELETE", "/api/customers/cust-1");
    expect(allowed.response.status).toBe(200);
    expect(allowed.body).toEqual({
      ok: true,
    });
  });
});
