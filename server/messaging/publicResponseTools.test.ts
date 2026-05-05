import { describe, expect, it } from "vitest";
import {
  buildPublicConversationSummary,
  buildPublicEventsReply,
  buildPublicGeneralHelpReply,
  buildPublicHoursReply,
  buildPublicLocationReply,
  buildPublicMenuReply,
  getPublicMenuUrl,
} from "./publicResponseTools";

describe("public response tools", () => {
  it("routes the generic menu reply to the public cardapio page", () => {
    const reply = buildPublicMenuReply(null);
    expect(reply).toContain("Hoje a Holy Water trabalha com cardapios");
    expect(reply).toContain("https://holywaterbeer.com/cardapio-hw");
  });

  it("routes public chat menu links to cardapio-hw", () => {
    expect(getPublicMenuUrl(null)).toBe("https://holywaterbeer.com/cardapio-hw");
    expect(getPublicMenuUrl("jundiai")).toBe("https://holywaterbeer.com/cardapio-hw");
    expect(getPublicMenuUrl("scs")).toBe("https://holywaterbeer.com/cardapio-hw");
  });

  it("answers the jundiai menu with real highlights before the link", () => {
    const reply = buildPublicMenuReply("jundiai");
    expect(reply).toContain("Holy Water Jundia");
    expect(reply).toContain("Card");
    expect(reply).toContain("https://holywaterbeer.com/cardapio-hw");
  });

  it("returns the exact jundiai maps link for location replies", () => {
    const reply = buildPublicLocationReply("jundiai");
    expect(reply).toContain("Av. 9 de Julho");
    expect(reply).toContain("maps.app.goo.gl");
  });

  it("asks for the house when location has no selected unit", () => {
    const reply = buildPublicLocationReply(null);
    expect(reply).toContain("Qual unidade voce prefere");
    expect(reply).toContain("endereco exato");
  });

  it("asks for the house when hours has no selected unit", () => {
    const reply = buildPublicHoursReply(null);
    expect(reply).toContain("Qual unidade voce prefere");
    expect(reply).toContain("horario exato");
  });

  it("returns a consultive public agenda fallback for events without a selected house", () => {
    const reply = buildPublicEventsReply([], null);
    expect(reply).toContain("https://holywaterbeer.com/eventos");
  });

  it("returns a warmer general help reply", () => {
    const reply = buildPublicGeneralHelpReply();
    expect(reply).toContain("Holy Water");
    expect(reply).toContain("conduzo");
  });

  it("summarizes the conversation outcome instead of echoing the raw message", () => {
    expect(buildPublicConversationSummary({ intent: "menu", houseKey: "jundiai" })).toBe("Cardapio de Jundiaí");
    expect(buildPublicConversationSummary({ intent: "location", houseKey: null })).toBe("Localizacao consultada");
  });
});
