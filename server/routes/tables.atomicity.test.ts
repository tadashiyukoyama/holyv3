import { beforeEach, describe, expect, it, vi } from "vitest";
import * as actualSchema from "../db/schema";

const { dbMock, rulesMock } = vi.hoisted(() => {
  return {
    dbMock: {
      select: vi.fn(),
      insert: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
      transaction: vi.fn(),
    },
    rulesMock: {
      getTableAvailability: vi.fn(),
    },
  };
});

type TableRow = typeof actualSchema.tables.$inferSelect;
type GroupRow = typeof actualSchema.tableGroups.$inferSelect;

const anchorId = "11111111-1111-4111-8111-111111111111";
const memberId = "22222222-2222-4222-8222-222222222222";
const groupId = "33333333-3333-4333-8333-333333333333";

let committedTables: TableRow[] = [];
let committedGroups: GroupRow[] = [];
let selectCallCount = 0;
let tableUpdateCallCount = 0;

function cloneState() {
  return {
    tables: structuredClone(committedTables),
    tableGroups: structuredClone(committedGroups),
  };
}

function createQuery(rows: unknown[]) {
  return {
    limit: async (count: number) => rows.slice(0, count),
    then: (resolve: (value: unknown[]) => unknown, reject: (reason?: unknown) => unknown) =>
      Promise.resolve(rows).then(resolve, reject),
  };
}

function buildClient(state: { tables: TableRow[]; tableGroups: GroupRow[] }, shouldFailOnSecondTableUpdate = false) {
  return {
    select: vi.fn(() => ({
      from: (table: unknown) => ({
        where: () => {
          if (table === actualSchema.tables) {
            const rows =
              selectCallCount === 0
                ? state.tables.filter(row => row.id === anchorId)
                : selectCallCount === 1
                  ? state.tables.filter(row => row.id === memberId)
                  : state.tables.filter(row => row.id === anchorId);
            selectCallCount += 1;
            return createQuery(rows);
          }

          if (table === actualSchema.tableGroups) {
            return createQuery(state.tableGroups.filter(row => row.id === groupId));
          }

          return createQuery([]);
        },
      }),
    })),
    insert: vi.fn((table: unknown) => ({
      values: (payload: Record<string, unknown>) => ({
        $returningId: async () => {
          if (table === actualSchema.tableGroups) {
            state.tableGroups.push({
              id: groupId,
              roomId: payload.roomId ?? null,
              anchorTableId: payload.anchorTableId ?? null,
              name: payload.name ?? null,
              snapshot: payload.snapshot ?? [],
              createdAt: new Date(),
              updatedAt: new Date(),
            } as GroupRow);
            return [{ id: groupId }];
          }
          return [];
        },
      }),
    })),
    update: vi.fn((table: unknown) => ({
      set: (payload: Record<string, unknown>) => ({
        where: async () => {
          if (table !== actualSchema.tables) return undefined;

          tableUpdateCallCount += 1;
          if (shouldFailOnSecondTableUpdate && tableUpdateCallCount === 2) {
            throw new Error("simulated_table_update_failure");
          }

          const targetIndex =
            tableUpdateCallCount === 1
              ? state.tables.findIndex(row => row.id === anchorId)
              : state.tables.findIndex(row => row.id === memberId);
          if (targetIndex >= 0) {
            state.tables[targetIndex] = {
              ...state.tables[targetIndex],
              ...payload,
            };
          }
          return undefined;
        },
      }),
    })),
    delete: vi.fn(() => ({
      where: async () => undefined,
    })),
  };
}

vi.mock("../db", () => ({
  db: dbMock,
  schema: actualSchema,
}));

vi.mock("../reservations/rules", () => ({
  getTableAvailability: rulesMock.getTableAvailability,
}));

const { tablesRouter } = await import("./tables");

beforeEach(() => {
  committedTables = [
    {
      id: anchorId,
      roomId: "room-1",
      groupId: null,
      code: "T01",
      name: "Mesa 01",
      capacity: 2,
      shape: "round",
      status: "available",
      mergeRole: "single",
      isActive: true,
      x: 10,
      y: 10,
      w: 90,
      h: 90,
      rotation: 0,
      notes: null,
      createdAt: new Date("2026-04-01T12:00:00.000Z"),
      updatedAt: new Date("2026-04-01T12:00:00.000Z"),
    } as TableRow,
    {
      id: memberId,
      roomId: "room-1",
      groupId: null,
      code: "T02",
      name: "Mesa 02",
      capacity: 2,
      shape: "round",
      status: "available",
      mergeRole: "single",
      isActive: true,
      x: 120,
      y: 10,
      w: 90,
      h: 90,
      rotation: 0,
      notes: null,
      createdAt: new Date("2026-04-01T12:00:00.000Z"),
      updatedAt: new Date("2026-04-01T12:00:00.000Z"),
    } as TableRow,
  ];
  committedGroups = [];
  selectCallCount = 0;
  tableUpdateCallCount = 0;

  dbMock.select.mockImplementation(() => buildClient(cloneState()).select());
  dbMock.insert.mockImplementation(() => buildClient(cloneState()).insert(actualSchema.tableGroups));
  dbMock.update.mockImplementation(() => buildClient(cloneState()).update(actualSchema.tables));
  dbMock.delete.mockImplementation(() => buildClient(cloneState()).delete(actualSchema.tables));
  dbMock.transaction.mockImplementation(async (handler: (tx: ReturnType<typeof buildClient>) => Promise<unknown>) => {
    const workingState = cloneState();
    const tx = buildClient(workingState, true);
    const result = await handler(tx as never);
    committedTables = workingState.tables;
    committedGroups = workingState.tableGroups;
    return result;
  });
  rulesMock.getTableAvailability.mockResolvedValue({
    avgMinutes: 60,
    selectedMinutes: 1200,
    availability: committedTables.map(table => ({ table, activeReservation: null })),
    availableTables: committedTables,
    availableSeats: 4,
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

describe("tables atomicity", () => {
  it("rolls back merge when a later write fails", async () => {
    const beforeTables = structuredClone(committedTables);
    const beforeGroups = structuredClone(committedGroups);

    const router = tablesRouter() as any;
    const mergeLayer = router.stack.find((layer: any) => layer.route?.path === "/:id/merge" && layer.route?.methods?.post);
    if (!mergeLayer) throw new Error("merge route not found");
    const mergeHandler = mergeLayer.route.stack.at(-1).handle as (req: any, res: any) => Promise<unknown>;

    const req = {
      params: { id: anchorId },
      body: {
        memberTableIds: [memberId],
        reservationDate: "2026-04-16",
        reservationTime: "20:00",
      },
      user: { id: "user-1", email: "user@example.com", role: "admin" },
      query: {},
    } as any;
    const res = createMockRes();

    await expect(mergeHandler(req, res)).rejects.toThrow("simulated_table_update_failure");

    expect(committedTables).toEqual(beforeTables);
    expect(committedGroups).toEqual(beforeGroups);
    expect(dbMock.transaction).toHaveBeenCalledTimes(1);
    expect(tableUpdateCallCount).toBe(2);
    expect(res.statusCode).toBe(200);
    expect(res.body).toBeNull();
  });
});
