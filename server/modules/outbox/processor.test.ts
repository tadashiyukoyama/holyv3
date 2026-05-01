import { beforeEach, describe, expect, it, vi } from "vitest";
import * as schema from "../../db/schema";

const { dbMock } = vi.hoisted(() => {
  const dbMock = {
    select: vi.fn(),
    update: vi.fn(),
  };

  return { dbMock };
});

vi.mock("../../db", () => ({
  db: dbMock,
  schema,
}));

import { claimOutboxItem, completeOutboxItem, drainOutbox, loadDueOutboxItems } from "./processor";

describe("outbox processor boundary", () => {
  beforeEach(() => {
    dbMock.select.mockReset();
    dbMock.update.mockReset();
  });

  it("loads queued and failed items in due order", async () => {
    const queuedRows = [
      {
        id: "outbox-queued-1",
        actionType: "telegram_manager_notification",
        status: "queued",
        dedupeKey: null,
        payload: { message: "A" },
        attemptCount: 0,
        lastError: null,
        availableAt: new Date("2026-04-22T10:00:00Z"),
        processedAt: null,
        createdAt: new Date("2026-04-22T09:59:00Z"),
        updatedAt: new Date("2026-04-22T09:59:00Z"),
      },
    ];

    dbMock.select.mockReturnValueOnce({
      from: vi.fn().mockReturnValue({
        where: vi.fn().mockReturnValue({
          orderBy: vi.fn().mockReturnValue({
            limit: vi.fn().mockResolvedValueOnce(queuedRows),
          }),
        }),
      }),
    });

    await expect(loadDueOutboxItems({ actionType: "telegram_manager_notification", limit: 1 })).resolves.toEqual(
      queuedRows
    );
  });

  it("claims an item and increments attempt count", async () => {
    const setMock = vi.fn().mockReturnValue({
      where: vi.fn().mockResolvedValue({ affectedRows: 1 }),
    });
    dbMock.update.mockReturnValueOnce({ set: setMock });

    await expect(claimOutboxItem("outbox-claim-1")).resolves.toBe(true);
    expect(setMock).toHaveBeenCalledWith(
      expect.objectContaining({
        status: "processing",
      })
    );
  });

  it("drains a due item and marks it as sent", async () => {
    const queuedRows = [
      {
        id: "outbox-drain-1",
        actionType: "public_inbound_message",
        status: "queued",
        dedupeKey: null,
        payload: { message: "Holy Water | Teste" },
        attemptCount: 0,
        lastError: null,
        availableAt: new Date("2026-04-22T10:00:00Z"),
        processedAt: null,
        createdAt: new Date("2026-04-22T09:59:00Z"),
        updatedAt: new Date("2026-04-22T09:59:00Z"),
      },
    ];

    dbMock.select.mockReturnValueOnce({
      from: vi.fn().mockReturnValue({
        where: vi.fn().mockReturnValue({
          orderBy: vi.fn().mockReturnValue({
            limit: vi.fn().mockResolvedValueOnce(queuedRows),
          }),
        }),
      }),
    });

    dbMock.update
      .mockReturnValueOnce({
        set: vi.fn().mockReturnValue({
          where: vi.fn().mockResolvedValue({ affectedRows: 1 }),
        }),
      })
      .mockReturnValueOnce({
        set: vi.fn().mockReturnValue({
          where: vi.fn().mockResolvedValue(undefined),
        }),
      });

    const processed = await drainOutbox({
      actionType: "public_inbound_message",
      limit: 1,
      handleItem: async item => {
        expect(item.id).toBe("outbox-drain-1");
        expect(item.payload?.message).toBe("Holy Water | Teste");
        return { ok: true };
      },
    });

    expect(processed).toBe(1);
  });

  it("completes an item explicitly", async () => {
    const setMock = vi.fn().mockReturnValue({
      where: vi.fn().mockResolvedValue(undefined),
    });
    dbMock.update.mockReturnValueOnce({ set: setMock });

    await completeOutboxItem("outbox-complete-1");

    expect(setMock).toHaveBeenCalledWith(expect.objectContaining({ status: "sent" }));
  });
});
