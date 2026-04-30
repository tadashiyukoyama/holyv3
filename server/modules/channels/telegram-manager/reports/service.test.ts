import { describe, expect, it } from "vitest";
import { buildTelegramReportPlan } from "./service";

describe("telegram manager reports", () => {
  it("plans a report for tomorrow in Sao Paulo time", () => {
    const tomorrow = buildTelegramReportPlan("me mostre as reservas de amanha", null, new Date("2026-04-21T16:30:00.000Z"));
    const afterTomorrow = buildTelegramReportPlan("me mostre as reservas de depois de amanha", null, new Date("2026-04-21T16:30:00.000Z"));

    expect(tomorrow?.actions[0]?.kind).toBe("report");
    expect((tomorrow?.actions[0] as { data?: { date?: string } } | undefined)?.data?.date).toBe("2026-04-22");
    expect(afterTomorrow?.actions[0]?.kind).toBe("report");
    expect((afterTomorrow?.actions[0] as { data?: { date?: string } } | undefined)?.data?.date).toBe("2026-04-23");
  });
});
