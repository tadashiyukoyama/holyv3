import { afterEach, describe, expect, it, vi } from "vitest";
import { buildPublicReplySystemPrompt } from "../modules/ai/prompts";
import { buildRecentConversationSummary, isShortConfirmationReply } from "./chatContract";
import { maybeGenerateAiReply } from "./replyGeneration";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("maybeGenerateAiReply", () => {
  it("still asks the model to rewrite seed replies that already look complete", async () => {
    const previousKey = process.env.OPENAI_API_KEY;
    process.env.OPENAI_API_KEY = "test-openai-key";

    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        choices: [
          {
            message: {
              content: "Oi, Cesar! Posso te ajudar com o cardapio, horarios, localizacao, reservas, eventos ou cervejas.",
            },
          },
        ],
      }),
    });

    vi.stubGlobal("fetch", fetchMock);

    try {
      const reply = await maybeGenerateAiReply({
        channelCode: "whatsapp",
        contactName: "Cesar",
        message: "sim",
        seedReply: "Oi, Cesar! Posso te ajudar com o cardapio, horarios, localizacao, reservas, eventos ou cervejas.",
        intent: "faq",
        currentGreeting: "Boa tarde",
        currentDateTime: "2026-04-21 16:40",
        history: [
          { role: "customer", content: "quero reservar para hoje" },
          { role: "restaurant", content: "Perfeito. Qual nome devo usar para seguir com a reserva?" },
        ],
        settings: { restaurant_name: "Holy Water" },
        events: [],
        preferences: [],
        coupons: [],
        houseKnowledge: "Jundiai e Sao Caetano do Sul",
        currentHouseLabel: "Holy Water Jundiai",
      });

      expect(fetchMock).toHaveBeenCalledOnce();
      const requestBody = JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body ?? "{}"));
      const recentConversationSummary = buildRecentConversationSummary([
        { role: "customer", content: "quero reservar para hoje" },
        { role: "restaurant", content: "Perfeito. Qual nome devo usar para seguir com a reserva?" },
      ], 6);
      expect(requestBody.messages[0].content).toBe(buildPublicReplySystemPrompt({
        language: "pt",
        restaurantLabel: "Holy Water",
        channelCode: "whatsapp",
        seedReply: "Oi, Cesar! Posso te ajudar com o cardapio, horarios, localizacao, reservas, eventos ou cervejas.",
        currentDateTime: "2026-04-21 16:40",
        currentGreeting: "Boa tarde",
        recentConversationSummary,
        shortConfirmationReply: isShortConfirmationReply("sim"),
        responseSummary: null,
        executionSummary: null,
        missingFields: null,
        bridgeContext: null,
        houseKnowledge: "Jundiai e Sao Caetano do Sul",
        currentHouseLabel: "Holy Water Jundiai",
        intent: "faq",
        couponPolicy: null,
        channelPrompt: null,
        repairGuidance: null,
      }));
      expect(requestBody.messages[0].content).toContain("maximo 3 frases curtas");
      expect(requestBody.messages[0].content).toContain("consultiva");
      expect(requestBody.messages[0].content).toContain("atendente da Holy Water");
      expect(requestBody.messages[0].content).toContain("nunca repita a frase quase igual");
      expect(requestBody.messages[0].content).toContain("confirmacao curta");
      expect(requestBody.messages[0].content).toContain("Resumo curto da conversa recente");
      expect(requestBody.messages[1].content).toContain("\"confirmacao_curta\": true");
      expect(requestBody.messages[1].content).toContain("\"resumo_curto_conversa\":");
      expect(requestBody.messages[1].content).toContain("cliente: quero reservar para hoje");
      expect(requestBody.messages[1].content).toContain("atendente: Perfeito. Qual nome devo usar para seguir com a reserva?");
      expect(reply).toContain("cardapio");
      expect(reply).toContain("reservas");
    } finally {
      process.env.OPENAI_API_KEY = previousKey;
    }
  });
});
