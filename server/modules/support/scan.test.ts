import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import * as actualSchema from "../../db/schema";

type SupportScanState = {
  settingsRows: Array<Record<string, unknown>>;
  channelsRows: Array<Record<string, unknown>>;
  tablesRows: Array<Record<string, unknown>>;
  orphanRows: Array<{ c: number }>;
  counts: {
    reservations: number;
    waitlist: number;
    customers: number;
  };
};

const defaultState: SupportScanState = {
  settingsRows: [],
  channelsRows: [],
  tablesRows: [],
  orphanRows: [{ c: 0 }],
  counts: {
    reservations: 0,
    waitlist: 0,
    customers: 0,
  },
};

let state: SupportScanState = structuredClone(defaultState);

const { dbMock } = vi.hoisted(() => ({
  dbMock: {
    select: vi.fn(),
    $count: vi.fn(),
  },
}));

vi.mock("../../db", () => ({
  db: dbMock,
  schema: actualSchema,
}));

function configureSupportDb(next?: Partial<SupportScanState>) {
  state = {
    settingsRows: next?.settingsRows ?? defaultState.settingsRows,
    channelsRows: next?.channelsRows ?? defaultState.channelsRows,
    tablesRows: next?.tablesRows ?? defaultState.tablesRows,
    orphanRows: next?.orphanRows ?? defaultState.orphanRows,
    counts: {
      reservations: next?.counts?.reservations ?? defaultState.counts.reservations,
      waitlist: next?.counts?.waitlist ?? defaultState.counts.waitlist,
      customers: next?.counts?.customers ?? defaultState.counts.customers,
    },
  };

  dbMock.select.mockImplementation((projection?: any) => {
    return {
      from(table: any) {
        if (projection) {
          return {
            leftJoin: () => ({
              where: async () => state.orphanRows,
            }),
          };
        }

        if (table === actualSchema.settings) return Promise.resolve(state.settingsRows);
        if (table === actualSchema.messagingChannels) return Promise.resolve(state.channelsRows);
        if (table === actualSchema.tables) {
          return {
            where: async () => state.tablesRows,
          };
        }

        return Promise.resolve([]);
      },
    };
  });

  dbMock.$count.mockImplementation(async (table: any) => {
    if (table === actualSchema.reservations) return state.counts.reservations;
    if (table === actualSchema.waitlist) return state.counts.waitlist;
    if (table === actualSchema.customers) return state.counts.customers;
    return 0;
  });
}

beforeEach(() => {
  dbMock.select.mockReset();
  dbMock.$count.mockReset();
  configureSupportDb();
});

afterAll(() => {
  dbMock.select.mockReset();
  dbMock.$count.mockReset();
});

describe("support scan boundary", () => {
  it("scans operational state without writes", async () => {
    configureSupportDb({
      settingsRows: [{ key: "whatsapp_enabled", value: "true" }],
      channelsRows: [{ code: "whatsapp", kind: "public", enabled: true }],
      tablesRows: [
        {
          id: "table-1",
          roomId: null,
          code: "T1",
          name: "Mesa 1",
          capacity: 4,
          shape: "square",
          status: "available",
          isActive: true,
          mergeRole: "single",
          x: 0,
          y: 0,
          w: 10,
          h: 10,
          rotation: 0,
          notes: null,
        },
        {
          id: "table-2",
          roomId: null,
          code: "T2",
          name: "Mesa 2",
          capacity: 4,
          shape: "square",
          status: "available",
          isActive: true,
          mergeRole: "member",
          x: 20,
          y: 0,
          w: 10,
          h: 10,
          rotation: 0,
          notes: null,
        },
      ],
      counts: { reservations: 3, waitlist: 2, customers: 5 },
      orphanRows: [{ c: 1 }],
    });

    const result = await import("./scan").then(mod => mod.scanSupportState());

    expect(result.counts).toMatchObject({
      tables: 1,
      reservations: 3,
      waitlist: 2,
      customers: 5,
      channels: 1,
      activeChannels: 1,
    });
    expect(result.alerts).toEqual(expect.arrayContaining([expect.objectContaining({ level: "warn" })]));
  });
});
