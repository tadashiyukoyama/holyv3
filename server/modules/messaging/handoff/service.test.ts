import { describe, expect, it } from "vitest";
import { isConversationCloseIntent, shouldAutoReleaseHumanHandoff, shouldBypassHumanHandoffForMessage } from "./service";

describe("handoff service", () => {
  it("releases needs_human conversations after ten minutes", () => {
    const now = new Date("2026-04-21T20:00:00Z");

    const released = shouldAutoReleaseHumanHandoff(
      {
        status: "needs_human",
        metadata: {
          handoffRequestedAt: "2026-04-21T19:49:59Z",
        },
      },
      now
    );

    expect(released.shouldRelease).toBe(true);
    expect(released.requestedAt).toBe("2026-04-21T19:49:59.000Z");
  });

  it("keeps still-active handoffs on hold", () => {
    const now = new Date("2026-04-21T20:00:00Z");

    const active = shouldAutoReleaseHumanHandoff(
      {
        status: "needs_human",
        metadata: {
          handoffRequestedAt: "2026-04-21T19:55:30Z",
        },
      },
      now
    );

    expect(active.shouldRelease).toBe(false);
    expect(active.reason).toBe("still_active");
  });

  it("does not release conversations that are not in human handoff", () => {
    expect(
      shouldAutoReleaseHumanHandoff(
        {
          status: "open",
          metadata: {
            handoffRequestedAt: "2026-04-21T19:49:59Z",
          },
        },
        new Date("2026-04-21T20:00:00Z")
      ).reason
    ).toBe("not_needs_human");
  });

  it("keeps general questions on the bot path", () => {
    expect(shouldBypassHumanHandoffForMessage("quero ver o cardapio", null)).toBe(true);
    expect(shouldBypassHumanHandoffForMessage("oi", null)).toBe(true);
  });

  it("keeps sensitive sectors on the human handoff path", () => {
    expect(shouldBypassHumanHandoffForMessage("preciso falar com financeiro", null)).toBe(false);
    expect(shouldBypassHumanHandoffForMessage("quero falar com humano", null)).toBe(false);
  });

  it("recognizes close intents used by the conversation status flow", () => {
    expect(isConversationCloseIntent("encerrar conversa")).toBe(true);
    expect(isConversationCloseIntent("quero continuar")).toBe(false);
  });
});
