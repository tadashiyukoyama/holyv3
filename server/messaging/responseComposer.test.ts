import { afterEach, describe, expect, it, vi } from "vitest";

const maybeGenerateAiReplyMock = vi.hoisted(() => vi.fn());

vi.hoisted(() => {
  process.env.DATABASE_URL ??= "postgres://test:test@127.0.0.1:5432/test";
});

vi.mock("./replyGeneration", () => ({
  maybeGenerateAiReply: maybeGenerateAiReplyMock,
}));

import { composePublicReply } from "./responseComposer";

afterEach(() => {
  maybeGenerateAiReplyMock.mockReset();
});

function buildComposerInput(overrides: Partial<Parameters<typeof composePublicReply>[0]> = {}): Parameters<typeof composePublicReply>[0] {
  return {
    channelCode: "site_chat",
    contactName: "Cesar",
    message: "quero reservar",
    seedReply: "Boa noite! Posso te ajudar com isso?",
    currentGreeting: null,
    history: [],
    settings: {},
    events: [],
    preferences: [],
    coupons: [],
    houseKnowledge: "",
    hasPriorAssistantReply: false,
    ...overrides,
  };
}

describe("composePublicReply", () => {
  it("removes repeated greetings when the conversation already has assistant replies", async () => {
    maybeGenerateAiReplyMock.mockResolvedValue("Boa noite! Posso te ajudar com isso?");

    const result = await composePublicReply({
      ...buildComposerInput({
        currentGreeting: "Boa noite",
        history: [{ role: "restaurant", content: "Bom dia" }],
        hasPriorAssistantReply: true,
      }),
    });

    expect(maybeGenerateAiReplyMock).toHaveBeenCalledOnce();
    expect(result.reply).toBe("Posso te ajudar com isso?");
  });

  it("removes greeting prefixes when there is no opening greeting to preserve", async () => {
    maybeGenerateAiReplyMock.mockResolvedValue("Boa noite! Posso te ajudar com isso?");

    const result = await composePublicReply({
      ...buildComposerInput({
        history: [{ role: "restaurant", content: "Bom dia" }],
      }),
    });

    expect(maybeGenerateAiReplyMock).toHaveBeenCalledOnce();
    expect(result.reply).toBe("Posso te ajudar com isso?");
  });

  it("keeps a safe factual seed reply when AI polishing is unavailable", async () => {
    maybeGenerateAiReplyMock.mockResolvedValue(null);

    const result = await composePublicReply({
      ...buildComposerInput({
        channelCode: "whatsapp",
        message: "Ver cardapio",
        seedReply: "Claro. A pagina oficial do cardapio esta aqui: https://holywaterbeer.com/cardapio-hw.",
        responseSummary: "Cardapio consultado",
        routeTag: "information",
      }),
    });

    expect(maybeGenerateAiReplyMock).toHaveBeenCalledOnce();
    expect(result.reply).toContain("https://holywaterbeer.com/cardapio-hw");
    expect(result.reply).not.toContain("https://holywaterbeer.com/cardapio-hw.");
  });

  it("uses the AI to polish factual replies when available", async () => {
    maybeGenerateAiReplyMock.mockResolvedValue(
      "Claro. O cardapio oficial esta aqui: [Cardapio](https://holywaterbeer.com/cardapio-hw). Se quiser, eu tambem posso te indicar uma boa pedida."
    );

    const result = await composePublicReply({
      ...buildComposerInput({
        channelCode: "whatsapp",
        message: "Ver cardapio",
        seedReply: "Claro. A pagina oficial do cardapio esta aqui: https://holywaterbeer.com/cardapio-hw.",
        responseSummary: "Cardapio consultado",
        routeTag: "information",
      }),
    });

    expect(maybeGenerateAiReplyMock).toHaveBeenCalledOnce();
    expect(result.reply).toContain("https://holywaterbeer.com/cardapio-hw");
    expect(result.reply).not.toContain("[Cardapio]");
    expect(result.reply).toContain("boa pedida");
    expect(result.replySource).toBe("openai");
  });

  it("normalizes legacy public menu links back to cardapio-hw", async () => {
    maybeGenerateAiReplyMock.mockResolvedValue(
      "Claro. O cardapio oficial esta aqui: https://holywaterbeer.com/cardapio-jundiai. Se quiser, eu tambem posso te indicar uma boa pedida."
    );

    const result = await composePublicReply({
      ...buildComposerInput({
        channelCode: "whatsapp",
        message: "Ver cardapio",
        seedReply: "Claro. A pagina oficial do cardapio esta aqui: https://holywaterbeer.com/cardapio-hw.",
        responseSummary: "Cardapio consultado",
        routeTag: "information",
      }),
    });

    expect(maybeGenerateAiReplyMock).toHaveBeenCalledOnce();
    expect(result.reply).toContain("https://holywaterbeer.com/cardapio-hw");
    expect(result.reply).not.toContain("cardapio-jundiai");
    expect(result.replySource).toBe("openai");
  });

  it("strips trailing punctuation from the public menu link so Instagram can open it cleanly", async () => {
    maybeGenerateAiReplyMock.mockResolvedValue(null);

    const result = await composePublicReply({
      ...buildComposerInput({
        channelCode: "instagram",
        message: "cardapio",
        seedReply: "Claro. A pagina oficial do cardapio esta aqui: https://holywaterbeer.com/cardapio-hw.",
        responseSummary: "Cardapio consultado",
        routeTag: "information",
      }),
    });

    expect(maybeGenerateAiReplyMock).toHaveBeenCalledOnce();
    expect(result.reply).toContain("https://holywaterbeer.com/cardapio-hw");
    expect(result.reply).not.toContain("https://holywaterbeer.com/cardapio-hw.");
  });

  it("keeps manager-check replies fixed on the safe fallback without calling the AI", async () => {
    const result = await composePublicReply({
      ...buildComposerInput({
        channelCode: "instagram",
        message: "voce sao pet friendly?",
        seedReply:
          "Perfeito, Cesar. No momento eu nao tenho essa confirmacao no sistema. Posso checar com o gerente no Telegram e te retorno assim que eu confirmar. Se preferir, tambem posso encaminhar para atendimento humano agora.",
        responseSummary: "Consulta sem confirmacao",
        executionSummary: "Informacao pendente de confirmacao",
        routeTag: "manager-check",
      }),
    });

    expect(maybeGenerateAiReplyMock).not.toHaveBeenCalled();
    expect(result.reply).toContain("gerente no Telegram");
    expect(result.replySource).toBe("seed");
  });

  it("keeps the safe seed reply when the action result already requested handoff", async () => {
    const result = await composePublicReply({
      ...buildComposerInput({
        channelCode: "whatsapp",
        message: "quero falar com uma pessoa",
        seedReply: "Perfeito. Vou encaminhar seu atendimento para a equipe agora.",
        actionResult: {
          status: "success",
          success: true,
          action: "handoff",
          conversationStatus: "needs_human",
          handoffRequested: true,
          reason: "handoff_requested",
          missing: [],
          safeFallbackAction: null,
          ok: true,
          verifiedFacts: [],
        } as any,
      }),
    });

    expect(maybeGenerateAiReplyMock).not.toHaveBeenCalled();
    expect(result.reply).toBe("Perfeito. Vou encaminhar seu atendimento para a equipe agora.");
    expect(result.replySource).toBe("seed");
  });

  it("keeps a safe seed reply when a handoff action fails", async () => {
    const result = await composePublicReply({
      ...buildComposerInput({
        channelCode: "whatsapp",
        message: "quero falar com uma pessoa",
        seedReply: "Recebi sua solicitacao, estou checando com a equipe agora.",
        actionResult: {
          status: "failure",
          success: false,
          action: "handoff",
          conversationStatus: "open",
          handoffRequested: false,
          reason: "handoff_executor_failed",
          missing: [],
          safeFallbackAction: "handoff",
          errorCode: "handoff_executor_failed",
          ok: false,
          verifiedFacts: [],
        } as any,
      }),
    });

    expect(maybeGenerateAiReplyMock).not.toHaveBeenCalled();
    expect(result.reply).toBe("Recebi sua solicitacao, estou checando com a equipe agora.");
    expect(result.replySource).toBe("seed");
  });

  it("keeps the safe seed reply when the executor says the turn is missing required data", async () => {
    const result = await composePublicReply({
      ...buildComposerInput({
        channelCode: "whatsapp",
        message: "quero mudar o horario",
        seedReply: "Claro. Me diga o novo horario para eu seguir com a reserva.",
        actionResult: {
          status: "missing",
          success: false,
          action: "reply_only",
          conversationStatus: "open",
          handoffRequested: false,
          reason: "missing_required_fields",
          missing: ["time"],
          safeFallbackAction: "ask_clarification",
          ok: true,
          verifiedFacts: [],
        } as any,
      }),
    });

    expect(maybeGenerateAiReplyMock).not.toHaveBeenCalled();
    expect(result.reply).toBe("Claro. Me diga o novo horario para eu seguir com a reserva.");
    expect(result.replySource).toBe("seed");
  });

  it("falls back to the safe reply when the message asks about unsupported operational details", async () => {
    const result = await composePublicReply({
      ...buildComposerInput({
        channelCode: "instagram",
        message: "vocês são pet friendly?",
        seedReply:
          "Perfeito, Cesar. No momento eu nao tenho essa confirmacao no sistema. Posso checar com o gerente no Telegram e te retorno assim que eu confirmar. Se preferir, tambem posso encaminhar para atendimento humano agora.",
        responseSummary: "Consulta sem confirmacao",
        executionSummary: "Informacao pendente de confirmacao",
        routeTag: "analysis",
        houseKnowledge: "Casas oficiais: Jundiai com horario, endereco e cardapio.",
      }),
    });

    expect(maybeGenerateAiReplyMock).not.toHaveBeenCalled();
    expect(result.reply).toContain("gerente no Telegram");
    expect(result.replySource).toBe("seed");
  });

  it("does not duplicate emoji on meta channel replies", async () => {
    maybeGenerateAiReplyMock.mockResolvedValue("🍺 Claro. Te mostro as cervejas por estilo. Voce prefere mais leve ou mais intensa?");

    const result = await composePublicReply({
      ...buildComposerInput({
        channelCode: "instagram",
        message: "voces fazem cerveja?",
        seedReply: "Temos cervejas artesanais da Holy Water.",
        responseSummary: "Cervejas",
      }),
    });

    expect(result.reply).toBe("🍺 Claro. Te mostro as cervejas por estilo. Voce prefere mais leve ou mais intensa?");
  });

  it("falls back to the factual seed when AI overstates an unfinished reservation", async () => {
    maybeGenerateAiReplyMock.mockResolvedValue(
      "Sua reserva esta confirmada para hoje as 20:30. Estou finalizando os detalhes agora."
    );

    const result = await composePublicReply({
      ...buildComposerInput({
        message: "confirmar",
        seedReply: "Perfeito. Ainda preciso que voce confirme a data da reserva antes de finalizar.",
        responseSummary: "Resposta premium com proximo passo",
        executionSummary: "Nenhuma acao mutavel executada",
        missingFields: ["date"],
        routeTag: "analysis",
      }),
    });

    expect(result.reply).toBe("Perfeito. Ainda preciso que voce confirme a data da reserva antes de finalizar.");
    expect(result.replySource).toBe("seed");
  });

  it("falls back to the confirmation question when AI overstates a reservation that is only awaiting yes", async () => {
    maybeGenerateAiReplyMock.mockResolvedValue(
      "Thaise, sua reserva esta confirmada para hoje as 19h30 para 6 pessoas."
    );

    const result = await composePublicReply({
      ...buildComposerInput({
        message: "confirmado",
        seedReply: "Thaise, posso confirmar a reserva na Holy Water Sao Caetano do Sul para 24/04/2026 as 19h30 para 6 pessoas?",
        responseSummary: "Resposta premium com proximo passo",
        executionSummary: "Fluxo de reserva continuado",
        missingFields: [],
        routeTag: "analysis",
      }),
    });

    expect(result.reply).toBe("Thaise, posso confirmar a reserva na Holy Water Sao Caetano do Sul para 24/04/2026 as 19h30 para 6 pessoas?");
    expect(result.replySource).toBe("seed");
  });

  it("keeps the explicit confirmation prompt when AI rewrites it into a vague in-progress message", async () => {
    maybeGenerateAiReplyMock.mockResolvedValue(
      "Marcos, sua reserva na Holy Water Jundiai para 26/04/2026 as 16h30 para 2 pessoas esta em andamento."
    );

    const result = await composePublicReply({
      ...buildComposerInput({
        message: "2 pessoas 26/04 16:30",
        seedReply:
          "Marcos, posso confirmar a reserva na Holy Water Jundiai para 26/04/2026 as 16h30 para 2 pessoas? Se estiver tudo certo, responda sim. Se quiser ajustar algo, me diga o que voce quer mudar.",
        responseSummary: "Resposta de reserva para Holy Water Jundiai",
        executionSummary: "Fluxo de reserva continuado",
        missingFields: [],
        routeTag: "analysis",
      }),
    });

    expect(result.reply).toBe(
      "Marcos, posso confirmar a reserva na Holy Water Jundiai para 26/04/2026 as 16h30 para 2 pessoas? Se estiver tudo certo, responda sim. Se quiser ajustar algo, me diga o que voce quer mudar."
    );
    expect(result.replySource).toBe("seed");
  });

  it("keeps the operating-hours recovery seed when AI removes the remarcacao guidance", async () => {
    maybeGenerateAiReplyMock.mockResolvedValue(
      "Esse horario nao esta disponivel no momento."
    );

    const result = await composePublicReply({
      ...buildComposerInput({
        message: "domingo 18h",
        seedReply:
          "Cesar. Esse horario nao esta disponivel na Holy Water Sao Caetano do Sul. Infelizmente, nosso horario de funcionamento nesse dia e de Domingo - 12h00 as 17h00. Se quiser, eu continuo a reserva dentro desse horario para voce.",
        responseSummary: "Resposta premium com proximo passo",
        executionSummary: "Clarificacao solicitada",
        missingFields: ["time"],
        routeTag: "analysis",
      }),
    });

    expect(result.reply).toBe(
      "Cesar. Esse horario nao esta disponivel na Holy Water Sao Caetano do Sul. Infelizmente, nosso horario de funcionamento nesse dia e de Domingo - 12h00 as 17h00. Se quiser, eu continuo a reserva dentro desse horario para voce."
    );
    expect(result.replySource).toBe("seed");
  });
});
