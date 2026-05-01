import type { AiConciergeRuntimeMode } from "./types";

export function hasOpenAiConciergeKey(apiKey = process.env.OPENAI_API_KEY) {
  return Boolean(apiKey?.trim());
}

export function resolveAiConciergeRuntimeMode(apiKey = process.env.OPENAI_API_KEY): AiConciergeRuntimeMode {
  return hasOpenAiConciergeKey(apiKey) ? "openai" : "deterministic";
}

export function shouldUseDeterministicAiConciergeFallback(apiKey = process.env.OPENAI_API_KEY) {
  return resolveAiConciergeRuntimeMode(apiKey) === "deterministic";
}
