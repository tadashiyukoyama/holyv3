import { beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import * as actualSchema from "../db/schema";

const { dbMock, rulesMock, alertMock, reservationRecordMock } = vi.hoisted(() => {
  return {
    dbMock: {
      select: vi.fn(),
      update: vi.fn(),
      insert: vi.fn(),
      delete: vi.fn(),
      transaction: vi.fn(),
    },
    rulesMock: {
      getTableAvailability: vi.fn(),
      isReservationEndingWithinOperatingHours: vi.fn(),
      isWithinOperatingHours: vi.fn(),
      loadReservationEffectiveMinutes: vi.fn(),
      loadReservationOperatingHours: vi.fn(),
      ReservationSlotBusyError: class ReservationSlotBusyError extends Error {},
      upsertReservationCustomer: vi.fn(),
      withReservationDayLock: vi.fn(),
    },
    alertMock: vi.fn().mockResolvedValue(undefined),
    reservationRecordMock: vi.fn(),
  };
});

vi.mock("../db", () => ({
  db: dbMock,
  schema: actualSchema,
}));

vi.mock("../messaging/service", () => ({
  createTelegramAlertSafe: alertMock,
}));

vi.mock("../modules/reservations/rules", () => rulesMock);
vi.mock("../modules/reservations/capacity", () => ({
  getTableAvailability: rulesMock.getTableAvailability,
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
  createReservationRecord: reservationRecordMock,
}));

const { reservationsRouter } = await import("./reservations");

type ReservationRow = typeof actualSchema.reservations.$inferSelect;
type TableRow = typeof actualSchema.tables.$inferSelect;
type WaitlistRow = typeof actualSchema.waitlist.$inferSelect;

const reservationId = "reservation-1";
const tableId = "table-1";
const waitlistId = "waitlist-1";

let committedReservations: ReservationRow[] = [];
let committedTables: TableRow[] = [];
let committedWaitlist: WaitlistRow[] = [];
let selectWaitlistIdHint: string | null = null;

function cloneState() {
  return {
    reservations: structuredClone(committedReservations),
    tables: structuredClone(committedTables),
    waitlist: structuredClone(committedWaitlist),
  };
}

function createQuery(rows: unknown[]) {
  return {
    limit: async (count: number) => rows.slice(0, count),
    then: (resolve: (value: unknown[]) => unknown, reject: (reason?: unknown) => unknown) =>
      Promise.resolve(rows).then(resolve, reject),
  };
}

function buildClient(state: { reservations: ReservationRow[]; tables: TableRow[]; waitlist: WaitlistRow[] }) {
  return {
    select: vi.fn(() => ({
      from: (table: unknown) => ({
        where: () => {
          if (table === actualSchema.reservations) {
            return createQuery(state.reservations);
          }
          if (table === actualSchema.tables) {
            return createQuery(state.tables);
          }
          if (table === actualSchema.waitlist) {
            if (selectWaitlistIdHint) {
              const row = state.waitlist.find(item => item.id === selectWaitlistIdHint);
              return createQuery(row ? [row] : []);
            }
            return createQuery(state.waitlist);
          }
          return createQuery([]);
        },
      }),
    })),
    update: vi.fn((table: unknown) => ({
      set: (payload: Record<string, unknown>) => ({
        where: async () => {
          if (table === actualSchema.reservations) {
            state.reservations = state.reservations.map(row =>
              row.id === reservationId
                ? {
                    ...row,
                    ...payload,
                  }
                : row
            );
          }

          if (table === actualSchema.tables) {
            state.tables = state.tables.map(row =>
              row.id === tableId
                ? {
                    ...row,
                    ...payload,
                  }
                : row
            );
          }

          if (table === actualSchema.waitlist) {
            state.waitlist = state.waitlist.map(row =>
              row.id === waitlistId
                ? {
                    ...row,
                    ...payload,
                  }
                : row
            );
          }
        },
      }),
    })),
    insert: vi.fn((table: unknown) => ({
      values: (payload: Record<string, unknown>) => ({
        $returningId: async () => {
          if (table !== actualSchema.waitlist) return [];

          const inserted = {
            id: waitlistId,
            customerName: String(payload.customerName ?? ""),
            customerPhone: (payload.customerPhone as string | null | undefined) ?? null,
            roomId: (payload.roomId as string | null | undefined) ?? null,
            partySize: Number(payload.partySize ?? 0),
            status: (payload.status as string | undefined) ?? "waiting",
            notes: (payload.notes as string | null | undefined) ?? null,
            createdAt: new Date("2026-04-16T12:00:00.000Z"),
            updatedAt: new Date("2026-04-16T12:00:00.000Z"),
          } as WaitlistRow;
          state.waitlist = [...state.waitlist, inserted];
          selectWaitlistIdHint = inserted.id;
          return [{ id: inserted.id }];
        },
      }),
    })),
    delete: vi.fn(() => ({
      where: async () => undefined,
    })),
  };
}

beforeEach(() => {
  committedReservations = [
    {
      id: reservationId,
      code: "R-QUEUE1",
      customerId: "customer-1",
      customerName: "Ana",
      customerPhone: "11999999999",
      roomId: "room-1",
      reservationDate: "2026-04-16",
      reservationTime: "19:00:00",
      partySize: 4,
      status: "confirmed",
      tableId,
      tableAssignedAt: new Date("2026-04-16T12:00:00.000Z"),
      notes: "nota original",
      source: "manual",
      createdAt: new Date("2026-04-15T12:00:00.000Z"),
      updatedAt: new Date("2026-04-15T12:00:00.000Z"),
    } as ReservationRow,
  ];
  committedTables = [
    {
      id: tableId,
      roomId: "room-1",
      groupId: null,
      code: "T01",
      name: "Mesa 01",
      capacity: 4,
      shape: "round",
      status: "blocked",
      mergeRole: "single",
      isActive: true,
      x: 10,
      y: 10,
      w: 90,
      h: 90,
      rotation: 0,
      notes: null,
      createdAt: new Date("2026-04-15T12:00:00.000Z"),
      updatedAt: new Date("2026-04-15T12:00:00.000Z"),
    } as TableRow,
  ];
  committedWaitlist = [];
  selectWaitlistIdHint = null;
  vi.clearAllMocks();

  dbMock.select.mockImplementation(() => buildClient(cloneState()).select());
  dbMock.update.mockImplementation(() => buildClient(cloneState()).update(actualSchema.reservations));
  dbMock.insert.mockImplementation(() => buildClient(cloneState()).insert(actualSchema.waitlist));
  dbMock.delete.mockImplementation(() => buildClient(cloneState()).delete(actualSchema.reservations));
  dbMock.transaction.mockImplementation(async (handler: (tx: ReturnType<typeof buildClient>) => Promise<unknown>) => {
    const workingState = cloneState();
    const tx = buildClient(workingState);
    const result = await handler(tx as never);
    committedReservations = workingState.reservations;
    committedTables = workingState.tables;
    committedWaitlist = workingState.waitlist;
    return result;
  });

  rulesMock.getTableAvailability.mockResolvedValue({
    avgMinutes: 60,
    selectedMinutes: 1140,
    availability: [
      {
        table: committedTables[0],
        activeReservation: null,
      },
    ],
    availableTables: committedTables,
    availableSeats: 4,
  });
  rulesMock.withReservationDayLock.mockImplementation(async (_date: string, handler: () => Promise<unknown>) => handler());
  rulesMock.upsertReservationCustomer.mockResolvedValue({
    id: "customer-1",
    phone: "11999999999",
    name: "Ana",
  });
});

function createMockRes() {
  const res = {
    statusCode: 200,
    body: null as unknown,
    status(code: number) {
      res.statusCode = code;
      return res;
    },
    json(payload: unknown) {
      res.body = payload;
      return res;
    },
  };
  return res;
}

function getReturnToQueueHandler() {
  const router = reservationsRouter() as any;
  const layer = router.stack.find((entry: any) => entry.route?.path === "/:id/return-to-queue" && entry.route?.methods?.post);
  if (!layer) throw new Error("return-to-queue route not found");
  return layer.route.stack.at(-1).handle as (req: any, res: any) => Promise<unknown>;
}

describe("return-to-queue", () => {
  it("moves a reservation back to the queue and creates a tagged waitlist entry", async () => {
    const handler = getReturnToQueueHandler();
    const req = {
      params: { id: reservationId },
      body: {},
      user: { id: "user-1", email: "user@example.com", role: "admin" },
    } as any;
    const res = createMockRes();

    await handler(req, res);

    expect(res.statusCode).toBe(200);
    expect(res.body).toEqual(
      expect.objectContaining({
        createdWaitlistEntry: true,
        reservation: expect.objectContaining({
          id: reservationId,
          status: "cancelled",
          tableId: null,
        }),
        waitlistEntry: expect.objectContaining({
          id: waitlistId,
          status: "waiting",
          notes: expect.stringContaining(`[return-to-queue:${reservationId}]`),
        }),
      }),
    );
    expect(committedReservations[0].status).toBe("cancelled");
    expect(committedReservations[0].tableId).toBeNull();
    expect(committedTables[0].status).toBe("available");
    expect(committedWaitlist).toHaveLength(1);
    expect(dbMock.transaction).toHaveBeenCalledTimes(1);
  });

  it("reuses an existing waitlist entry instead of duplicating it", async () => {
    committedWaitlist = [
      {
        id: waitlistId,
        customerName: "Ana",
        customerPhone: "11999999999",
        roomId: "room-1",
        partySize: 4,
        status: "waiting",
        notes: `nota antiga\n[return-to-queue:${reservationId}]`,
        createdAt: new Date("2026-04-15T12:00:00.000Z"),
        updatedAt: new Date("2026-04-15T12:00:00.000Z"),
      } as WaitlistRow,
    ];

    const handler = getReturnToQueueHandler();
    const req = {
      params: { id: reservationId },
      body: {},
      user: { id: "user-1", email: "user@example.com", role: "admin" },
    } as any;
    const res = createMockRes();

    await handler(req, res);

    expect(res.statusCode).toBe(200);
    expect(res.body).toEqual(
      expect.objectContaining({
        createdWaitlistEntry: false,
        waitlistEntry: expect.objectContaining({
          id: waitlistId,
        }),
      }),
    );
    expect(committedWaitlist).toHaveLength(1);
    expect(dbMock.insert).not.toHaveBeenCalled();
  });

  it("rejects reservations that are already completed", async () => {
    committedReservations = [
      {
        ...committedReservations[0],
        status: "completed",
      },
    ];

    const handler = getReturnToQueueHandler();
    const req = {
      params: { id: reservationId },
      body: {},
      user: { id: "user-1", email: "user@example.com", role: "admin" },
    } as any;
    const res = createMockRes();

    await handler(req, res);

    expect(res.statusCode).toBe(409);
    expect(res.body).toEqual({ error: "reservation_closed" });
    expect(dbMock.transaction).not.toHaveBeenCalled();
  });
});
