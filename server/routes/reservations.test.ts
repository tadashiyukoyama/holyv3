import express from "express";
import type { AddressInfo } from "node:net";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { requirePermission } from "../auth/permissions";
import * as actualSchema from "../db/schema";

const { dbMock } = vi.hoisted(() => {
  return {
    dbMock: {
      select: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
    },
  };
});

const {
  createReservationRecordMock,
  createTelegramAlertSafeMock,
  getTableAvailabilityMock,
  isReservationEndingWithinOperatingHoursMock,
  isWithinOperatingHoursMock,
  loadReservationEffectiveMinutesMock,
  loadReservationOperatingHoursMock,
  upsertReservationCustomerMock,
  withReservationDayLockMock,
} = vi.hoisted(() => {
  return {
    createReservationRecordMock: vi.fn(),
    createTelegramAlertSafeMock: vi.fn(),
    getTableAvailabilityMock: vi.fn(),
    isReservationEndingWithinOperatingHoursMock: vi.fn(),
    isWithinOperatingHoursMock: vi.fn(),
    loadReservationEffectiveMinutesMock: vi.fn(),
    loadReservationOperatingHoursMock: vi.fn(),
    upsertReservationCustomerMock: vi.fn(),
    withReservationDayLockMock: vi.fn(),
  };
});

vi.mock("../db", () => ({
  db: dbMock,
  schema: actualSchema,
}));

vi.mock("../messaging/service", () => ({
  createTelegramAlertSafe: createTelegramAlertSafeMock,
}));

vi.mock("../modules/reservations/rules", () => ({
  getTableAvailability: getTableAvailabilityMock,
  isReservationEndingWithinOperatingHours: isReservationEndingWithinOperatingHoursMock,
  isWithinOperatingHours: isWithinOperatingHoursMock,
  loadReservationEffectiveMinutes: loadReservationEffectiveMinutesMock,
  loadReservationOperatingHours: loadReservationOperatingHoursMock,
  ReservationSlotBusyError: class ReservationSlotBusyError extends Error {},
  upsertReservationCustomer: upsertReservationCustomerMock,
  withReservationDayLock: withReservationDayLockMock,
}));
vi.mock("../modules/reservations/capacity", () => ({
  getTableAvailability: getTableAvailabilityMock,
  getRoomCapacityAvailability: vi.fn(),
  pickBestTable: vi.fn(),
}));

vi.mock("../reservations/service", () => ({
  ReservationCreateInputSchema: z.object({}).passthrough(),
  ReservationRouteError: class ReservationRouteError extends Error {
    status: number;
    code: string;
    details?: Record<string, unknown>;

    constructor(code: string, status: number, details?: Record<string, unknown>) {
      super(code);
      this.code = code;
      this.status = status;
      this.details = details;
    }
  },
  ReservationStatus: z.enum(["confirmed", "checked_in", "cancelled", "completed", "no_show"]),
  createReservationRecord: createReservationRecordMock,
}));

import { reservationsRouter } from "./reservations";

type RouteRole = "admin" | "manager" | "support" | "viewer";

beforeEach(() => {
  dbMock.select.mockReset();
  dbMock.update.mockReset();
  dbMock.delete.mockReset();
  createReservationRecordMock.mockReset();
  isReservationEndingWithinOperatingHoursMock.mockReset();
  loadReservationEffectiveMinutesMock.mockReset();
  loadReservationOperatingHoursMock.mockReset();
  isWithinOperatingHoursMock.mockReset();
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

  app.use("/api/reservations", reservationsRouter());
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

function mockReservationSelectRows(rows: Array<Record<string, unknown>>) {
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

function mockReservationDeleteChain() {
  const where = vi.fn(async () => undefined);
  dbMock.delete.mockReturnValue({ where });
}

describe("reservations router auth", () => {
  it("protects GET /api/reservations", () => {
    const unauthenticatedRes = createMockRes();
    const unauthenticatedNext = vi.fn();
    requirePermission("reservations:read")(createMockReq() as never, unauthenticatedRes as never, unauthenticatedNext);
    expect(unauthenticatedRes.statusCode).toBe(401);
    expect(unauthenticatedRes.body).toEqual({ error: "missing_token" });
    expect(unauthenticatedNext).not.toHaveBeenCalled();

    const allowedRes = createMockRes();
    const allowedNext = vi.fn();
    requirePermission("reservations:read")(createMockReq("manager") as never, allowedRes as never, allowedNext);
    expect(allowedRes.statusCode).toBe(200);
    expect(allowedNext).toHaveBeenCalledTimes(1);
  });

  it("protects POST /api/reservations", async () => {
    const unauthenticated = await request(createApp(), "POST", "/api/reservations", {});
    expect(unauthenticated.response.status).toBe(401);
    expect(unauthenticated.body).toEqual({ error: "missing_token" });

    const viewer = await request(createApp("viewer"), "POST", "/api/reservations", {});
    expect(viewer.response.status).toBe(403);
    expect(viewer.body).toEqual({ error: "forbidden" });

    createReservationRecordMock.mockResolvedValueOnce({ reservation: { id: "res-1", status: "confirmed" } });
    const allowed = await request(createApp("manager"), "POST", "/api/reservations", {});
    expect(allowed.response.status).toBe(200);
    expect(allowed.body).toEqual({ reservation: { id: "res-1", status: "confirmed" } });
  });

  it("protects DELETE /api/reservations/:id", async () => {
    const unauthenticated = await request(createApp(), "DELETE", "/api/reservations/res-1");
    expect(unauthenticated.response.status).toBe(401);
    expect(unauthenticated.body).toEqual({ error: "missing_token" });

    const viewer = await request(createApp("viewer"), "DELETE", "/api/reservations/res-1");
    expect(viewer.response.status).toBe(403);
    expect(viewer.body).toEqual({ error: "forbidden" });

    mockReservationSelectRows([{ id: "res-1", status: "confirmed" }]);
    mockReservationDeleteChain();
    const allowed = await request(createApp("admin"), "DELETE", "/api/reservations/res-1");
    expect(allowed.response.status).toBe(200);
    expect(allowed.body).toEqual({ ok: true, reservation: { id: "res-1", status: "confirmed" } });
  });

  it("rejects PUT /api/reservations/:id when the effective duration would pass closing time", async () => {
    dbMock.select.mockImplementation(() => ({
      from: (table: unknown) => ({
        where: () => ({
          limit: async () => {
            if (table === actualSchema.reservations) {
              return [{
                id: "res-1",
                status: "confirmed",
                tableId: null,
                roomId: "room-jundiai-1",
                reservationDate: "2026-04-16",
                reservationTime: "22:30",
                partySize: 4,
                customerName: "Ana",
                customerPhone: "11999999999",
                notes: null,
                source: "manual",
              }];
            }
            if (table === actualSchema.diningRooms) {
              return [{ id: "room-jundiai-1", houseKey: "jundiai", name: "Holy Water Jundiai" }];
            }
            return [];
          },
        }),
      }),
    }));

    loadReservationOperatingHoursMock.mockResolvedValueOnce({
      openTime: "11:30",
      closeTime: "23:00",
      openMinutes: 690,
      closeMinutes: 1380,
      label: null,
      notes: null,
    });
    isWithinOperatingHoursMock.mockReturnValueOnce(true);
    loadReservationEffectiveMinutesMock.mockResolvedValueOnce(60);
    isReservationEndingWithinOperatingHoursMock.mockReturnValueOnce(false);

    const allowed = await request(
      createApp("manager"),
      "PUT",
      "/api/reservations/res-1",
      { reservationTime: "22:30" }
    );

    expect(allowed.response.status).toBe(400);
    expect(allowed.body).toEqual({
      error: "outside_business_hours",
      open: "11:30",
      close: "23:00",
      label: null,
      effectiveDurationMinutes: 60,
    });
  });
});
