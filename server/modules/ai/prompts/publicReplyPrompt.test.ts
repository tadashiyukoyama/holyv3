import { describe, expect, it } from "vitest";
import { buildPublicReplySystemPrompt } from "./publicReplyPrompt";

describe("buildPublicReplySystemPrompt", () => {
  it("keeps the public reply prompt sections stable in Portuguese", () => {
    const prompt = buildPublicReplySystemPrompt({
      language: "pt",
      restaurantLabel: "Holy Water",
      channelCode: "whatsapp",
      seedReply: "Oi, Cesar! Posso te ajudar com o cardapio, horarios, localizacao, reservas, eventos ou cervejas.",
      currentDateTime: "2026-04-21 16:40",
      currentGreeting: "Boa tarde",
      recentConversationSummary: "cliente: quero reservar para hoje | atendente: Perfeito. Qual nome devo usar para seguir com a reserva?",
      shortConfirmationReply: true,
      responseSummary: "Confirmar nome da reserva",
      executionSummary: "No mutable action executed",
      missingFields: ["nome"],
      bridgeContext: null,
      houseKnowledge: "Jundiai e Sao Caetano do Sul",
      currentHouseLabel: "Holy Water Jundiai",
      intent: "faq",
      couponPolicy: "cupon de desconto ativo: 10% off",
      channelPrompt: "Siga o tom premium",
      repairGuidance: "A tentativa anterior falhou.",
    });

    expect(prompt).toContain("Voce e a central humanizada do Holy Water");
    expect(prompt).toContain("maximo 3 frases curtas");
    expect(prompt).toContain("atendente da Holy Water");
    expect(prompt).toContain("nunca repita a frase quase igual");
    expect(prompt).toContain("Resumo curto da conversa recente");
    expect(prompt).toContain("Saudacao sugerida para este momento em Sao Paulo");
    expect(prompt).toContain("Casas oficiais: Jundiai e Sao Caetano do Sul");
    expect(prompt).toContain("Politicas de cupons ativas");
    expect(prompt).toContain("Prompt especifico do canal whatsapp");
    expect(prompt).toContain("A tentativa anterior falhou");
  });

  it("keeps the public reply prompt sections stable in English", () => {
    const prompt = buildPublicReplySystemPrompt({
      language: "en",
      restaurantLabel: "Holy Water",
      channelCode: "instagram",
      seedReply: "Hello! I can help with menu, hours, location, reservations, events or beers.",
      currentDateTime: "2026-04-21 16:40",
      currentGreeting: "Good afternoon",
      recentConversationSummary: "customer: can I book for tonight | attendant: Sure. What name should I use?",
      shortConfirmationReply: false,
      responseSummary: "Confirm reservation name",
      executionSummary: "No mutable action executed",
      missingFields: ["name"],
      bridgeContext: null,
      houseKnowledge: "Jundiai and Sao Caetano do Sul",
      currentHouseLabel: "Holy Water Jundiai",
      intent: "reservation",
      couponPolicy: "active discount coupon: 10% off",
      channelPrompt: "Keep the tone premium",
      repairGuidance: null,
    });

    expect(prompt).toContain("You are the humanized front desk of Holy Water");
    expect(prompt).toContain("at most 3 short sentences");
    expect(prompt).toContain("Short summary of the recent conversation");
    expect(prompt).toContain("Suggested greeting for this moment in Sao Paulo");
    expect(prompt).toContain("Official houses: Jundiai and Sao Caetano do Sul");
    expect(prompt).toContain("Active coupon policies");
    expect(prompt).toContain("Channel-specific prompt for instagram");
  });
});
