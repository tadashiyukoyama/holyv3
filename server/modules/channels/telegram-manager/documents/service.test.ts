import { describe, expect, it, vi } from "vitest";

vi.mock("../../../../db", () => ({
  db: {
    select: () => ({
      from: () => ({
        where: () => ({
          limit: async () => [
            {
              id: "document-1",
              contactId: "contact-1",
              title: "Manual interno",
              category: "general",
              description: "Guia executivo",
              fileName: "manual.pdf",
              storagePath: "/storage/manual.pdf",
              tags: ["menu"],
              status: "active",
            },
          ],
        }),
      }),
    }),
    insert: () => ({
      values: () => ({
        $returningId: async () => [{ id: "document-1" }],
      }),
    }),
  },
  schema: {
    managerDocuments: {
      id: "id",
    },
  },
}));

vi.mock("../../../../messaging/managerNotifications", () => ({
  notifyTelegramManager: vi.fn(async () => null),
}));

import { notifyTelegramManager } from "../../../../messaging/managerNotifications";
import { createManagerDocument } from "./service";

describe("telegram-manager documents", () => {
  it("creates a document and relays it to Telegram when it does not come from Telegram", async () => {
    const document = await createManagerDocument({
      title: "Manual interno",
      category: "general",
      description: "Guia executivo",
      fileName: "manual.pdf",
      storagePath: "/storage/manual.pdf",
      tags: ["menu"],
      contactId: "contact-1",
      payload: {
        channelCode: "whatsapp",
        source: "site",
      },
    });

    expect(document?.id).toBe("document-1");
    expect(notifyTelegramManager).toHaveBeenCalledTimes(1);
    expect(String((notifyTelegramManager as unknown as { mock: { calls: unknown[][] } }).mock.calls[0]?.[0])).toContain("Novo documento");
  });
});
