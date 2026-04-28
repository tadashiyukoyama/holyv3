import { describe, expect, it } from "vitest";
import { buildReservationBridgeContext, buildReservationChatPrompt } from "@/lib/chatBridge";

describe("chatBridge", () => {
  it("keeps the reservation id in the hidden bridge context", () => {
    const context = buildReservationBridgeContext({
      language: "pt",
      attempt: {
        clientName: "Cesar Yukoyama",
        clientPhone: "11554556666",
        clientEmail: "cesar@example.com",
        roomLabel: "Holy Water Jundiaí",
        houseKey: "jundiai",
        date: "2026-04-21",
        time: "20:30",
        partySize: 2,
      },
      outcome: { kind: "success", reservationId: "res_123" },
    });

    expect(context.reservationId).toBe("res_123");
    expect(context.outcome.kind).toBe("success");
    expect(
      buildReservationChatPrompt({
        language: "pt",
        attempt: {
          clientName: "Cesar Yukoyama",
          clientPhone: "11554556666",
          roomLabel: "Holy Water Jundiaí",
          date: "2026-04-21",
          time: "20:30",
          partySize: 2,
        },
        outcome: { kind: "success" },
      })
    ).toBe("Pode confirmar?");
  });
});
