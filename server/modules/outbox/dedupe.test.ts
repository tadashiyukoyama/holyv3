import { beforeEach, describe, expect, it, vi } from "vitest";
import * as schema from "../../db/schema";

const { dbMock } = vi.hoisted(() => {
  const dbMock = {
    select: vi.fn(),
  };

  return { dbMock };
});

vi.mock("../../db", () => ({
  db: dbMock,
  schema,
}));

import { findOutboxItemByDedupeKey, isDuplicateOutboxInsertError } from "./dedupe";

describe("outbox dedupe boundary", () => {
  beforeEach(() => {
    dbMock.select.mockReset();
  });

  it("detects nested duplicate entry errors", () => {
    expect(isDuplicateOutboxInsertError({ code: "ER_DUP_ENTRY" })).toBe(true);
    expect(isDuplicateOutboxInsertError({ message: "Duplicate entry on index" })).toBe(true);
    expect(isDuplicateOutboxInsertError({ cause: { sqlMessage: "ER_DUP_ENTRY" } })).toBe(true);
    expect(isDuplicateOutboxInsertError(new Error("boom"))).toBe(false);
  });

  it("loads an existing item by dedupe key", async () => {
    const existingRow = {
      id: "outbox-existing-1",
      actionType: "public_inbound_message",
      status: "queued",
      dedupeKey: "public_inbound_message:whatsapp:wamid.1",
      payload: { message: "oi" },
      attemptCount: 0,
      lastError: null,
      availableAt: new Date("2026-04-22T10:00:00Z"),
      processedAt: null,
      createdAt: new Date("2026-04-22T09:59:00Z"),
      updatedAt: new Date("2026-04-22T10:00:00Z"),
    };

    dbMock.select.mockReturnValueOnce({
      from: vi.fn().mockReturnValue({
        where: vi.fn().mockReturnValue({
          limit: vi.fn().mockResolvedValueOnce([existingRow]),
        }),
      }),
    });

    await expect(findOutboxItemByDedupeKey(existingRow.dedupeKey)).resolves.toBe(existingRow);
  });
});
