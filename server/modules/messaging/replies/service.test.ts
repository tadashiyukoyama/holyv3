import { describe, expect, it } from "vitest";
import { buildBreweryBeerReply } from "../../../messaging/assistantKnowledge";
import { buildPublicInformationReply } from "../../../messaging/publicResponseTools";
import { buildCompoundInformationLead, buildPublicQuickReplies, mapAnalysisIntentToComposerIntent } from "./service";

describe("replies service", () => {
  it("keeps the quick reply surface aligned with the current conversation state", () => {
    expect(
      buildPublicQuickReplies({
        channelCode: "whatsapp",
        intent: "reservation",
        routeTag: null,
        conversationStatus: "needs_human",
      })
    ).toEqual([{ id: "close_conversation", title: "Encerrar" }]);

    expect(
      buildPublicQuickReplies({
        channelCode: "site_chat",
        intent: "reservation",
        routeTag: null,
        responseText: "posso confirmar a reserva",
      })
    ).toEqual([
      { id: "reservation_confirm_yes", title: "Sim, confirmar" },
      { id: "reservation_confirm_edit", title: "Quero ajustar" },
      { id: "close_conversation", title: "Encerrar" },
    ]);
  });

  it("routes analysis intents to the composer layer without changing payload semantics", () => {
    expect(mapAnalysisIntentToComposerIntent("menu")).toBe("faq");
    expect(mapAnalysisIntentToComposerIntent("reservation")).toBe("reservation");
    expect(mapAnalysisIntentToComposerIntent("human_handoff")).toBe("other");
  });

  it("preserves the compound information lead for reservation-adjacent requests", () => {
    expect(
      buildCompoundInformationLead({
        message: "quero reservar e tomar cerveja",
        primaryIntent: "reservation",
        houseKey: "brewery",
        events: [],
      })
    ).toBe(buildBreweryBeerReply());

    expect(
      buildCompoundInformationLead({
        message: "quero reservar e ver o cardapio",
        primaryIntent: "reservation",
        houseKey: null,
        events: [],
        language: "pt",
      })
    ).toBe(
      buildPublicInformationReply({
        intent: "menu",
        houseKey: null,
        events: [],
        language: "pt",
      })
    );
  });
});
