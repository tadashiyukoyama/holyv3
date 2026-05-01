import { describe, expect, it } from "vitest";
import {
  buildAiConciergeDecision,
  canAiConciergeExecuteAction,
  getAiConciergeActionPermission,
  requiresAiConciergeConfirmation,
  requiresAiConciergeHumanHandoff,
} from "./policy";
import { listAiConciergeGuardrails } from "./guardrails";
import {
  hasOpenAiConciergeKey,
  resolveAiConciergeRuntimeMode,
  shouldUseDeterministicAiConciergeFallback,
} from "./fallback";

describe("ai concierge boundary", () => {
  it("keeps critical actions guarded by confirmation or handoff", () => {
    expect(requiresAiConciergeConfirmation("reply")).toBe(false);
    expect(requiresAiConciergeConfirmation("reservation_create")).toBe(true);
    expect(requiresAiConciergeConfirmation("handoff")).toBe(true);
    expect(requiresAiConciergeHumanHandoff("handoff")).toBe(true);
    expect(getAiConciergeActionPermission("handoff")).toBe("handoff");
  });

  it("describes whether an action can proceed safely", () => {
    expect(
      canAiConciergeExecuteAction({
        action: "reservation_cancel",
        confirmationGiven: false,
        policyApproved: false,
        humanHandoffAccepted: false,
      })
    ).toBe(false);

    expect(
      buildAiConciergeDecision({
        action: "reservation_cancel",
        confirmationGiven: true,
        runtimeMode: "deterministic",
      })
    ).toMatchObject({
      action: "reservation_cancel",
      permission: "confirm",
      canProceed: true,
      requiresConfirmation: true,
      requiresHumanHandoff: false,
      runtimeMode: "deterministic",
    });
  });

  it("keeps deterministic fallback active without an OpenAI key", () => {
    expect(hasOpenAiConciergeKey()).toBe(false);
    expect(resolveAiConciergeRuntimeMode()).toBe("deterministic");
    expect(shouldUseDeterministicAiConciergeFallback()).toBe(true);
    expect(shouldUseDeterministicAiConciergeFallback(" test-key ")).toBe(false);
  });

  it("exposes guardrails without leaking secrets", () => {
    const guardrails = listAiConciergeGuardrails();

    expect(guardrails).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ id: "critical-action-confirmation", mandatory: true }),
        expect.objectContaining({ id: "deterministic-fallback", mandatory: true }),
        expect.objectContaining({ id: "no-secret-exposure", mandatory: true }),
      ])
    );
    expect(JSON.stringify(guardrails)).not.toContain("OPENAI_API_KEY");
  });
});
