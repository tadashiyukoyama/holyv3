import { beforeEach, describe, expect, it, vi } from "vitest";
import * as schema from "../db/schema";

const { dbMock } = vi.hoisted(() => {
  const dbMock = {
    select: vi.fn(),
    insert: vi.fn(),
    update: vi.fn(),
  };

  return { dbMock };
});

vi.mock("../db", () => ({
  db: dbMock,
  schema,
}));

import { drainMessagingActionOutbox, enqueueMessagingActionOutbox, normalizeMessagingActionOutboxDedupeKey } from "./actionOutbox";

describe("actionOutbox", () => {
  beforeEach(() => {
    dbMock.select.mockReset();
    dbMock.insert.mockReset();
    dbMock.update.mockReset();
  });

  it("does not requeue an existing dedupe item", async () => {
    const existingRow = {
      id: "outbox-existing-1",
      actionType: "public_inbound_message",
      status: "sent",
      dedupeKey: "public_inbound_message:whatsapp:wamid.1",
      payload: { message: "oi" },
      attemptCount: 1,
      lastError: null,
      availableAt: new Date("2026-04-22T10:00:00Z"),
      processedAt: new Date("2026-04-22T10:00:05Z"),
      createdAt: new Date("2026-04-22T09:59:00Z"),
      updatedAt: new Date("2026-04-22T10:00:05Z"),
    };

    dbMock.select.mockReturnValueOnce({
      from: vi.fn().mockReturnValue({
        where: vi.fn().mockReturnValue({
          limit: vi.fn().mockResolvedValueOnce([existingRow]),
        }),
      }),
    });

    const result = await enqueueMessagingActionOutbox({
      actionType: "public_inbound_message",
      dedupeKey: "public_inbound_message:whatsapp:wamid.1",
      payload: { message: "oi de novo" },
    });

    expect(result).toBe(existingRow);
    expect(dbMock.insert).not.toHaveBeenCalled();
    expect(dbMock.update).not.toHaveBeenCalled();
  });

  it("normalizes a long dedupe key to fit the database limit", () => {
    const original = `public_inbound_message:instagram:${"a".repeat(260)}`;
    const normalized = normalizeMessagingActionOutboxDedupeKey(original);

    expect(normalized).not.toBeNull();
    expect(normalized).not.toBe(original);
    expect(normalized!.length).toBeLessThanOrEqual(191);
    expect(normalized).toContain(":h:");
    expect(normalizeMessagingActionOutboxDedupeKey(original)).toBe(normalized);
  });

  it("uses the normalized dedupe key when checking for duplicates", async () => {
    const longDedupeKey = `public_inbound_message:instagram:${"b".repeat(260)}`;
    const normalizedDedupeKey = normalizeMessagingActionOutboxDedupeKey(longDedupeKey)!;
    const existingRow = {
      id: "outbox-existing-long",
      actionType: "public_inbound_message",
      status: "queued",
      dedupeKey: normalizedDedupeKey,
      payload: { message: "bom dia" },
      attemptCount: 0,
      lastError: null,
      availableAt: new Date("2026-04-25T10:00:00Z"),
      processedAt: null,
      createdAt: new Date("2026-04-25T10:00:00Z"),
      updatedAt: new Date("2026-04-25T10:00:00Z"),
    };

    const limitMock = vi.fn().mockResolvedValueOnce([existingRow]);
    const whereMock = vi.fn().mockReturnValue({ limit: limitMock });
    const fromMock = vi.fn().mockReturnValue({ where: whereMock });
    dbMock.select.mockReturnValueOnce({ from: fromMock });

    const result = await enqueueMessagingActionOutbox({
      actionType: "public_inbound_message",
      dedupeKey: longDedupeKey,
      payload: { message: "bom dia" },
    });

    expect(result).toBe(existingRow);
    expect(dbMock.insert).not.toHaveBeenCalled();
    expect(whereMock).toHaveBeenCalledTimes(1);
  });

  it("drains a due item and marks it as processed", async () => {
    const queuedRows = [
      {
        id: "outbox-1",
        actionType: "telegram_manager_notification",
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

    dbMock.select.mockReturnValue({
      from: vi.fn().mockReturnValue({
        where: vi.fn().mockReturnValue({
          orderBy: vi.fn().mockReturnValue({
            limit: vi.fn().mockResolvedValueOnce(queuedRows),
          }),
        }),
      }),
    });

    dbMock.update.mockReturnValue({
      set: vi.fn().mockReturnValue({
        where: vi.fn().mockResolvedValue(undefined),
      }),
    });

    const processed = await drainMessagingActionOutbox({
      actionType: "telegram_manager_notification",
      limit: 1,
      handleItem: async item => {
        expect(item.id).toBe("outbox-1");
        expect(item.payload?.message).toBe("Holy Water | Teste");
        return { ok: true };
      },
    });

    expect(processed).toBe(1);
    expect(dbMock.update).toHaveBeenCalled();
  });

  it("does not handle an item when another worker already claimed it", async () => {
    const queuedRows = [
      {
        id: "outbox-race-1",
        actionType: "public_inbound_message",
        status: "queued",
        dedupeKey: "public_inbound_message:whatsapp:wamid.race",
        payload: { message: "oi" },
        attemptCount: 0,
        lastError: null,
        availableAt: new Date("2026-04-22T10:00:00Z"),
        processedAt: null,
        createdAt: new Date("2026-04-22T09:59:00Z"),
        updatedAt: new Date("2026-04-22T09:59:00Z"),
      },
    ];

    dbMock.select.mockReturnValue({
      from: vi.fn().mockReturnValue({
        where: vi.fn().mockReturnValue({
          orderBy: vi.fn().mockReturnValue({
            limit: vi.fn().mockResolvedValueOnce(queuedRows),
          }),
        }),
      }),
    });

    dbMock.update.mockReturnValue({
      set: vi.fn().mockReturnValue({
        where: vi.fn().mockResolvedValue({ affectedRows: 0 }),
      }),
    });

    const handler = vi.fn().mockResolvedValue({ ok: true });
    const processed = await drainMessagingActionOutbox({
      actionType: "public_inbound_message",
      limit: 1,
      handleItem: handler,
    });

    expect(processed).toBe(1);
    expect(handler).not.toHaveBeenCalled();
    expect(dbMock.update).toHaveBeenCalledTimes(1);
  });

  it("dead-letters a permanently failing item after max attempts", async () => {
    const queuedRows = [
      {
        id: "outbox-dead-1",
        actionType: "public_inbound_message",
        status: "failed",
        dedupeKey: null,
        payload: { bad: true },
        attemptCount: 4,
        lastError: "previous",
        availableAt: new Date("2026-04-22T10:00:00Z"),
        processedAt: null,
        createdAt: new Date("2026-04-22T09:59:00Z"),
        updatedAt: new Date("2026-04-22T09:59:00Z"),
      },
    ];

    const setMock = vi.fn().mockReturnValue({
      where: vi.fn().mockResolvedValue(undefined),
    });

    dbMock.select.mockReturnValue({
      from: vi.fn().mockReturnValue({
        where: vi.fn().mockReturnValue({
          orderBy: vi.fn().mockReturnValue({
            limit: vi.fn().mockResolvedValueOnce(queuedRows),
          }),
        }),
      }),
    });

    dbMock.update.mockReturnValue({
      set: setMock,
    });

    const processed = await drainMessagingActionOutbox({
      actionType: "public_inbound_message",
      limit: 1,
      maxAttempts: 5,
      handleItem: async () => ({ ok: false, error: "invalid_payload" }),
    });

    expect(processed).toBe(1);
    expect(setMock).toHaveBeenCalledWith(expect.objectContaining({ status: "dead" }));
  });
});
