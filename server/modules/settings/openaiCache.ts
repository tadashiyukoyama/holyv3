export type OpenAIConfig = {
  apiKey: string | null;
  model: string;
};

export const DEFAULT_OPENAI_MODEL = "gpt-4o-mini";

let cachedOpenAIConfig: OpenAIConfig | null = null;

export function getCachedOpenAIConfig() {
  return cachedOpenAIConfig;
}

export function setCachedOpenAIConfig(config: OpenAIConfig | null) {
  cachedOpenAIConfig = config;
}

export function clearOpenAIConfigCache() {
  cachedOpenAIConfig = null;
}
