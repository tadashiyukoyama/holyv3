import { normalizeSettingsForClient, normalizeSettingsForStorage } from "@shared/settingsSecrets";
import { syncMessagingChannelsFromSettings, syncTelegramWebhookFromSettings } from "../../messaging/service";
import { getSettingsMap, upsertSettings } from "./repository";
import { clearOpenAIConfigCache, refreshOpenAIConfigCacheFromSettings } from "./openaiRuntime";

export async function loadSettingsForClient() {
  return normalizeSettingsForClient(await getSettingsMap());
}

export async function saveSettings(input: Record<string, string | undefined>) {
  const entries = Object.entries(normalizeSettingsForStorage(input));
  await upsertSettings(entries);
  await syncMessagingChannelsFromSettings();
  await syncTelegramWebhookFromSettings();
  try {
    await refreshOpenAIConfigCacheFromSettings();
  } catch {
    clearOpenAIConfigCache();
  }
}
