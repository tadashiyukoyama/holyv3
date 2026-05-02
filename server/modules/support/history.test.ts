import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import * as actualSchema from "../../db/schema";

const { dbMock } = vi.hoisted(() => ({
  dbMock: {
    select: vi.fn(),
  },
}));

vi.mock("../../db", () => ({
  db: dbMock,
  schema: actualSchema,
}));

import { getSupportHistory } from "./history";

beforeEach(() => {
  dbMock.select.mockReset();
  dbMock.select.mockImplementation(() => ({
    from(table: any) {
      if (table === actualSchema.supportMessages) {
        return {
          where: () => ({
            orderBy: async () => [
              {
                sessionId: "sess-1",
                role: "user",
                content: "openai_api_key=sk-live-secret",
                meta: { source: "support_chat" },
                createdAt: new Date("2026-05-01T00:00:00.000Z"),
              },
            ],
          }),
        };
      }

      return Promise.resolve([]);
    },
  }));
});

afterAll(() => {
  dbMock.select.mockReset();
});

describe("support history boundary", () => {
  it("redacts secrets from support history", async () => {
    const result = await getSupportHistory("sess-1");

    expect(result.sessionId).toBe("sess-1");
    expect(result.messages).toHaveLength(1);
    expect(result.messages[0].content).toContain("[redacted]");
    expect(JSON.stringify(result)).not.toContain("sk-live-secret");
  });
});
