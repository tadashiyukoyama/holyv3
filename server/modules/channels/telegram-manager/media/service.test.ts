import { beforeEach, describe, expect, it, vi } from "vitest";
import { buildTelegramMenuMediaReply, resolveTelegramExecutiveAttachment } from "./service";

vi.mock("../../../../messaging/telegram", () => ({
  getTelegramFile: async () => ({
    ok: true,
    status: 200,
    description: null,
    result: {
      buffer: Buffer.from("image"),
      fileName: "menu.jpg",
      mimeType: "image/jpeg",
    },
    error: null,
    skipped: false,
  }),
}));

vi.mock("../../../../content/menuMedia", () => ({
  buildMenuMediaAbsoluteUrl: (value: string) => `https://app.example${value}`,
  saveMenuMediaFile: async () => ({ publicPath: "/menu-real/upload.jpg" }),
}));

describe("telegram manager media helpers", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    delete process.env.OPENAI_API_KEY;
  });

  it("formats the menu media preview reply", () => {
    const reply = buildTelegramMenuMediaReply({
      imageUrl: "/menu-real/upload.jpg",
      title: "Picolé de Cupim",
      description: "Desfiado com mandioca no palito.",
      replyToMessageId: 77,
    });

    expect(reply.kind).toBe("photo");
    expect(reply.photo).toContain("/menu-real/upload.jpg");
    expect(reply.caption).toContain("Picolé de Cupim");
    expect(reply.replyToMessageId).toBe(77);
  });

  it("resolves a photo attachment into a saved public url", async () => {
    const result = await resolveTelegramExecutiveAttachment({
      telegramConfig: { enabled: true, botToken: "token", chatId: "1", chatIds: ["1"], webhookUrl: "", webhookSecret: "" } as never,
      messageText: "Nova foto",
      attachment: {
        kind: "photo",
        fileId: "file-id",
        fileName: "menu.jpg",
        mimeType: "image/jpeg",
      },
    });

    expect(result.effectiveText).toBe("Nova foto");
    expect(result.attachmentPublicUrl).toBe("/menu-real/upload.jpg");
  });
});
