import { describe, expect, it } from "vitest";
import {
  buildDefaultOperationalUnitsConfig,
  buildReservationSlots,
  normalizeOperationalTime,
  normalizeOperationalUnitsConfig,
  resolveOperationalWindow,
} from "./operationalConfig";

describe("normalizeOperationalTime", () => {
  it("normalizes HH:mm:ss to HH:mm", () => {
    expect(normalizeOperationalTime("11:30:00")).toBe("11:30");
  });
});

describe("buildDefaultOperationalUnitsConfig", () => {
  it("creates the expected defaults for Jundiai and SCS", () => {
    const config = buildDefaultOperationalUnitsConfig();

    expect(config.version).toBe(1);
    expect(config.units.jundiai.reservationsEnabled).toBe(true);
    expect(config.units.jundiai.maxPartySize).toBe(200);
    expect(config.units.jundiai.averageStayMinutes).toBe(60);
    expect(config.units.jundiai.capacityCapPercent).toBe(100);
    expect(config.units.jundiai.weeklyHours.monday.open).toBe(true);
    expect(config.units.jundiai.weeklyHours.monday.openTime).toBe("11:30");
    expect(config.units.jundiai.weeklyHours.monday.closeTime).toBe("22:00");

    expect(config.units.scs.reservationsEnabled).toBe(true);
    expect(config.units.scs.maxPartySize).toBe(80);
    expect(config.units.scs.weeklyHours.monday.open).toBe(false);
    expect(config.units.scs.weeklyHours.thursday.openTime).toBe("17:00");
    expect(config.units.scs.weeklyHours.sunday.openTime).toBe("12:00");
    expect(config.units.scs.weeklyHours.sunday.closeTime).toBe("17:00");
  });
});

describe("normalizeOperationalUnitsConfig", () => {
  it("preserves legacy hours and legacy reservation blocks", () => {
    const config = normalizeOperationalUnitsConfig(
      {},
      {
        legacyOpenTime: "10:00",
        legacyCloseTime: "23:00",
        legacyAverageStayMinutes: 75,
        reservationsBlocked: {
          jundiai: true,
        },
      },
    );

    expect(config.units.jundiai.reservationsEnabled).toBe(false);
    expect(config.units.jundiai.averageStayMinutes).toBe(75);
    expect(config.units.jundiai.weeklyHours.monday.openTime).toBe("10:00");
    expect(config.units.jundiai.weeklyHours.monday.closeTime).toBe("23:00");
    expect(config.units.scs.averageStayMinutes).toBe(75);
    expect(config.units.scs.reservationsEnabled).toBe(true);
  });
});

describe("resolveOperationalWindow", () => {
  it("builds overnight slots correctly", () => {
    const slots = buildReservationSlots({
      openTime: "17:00",
      closeTime: "00:00",
      openMinutes: 1020,
      closeMinutes: 0,
      label: "Quinta 17h as 00h",
      notes: null,
      isClosed: false,
    });

    expect(slots[0]?.value).toBe("17:00");
    expect(slots.at(-1)?.value).toBe("23:30");
  });

  it("resolves the expected default windows", () => {
    const config = buildDefaultOperationalUnitsConfig();

    const jundiai = resolveOperationalWindow(config, "jundiai", "2026-04-16");
    const scsThursday = resolveOperationalWindow(config, "scs", "2026-04-23");
    const scsSunday = resolveOperationalWindow(config, "scs", "2026-05-17");

    expect(jundiai.openTime).toBe("11:30");
    expect(jundiai.closeTime).toBe("22:00");
    expect(jundiai.isClosed).toBe(false);

    expect(scsThursday.openTime).toBe("17:00");
    expect(scsThursday.closeTime).toBe("00:00");
    expect(scsThursday.isClosed).toBe(false);

    expect(scsSunday.openTime).toBe("12:00");
    expect(scsSunday.closeTime).toBe("17:00");
    expect(scsSunday.isClosed).toBe(false);
  });
});
