import express from "express";
import type { AddressInfo } from "node:net";
import { beforeEach, describe, expect, it, vi } from "vitest";
import * as actualSchema from "../db/schema";

const { dbMock, rulesMock, alertsMock } = vi.hoisted(() => {
  return {
    dbMock: {
      select: vi.fn(),
      insert: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
    },
    rulesMock: {
      getTableAvailability: vi.fn(),
      isWithinOperatingHours: vi.fn(),
      loadOperatingHours: vi.fn(),
      ReservationSlotBusyError: class ReservationSlotBusyError extends Error {},
      upsertReservationCustomer: vi.fn(),
      withReservationDayLock: vi.fn(),
    },
    alertsMock: vi.fn(),
  };
});

let currentTableRow: any = null;
let currentWaitlistRow: any = null;
let currentReservationRow: any = null;
let allowReservationLookup = true;

const TABLE_ID = "11111111-1111-4111-8111-111111111111";
const WAITLIST_ID = "22222222-2222-4222-8222-222222222222";
const RESERVATION_ID = "33333333-3333-4333-8333-333333333333";
const OTHER_TABLE_ID = "44444444-4444-4444-8444-444444444444";

vi.mock("../db", () => ({
  db: dbMock,
  schema: actualSchema,
}));

vi.mock("../messaging/service", () => ({
  createTelegramAlertSafe: alertsMock,
}));

vi.mock("../reservations/rules", () => ({
  getTableAvailability: rulesMock.getTableAvailability,
  isWithinOperatingHours: rulesMock.isWithinOperatingHours,
  loadOperatingHours: rulesMock.loadOperatingHours,
  ReservationSlotBusyError: rulesMock.ReservationSlotBusyError,
  upsertReservationCustomer: rulesMock.upsertReservationCustomer,
  withReservationDayLock: rulesMock.withReservationDayLock,
}));

vi.mock("../reservations/service", () => ({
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
}));

import { assignRouter } from "./assign";

beforeEach(() => {
  currentTableRow = null;
  currentWaitlistRow = null;
  currentReservationRow = null;
  allowReservationLookup = true;
  dbMock.select.mockReset();
  dbMock.insert.mockReset();
  dbMock.update.mockReset();
  dbMock.delete.mockReset();
  rulesMock.getTableAvailability.mockReset();
  rulesMock.isWithinOperatingHours.mockReset();
  rulesMock.loadOperatingHours.mockReset();
  rulesMock.upsertReservationCustomer.mockReset();
  rulesMock.withReservationDayLock.mockReset();
  alertsMock.mockReset();

  rulesMock.withReservationDayLock.mockImplementation(async (_date: string, handler: () => Promise<unknown>) => handler());
  rulesMock.loadOperatingHours.mockResolvedValue({
    openTime: "11:30",
    closeTime: "23:00",
    openMinutes: 690,
    closeMinutes: 1380,
  });
  rulesMock.isWithinOperatingHours.mockReturnValue(true);
  rulesMock.getTableAvailability.mockResolvedValue({
    avgMinutes: 60,
    selectedMinutes: 1200,
    availability: [],
    availableTables: [],
    availableSeats: 0,
  });
  rulesMock.upsertReservationCustomer.mockResolvedValue({
    id: "customer-1",
    name: "Ana",
    phone: "11999999999",
  });
  alertsMock.mockResolvedValue(undefined);

  dbMock.select.mockImplementation(() => ({
    from: (table: unknown) => ({
      where: () => ({
        limit: async () => {
          if (table === actualSchema.tables) return currentTableRow ? [currentTableRow] : [];
          if (table === actualSchema.waitlist) return currentWaitlistRow ? [currentWaitlistRow] : [];
          if (table === actualSchema.reservations) return allowReservationLookup && currentReservationRow ? [currentReservationRow] : [];
          return [];
        },
      }),
    }),
  }));

  dbMock.insert.mockReturnValue({
    values: (payload: Record<string, unknown>) => ({
      $returningId: async () => {
        currentReservationRow = {
          id: "reservation-1",
          ...payload,
        };
        return [{ id: "reservation-1" }];
      },
    }),
  });

  dbMock.update.mockImplementation((table: unknown) => ({
    set: (payload: Record<string, unknown>) => ({
      where: async () => {
        if (table === actualSchema.reservations && currentReservationRow) {
          currentReservationRow = { ...currentReservationRow, ...payload };
        }
        if (table === actualSchema.waitlist && currentWaitlistRow) {
          currentWaitlistRow = { ...currentWaitlistRow, ...payload };
        }
      },
    }),
  }));

  dbMock.delete.mockImplementation((table: unknown) => ({
    where: async () => {
      if (table === actualSchema.reservations) {
        currentReservationRow = null;
      }
    },
  }));
});

function createApp() {
  const app = express();
  app.use(express.json());
  app.use("/api/assign", assignRouter());
  return app;
}

async function request(method: string, path: string, body?: unknown) {
  const app = createApp();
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
    return { response, body: text ? JSON.parse(text) : null };
  } finally {
    await new Promise<void>(resolve => server.close(() => resolve()));
  }
}

function setTableRow() {
  currentTableRow = {
    id: TABLE_ID,
    roomId: "room-1",
    capacity: 4,
    status: "available",
  };
  rulesMock.getTableAvailability.mockResolvedValue({
    avgMinutes: 60,
    selectedMinutes: 1200,
    availability: [{ table: currentTableRow, activeReservation: null }],
    availableTables: [currentTableRow],
    availableSeats: 4,
  });
}

describe("assign router source validation", () => {
  it.each(["cancelled", "seated"])("rejects waitlist sources in state %s", async status => {
    setTableRow();
    currentWaitlistRow = {
      id: WAITLIST_ID,
      customerName: "Ana",
      customerPhone: "11999999999",
      partySize: 2,
      status,
      roomId: "room-1",
      notes: null,
    };

    const result = await request("POST", "/api/assign/table", {
      source_type: "waitlist",
      source_id: WAITLIST_ID,
      table_id: TABLE_ID,
      reservation_date: "2026-04-16",
      reservation_time: "20:00",
    });

    expect(result.response.status).toBe(409);
    expect(result.body).toEqual({ error: "invalid_source_state" });
    expect(dbMock.insert).not.toHaveBeenCalled();
    expect(dbMock.update).not.toHaveBeenCalled();
  });

  it.each(["cancelled", "completed", "no_show"])("rejects reservation sources in state %s", async status => {
    setTableRow();
    currentReservationRow = {
      id: RESERVATION_ID,
      customerName: "Ana",
      customerPhone: "11999999999",
      roomId: "room-1",
      partySize: 2,
      status,
      tableId: null,
      reservationDate: "2026-04-16",
      reservationTime: "19:00",
      notes: null,
    };

    const result = await request("POST", "/api/assign/table", {
      source_type: "reservation",
      source_id: RESERVATION_ID,
      table_id: TABLE_ID,
      reservation_date: "2026-04-16",
      reservation_time: "20:00",
    });

    expect(result.response.status).toBe(409);
    expect(result.body).toEqual({ error: "invalid_source_state" });
    expect(dbMock.insert).not.toHaveBeenCalled();
    expect(dbMock.update).not.toHaveBeenCalled();
  });

  it("rejects reservation sources that are already assigned to a table", async () => {
    setTableRow();
    currentReservationRow = {
      id: RESERVATION_ID,
      customerName: "Ana",
      customerPhone: "11999999999",
      roomId: "room-1",
      partySize: 2,
      status: "confirmed",
      tableId: OTHER_TABLE_ID,
      reservationDate: "2026-04-16",
      reservationTime: "19:00",
      notes: null,
    };

    const result = await request("POST", "/api/assign/table", {
      source_type: "reservation",
      source_id: RESERVATION_ID,
      table_id: TABLE_ID,
      reservation_date: "2026-04-16",
      reservation_time: "20:00",
    });

    expect(result.response.status).toBe(409);
    expect(result.body).toEqual({ error: "invalid_source_state" });
    expect(dbMock.insert).not.toHaveBeenCalled();
    expect(dbMock.update).not.toHaveBeenCalled();
  });

  it("returns 404 when the reservation source no longer exists", async () => {
    setTableRow();

    const result = await request("POST", "/api/assign/table", {
      source_type: "reservation",
      source_id: "55555555-5555-4555-8555-555555555555",
      table_id: TABLE_ID,
      reservation_date: "2026-04-16",
      reservation_time: "20:00",
    });

    expect(result.response.status).toBe(404);
    expect(result.body).toEqual({ error: "not_found" });
  });

  it("allows a checked_in reservation without a table to be assigned", async () => {
    setTableRow();
    currentReservationRow = {
      id: RESERVATION_ID,
      customerName: "Ana",
      customerPhone: "11999999999",
      roomId: "room-1",
      partySize: 2,
      status: "checked_in",
      tableId: null,
      reservationDate: "2026-04-16",
      reservationTime: "19:00",
      notes: null,
    };

    const result = await request("POST", "/api/assign/table", {
      source_type: "reservation",
      source_id: RESERVATION_ID,
      table_id: TABLE_ID,
      reservation_date: "2026-04-16",
      reservation_time: "20:00",
    });

    expect(result.response.status).toBe(200);
    expect(result.body).toMatchObject({
      ok: true,
      reservation: {
        id: RESERVATION_ID,
        status: "confirmed",
        tableId: TABLE_ID,
      },
    });
  });

  it("seats a waitlist entry and keeps waitlist and reservation rows consistent", async () => {
    setTableRow();
    currentWaitlistRow = {
      id: WAITLIST_ID,
      customerName: "Ana",
      customerPhone: "11999999999",
      partySize: 2,
      status: "waiting",
      roomId: "room-1",
      notes: "Mesa perto da janela",
    };

    const result = await request("POST", "/api/assign/table", {
      source_type: "waitlist",
      source_id: WAITLIST_ID,
      table_id: TABLE_ID,
      reservation_date: "2026-04-16",
      reservation_time: "20:00",
    });

    expect(result.response.status).toBe(200);
    expect(result.body).toMatchObject({
      ok: true,
      reservation: {
        id: "reservation-1",
        status: "confirmed",
        tableId: TABLE_ID,
        customerName: "Ana",
        customerPhone: "11999999999",
      },
    });
    expect(currentWaitlistRow).toMatchObject({
      id: WAITLIST_ID,
      status: "seated",
      roomId: "room-1",
    });
    expect(currentReservationRow).toMatchObject({
      id: "reservation-1",
      status: "confirmed",
      tableId: TABLE_ID,
      reservationDate: "2026-04-16",
      reservationTime: "20:00",
      source: "waitlist",
    });
    expect(alertsMock).not.toHaveBeenCalled();
  });

  it("rolls back waitlist assignment when the inserted reservation cannot be reloaded", async () => {
    setTableRow();
    currentWaitlistRow = {
      id: WAITLIST_ID,
      customerName: "Ana",
      customerPhone: "11999999999",
      partySize: 2,
      status: "contacted",
      roomId: "room-1",
      notes: "Mesa perto da janela",
    };
    allowReservationLookup = false;

    const result = await request("POST", "/api/assign/table", {
      source_type: "waitlist",
      source_id: WAITLIST_ID,
      table_id: TABLE_ID,
      reservation_date: "2026-04-16",
      reservation_time: "20:00",
    });

    expect(result.response.status).toBe(500);
    expect(result.body).toEqual({ error: "insert_failed" });
    expect(dbMock.delete).toHaveBeenCalledWith(actualSchema.reservations);
    expect(currentReservationRow).toBeNull();
    expect(currentWaitlistRow).toMatchObject({
      id: WAITLIST_ID,
      status: "contacted",
      roomId: "room-1",
    });
    expect(alertsMock).not.toHaveBeenCalled();
  });
});
