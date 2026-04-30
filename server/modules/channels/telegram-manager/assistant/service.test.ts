import { describe, expect, it } from "vitest";
import { buildContentSummary, buildTelegramAssistantSystemPrompt, buildTelegramFallbackReply } from "./service";

describe("telegram manager assistant helpers", () => {
  it("does not echo the input text in the fallback reply", () => {
    const reply = buildTelegramFallbackReply("quero ver o cardapio");

    expect(reply.toLowerCase()).not.toContain("quero ver o cardapio");
    expect(reply).toMatch(/processar|relatorio|publica|descartar/i);
  });

  it("builds a JSON-only executive prompt with the current context", () => {
    const prompt = buildTelegramAssistantSystemPrompt({
      senderName: "Celso",
      hasAttachment: true,
      isConfirmationReply: false,
      pendingAttachmentPublicUrl: "https://app.example/menu.jpg",
      contentSummary: {
        published: "Cardapio publicado",
        draft: "Rascunho em andamento",
        hasDraft: true,
      },
      recentContextSummary: "Contexto curto recente",
      memorySummary: "Memoria longa",
      pendingStateSummary: "Pendencia ativa",
      currentDateTime: "Agora: 23/04/2026 09:00 BRT",
    });

    expect(prompt).toContain("assistente executivo do chef da Holy Water");
    expect(prompt).toContain("Responda exclusivamente com um objeto JSON valido");
    expect(prompt).toContain("Celso");
    expect(prompt).toContain("Cardapio publicado");
    expect(prompt).toContain("Contexto curto recente");
    expect(prompt).toContain("Agora: 23/04/2026 09:00 BRT");
  });

  it("summarizes the published and draft site content", () => {
    const summary = buildContentSummary({
      published: {
        menus: {
          houseCategories: [{ id: "entradas", label: "Entradas", items: [] }],
          brewery: { items: [] },
        },
        notices: [],
        hoursOverrides: [],
        updatedAt: "2026-04-23T12:00:00.000Z",
      } as never,
      draft: null,
      hasDraft: false,
    } as never);

    expect(summary.hasDraft).toBe(false);
    expect(summary.published).toContain("Entradas");
  });
});
