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
let currentDiningRoomRow: any = null;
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

const operationalMock = vi.hoisted(() => ({
  loadReservationOperationalSnapshot: vi.fn(),
}));

vi.mock("../modules/operationalConfig/service", () => operationalMock);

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
  currentDiningRoomRow = null;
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
  operationalMock.loadReservationOperationalSnapshot.mockReset();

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
  operationalMock.loadReservationOperationalSnapshot.mockImplementation(async (input: { houseKey?: "jundiai" | "scs" | null; date?: string } = {}) => {
    const houseKey = input.houseKey ?? currentDiningRoomRow?.houseKey ?? "jundiai";
    const date = input.date ?? "2026-04-16";
    if (houseKey === "scs") {
      return {
        config: { version: 1, units: {} },
        houseKey: "scs",
        date,
        unit: {
          reservationsEnabled: true,
          maxPartySize: 80,
          averageStayMinutes: 60,
          capacityCapPercent: 100,
          weeklyHours: {},
          dateOverrides: [],
        },
        window: {
          houseKey: "scs",
          date,
          weekday: "thursday",
          openTime: "17:00",
          closeTime: "00:00",
          openMinutes: 1020,
          closeMinutes: 0,
          label: "Quinta · 17h às 00h",
          notes: null,
          isClosed: false,
          source: "weekly",
        },
        averageStayMinutes: 60,
        capacityCapPercent: 100,
      };
    }

    return {
      config: { version: 1, units: {} },
      houseKey: "jundiai",
      date,
      unit: {
        reservationsEnabled: true,
        maxPartySize: 200,
        averageStayMinutes: 60,
        capacityCapPercent: 100,
        weeklyHours: {},
        dateOverrides: [],
      },
      window: {
        houseKey: "jundiai",
        date,
        weekday: "thursday",
        openTime: "11:30",
        closeTime: "22:00",
        openMinutes: 690,
        closeMinutes: 1320,
        label: "Todos os dias · 11h30 às 22h00",
        notes: null,
        isClosed: false,
        source: "weekly",
      },
      averageStayMinutes: 60,
      capacityCapPercent: 100,
    };
  });

  dbMock.select.mockImplementation(() => ({
    from: (table: unknown) => ({
      where: () => ({
        limit: async () => {
          if (table === actualSchema.tables) return currentTableRow ? [currentTableRow] : [];
          if (table === actualSchema.diningRooms) return currentDiningRoomRow ? [currentDiningRoomRow] : [];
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

function setTableRow(options?: { roomId?: string; houseKey?: "jundiai" | "scs"; capacity?: number }) {
  const roomId = options?.roomId ?? "room-1";
  const houseKey = options?.houseKey ?? "jundiai";
  currentTableRow = {
    id: TABLE_ID,
    roomId,
    capacity: options?.capacity ?? 4,
    status: "available",
  };
  currentDiningRoomRow = {
    id: roomId,
    houseKey,
    name: houseKey === "scs" ? "Holy Water Sao Caetano do Sul" : "Holy Water Jundiai",
  };
  rulesMock.getTableAvailability.mockResolvedValue({
    avgMinutes: 60,
    selectedMinutes: 1200,
    availability: [{ table: currentTableRow, activeReservation: null }],
    availableTables: [currentTableRow],
    availableSeats: 4,
  });
}

function makeOperationalSnapshot(options: {
  houseKey?: "jundiai" | "scs";
  date?: string;
  weekday?: string;
  openTime?: string;
  closeTime?: string;
  isClosed?: boolean;
  reservationsEnabled?: boolean;
  maxPartySize?: number;
  averageStayMinutes?: number;
}) {
  const houseKey = options.houseKey ?? "jundiai";
  const date = options.date ?? "2026-04-16";
  return {
    config: { version: 1, units: {} },
    houseKey,
    date,
    unit: {
      reservationsEnabled: options.reservationsEnabled ?? true,
      maxPartySize: options.maxPartySize ?? (houseKey === "scs" ? 80 : 200),
      averageStayMinutes: options.averageStayMinutes ?? 60,
      capacityCapPercent: 100,
      weeklyHours: {},
      dateOverrides: [],
    },
    window: {
      houseKey,
      date,
      weekday: options.weekday ?? "thursday",
      openTime: options.openTime ?? (houseKey === "scs" ? "17:00" : "11:30"),
      closeTime: options.closeTime ?? (houseKey === "scs" ? "00:00" : "22:00"),
      openMinutes: options.openTime ? Number.parseInt(options.openTime.slice(0, 2), 10) * 60 + Number.parseInt(options.openTime.slice(3, 5), 10) : houseKey === "scs" ? 1020 : 690,
      closeMinutes: options.closeTime ? Number.parseInt(options.closeTime.slice(0, 2), 10) * 60 + Number.parseInt(options.closeTime.slice(3, 5), 10) : houseKey === "scs" ? 0 : 1320,
      label: options.isClosed ? "Fechado" : houseKey === "scs" ? "Quinta · 17h às 00h" : "Todos os dias · 11h30 às 22h00",
      notes: null,
      isClosed: options.isClosed ?? false,
      source: "weekly",
    },
    averageStayMinutes: options.averageStayMinutes ?? 60,
    capacityCapPercent: 100,
  };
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

  it("blocks a waitlist assignment in SCS on Monday", async () => {
    setTableRow({ roomId: "room-scs-1", houseKey: "scs" });
    currentWaitlistRow = {
      id: WAITLIST_ID,
      customerName: "Ana",
      customerPhone: "11999999999",
      partySize: 2,
      status: "waiting",
      roomId: "room-scs-1",
      notes: null,
    };
    operationalMock.loadReservationOperationalSnapshot.mockResolvedValueOnce(makeOperationalSnapshot({
      houseKey: "scs",
      date: "2026-05-18",
      weekday: "monday",
      isClosed: true,
    }));

    const result = await request("POST", "/api/assign/table", {
      source_type: "waitlist",
      source_id: WAITLIST_ID,
      table_id: TABLE_ID,
      reservation_date: "2026-05-18",
      reservation_time: "18:00",
    });

    expect(result.response.status).toBe(400);
    expect(result.body).toEqual({ error: "house_closed_day" });
    expect(dbMock.insert).not.toHaveBeenCalled();
  });

  it("allows a waitlist assignment in SCS on Thursday within hours", async () => {
    setTableRow({ roomId: "room-scs-1", houseKey: "scs" });
    currentWaitlistRow = {
      id: WAITLIST_ID,
      customerName: "Ana",
      customerPhone: "11999999999",
      partySize: 2,
      status: "waiting",
      roomId: "room-scs-1",
      notes: null,
    };
    operationalMock.loadReservationOperationalSnapshot.mockResolvedValueOnce(makeOperationalSnapshot({
      houseKey: "scs",
      date: "2026-05-21",
      weekday: "thursday",
      openTime: "17:00",
      closeTime: "00:00",
    }));

    const result = await request("POST", "/api/assign/table", {
      source_type: "waitlist",
      source_id: WAITLIST_ID,
      table_id: TABLE_ID,
      reservation_date: "2026-05-21",
      reservation_time: "18:00",
    });

    expect(result.response.status).toBe(200);
    expect(result.body).toMatchObject({
      ok: true,
      reservation: {
        status: "confirmed",
        tableId: TABLE_ID,
      },
    });
  });

  it("blocks a waitlist assignment in SCS after Sunday close", async () => {
    setTableRow({ roomId: "room-scs-1", houseKey: "scs" });
    currentWaitlistRow = {
      id: WAITLIST_ID,
      customerName: "Ana",
      customerPhone: "11999999999",
      partySize: 2,
      status: "waiting",
      roomId: "room-scs-1",
      notes: null,
    };
    operationalMock.loadReservationOperationalSnapshot.mockResolvedValueOnce(makeOperationalSnapshot({
      houseKey: "scs",
      date: "2026-05-17",
      weekday: "sunday",
      openTime: "12:00",
      closeTime: "17:00",
    }));

    const result = await request("POST", "/api/assign/table", {
      source_type: "waitlist",
      source_id: WAITLIST_ID,
      table_id: TABLE_ID,
      reservation_date: "2026-05-17",
      reservation_time: "17:30",
    });

    expect(result.response.status).toBe(400);
    expect(result.body).toEqual({ error: "outside_business_hours" });
    expect(dbMock.insert).not.toHaveBeenCalled();
  });

  it("allows a reservation assignment in Jundiai within hours", async () => {
    setTableRow({ roomId: "room-jundiai-1", houseKey: "jundiai" });
    currentReservationRow = {
      id: RESERVATION_ID,
      customerName: "Ana",
      customerPhone: "11999999999",
      roomId: "room-jundiai-1",
      partySize: 2,
      status: "confirmed",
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

  it("blocks a reservation assignment outside the unit window", async () => {
    setTableRow({ roomId: "room-jundiai-1", houseKey: "jundiai" });
    currentReservationRow = {
      id: RESERVATION_ID,
      customerName: "Ana",
      customerPhone: "11999999999",
      roomId: "room-jundiai-1",
      partySize: 2,
      status: "confirmed",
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
      reservation_time: "23:30",
    });

    expect(result.response.status).toBe(400);
    expect(result.body).toEqual({ error: "outside_business_hours" });
    expect(dbMock.insert).not.toHaveBeenCalled();
  });

  it("blocks a reservation assignment that would pass the closing time", async () => {
    setTableRow({ roomId: "room-jundiai-1", houseKey: "jundiai" });
    currentReservationRow = {
      id: RESERVATION_ID,
      customerName: "Ana",
      customerPhone: "11999999999",
      roomId: "room-jundiai-1",
      partySize: 2,
      status: "confirmed",
      tableId: null,
      reservationDate: "2026-04-16",
      reservationTime: "19:00",
      notes: null,
    };
    operationalMock.loadReservationOperationalSnapshot.mockResolvedValueOnce(makeOperationalSnapshot({
      houseKey: "jundiai",
      date: "2026-04-16",
      weekday: "thursday",
      openTime: "11:30",
      closeTime: "23:00",
    }));

    const result = await request("POST", "/api/assign/table", {
      source_type: "reservation",
      source_id: RESERVATION_ID,
      table_id: TABLE_ID,
      reservation_date: "2026-04-16",
      reservation_time: "22:30",
    });

    expect(result.response.status).toBe(400);
    expect(result.body).toEqual({ error: "outside_business_hours" });
    expect(dbMock.insert).not.toHaveBeenCalled();
  });

  it("blocks an assignment when the unit is disabled", async () => {
    setTableRow({ roomId: "room-jundiai-1", houseKey: "jundiai" });
    currentWaitlistRow = {
      id: WAITLIST_ID,
      customerName: "Ana",
      customerPhone: "11999999999",
      partySize: 2,
      status: "waiting",
      roomId: "room-jundiai-1",
      notes: null,
    };
    operationalMock.loadReservationOperationalSnapshot.mockResolvedValueOnce(makeOperationalSnapshot({
      houseKey: "jundiai",
      reservationsEnabled: false,
    }));

    const result = await request("POST", "/api/assign/table", {
      source_type: "waitlist",
      source_id: WAITLIST_ID,
      table_id: TABLE_ID,
      reservation_date: "2026-04-16",
      reservation_time: "20:00",
    });

    expect(result.response.status).toBe(409);
    expect(result.body).toEqual({ error: "house_reservations_blocked" });
  });

  it("blocks an assignment above the unit max party size", async () => {
    setTableRow({ roomId: "room-jundiai-1", houseKey: "jundiai" });
    currentWaitlistRow = {
      id: WAITLIST_ID,
      customerName: "Ana",
      customerPhone: "11999999999",
      partySize: 9,
      status: "waiting",
      roomId: "room-jundiai-1",
      notes: null,
    };
    operationalMock.loadReservationOperationalSnapshot.mockResolvedValueOnce(makeOperationalSnapshot({
      houseKey: "jundiai",
      maxPartySize: 8,
    }));

    const result = await request("POST", "/api/assign/table", {
      source_type: "waitlist",
      source_id: WAITLIST_ID,
      table_id: TABLE_ID,
      reservation_date: "2026-04-16",
      reservation_time: "20:00",
    });

    expect(result.response.status).toBe(400);
    expect(result.body).toEqual({ error: "party_size_exceeded" });
    expect(dbMock.insert).not.toHaveBeenCalled();
  });

  it("rejects table availability when the selected table is not available", async () => {
    setTableRow({ roomId: "room-jundiai-1", houseKey: "jundiai" });
    rulesMock.getTableAvailability.mockResolvedValueOnce({
      avgMinutes: 60,
      selectedMinutes: 1200,
      availability: [
        {
          table: {
            id: OTHER_TABLE_ID,
            roomId: "room-jundiai-1",
            capacity: 4,
            status: "available",
          },
          activeReservation: null,
        },
      ],
      availableTables: [],
      availableSeats: 0,
    });
    currentWaitlistRow = {
      id: WAITLIST_ID,
      customerName: "Ana",
      customerPhone: "11999999999",
      partySize: 2,
      status: "waiting",
      roomId: "room-jundiai-1",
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
    expect(result.body).toEqual({ error: "table_unavailable" });
  });

  it("rejects reservation assignments when source and selected table are in different rooms", async () => {
    setTableRow({ roomId: "room-scs-1", houseKey: "scs" });
    currentReservationRow = {
      id: RESERVATION_ID,
      customerName: "Ana",
      customerPhone: "11999999999",
      roomId: "room-jundiai-1",
      partySize: 2,
      status: "confirmed",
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
    expect(result.body).toEqual({ error: "different_room" });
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
