import { describe, expect, it, vi } from "vitest";

vi.mock("../db", () => ({
  db: {
    select: vi.fn(),
  },
  schema: {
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

const { db } = await import("../db");
const {
  isReservationEndingWithinOperatingHours,
  isSCSReservationDateAllowed,
  loadReservationOperatingHours,
} = await import("./rules");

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
