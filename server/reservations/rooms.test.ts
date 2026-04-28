import { describe, expect, it, vi } from "vitest";
import type { TableRow } from "../tables/utils";

vi.mock("../db", () => ({
  db: {
    select: vi.fn(),
    insert: vi.fn(),
    update: vi.fn(),
  },
  schema: {
    diningRooms: {},
    tables: {},
    reservations: {},
    waitlist: {},
  },
}));

const { buildTableSeedPlan } = await import("./rooms");

function makeTable(code: string, x: number, y: number, capacity = 2): TableRow {
  return {
    id: `table-${code}`,
    roomId: "room-scs",
    groupId: null,
    code,
    name: code,
    capacity,
    shape: "round",
    status: "available",
    mergeRole: "single",
    isActive: true,
    x,
    y,
    w: 90,
    h: 90,
    rotation: 0,
    notes: null,
    createdAt: new Date("2026-04-20T12:00:00.000Z"),
    updatedAt: new Date("2026-04-20T12:00:00.000Z"),
  };
}

describe("buildTableSeedPlan", () => {
  it("fills the missing capacity in SCS up to 80 seats without touching existing tables", () => {
    const existingTables = [
      makeTable("01", 68, 51),
      makeTable("02", 198, 48),
      makeTable("03", 340, 52),
    ];

    const plan = buildTableSeedPlan(existingTables, 80, "room-scs");
    const addedCapacity = plan.reduce((sum, table) => sum + table.capacity, 0);

    expect(plan).toHaveLength(19);
    expect(addedCapacity).toBe(74);
    expect(plan[0]?.code).toBe("04");
    expect(plan[plan.length - 1]?.code).toBe("22");
    expect(plan.slice(0, 18).every(table => table.capacity === 4)).toBe(true);
    expect(plan[plan.length - 1]?.capacity).toBe(2);
    expect(plan.every(table => table.roomId === "room-scs")).toBe(true);
    expect(plan[0]?.y).toBeGreaterThan(200);
  });

  it("does not seed tables when the room already meets the target capacity", () => {
    const existingTables = [
      makeTable("01", 68, 51, 4),
      makeTable("02", 198, 48, 4),
    ];

    const plan = buildTableSeedPlan(existingTables, 8, "room-scs");

    expect(plan).toHaveLength(0);
  });
});
