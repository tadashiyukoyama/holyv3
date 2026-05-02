import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import * as actualSchema from "../../db/schema";

const { dbMock } = vi.hoisted(() => ({
  dbMock: {
    insert: vi.fn(),
  },
}));

vi.mock("../../db", () => ({
  db: dbMock,
  schema: actualSchema,
}));

import { recordSupportAudit } from "./audit";

const insertCalls: Array<{ table: unknown; values: unknown }> = [];

beforeEach(() => {
  dbMock.insert.mockReset();
  insertCalls.length = 0;
  dbMock.insert.mockImplementation((table: unknown) => ({
    values: async (values: unknown) => {
      insertCalls.push({ table, values });
      return undefined;
    },
  }));
});

afterAll(() => {
  dbMock.insert.mockReset();
});

describe("support audit boundary", () => {
  it("redacts sensitive payloads before persisting audit rows", async () => {
    await recordSupportAudit("support.chat", {
      sessionId: "sess-1",
      token: "sk-live-secret",
      nested: {
        authorization: "Bearer abcdef123456",
      },
    });

    expect(insertCalls).toHaveLength(1);
    expect(JSON.stringify(insertCalls[0].values)).not.toContain("sk-live-secret");
    expect(JSON.stringify(insertCalls[0].values)).not.toContain("abcdef123456");
    expect(JSON.stringify(insertCalls[0].values)).toContain("[redacted]");
  });
});
