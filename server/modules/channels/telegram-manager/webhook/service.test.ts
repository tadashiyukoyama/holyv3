import { describe, expect, it } from "vitest";
import { buildTelegramAckText, buildTelegramNotificationText, getTelegramWebhookChatId, parseTelegramWebhookUpdate } from "./service";

describe("telegram manager webhook helpers", () => {
  it("parses a Telegram task command into an event", () => {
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
    expect(event?.payload?.source).toBe("telegram");
  });

  it("builds a readable notification text", () => {
    const text = buildTelegramNotificationText("Alerta de teste", [["Prioridade", "alta"], ["Canal", "telegram"]]);

    expect(text).toContain("Holy Water");
    expect(text).toContain("Prioridade: alta");
    expect(text).toContain("Canal: telegram");
  });

  it("resolves the webhook chat id from a payload", () => {
    expect(
      getTelegramWebhookChatId({
        message: {
          chat: { id: 12345 },
        },
      })
    ).toBe("12345");
  });

  it("builds an acknowledgement text for a document", () => {
    expect(buildTelegramAckText({
      type: "document",
      title: "Documento",
      message: "Documento",
      document: { title: "Manual" },
    })).toContain("Manual");
  });
});
