import { describe, expect, it } from "vitest";
import { formatBusinessDateLabel, toBusinessISODate } from "../../shared/businessDate";

describe("business date helpers", () => {
  it("formats Sao Paulo ISO dates across UTC boundaries", () => {
    expect(toBusinessISODate(new Date("2026-04-30T02:30:00Z"))).toBe("2026-04-29");
    expect(toBusinessISODate(new Date("2026-04-30T03:30:00Z"))).toBe("2026-04-30");
  });

  it("formats the business label in Sao Paulo time", () => {
    expect(formatBusinessDateLabel(new Date("2026-04-29T12:00:00Z"))).toBe("quarta-feira, 29 de abril de 2026");
  });
});
