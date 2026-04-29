import { describe, expect, it } from "vitest";
import {
  SECRET_SETTINGS_MARKER,
  decodeSecretSettingValue,
  isSensitiveSettingKey,
  maskSettingValueForClient,
  normalizeSettingsForClient,
  normalizeSettingsForStorage,
} from "@shared/settingsSecrets";

describe("settings secrets helpers", () => {
  it("detects sensitive keys by suffix", () => {
    expect(isSensitiveSettingKey("whatsapp_access_token")).toBe(true);
    expect(isSensitiveSettingKey("instagram_webhook_secret")).toBe(true);
    expect(isSensitiveSettingKey("openai_api_key")).toBe(true);
    expect(isSensitiveSettingKey("site_chat_widget_key")).toBe(false);
    expect(isSensitiveSettingKey("brand_name")).toBe(false);
  });

  it("masks sensitive values for the client", () => {
    expect(maskSettingValueForClient("whatsapp_access_token", "abc123")).toBe(SECRET_SETTINGS_MARKER);
    expect(maskSettingValueForClient("whatsapp_access_token", "")).toBe("");
    expect(maskSettingValueForClient("brand_name", "Holy Water")).toBe("Holy Water");
  });

  it("normalizes settings for the client without leaking raw secrets", () => {
    const result = normalizeSettingsForClient({
      brand_name: "Holy Water",
      whatsapp_access_token: "token-live",
      instagram_app_secret: "secret-live",
      site_chat_widget_key: "widget-public",
    });

    expect(result.brand_name).toBe("Holy Water");
    expect(result.whatsapp_access_token).toBe(SECRET_SETTINGS_MARKER);
    expect(result.instagram_app_secret).toBe(SECRET_SETTINGS_MARKER);
    expect(result.site_chat_widget_key).toBe("widget-public");
  });

  it("preserves non-secret values and skips safe markers on storage", () => {
    const result = normalizeSettingsForStorage({
      brand_name: "Holy Water",
      whatsapp_access_token: SECRET_SETTINGS_MARKER,
      instagram_app_secret: "new-secret",
      telegram_bot_token: SECRET_SETTINGS_MARKER,
      site_chat_widget_key: "widget-public",
    });

    expect(result).toEqual({
      brand_name: "Holy Water",
      instagram_app_secret: "new-secret",
      site_chat_widget_key: "widget-public",
    });
  });

  it("decodes the safe marker to an empty value", () => {
    expect(decodeSecretSettingValue(SECRET_SETTINGS_MARKER)).toBe("");
    expect(decodeSecretSettingValue("token-live")).toBe("token-live");
    expect(decodeSecretSettingValue(undefined)).toBe("");
  });
});

