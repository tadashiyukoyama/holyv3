import { DEFAULT_OPENAI_MODEL, getCachedOpenAIConfig, setCachedOpenAIConfig, type OpenAIConfig } from "./openaiCache";
export { clearOpenAIConfigCache } from "./openaiCache";

function normalizeValue(value: string | null | undefined) {
  return typeof value === "string" && value.trim() ? value.trim() : "";
}

function resolveOpenAIConfigFromValues(values: Record<string, string | null | undefined>): OpenAIConfig {
  const settingsApiKey = normalizeValue(values.openai_api_key);
  const settingsModel = normalizeValue(values.openai_model);
  const envApiKey = normalizeValue(process.env.OPENAI_API_KEY);
  const envModel = normalizeValue(process.env.OPENAI_MODEL);

  return {
    apiKey: settingsApiKey || envApiKey || null,
    model: settingsModel || envModel || DEFAULT_OPENAI_MODEL,
  };
}

export function getOpenAIConfig(): OpenAIConfig {
  return getCachedOpenAIConfig() ?? resolveOpenAIConfigFromValues({});
}

export async function refreshOpenAIConfigCacheFromSettings() {
  const { getSettingsMap } = await import("./repository");
  const next = resolveOpenAIConfigFromValues(await getSettingsMap());
  setCachedOpenAIConfig(next);
  return next;
}

export function resolveOpenAIConfigFromSettingsMap(values: Record<string, string | null | undefined>) {
  return resolveOpenAIConfigFromValues(values);
}
