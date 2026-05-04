import { isSecretMarker, isSensitiveSettingKey, normalizeSettingsForClient, normalizeSettingsForStorage } from "@shared/settingsSecrets";
import { syncMessagingChannelsFromSettings, syncTelegramWebhookFromSettings } from "../../messaging/service";
import { getSettingsMap, upsertSettings } from "./repository";
import { clearOpenAIConfigCache, refreshOpenAIConfigCacheFromSettings } from "./openaiRuntime";

export async function loadSettingsForClient() {
  return normalizeSettingsForClient(await getSettingsMap());
}

export async function saveSettings(input: Record<string, string | undefined>) {
  const currentSettings = await getSettingsMap();
  const entries: Array<[string, string]> = Object.entries(normalizeSettingsForStorage(input)).map(([key, value]) => {
    if (!isSensitiveSettingKey(key)) return [key, value] as [string, string];
    if (value.trim().length > 0) return [key, value] as [string, string];

    const currentValue = currentSettings[key]?.trim() ?? "";
    if (currentValue && !isSecretMarker(currentValue)) {
      return [key, currentValue] as [string, string];
    }

    return [key, value] as [string, string];
  });
  await upsertSettings(entries);
  await syncMessagingChannelsFromSettings();
  await syncTelegramWebhookFromSettings();
  try {
    await refreshOpenAIConfigCacheFromSettings();
  } catch {
    clearOpenAIConfigCache();
  }
}
