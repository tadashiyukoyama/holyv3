import { describe, expect, it, vi } from "vitest";

vi.mock("../../../../db", () => ({
  db: {
    select: () => ({
      from: () => ({
        where: () => ({
          limit: async () => [
            {
              id: "task-1",
              taskType: "complaint",
              title: "Reclamacao formal - Cesar",
              description: "Mensagem inicial: Cliente pediu retorno",
              status: "open",
              priority: "high",
              dueAt: null,
              contactId: "contact-1",
              payload: { channelCode: "whatsapp" },
            },
          ],
        }),
      }),
    }),
    insert: () => ({
      values: () => ({
        $returningId: async () => [{ id: "task-1" }],
      }),
    }),
  },
  schema: {
    managerTasks: {
      id: "id",
    },
  },
}));

vi.mock("../../../../messaging/managerNotifications", () => ({
  notifyTelegramManager: vi.fn(async () => null),
}));

vi.mock("../contacts", () => ({
  createManagerContact: vi.fn(async (input: { name: string; phone?: string | null; company?: string | null }) => ({
    id: "contact-1",
    contactType: "client",
    name: input.name,
    company: input.company ?? null,
    role: "complaint",
    phone: input.phone ?? null,
    email: null,
    notes: null,
    metadata: null,
  })),
}));

import { notifyTelegramManager } from "../../../../messaging/managerNotifications";
import { createManagerTask } from "./service";

describe("telegram-manager tasks", () => {
  it("creates a task, relays it to Telegram, and skips Telegram source relay", async () => {
    const task = await createManagerTask({
      taskType: "complaint",
      title: "Reclamacao formal - Cesar",
      description: "Mensagem inicial: Cliente pediu retorno",
      priority: "high",
      dueAt: null,
      contact: {
        contactType: "client",
        name: "Cesar",
        company: "Holy Water",
        role: "complaint",
        phone: "11961240197",
        email: null,
        notes: null,
        metadata: { source: "whatsapp" },
      },
      payload: {
        channelCode: "whatsapp",
        source: "site",
      },
    });

    expect(task?.id).toBe("task-1");
    expect(notifyTelegramManager).toHaveBeenCalledTimes(1);
    expect(String((notifyTelegramManager as unknown as { mock: { calls: unknown[][] } }).mock.calls[0]?.[0])).toContain("Nova tarefa");

    vi.mocked(notifyTelegramManager).mockClear();

    await createManagerTask({
      taskType: "note",
      title: "Nota executiva",
      description: "Resumo interno",
      priority: "normal",
      dueAt: null,
      contact: null,
      payload: {
        source: "telegram",
        channelCode: "telegram",
      },
    });

    expect(notifyTelegramManager).not.toHaveBeenCalled();
  });
});
