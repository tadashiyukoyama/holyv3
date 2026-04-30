import { beforeEach, describe, expect, it, vi } from "vitest";

const { rulesMock } = vi.hoisted(() => ({
  rulesMock: {
    withReservationDayLock: vi.fn(),
  },
}));

vi.mock("../../reservations/rules", () => ({
  withReservationDayLock: rulesMock.withReservationDayLock,
}));

import { runAssignTransaction } from "./transaction";

beforeEach(() => {
  rulesMock.withReservationDayLock.mockReset();
});

describe("runAssignTransaction", () => {
  it("delegates to the reservation-day lock helper", async () => {
    const handler = vi.fn().mockResolvedValue("ok");
    rulesMock.withReservationDayLock.mockImplementation(async (date: string, fn: () => Promise<string>) => {
      expect(date).toBe("2026-04-16");
      return fn();
    });

    const result = await runAssignTransaction("2026-04-16", handler);

    expect(result).toBe("ok");
    expect(rulesMock.withReservationDayLock).toHaveBeenCalledTimes(1);
    expect(rulesMock.withReservationDayLock).toHaveBeenCalledWith("2026-04-16", handler);
    expect(handler).toHaveBeenCalledTimes(1);
  });
});
