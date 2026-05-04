import { beforeEach, describe, expect, it, vi } from "vitest";

const state = {
  rows: [] as Array<{ key: string; value: string | null }>,
};

const { dbMock } = vi.hoisted(() => {
  return {
    dbMock: {
      select: vi.fn(),
    },
  };
});

vi.mock("../../db", () => ({
  db: dbMock,
  schema: { settings: { tableName: "settings" } },
}));

import {
  clearOpenAIConfigCache,
  getOpenAIConfig,
  refreshOpenAIConfigCacheFromSettings,
  resolveOpenAIConfigFromSettingsMap,
} from "./openaiRuntime";

beforeEach(() => {
  state.rows = [
    { key: "openai_api_key", value: "sk-live-secret" },
    { key: "openai_model", value: "gpt-4.1" },
  ];

  dbMock.select.mockReset();
  dbMock.select.mockImplementation(() => ({
    from: vi.fn(async () => state.rows),
  }));
  clearOpenAIConfigCache();
  delete process.env.OPENAI_API_KEY;
  delete process.env.OPENAI_MODEL;
});

describe("openai runtime settings", () => {
  it("resolves configuration from settings and caches it", async () => {
    const config = await refreshOpenAIConfigCacheFromSettings();

    expect(config).toEqual({
      apiKey: "sk-live-secret",
      model: "gpt-4.1",
    });
    expect(getOpenAIConfig()).toEqual({
      apiKey: "sk-live-secret",
      model: "gpt-4.1",
    });
  });

  it("falls back to env when settings are missing", () => {
    clearOpenAIConfigCache();
    process.env.OPENAI_API_KEY = "sk-env-secret";
    process.env.OPENAI_MODEL = "gpt-env";

    expect(getOpenAIConfig()).toEqual({
      apiKey: "sk-env-secret",
      model: "gpt-env",
    });
  });

  it("prefers settings values over env when the table has data", () => {
    process.env.OPENAI_API_KEY = "sk-env-secret";
    process.env.OPENAI_MODEL = "gpt-env";

    expect(
      resolveOpenAIConfigFromSettingsMap({
        openai_api_key: "sk-live-secret",
        openai_model: "gpt-4.1-mini",
      })
    ).toEqual({
      apiKey: "sk-live-secret",
      model: "gpt-4.1-mini",
    });
  });
});
