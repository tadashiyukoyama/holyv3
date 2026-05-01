import { beforeEach, describe, expect, it, vi } from "vitest";
import * as schema from "../../db/schema";

const { dbMock } = vi.hoisted(() => {
  const dbMock = {
    update: vi.fn(),
  };

  return { dbMock };
});

vi.mock("../../db", () => ({
  db: dbMock,
  schema,
}));

import { deadLetterOutboxItem, failOutboxItem, recordOutboxFailure, shouldDeadLetterOutboxItem } from "./retry";

describe("outbox retry boundary", () => {
  beforeEach(() => {
    dbMock.update.mockReset();
  });

  it("keeps items on the retry path until the max attempt is reached", () => {
    expect(shouldDeadLetterOutboxItem(0, 5)).toBe(false);
    expect(shouldDeadLetterOutboxItem(4, 5)).toBe(true);
    expect(shouldDeadLetterOutboxItem(null, 1)).toBe(true);
  });

  it("marks a failed item for retry", async () => {
    const setMock = vi.fn().mockReturnValue({
      where: vi.fn().mockResolvedValue(undefined),
    });
    dbMock.update.mockReturnValueOnce({ set: setMock });

    await failOutboxItem("outbox-1", "boom", 60000);

    expect(setMock).toHaveBeenCalledWith(
      expect.objectContaining({
        status: "failed",
        lastError: "boom",
      })
    );
  });

  it("dead-letters an item when the retry limit is exhausted", async () => {
    const setMock = vi.fn().mockReturnValue({
      where: vi.fn().mockResolvedValue(undefined),
    });
    dbMock.update.mockReturnValueOnce({ set: setMock });

    await recordOutboxFailure(
      {
        id: "outbox-dead-1",
        attemptCount: 4,
      },
      "invalid_payload",
      60000,
      5
    );

    expect(setMock).toHaveBeenCalledWith(
      expect.objectContaining({
        status: "dead",
        lastError: "invalid_payload",
      })
    );
  });

  it("dead-letters an item directly", async () => {
    const setMock = vi.fn().mockReturnValue({
      where: vi.fn().mockResolvedValue(undefined),
    });
    dbMock.update.mockReturnValueOnce({ set: setMock });

    await deadLetterOutboxItem("outbox-dead-2", "invalid_payload");

    expect(setMock).toHaveBeenCalledWith(
      expect.objectContaining({
        status: "dead",
        lastError: "invalid_payload",
      })
    );
  });
});
