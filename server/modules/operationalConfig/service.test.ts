import { beforeEach, describe, expect, it, vi } from "vitest";
import { OPERATIONAL_UNITS_CONFIG_KEY, buildDefaultOperationalUnitsConfig } from "../../../shared/operationalConfig";

const state = vi.hoisted(() => {
  const currentSettings: Record<string, string> = {};

  return {
    currentSettings,
    setSettings(next: Record<string, string>) {
      Object.keys(currentSettings).forEach(key => {
        delete currentSettings[key];
      });
      Object.assign(currentSettings, next);
    },
  };
});

vi.mock("../settings/repository", () => ({
  getSettingsMap: vi.fn(async () => state.currentSettings),
  upsertSettings: vi.fn(async () => undefined),
}));

vi.mock("../../content/siteContent", () => ({
  loadSiteContentState: vi.fn(async () => ({
    published: null,
  })),
  findActiveHoursOverride: vi.fn(() => null),
}));

import {
  evaluateReservationAllowance,
  loadReservationOperationalSnapshot,
  loadReservationOperationalWindow,
} from "./service";

function setConfig(config: unknown) {
  state.setSettings({
    [OPERATIONAL_UNITS_CONFIG_KEY]: JSON.stringify(config),
  });
}

function baseConfig() {
  return buildDefaultOperationalUnitsConfig();
}

describe("operational config service", () => {
  beforeEach(() => {
    state.setSettings({});
  });

  it("loads the default Jundiai operational window", async () => {
    const window = await loadReservationOperationalWindow("jundiai", "2026-04-16");

    expect(window.houseKey).toBe("jundiai");
    expect(window.openTime).toBe("11:30");
    expect(window.closeTime).toBe("22:00");
    expect(window.isClosed).toBe(false);
  });

  it("blocks Monday in SCS", async () => {
    const window = await loadReservationOperationalWindow("scs", "2026-04-20");

    expect(window.houseKey).toBe("scs");
    expect(window.isClosed).toBe(true);
    expect(window.label).toBe("Fechado");
  });

  it("allows Thursday in SCS", async () => {
    const result = await evaluateReservationAllowance({
      houseKey: "scs",
      date: "2026-04-23",
      time: "18:00",
      partySize: 4,
    });

    expect(result.allowed).toBe(true);
    expect(result.window.openTime).toBe("17:00");
    expect(result.window.closeTime).toBe("00:00");
  });

  it("allows Sunday lunch in SCS", async () => {
    const result = await evaluateReservationAllowance({
      houseKey: "scs",
      date: "2026-05-17",
      time: "12:30",
      partySize: 4,
    });

    expect(result.allowed).toBe(true);
    expect(result.window.openTime).toBe("12:00");
    expect(result.window.closeTime).toBe("17:00");
  });

  it("blocks Sunday after close in SCS", async () => {
    const result = await evaluateReservationAllowance({
      houseKey: "scs",
      date: "2026-05-17",
      time: "17:30",
      partySize: 4,
    });

    expect(result.allowed).toBe(false);
    expect(result.code).toBe("outside_business_hours");
  });

  it("blocks reservations when the unit is disabled", async () => {
    const config = baseConfig();
    config.units.scs.reservationsEnabled = false;
    setConfig(config);

    const result = await evaluateReservationAllowance({
      houseKey: "scs",
      date: "2026-05-17",
      time: "14:00",
      partySize: 4,
    });

    expect(result.allowed).toBe(false);
    expect(result.code).toBe("house_reservations_blocked");
  });

  it("applies maxPartySize per unit", async () => {
    const config = baseConfig();
    config.units.jundiai.maxPartySize = 10;
    setConfig(config);

    const result = await evaluateReservationAllowance({
      houseKey: "jundiai",
      date: "2026-04-16",
      time: "12:00",
      partySize: 11,
    });

    expect(result.allowed).toBe(false);
    expect(result.code).toBe("party_size_exceeded");
  });

  it("blocks date overrides marked as closed", async () => {
    const config = baseConfig();
    config.units.jundiai.dateOverrides = [
      {
        date: "2026-04-18",
        open: false,
        label: "Fechado especial",
      },
    ];
    setConfig(config);

    const result = await evaluateReservationAllowance({
      houseKey: "jundiai",
      date: "2026-04-18",
      time: "12:00",
      partySize: 4,
    });

    expect(result.allowed).toBe(false);
    expect(result.code).toBe("house_closed_day");
    expect(result.window.label).toContain("Fechado");
  });

  it("uses date override hours instead of weekly hours", async () => {
    const config = baseConfig();
    config.units.jundiai.dateOverrides = [
      {
        date: "2026-04-18",
        open: true,
        openTime: "10:00",
        closeTime: "15:00",
        label: "Horario especial",
      },
    ];
    setConfig(config);

    const window = await loadReservationOperationalWindow("jundiai", "2026-04-18");

    expect(window.openTime).toBe("10:00");
    expect(window.closeTime).toBe("15:00");
    expect(window.label).toBe("Horario especial");
  });

  it("keeps the effective stay minutes from the unit config", async () => {
    const config = baseConfig();
    config.units.jundiai.averageStayMinutes = 75;
    setConfig(config);

    const snapshot = await loadReservationOperationalSnapshot({
      houseKey: "jundiai",
      date: "2026-04-16",
    });

    expect(snapshot.averageStayMinutes).toBe(75);
    expect(snapshot.unit.averageStayMinutes).toBe(75);
  });
});
