import { describe, expect, it } from "vitest";
import { buildPremiumClarificationFallbackReply, buildPremiumHelpFallbackReply } from "./fallbackReplies";

describe("fallback replies", () => {
  it("keeps the general help fallback warm and premium", () => {
    const reply = buildPremiumHelpFallbackReply(null);
    expect(reply).toContain("Holy Water");
    expect(reply).toContain("conduzo");
  });

  it("offers a next step when the house is known", () => {
    const reply = buildPremiumHelpFallbackReply("Cesar", "Jundiai");
    expect(reply).toContain("Cesar");
    expect(reply).toContain("cardapio");
    expect(reply).toContain("horarios");
    expect(reply).toContain("O que faz mais sentido");
  });

  it("keeps clarification replies short and human", () => {
    const reply = buildPremiumClarificationFallbackReply("Cesar", "Qual dia voce quer?");
    expect(reply).toContain("Cesar");
    expect(reply).toContain("Qual dia voce quer?");
  });
});
