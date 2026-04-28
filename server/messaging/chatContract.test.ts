import { describe, expect, it } from "vitest";
import { buildChannelVoiceGuidance, buildCurrentDateTimeLine, buildRecentConversationSummary, buildSharedPlannerContractGuidance, isShortConfirmationReply } from "./chatContract";

describe("chat contract", () => {
  it("describes a consultive whatsapp voice", () => {
    const guidance = buildChannelVoiceGuidance("whatsapp");
    expect(guidance).toContain("consultivo");
    expect(guidance).toContain("humano");
  });

  it("adds the current date time line", () => {
    expect(buildCurrentDateTimeLine("2026-04-21 16:40")).toContain("2026-04-21 16:40");
  });

  it("keeps the shared planner contract focused on single-step clarification", () => {
    const guidance = buildSharedPlannerContractGuidance();
    expect(guidance).toContain("missingFields");
    expect(guidance).toContain("Se a mensagem for clara");
  });

  it("detects short confirmation replies", () => {
    expect(isShortConfirmationReply("sim")).toBe(true);
    expect(isShortConfirmationReply("isso mesmo")).toBe(true);
    expect(isShortConfirmationReply("quero ver o cardapio")).toBe(false);
  });

  it("builds a short recent conversation summary", () => {
    const summary = buildRecentConversationSummary([
      { role: "customer", content: "oi" },
      { role: "restaurant", content: "Posso te ajudar com reservas ou cardapio." },
      { role: "customer", content: "quero reservar para hoje" },
    ]);

    expect(summary).toContain("cliente: oi");
    expect(summary).toContain("atendente: Posso te ajudar com reservas ou cardapio.");
  });
});
