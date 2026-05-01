import { describe, expect, it } from "vitest";
import {
  buildAiToolPolicyDecision,
  classifyAiToolPolicyCategory,
  listAiToolPolicyRules,
  normalizeAiToolPolicySubject,
} from "./policy";

describe("ai tool policy boundary", () => {
  it("classifies informative actions as suggestion-only", () => {
    const decision = buildAiToolPolicyDecision({ action: "reply" });

    expect(normalizeAiToolPolicySubject(" Reply ")).toBe("reply");
    expect(classifyAiToolPolicyCategory({ action: "faq" })).toBe("informational");
    expect(decision).toMatchObject({
      subject: "reply",
      category: "informational",
      permission: "suggest",
      suggestionOnly: true,
      requiresConfirmation: false,
      requiresHumanHandoff: false,
      requiresTelegramApproval: false,
      canProceed: true,
      isWriteAction: false,
    });
  });

  it("keeps reservation, cancellation, handoff and administrative actions gated", () => {
    expect(
      buildAiToolPolicyDecision({
        action: "reservation_create",
      })
    ).toMatchObject({
      category: "reservation",
      permission: "confirm",
      requiresConfirmation: true,
      canProceed: false,
      isWriteAction: true,
    });

    expect(
      buildAiToolPolicyDecision({
        action: "reservation_cancel",
        strongConfirmationGiven: true,
      })
    ).toMatchObject({
      category: "cancellation",
      permission: "confirm",
      requiresConfirmation: true,
      canProceed: true,
      isWriteAction: true,
    });

    expect(
      buildAiToolPolicyDecision({
        action: "handoff",
      })
    ).toMatchObject({
      category: "handoff",
      permission: "handoff",
      requiresHumanHandoff: true,
      canProceed: false,
      isWriteAction: false,
    });

    expect(
      buildAiToolPolicyDecision({
        action: "manager_task",
        telegramApprovalGiven: true,
      })
    ).toMatchObject({
      category: "administrative",
      permission: "approval",
      requiresTelegramApproval: true,
      canProceed: true,
      isWriteAction: true,
    });
  });

  it("blocks unknown actions until policy or a human reviews them", () => {
    expect(classifyAiToolPolicyCategory({ action: "unmapped_tool" })).toBe("unknown");
    expect(
      buildAiToolPolicyDecision({
        action: "unmapped_tool",
      })
    ).toMatchObject({
      category: "unknown",
      permission: "block",
      suggestionOnly: false,
      canProceed: false,
      isWriteAction: false,
    });
  });

  it("exposes a pure rules table without secrets", () => {
    const rules = listAiToolPolicyRules();

    expect(rules).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ category: "informational", permission: "suggest" }),
        expect.objectContaining({ category: "reservation", permission: "confirm" }),
        expect.objectContaining({ category: "cancellation", permission: "confirm" }),
        expect.objectContaining({ category: "handoff", permission: "handoff" }),
        expect.objectContaining({ category: "administrative", permission: "approval" }),
        expect.objectContaining({ category: "unknown", permission: "block" }),
      ])
    );
    expect(JSON.stringify(rules)).not.toContain("OPENAI_API_KEY");
  });
});
