import { describe, expect, it } from "vitest";
import { hasUnreadInbound, matchesConversationOperationalFilter, shouldPlayInboundSound } from "../../client/src/lib/messagingUi";

describe("messaging UI operational contract", () => {
  it("detects unread inbound conversations without requiring a refresh", () => {
    expect(
      hasUnreadInbound({
        lastIncomingAt: "2026-04-22T20:01:00.000Z",
        lastOutgoingAt: "2026-04-22T20:00:00.000Z",
      })
    ).toBe(true);

    expect(
      hasUnreadInbound(
        {
          lastIncomingAt: "2026-04-22T20:01:00.000Z",
          lastOutgoingAt: "2026-04-22T20:00:00.000Z",
        },
        true
      )
    ).toBe(false);
  });

  it("filters operational queues for human, failed and queued conversations", () => {
    expect(matchesConversationOperationalFilter({ status: "needs_human" }, "needs_human")).toBe(true);
    expect(matchesConversationOperationalFilter({ hasFailedOutbound: true }, "delivery_failed")).toBe(true);
    expect(matchesConversationOperationalFilter({ hasQueuedOutbound: true }, "delivery_queued")).toBe(true);
    expect(matchesConversationOperationalFilter({ status: "open" }, "needs_human")).toBe(false);
  });

  it("only plays the notification sound for inbound messages when enabled", () => {
    expect(shouldPlayInboundSound({ direction: "inbound" }, true)).toBe(true);
    expect(shouldPlayInboundSound({ direction: "outbound" }, true)).toBe(false);
    expect(shouldPlayInboundSound({ direction: "inbound" }, false)).toBe(false);
  });
});
