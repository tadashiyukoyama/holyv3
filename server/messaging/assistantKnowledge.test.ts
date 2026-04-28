import { describe, expect, it } from "vitest";
import { buildBreweryBeerReply, buildHouseSelectionPrompt } from "./assistantKnowledge";

describe("assistant knowledge", () => {
  it("keeps the brewery reply premium and canonical", () => {
    const reply = buildBreweryBeerReply();

    expect(reply).toContain("holywaterbeer.com/fabrica");
    expect(reply).toContain("Holy Water");
    expect(reply).toContain("voce gosta");
  });

  it("asks for the house selection in a single clean question", () => {
    expect(buildHouseSelectionPrompt()).toBe("Qual unidade voce prefere: Jundiai ou Sao Caetano do Sul?");
  });
});
