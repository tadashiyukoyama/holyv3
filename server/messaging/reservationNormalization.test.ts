import { afterEach, describe, expect, it, vi } from "vitest";
import {
  normalizeReservationDateValue,
  normalizeReservationDraftValues,
  normalizeReservationPartySizeValue,
  normalizeReservationTimeValue,
} from "./reservationNormalization";

describe("reservation normalization", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("normalizes natural language reservation values", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-04-19T12:00:00-03:00"));

    const normalized = normalizeReservationDraftValues({
      message: "sera amanha ao meio dia 5 pessoas",
      date: "amanha",
      time: null,
      partySize: null,
    });

    expect(normalized.date).toBe("2026-04-20");
    expect(normalized.time).toBe("12:00:00");
    expect(normalized.partySize).toBe(5);
  });

  it("keeps explicit formats canonical", () => {
    const referenceDate = new Date("2026-04-19T12:00:00-03:00");

    expect(normalizeReservationDateValue("quero reservar amanha", "amanha", referenceDate)).toBe("2026-04-20");
    expect(normalizeReservationTimeValue("ao meio dia", null, true)).toBe("12:00:00");
    expect(normalizeReservationPartySizeValue("eu e mais 4 amigos", null, true)).toBe(5);
  });

  it("extracts a day and month embedded in the same reservation sentence", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-04-24T14:00:00-03:00"));

    const normalized = normalizeReservationDraftValues({
      message: "2 pessoas 24/04 20:30",
      date: null,
      time: null,
      partySize: null,
    });

    expect(normalized.date).toBe("2026-04-24");
    expect(normalized.time).toBe("20:30:00");
    expect(normalized.partySize).toBe(2);
  });
});
