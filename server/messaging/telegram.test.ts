import { createHash } from "node:crypto";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { buildTelegramFallbackReply } from "./telegramFallback";
vi.mock("../db", () => ({
  db: {},
  schema: {
    memoryLong: {},
    siteContentStates: {},
    restaurantEvents: {},
  },
}));
import {
  buildTelegramConfirmationQuestion,
  buildTelegramConfirmationReplyMessages,
  buildTelegramEventClarificationQuestion,
  buildTelegramMenuClarificationQuestion,
  normalizeTelegramEventDate,
  buildTelegramReportPlan,
  buildTelegramRecentContextSummary,
  buildTelegramPhotoIntakeQuestion,
  buildTelegramNoPendingConfirmationReply,
  buildTelegramPublishSuccessReply,
  matchesTelegramMenuCommand,
  telegramLabelsMatch,
  buildTelegramMainMenuKeyboard,
  buildTelegramGuidedContextRewrite,
  applyTelegramGuidedContextToPlan,
  applyTelegramPendingClarificationToPlan,
  shouldAutoPublishTelegramPlan,
} from "./telegramAssistant";
import { getSaoPauloDateTimeContext } from "./timeContext";
import {
  getTelegramSecretToken,
  parseTelegramChatIds,
  parseTelegramWebhookUpdate,
  registerTelegramWebhook,
  buildTelegramNotificationText,
  resolveTelegramRuntimeConfig,
} from "./telegram";

describe("telegram helpers", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("derives a stable webhook secret from the bot token", () => {
    const token = "123456:ABCDEF";
    const expected = `holywater-${createHash("sha256").update(token).digest("hex")}`;

    expect(getTelegramSecretToken(token)).toBe(expected);
  });

  it("parses multiple authorized telegram chat ids from settings", () => {
    expect(parseTelegramChatIds("6818129068, 7179378662\n7179378662")).toEqual(["6818129068", "7179378662"]);

    const config = resolveTelegramRuntimeConfig({
      telegram_enabled: "true",
      telegram_bot_token: "123456:ABCDEF",
      telegram_chat_id: "6818129068,7179378662",
    });

    expect(config.chatId).toBe("6818129068");
    expect(config.chatIds).toEqual(["6818129068", "7179378662"]);
  });

  it("parses native telegram task messages into manager events", () => {
    const event = parseTelegramWebhookUpdate({
      update_id: 10,
      message: {
        message_id: 22,
        chat: {
          id: 987654321,
          type: "private",
        },
        from: {
          id: 11,
          first_name: "Celso",
          username: "celso_admin",
        },
        text: "/task Revisar estoque do bar",
      },
    });

    expect(event?.type).toBe("task");
    expect(event?.title).toBe("Revisar estoque do bar");
    expect(event?.message).toBe("Revisar estoque do bar");
    expect(event?.payload?.source).toBe("telegram");
  });

  it("registers the webhook with the telegram secret token", async () => {
    const fetchSpy = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      text: async () => JSON.stringify({ ok: true, result: true }),
    });
    vi.stubGlobal("fetch", fetchSpy as unknown as typeof fetch);

    const botToken = "123456:ABCDEF";
    const webhookUrl = "https://app.meugerenciador.pro/webhooks/messaging/telegram";

    await registerTelegramWebhook(botToken, webhookUrl);

    expect(fetchSpy).toHaveBeenCalledTimes(1);
    const [requestUrl, requestInit] = fetchSpy.mock.calls[0] as [string, RequestInit];
    expect(requestUrl).toBe(`https://api.telegram.org/bot${botToken}/setWebhook`);
    expect(requestInit.method).toBe("POST");
    expect(requestInit.headers).toMatchObject({
      "content-type": "application/json",
      accept: "application/json",
    });

    const body = JSON.parse(String(requestInit.body));
    expect(body).toMatchObject({
      url: webhookUrl,
      secret_token: getTelegramSecretToken(botToken),
      allowed_updates: ["message", "edited_message", "channel_post"],
    });
  });

  it("does not echo the user text in the fallback reply", () => {
    const reply = buildTelegramFallbackReply("quero ver o cardapio");

    expect(reply.toLowerCase()).not.toContain("quero ver o cardapio");
    expect(reply).toMatch(/processar|relat[oó]rio|publica|descartar/i);
  });

  it("asks for confirmation before mutating the menu", () => {
    const question = buildTelegramConfirmationQuestion({
      reply: "ok",
      replyFormat: "plain",
      needsClarification: false,
      clarificationQuestion: null,
      publishRequested: false,
      discardRequested: false,
      previewRequested: true,
      memorySummary: "teste",
      actions: [
        {
          kind: "menu_upsert",
          data: {
            menu: "house",
            categoryLabel: "Entradas",
            itemName: "Picolé de Cupim",
            description: "Desfiado com mandioca no palito.",
            imageUrl: "https://app.meugerenciador.pro/menu-real/telegram/teste.jpg",
          },
        },
      ],
    } as never);

    expect(question).toMatch(/confirma/i);
    expect(question).toMatch(/Picol[eé] de Cupim/);
    expect(question).toMatch(/Entradas/);
  });

  it("explains when a confirmation arrives without a pending action", () => {
    const reply = buildTelegramNoPendingConfirmationReply();

    expect(reply).toMatch(/nenhuma acao pendente/i);
    expect(reply).not.toMatch(/qual acao/i);
  });

  it("returns a clear success reply after publication", () => {
    const reply = buildTelegramPublishSuccessReply();

    expect(reply).toMatch(/publicado com sucesso/i);
  });

  it("shows the item photo before confirmation when available", () => {
    const replies = buildTelegramConfirmationReplyMessages(
      {
        reply: "ok",
        replyFormat: "plain",
        needsClarification: false,
        clarificationQuestion: null,
        publishRequested: false,
        discardRequested: false,
        previewRequested: true,
        memorySummary: "teste",
        actions: [
          {
            kind: "menu_upsert",
            data: {
              menu: "house",
              categoryLabel: "Entradas",
              itemName: "Picolé de Cupim",
              description: "Desfiado com mandioca no palito.",
            },
          },
        ],
      } as never,
      "/menu-real/telegram/teste.jpg"
    );

    expect(replies[0]?.kind).toBe("photo");
    expect(replies[1]?.kind).toBe("text");
    expect((replies[0] as { photo?: string }).photo).toContain("/menu-real/telegram/teste.jpg");
    expect((replies[0] as { replyMarkup?: { keyboard?: Array<Array<{ text: string }>> } }).replyMarkup?.keyboard?.[0]?.[0]?.text).toBe("Sim");
    expect((replies[1] as { replyMarkup?: { keyboard?: Array<Array<{ text: string }>> } }).replyMarkup?.keyboard?.[0]?.[1]?.text).toBe("Cancelar");
    expect((replies[1] as { replyMarkup?: { keyboard?: Array<Array<{ text: string }>>; one_time_keyboard?: boolean } }).replyMarkup?.keyboard?.[1]?.[0]?.text).toBe("📋 Menu principal");
    expect((replies[1] as { replyMarkup?: { keyboard?: Array<Array<{ text: string }>>; one_time_keyboard?: boolean } }).replyMarkup?.one_time_keyboard).toBe(false);
  });

  it("formats Sao Paulo date and time context for the planner", () => {
    const context = getSaoPauloDateTimeContext(new Date("2026-04-21T16:30:00.000Z"));

    expect(context.dateIso).toBe("2026-04-21");
    expect(context.dateTimeLabel).toContain("21/04/2026");
    expect(context.dateTimeLabel).toMatch(/13:30/);
    expect(context.dateTimeLabel).toContain("America/Sao_Paulo");
  });

  it("normalizes event dates without year to the next valid Sao Paulo date", () => {
    const today = new Date("2026-04-21T16:30:00.000Z");

    expect(normalizeTelegramEventDate("2023-05-01", "evento de teste", today)).toBe("2026-05-01");
    expect(normalizeTelegramEventDate("01/05", "evento de teste", today)).toBe("2026-05-01");
    expect(normalizeTelegramEventDate("2026-05-01", "evento de teste", today)).toBe("2026-05-01");
  });

  it("plans reports for tomorrow and the day after tomorrow in Sao Paulo time", () => {
    const tomorrow = buildTelegramReportPlan("me mostre as reservas de amanha", null, new Date("2026-04-21T16:30:00.000Z"));
    const afterTomorrow = buildTelegramReportPlan("me mostre as reservas de depois de amanha", null, new Date("2026-04-21T16:30:00.000Z"));

    expect(tomorrow?.actions[0]?.kind).toBe("report");
    expect((tomorrow?.actions[0] as { data?: { date?: string } } | undefined)?.data?.date).toBe("2026-04-22");
    expect(afterTomorrow?.actions[0]?.kind).toBe("report");
    expect((afterTomorrow?.actions[0] as { data?: { date?: string } } | undefined)?.data?.date).toBe("2026-04-23");
  });

  it("asks for the remaining fields after a photo-only intake", () => {
    const question = buildTelegramPhotoIntakeQuestion();

    expect(question).toMatch(/nome/i);
    expect(question).toMatch(/descri/i);
    expect(question).toMatch(/categoria|sess[aã]o/i);
    expect(question).not.toMatch(/fornecer a foto/i);
  });

  it("asks for the missing photo before creating a house menu item", () => {
    const question = buildTelegramMenuClarificationQuestion({
      plan: {
        reply: "ok",
        replyFormat: "plain",
        needsClarification: false,
        clarificationQuestion: null,
        publishRequested: false,
        discardRequested: false,
        previewRequested: true,
        memorySummary: "teste",
        actions: [
          {
            kind: "menu_upsert",
            data: {
              menu: "house",
              categoryLabel: "Entradas",
              itemName: "Picolé de Cupim",
              description: "Desfiado com mandioca no palito.",
            },
          },
        ],
      } as never,
      attachmentPublicUrl: null,
    });

    expect(question).toMatch(/foto/i);
    expect(question).toMatch(/sess[aã]o/i);
  });

  it("does not ask for clarification when photo and session already exist", () => {
    const question = buildTelegramMenuClarificationQuestion({
      plan: {
        reply: "ok",
        replyFormat: "plain",
        needsClarification: false,
        clarificationQuestion: null,
        publishRequested: false,
        discardRequested: false,
        previewRequested: true,
        memorySummary: "teste",
        actions: [
          {
            kind: "menu_upsert",
            data: {
              menu: "house",
              categoryLabel: "Entradas",
              itemName: "Picolé de Cupim",
              description: "Desfiado com mandioca no palito.",
              imageUrl: "https://app.meugerenciador.pro/menu-real/telegram/teste.jpg",
            },
          },
        ],
      } as never,
      attachmentPublicUrl: "https://app.meugerenciador.pro/menu-real/telegram/teste.jpg",
    });

    expect(question).toBeNull();
  });

  it("does not ask for the photo again when a pending attachment already exists", () => {
    const question = buildTelegramMenuClarificationQuestion({
      plan: {
        reply: "ok",
        replyFormat: "plain",
        needsClarification: false,
        clarificationQuestion: null,
        publishRequested: false,
        discardRequested: false,
        previewRequested: true,
        memorySummary: "teste",
        actions: [
          {
            kind: "menu_upsert",
            data: {
              menu: "house",
              categoryLabel: "Entradas",
              description: "Desfiado com mandioca no palito.",
            },
          },
        ],
      } as never,
      attachmentPublicUrl: "https://app.meugerenciador.pro/menu-real/telegram/teste.jpg",
    });

    expect(question).toMatch(/nome/i);
    expect(question).not.toMatch(/foto/i);
  });

  it("asks for the remaining fields when an event removal is missing identity", () => {
    const question = buildTelegramEventClarificationQuestion({
      plan: {
        reply: "ok",
        replyFormat: "plain",
        needsClarification: false,
        clarificationQuestion: null,
        publishRequested: false,
        discardRequested: false,
        previewRequested: false,
        memorySummary: "teste",
        actions: [
          {
            kind: "event_remove",
            data: {},
          },
        ],
      } as never,
    });

    expect(question).toMatch(/t[ií]tulo|id/i);
    expect(question).not.toMatch(/qual ac[aã]o/i);
  });

  it("does not ask for clarification when event data is complete", () => {
    const question = buildTelegramEventClarificationQuestion({
      plan: {
        reply: "ok",
        replyFormat: "plain",
        needsClarification: false,
        clarificationQuestion: null,
        publishRequested: false,
        discardRequested: false,
        previewRequested: false,
        memorySummary: "teste",
        actions: [
          {
            kind: "event_upsert",
            data: {
              title: "Happy hour",
              eventDate: "2026-05-01",
            },
          },
        ],
      } as never,
    });

    expect(question).toBeNull();
  });

  it("summarizes recent context turns for the planner", () => {
    const summary = buildTelegramRecentContextSummary([
      {
        at: "2026-04-20T23:00:00.000Z",
        message: "Preciso ver as reservas de hoje",
        reply: "Vou verificar a agenda de hoje.",
      },
      {
        at: "2026-04-20T23:01:00.000Z",
        message: "Dos dois mesmo",
        reply: "Voce gostaria de um resumo das reservas ou dos compromissos agendados para hoje?",
      },
    ]);

    expect(summary).toMatch(/reservas de hoje/i);
    expect(summary).toMatch(/resumo das reservas|compromissos agendados/i);
    expect(summary).toMatch(/23:00|23:01/);
  });

  it("matches telegram menu commands using normalized labels instead of literal button text", () => {
    expect(matchesTelegramMenuCommand("🍽️ Cardápio", "cardapio")).toBe(true);
    expect(matchesTelegramMenuCommand("📖 Reservas", "reservas")).toBe(true);
    expect(matchesTelegramMenuCommand("📆 Mês", "month")).toBe(true);
    expect(matchesTelegramMenuCommand("✏️ Editar item", "edit_item")).toBe(true);
  });

  it("matches degraded telegram labels with a small tolerance", () => {
    expect(telegramLabelsMatch("Cardpio", "Cardápio")).toBe(true);
    expect(telegramLabelsMatch("Holy Water Jundia", "Holy Water Jundiaí")).toBe(true);
  });

  it("builds the persistent telegram main menu keyboard", () => {
    const keyboard = buildTelegramMainMenuKeyboard();

    expect(keyboard.keyboard?.[0]?.[0]?.text).toBe("🍽️ Cardápio");
    expect(keyboard.keyboard?.[0]?.[1]?.text).toBe("📅 Eventos");
    expect(keyboard.keyboard?.[1]?.[0]?.text).toBe("📖 Reservas");
    expect(keyboard.keyboard?.[1]?.[1]?.text).toBe("📊 Relatórios");
  });

  it("builds a shorter confirmation in direct operator mode", () => {
    const question = buildTelegramConfirmationQuestion({
      reply: "ok",
      replyFormat: "plain",
      needsClarification: false,
      clarificationQuestion: null,
      publishRequested: false,
      discardRequested: false,
      previewRequested: false,
      memorySummary: "teste",
      actions: [
        {
          kind: "menu_remove",
          data: {
            menu: "house",
            itemName: "Petisco de teste",
            matchBy: "Petisco de teste",
          },
        },
      ],
    } as never, "direct");

    expect(question).toMatch(/Pronto para executar/i);
    expect(question).toMatch(/Petisco de teste/i);
    expect(question).toMatch(/Sim para seguir/i);
  });

  it("exposes executive shortcuts in the main menu keyboard", () => {
    const keyboard = buildTelegramMainMenuKeyboard();
    const labels = (keyboard.keyboard ?? []).flat().map(button => button.text).join(" | ");

    expect(labels).toMatch(/Caixa executiva/i);
    expect(labels).toMatch(/Atalhos/i);
  });

  it("rewrites guided edit turns with the selected item and section", () => {
    const rewritten = buildTelegramGuidedContextRewrite(
      {
        kind: "menu_edit",
        categoryId: "kids",
        categoryLabel: "Menu Kids",
        itemName: "Mini Burger",
      },
      "so a foto"
    );

    expect(rewritten).toMatch(/Mini Burger/);
    expect(rewritten).toMatch(/Menu Kids/);
    expect(rewritten).toMatch(/so a foto/i);
  });

  it("materializes a guided menu edit plan from short answers and a pending photo", () => {
    const nextPlan = applyTelegramGuidedContextToPlan({
      plan: {
        reply: "ok",
        replyFormat: "plain",
        needsClarification: true,
        clarificationQuestion: "Qual informação você quer editar?",
        publishRequested: false,
        discardRequested: false,
        previewRequested: true,
        memorySummary: "teste",
        actions: [],
      } as never,
      guidedContext: {
        kind: "menu_edit",
        categoryId: "jundiai",
        categoryLabel: "Jundiaí",
        itemName: "Petisco de teste",
      },
      attachmentPublicUrl: "/menu-real/telegram/nova-foto.jpg",
      messageText: "só a foto",
      currentState: {
        published: {
          menus: {
            houseCategories: [
              {
                id: "jundiai",
                label: "Jundiaí",
                items: [
                  {
                    id: "petisco-1",
                    name: "Petisco de teste",
                    desc: "Descricao atual",
                    image: "/menu-real/telegram/antiga.jpg",
                    sourceImage: "/menu-real/telegram/antiga.jpg",
                  },
                ],
              },
            ],
            brewery: { items: [] },
          },
          notices: [],
          hours: { regular: [], overrides: [] },
        },
        draft: null,
      } as never,
    });

    expect(nextPlan.needsClarification).toBe(false);
    expect(nextPlan.actions[0]?.kind).toBe("menu_upsert");
    expect((nextPlan.actions[0] as { data: Record<string, unknown> }).data.categoryLabel).toBe("Jundiaí");
    expect((nextPlan.actions[0] as { data: Record<string, unknown> }).data.itemName).toBe("Petisco de teste");
    expect((nextPlan.actions[0] as { data: Record<string, unknown> }).data.description).toBe("Descricao atual");
    expect((nextPlan.actions[0] as { data: Record<string, unknown> }).data.imageUrl).toBe("/menu-real/telegram/nova-foto.jpg");
  });

  it("materializes a guided menu edit plan when only a new photo arrives", () => {
    const nextPlan = applyTelegramGuidedContextToPlan({
      plan: {
        reply: "ok",
        replyFormat: "plain",
        needsClarification: true,
        clarificationQuestion: "Qual informacao voce quer editar?",
        publishRequested: false,
        discardRequested: false,
        previewRequested: true,
        memorySummary: "teste",
        actions: [],
      } as never,
      guidedContext: {
        kind: "menu_edit",
        categoryId: "jundiai",
        categoryLabel: "Jundiai",
        itemName: "Petisco de teste",
      },
      attachmentPublicUrl: "/menu-real/telegram/so-foto.jpg",
      messageText: "",
      currentState: {
        published: {
          menus: {
            houseCategories: [
              {
                id: "jundiai",
                label: "Jundiai",
                items: [
                  {
                    id: "petisco-1",
                    name: "Petisco de teste",
                    desc: "Descricao atual",
                    image: "/menu-real/telegram/antiga.jpg",
                    sourceImage: "/menu-real/telegram/antiga.jpg",
                  },
                ],
              },
            ],
            brewery: { items: [] },
          },
          notices: [],
          hours: { regular: [], overrides: [] },
        },
        draft: null,
      } as never,
    });

    expect(nextPlan.needsClarification).toBe(false);
    expect(nextPlan.actions[0]?.kind).toBe("menu_upsert");
    expect((nextPlan.actions[0] as { data: Record<string, unknown> }).data.itemName).toBe("Petisco de teste");
    expect((nextPlan.actions[0] as { data: Record<string, unknown> }).data.description).toBe("Descricao atual");
    expect((nextPlan.actions[0] as { data: Record<string, unknown> }).data.imageUrl).toBe("/menu-real/telegram/so-foto.jpg");
  });

  it("materializes a guided menu add plan from a pending category and photo", () => {
    const nextPlan = applyTelegramGuidedContextToPlan({
      plan: {
        reply: "ok",
        replyFormat: "plain",
        needsClarification: true,
        clarificationQuestion: "Agora envie a foto, nome e descrição",
        publishRequested: false,
        discardRequested: false,
        previewRequested: true,
        memorySummary: "teste",
        actions: [
          {
            kind: "menu_upsert",
            data: {
              menu: "house",
              itemName: "Sobremesa teste",
              description: "Descricao teste",
            },
          },
        ],
      } as never,
      guidedContext: {
        kind: "menu_add",
        categoryId: "entradas",
        categoryLabel: "Entradas",
      },
      attachmentPublicUrl: "/menu-real/telegram/nova-foto-entrada.jpg",
      messageText: "foto recebida",
      currentState: {
        published: {
          menus: {
            houseCategories: [
              {
                id: "entradas",
                label: "Entradas",
                items: [],
              },
            ],
            brewery: { items: [] },
          },
          notices: [],
          hours: { regular: [], overrides: [] },
        },
        draft: null,
      } as never,
    });

    expect(nextPlan.needsClarification).toBe(false);
    expect(nextPlan.actions[0]?.kind).toBe("menu_upsert");
    expect((nextPlan.actions[0] as { data: Record<string, unknown> }).data.categoryId).toBe("entradas");
    expect((nextPlan.actions[0] as { data: Record<string, unknown> }).data.categoryLabel).toBe("Entradas");
    expect((nextPlan.actions[0] as { data: Record<string, unknown> }).data.imageUrl).toBe("/menu-real/telegram/nova-foto-entrada.jpg");
  });

  it("keeps the remove flow on the selected item label", () => {
    expect(telegramLabelsMatch("apagar item", "apagar item")).toBe(true);
    expect(telegramLabelsMatch("Petisco de teste", "Petisco de teste")).toBe(true);
  });

  it("auto-publishes confirmed site-content actions", () => {
    expect(
      shouldAutoPublishTelegramPlan({
        reply: "ok",
        replyFormat: "plain",
        needsClarification: false,
        clarificationQuestion: null,
        publishRequested: false,
        discardRequested: false,
        previewRequested: true,
        memorySummary: "teste",
        actions: [{ kind: "menu_remove", data: { menu: "house", matchBy: "petisco de teste" } }],
      } as never)
    ).toBe(true);

    expect(
      shouldAutoPublishTelegramPlan({
        reply: "ok",
        replyFormat: "plain",
        needsClarification: false,
        clarificationQuestion: null,
        publishRequested: false,
        discardRequested: false,
        previewRequested: true,
        memorySummary: "teste",
        actions: [{ kind: "task", data: { title: "Tarefa" } }],
      } as never)
    ).toBe(false);
  });

  it("rebuilds a pending outbound message when the clarification reply only contains the content", () => {
    const nextPlan = applyTelegramPendingClarificationToPlan({
      plan: {
        reply: "ok",
        replyFormat: "plain",
        needsClarification: false,
        clarificationQuestion: null,
        publishRequested: false,
        discardRequested: false,
        previewRequested: false,
        memorySummary: "teste",
        actions: [],
      } as never,
      pendingState: {
        version: 1,
        status: "active",
        reason: "clarification",
        createdAt: "2026-04-23T12:00:00.000Z",
        updatedAt: "2026-04-23T12:00:00.000Z",
        sourceMessage: "envie uma mensagem para o Celso no WhatsApp",
        sourceReply: "Qual mensagem voce deseja enviar para o Celso?",
        memorySummary: "teste",
        attachment: null,
        guidedContext: null,
        plan: {
          reply: "ok",
          replyFormat: "plain",
          needsClarification: true,
          clarificationQuestion: "Qual mensagem voce deseja enviar para o Celso?",
          publishRequested: false,
          discardRequested: false,
          previewRequested: false,
          memorySummary: "teste",
          actions: [{
            kind: "public_message",
            data: {
              channelCode: "whatsapp",
              displayName: "Celso",
              phone: "11961240197",
              externalId: "whatsapp:11961240197",
            },
          }],
        } as never,
      },
      messageText: "Celso, a cozinha encerra hoje as 23h.",
    });

    expect(nextPlan.needsClarification).toBe(false);
    expect(nextPlan.actions[0]?.kind).toBe("public_message");
    expect((nextPlan.actions[0] as { data: Record<string, unknown> }).data.channelCode).toBe("whatsapp");
    expect((nextPlan.actions[0] as { data: Record<string, unknown> }).data.displayName).toBe("Celso");
    expect((nextPlan.actions[0] as { data: Record<string, unknown> }).data.content).toBe("Celso, a cozinha encerra hoje as 23h.");
  });
});
