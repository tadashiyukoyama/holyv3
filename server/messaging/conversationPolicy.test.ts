import { describe, expect, it } from "vitest";
import { buildPublicConversationPolicy } from "./conversationPolicy";

describe("conversation policy", () => {
  it("exposes confirmationRequired from the analysis contract", () => {
    const policy = buildPublicConversationPolicy({
      analysis: {
        shouldHandoff: false,
        action: "reservation_create",
        intent: "reservation",
        shouldClarify: false,
        clarificationType: "none",
        house: { key: "jundiai", confidence: 0.9, evidence: [] },
        serviceSector: "reservation",
        confirmationRequired: true,
      } as any,
      conversationMetadata: null,
      recentMessages: [],
      conversationHouseKey: null,
    });

    expect(policy.route).toBe("reservation");
    expect(policy.confirmationRequired).toBe(true);
  });
});
