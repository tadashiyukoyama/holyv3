import { beforeEach, describe, expect, it, vi } from "vitest";
import type * as schemaTypes from "../db/schema";

vi.mock("../db", () => ({
  db: {
    select: vi.fn(),
    insert: vi.fn(),
    update: vi.fn(),
  },
  schema: {
    customers: {},
    diningRooms: {},
    reservations: {},
    settings: {},
    tables: {},
  },
}));

vi.mock("../content/siteContent", () => ({
  findActiveHoursOverride: vi.fn(() => null),
  loadSiteContentState: vi.fn(async () => ({
    published: null,
  })),
}));

const { db, schema } = await import("../db");
const {
  isReservationEndingWithinOperatingHours,
  isSCSReservationDateAllowed,
  loadReservationOperatingHours,
  upsertReservationCustomer,
} = await import("./rules");

type CustomerRow = typeof schemaTypes.customers.$inferSelect;

describe("isSCSReservationDateAllowed", () => {
  it("allows Thursday reservations in Sao Caetano do Sul", () => {
    expect(isSCSReservationDateAllowed("2026-04-23")).toBe(true);
  });

  it("rejects Tuesday reservations in Sao Caetano do Sul", () => {
    expect(isSCSReservationDateAllowed("2026-04-21")).toBe(false);
  });
});

describe("loadReservationOperatingHours", () => {
  it("uses the special Sunday schedule for SCS", async () => {
    vi.mocked(db.select).mockReturnValueOnce({
      from: () => ({
        where: async () => [
          { key: "horario_abertura", value: "11:30" },
          { key: "horario_fechamento", value: "23:00" },
        ],
      }),
    } as never);

    const hours = await loadReservationOperatingHours("2026-05-17", "scs");

    expect(hours?.openTime).toBe("12:00");
    expect(hours?.closeTime).toBe("17:00");
    expect(hours?.label).toContain("Domingo");
    expect(hours?.label).toContain("12h");
    expect(hours?.label).toContain("17h");
  });
});

describe("isReservationEndingWithinOperatingHours", () => {
  it("accepts a reservation that ends exactly at closing time", () => {
    expect(
      isReservationEndingWithinOperatingHours(
        "22:00",
        {
          openTime: "11:30",
          closeTime: "23:00",
          openMinutes: 690,
          closeMinutes: 1380,
        },
        60,
      ),
    ).toBe(true);
  });

  it("rejects a reservation that would pass the closing time", () => {
    expect(
      isReservationEndingWithinOperatingHours(
        "22:30",
        {
          openTime: "11:30",
          closeTime: "23:00",
          openMinutes: 690,
          closeMinutes: 1380,
        },
        60,
      ),
    ).toBe(false);
  });
});

describe("upsertReservationCustomer", () => {
  const existingCustomer: CustomerRow = {
    id: "customer-existing",
    name: "Ana",
    company: null,
    phone: null,
    notes: "cliente antigo",
    historySummary: "histórico antigo",
    lastContactAt: null,
    lastChannel: null,
    lastSector: null,
    createdAt: new Date("2026-04-01T12:00:00.000Z"),
    updatedAt: new Date("2026-04-01T12:00:00.000Z"),
  };

  let customers: CustomerRow[];

  beforeEach(() => {
    vi.clearAllMocks();
    customers = [structuredClone(existingCustomer)];
    vi.mocked(db.insert).mockImplementation(() => ({
      values: (payload: Record<string, unknown>) => ({
        $returningId: async () => {
          const inserted = {
            id: "customer-new",
            name: String(payload.name ?? ""),
            company: null,
            phone: (payload.phone as string | null | undefined) ?? null,
            notes: (payload.notes as string | null | undefined) ?? null,
            historySummary: (payload.historySummary as string | null | undefined) ?? null,
            lastContactAt: (payload.lastContactAt as Date | null | undefined) ?? null,
            lastChannel: (payload.lastChannel as string | null | undefined) ?? null,
            lastSector: (payload.lastSector as string | null | undefined) ?? null,
            createdAt: new Date("2026-04-16T12:00:00.000Z"),
            updatedAt: new Date("2026-04-16T12:00:00.000Z"),
          } satisfies CustomerRow;
          customers = [...customers, inserted];
          return [{ id: inserted.id }];
        },
      }),
    }) as never);

    vi.mocked(db.update).mockImplementation(() => ({
      set: (payload: Record<string, unknown>) => ({
        where: async () => {
          customers = customers.map(customer =>
            customer.id === existingCustomer.id
              ? {
                  ...customer,
                  ...payload,
                }
              : customer
          );
        },
      }),
    }) as never);
  });

  it("creates a new customer when phone is missing even if a same-name customer exists", async () => {
    vi.mocked(db.select).mockImplementation(() => ({
      from: (table: unknown) => ({
        where: () => ({
          limit: async () => (table === schema.customers ? customers.slice(-1) : []),
        }),
      }),
    }) as never);

    const result = await upsertReservationCustomer("Ana", null, "mesa da janela");

    expect(result?.id).toBe("customer-new");
    expect(result?.phone).toBeNull();
    expect(vi.mocked(db.select)).toHaveBeenCalledTimes(1);
    expect(vi.mocked(db.update)).not.toHaveBeenCalled();
    expect(vi.mocked(db.insert)).toHaveBeenCalledTimes(1);
  });

  it("updates an existing customer when the normalized phone matches", async () => {
    customers = [
      {
        ...existingCustomer,
        phone: "11999999999",
      },
    ];

    vi.mocked(db.select).mockImplementation(() => ({
      from: (table: unknown) => ({
        where: () => ({
          limit: async () => {
            if (table !== schema.customers) return [];
            return [customers[0]];
          },
        }),
      }),
    }) as never);

    const result = await upsertReservationCustomer("Ana Souza", "(11) 99999-9999", "updated note");

    expect(result?.id).toBe(existingCustomer.id);
    expect(result?.name).toBe("Ana Souza");
    expect(result?.phone).toBe("5511999999999");
    expect(vi.mocked(db.insert)).not.toHaveBeenCalled();
    expect(vi.mocked(db.update)).toHaveBeenCalledTimes(1);
  });
});
