import { beforeEach, describe, expect, it, vi } from "vitest";
import * as schema from "../../db/schema";

const { dbMock } = vi.hoisted(() => {
  const dbMock = {
    select: vi.fn(),
    insert: vi.fn(),
  };
  return { dbMock };
});

vi.mock("../../db", () => ({
  db: dbMock,
  schema,
}));

import { createWaitlistRecord } from "./repository";

beforeEach(() => {
  dbMock.select.mockReset();
  dbMock.insert.mockReset();
});

describe("waitlist repository", () => {
  it("normalizes customer phone when creating a waitlist record", async () => {
    let insertedValues: Record<string, unknown> | null = null;

    dbMock.insert.mockReturnValue({
      values: (payload: Record<string, unknown>) => {
        insertedValues = payload;
        return {
          $returningId: async () => [{ id: "wait-1" }],
        };
      },
    });

    dbMock.select.mockReturnValue({
      from: () => ({
        where: () => ({
          limit: async () => [
            {
              id: "wait-1",
              customerName: "Ana",
              customerPhone: "5511777700123",
              roomId: "room-1",
              partySize: 4,
              status: "waiting",
              notes: null,
              createdAt: new Date("2026-04-24T12:00:00.000Z"),
              updatedAt: new Date("2026-04-24T12:00:00.000Z"),
            },
          ],
        }),
      }),
    });

    const entry = await createWaitlistRecord({
      customerName: "Ana",
      customerPhone: "11 77770-0123",
      roomId: "room-1",
      partySize: 4,
      notes: "mesa da janela",
    });

    expect(insertedValues).toMatchObject({
      customerName: "Ana",
      customerPhone: "5511777700123",
      roomId: "room-1",
      partySize: 4,
      status: "waiting",
      notes: "mesa da janela",
    });
    expect(entry.customerPhone).toBe("5511777700123");
  });
});
