import { describe, expect, it } from "vitest";
import { buildBrazilianPhoneSearchValues, normalizeBrazilianPhone, normalizePhone } from "./phone";

describe("brazilian phone normalization", () => {
  it("canonicalizes the common BR phone variants to the same identity", () => {
    expect(normalizeBrazilianPhone("+5511777700123")).toBe("5511777700123");
    expect(normalizeBrazilianPhone("5511777700123")).toBe("5511777700123");
    expect(normalizeBrazilianPhone("11 77770-0123")).toBe("5511777700123");
    expect(normalizeBrazilianPhone("11777700123")).toBe("5511777700123");
    expect(normalizePhone("(11) 77770-0123")).toBe("5511777700123");
  });

  it("keeps both canonical and legacy lookup variants available for dedupe", () => {
    expect(buildBrazilianPhoneSearchValues("11 77770-0123")).toEqual(
      expect.arrayContaining(["11777700123", "5511777700123"])
    );
  });
});
