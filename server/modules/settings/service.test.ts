import { beforeEach, describe, expect, it, vi } from "vitest";
import { SECRET_SETTINGS_MARKER } from "@shared/settingsSecrets";

const state = {
  rows: [] as Array<{ key: string; value: string | null }>,
};

const { dbMock, syncMessagingChannelsMock, syncTelegramWebhookMock } = vi.hoisted(() => {
  const dbMock = {
    select: vi.fn(),
    insert: vi.fn(),
  };

  const syncMessagingChannelsMock = vi.fn();
  const syncTelegramWebhookMock = vi.fn();

  return { dbMock, syncMessagingChannelsMock, syncTelegramWebhookMock };
});

vi.mock("../../db", () => ({
  db: dbMock,
  schema: { settings: { tableName: "settings" } },
}));

vi.mock("../../messaging/service", () => ({
  syncMessagingChannelsFromSettings: syncMessagingChannelsMock,
  syncTelegramWebhookFromSettings: syncTelegramWebhookMock,
}));

import { loadSettingsForClient, saveSettings } from "./service";

  beforeEach(() => {
    state.rows = [
      { key: "restaurant_name", value: "Holy Water" },
      { key: "openai_api_key", value: "sk-live-secret" },
      { key: "openai_model", value: "gpt-4o-mini" },
      { key: "whatsapp_access_token", value: "whatsapp-live-secret" },
      { key: "whatsapp_app_secret", value: "whatsapp-app-secret" },
      { key: "telegram_bot_token", value: "tg-live-secret" },
      { key: "site_chat_widget_key", value: "widget-public" },
    ];

  dbMock.select.mockReset();
  dbMock.insert.mockReset();
  syncMessagingChannelsMock.mockReset();
  syncTelegramWebhookMock.mockReset();

  dbMock.select.mockImplementation(() => ({
    from: vi.fn(async () => state.rows),
  }));

  dbMock.insert.mockImplementation(() => ({
    values: vi.fn(({ key, value }: { key: string; value: string }) => {
      const index = state.rows.findIndex(row => row.key === key);
      const nextRow = { key, value };
      if (index >= 0) {
        state.rows[index] = nextRow;
      } else {
        state.rows.push(nextRow);
      }

      return {
        onDuplicateKeyUpdate: vi.fn(async () => undefined),
      };
    }),
  }));
});

describe("settings module service", () => {
  it("redacts sensitive values while keeping non-sensitive values visible", async () => {
    const settings = await loadSettingsForClient();

    expect(settings.restaurant_name).toBe("Holy Water");
    expect(settings.openai_api_key).toBe(SECRET_SETTINGS_MARKER);
    expect(settings.openai_model).toBe("gpt-4o-mini");
    expect(settings.telegram_bot_token).toBe(SECRET_SETTINGS_MARKER);
    expect(settings.site_chat_widget_key).toBe("widget-public");
  });

  it("preserves existing sensitive values when blank values are submitted", async () => {
    await saveSettings({
      restaurant_name: "Holy Water - Updated",
      openai_api_key: "",
      openai_model: "gpt-4.1",
      whatsapp_access_token: "",
      whatsapp_app_secret: "   ",
      telegram_bot_token: "",
      site_chat_widget_key: "widget-public",
    });

    expect(dbMock.insert).toHaveBeenCalledTimes(7);
    expect(syncMessagingChannelsMock).toHaveBeenCalledTimes(1);
    expect(syncTelegramWebhookMock).toHaveBeenCalledTimes(1);

    const settings = await loadSettingsForClient();

    expect(settings.restaurant_name).toBe("Holy Water - Updated");
    expect(settings.openai_api_key).toBe(SECRET_SETTINGS_MARKER);
    expect(settings.openai_model).toBe("gpt-4.1");
    expect(settings.whatsapp_access_token).toBe(SECRET_SETTINGS_MARKER);
    expect(settings.whatsapp_app_secret).toBe(SECRET_SETTINGS_MARKER);
    expect(settings.telegram_bot_token).toBe(SECRET_SETTINGS_MARKER);
    expect(settings.site_chat_widget_key).toBe("widget-public");
    expect(state.rows.find(row => row.key === "openai_api_key")?.value).toBe("sk-live-secret");
    expect(state.rows.find(row => row.key === "whatsapp_access_token")?.value).toBe("whatsapp-live-secret");
    expect(state.rows.find(row => row.key === "whatsapp_app_secret")?.value).toBe("whatsapp-app-secret");
    expect(state.rows.find(row => row.key === "telegram_bot_token")?.value).toBe("tg-live-secret");
  });

  it("preserves existing secrets when the safe marker is submitted and keeps the save syncs", async () => {
    await saveSettings({
      restaurant_name: "Holy Water - Updated",
      openai_api_key: SECRET_SETTINGS_MARKER,
      openai_model: "gpt-4.1",
      telegram_bot_token: "tg-new-secret",
      site_chat_widget_key: "widget-public",
    });

    expect(dbMock.insert).toHaveBeenCalledTimes(4);
    expect(syncMessagingChannelsMock).toHaveBeenCalledTimes(1);
    expect(syncTelegramWebhookMock).toHaveBeenCalledTimes(1);

    const settings = await loadSettingsForClient();

    expect(settings.restaurant_name).toBe("Holy Water - Updated");
    expect(settings.openai_api_key).toBe(SECRET_SETTINGS_MARKER);
    expect(settings.openai_model).toBe("gpt-4.1");
    expect(settings.telegram_bot_token).toBe(SECRET_SETTINGS_MARKER);
    expect(settings.site_chat_widget_key).toBe("widget-public");
    expect(state.rows.find(row => row.key === "openai_api_key")?.value).toBe("sk-live-secret");
    expect(state.rows.find(row => row.key === "openai_model")?.value).toBe("gpt-4.1");
  });
});
