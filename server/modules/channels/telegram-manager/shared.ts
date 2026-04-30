export function hasTelegramSource(payload?: Record<string, unknown> | null) {
  return typeof payload?.source === "string" && payload.source === "telegram";
}
