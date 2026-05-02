import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as actualSchema from "../../db/schema";

const originalOpenAiKey = process.env.OPENAI_API_KEY;
const originalOpenAiModel = process.env.OPENAI_MODEL;

const { dbMock, fetchMock } = vi.hoisted(() => ({
  dbMock: {
    insert: vi.fn(),
  },
  fetchMock: vi.fn(),
}));

vi.mock("../../db", () => ({
  db: dbMock,
  schema: actualSchema,
}));

import { handleSupportChat } from "./chat";

const insertCalls: Array<{ values: unknown }> = [];

beforeEach(() => {
  dbMock.insert.mockReset();
  fetchMock.mockReset();
  insertCalls.length = 0;
  dbMock.insert.mockImplementation(() => ({
    values: async (values: unknown) => {
      insertCalls.push({ values });
      return undefined;
    },
  }));
  delete process.env.OPENAI_API_KEY;
  delete process.env.OPENAI_MODEL;
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

afterAll(() => {
  if (originalOpenAiKey) {
    process.env.OPENAI_API_KEY = originalOpenAiKey;
  } else {
    delete process.env.OPENAI_API_KEY;
  }

  if (originalOpenAiModel) {
    process.env.OPENAI_MODEL = originalOpenAiModel;
  } else {
    delete process.env.OPENAI_MODEL;
  }
});

describe("support chat boundary", () => {
  it("falls back offline and redacts the provider error when OpenAI is unavailable", async () => {
    process.env.OPENAI_API_KEY = "sk-test";
    fetchMock.mockResolvedValue({
      ok: false,
      status: 500,
      text: async () => "Authorization: Bearer sk-live-secret",
    });

    const result = await handleSupportChat({
      sessionId: "sess-offline",
      message: "Preciso de ajuda com scan e token sk-live-secret",
    });

    expect(result.mode).toBe("offline");
    expect(result.reply).toContain("Modo offline");
    expect(result.reply).not.toContain("sk-live-secret");
    expect(result.fallbackReason).toContain("[redacted]");
    expect(JSON.stringify(insertCalls)).not.toContain("sk-live-secret");
    expect(JSON.stringify(insertCalls)).toContain("[redacted]");
  });

  it("persists openai replies with redaction and the current support prompt", async () => {
    process.env.OPENAI_API_KEY = "sk-test";
    process.env.OPENAI_MODEL = "gpt-test";
    fetchMock.mockResolvedValue({
      ok: true,
      json: async () => ({
        choices: [
          {
            message: {
              content: "Resposta com secret sk-live-secret",
            },
          },
        ],
      }),
    });

    const result = await handleSupportChat({
      sessionId: "sess-openai",
      message: "Quero revisar o suporte",
    });

    expect(result.mode).toBe("openai");
    expect(result.reply).toContain("[redacted]");
    expect(JSON.stringify(insertCalls)).not.toContain("sk-live-secret");
    expect(insertCalls).toHaveLength(3);

    const [userInsert, assistantInsert] = insertCalls;
    expect(JSON.stringify(userInsert.values)).toContain("Quero revisar o suporte");
    expect(JSON.stringify(assistantInsert.values)).toContain("[redacted]");

    const requestBody = JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body ?? "{}"));
    expect(requestBody.model).toBe("gpt-test");
    expect(requestBody.messages).toEqual([
      {
        role: "system",
        content: "Voce e um agente de suporte operacional. Seja direto, nao exponha segredos e sugira passos seguros.",
      },
      {
        role: "user",
        content: "Quero revisar o suporte",
      },
    ]);
  });
});
