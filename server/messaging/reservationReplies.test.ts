import { describe, expect, it, vi } from "vitest";

vi.mock("./conversationHelpers", () => ({
  normalizeFlowText: (value: string) => value.toLowerCase().trim(),
}));

import { buildReservationRecoveryReply } from "./reservationReplies";

describe("buildReservationRecoveryReply", () => {
  it("apologizes when SCS reservations are temporarily blocked", () => {
    const reply = buildReservationRecoveryReply(
      {
        name: "Cesar",
        houseKey: "scs",
      },
      "house_reservations_blocked",
      "Cesar",
      null
    );

    expect(reply).toContain("Sinto muito");
    expect(reply).toContain("temporariamente indisponiveis");
    expect(reply).toContain("outra unidade");
  });

  it("explains the allowed time window when the reservation is outside business hours", () => {
    const reply = buildReservationRecoveryReply(
      {
        name: "Cesar",
        houseKey: "scs",
      },
      "outside_business_hours",
      "Cesar",
      {
        open: "12:00",
        close: "17:00",
        label: "Domingo · 12h às 17h",
      }
    );

    expect(reply).toContain("horario de funcionamento");
    expect(reply).toContain("Domingo · 12h às 17h");
    expect(reply).toContain("continuo a reserva dentro desse horario");
  });

  it("explains the allowed reservation days for SCS and references Sunday hours", () => {
    const reply = buildReservationRecoveryReply(
      {
        name: "Cesar",
        houseKey: "scs",
      },
      "house_closed_day",
      "Cesar",
      {
        allowedDaysLabel: "quinta a domingo",
        sundayOpen: "12:00",
        sundayClose: "17:00",
      }
    );

    expect(reply).toContain("quinta a domingo");
    expect(reply).toContain("12h00 às 17h00");
    expect(reply).toContain("sigo com uma reserva dentro desses dias e horarios");
  });
});
