import { randomUUID } from "node:crypto";

export type TelegramTrace = {
  traceId: string;
  info(stage: string, data?: Record<string, unknown>): void;
  warn(stage: string, data?: Record<string, unknown>): void;
  error(stage: string, data?: Record<string, unknown>): void;
};

type TelegramTraceContext = {
  traceId?: string | null;
  chatId?: string | null;
  messageId?: number | null;
  updateId?: number | null;
  senderName?: string | null;
  senderUsername?: string | null;
};

function truncateValue(value: string, limit = 220) {
  const compact = value.replace(/\s+/g, " ").trim();
  if (compact.length <= limit) return compact;
  return `${compact.slice(0, limit - 1)}...`;
}

function sanitizeValue(value: unknown): unknown {
  if (typeof value === "string") return truncateValue(value);
  if (typeof value === "number" || typeof value === "boolean" || value === null) return value;
  if (Array.isArray(value)) return value.slice(0, 20).map(item => sanitizeValue(item));
  if (value && typeof value === "object") {
    const entries = Object.entries(value as Record<string, unknown>).slice(0, 25);
    return Object.fromEntries(entries.map(([key, item]) => [key, sanitizeValue(item)]));
  }
  return String(value);
}

export function createTelegramTrace(context: TelegramTraceContext = {}): TelegramTrace {
  const traceId = context.traceId?.trim() || `tg-${randomUUID().slice(0, 8)}`;
  const base = {
    traceId,
    channel: "telegram",
    chatId: context.chatId ?? null,
    messageId: context.messageId ?? null,
    updateId: context.updateId ?? null,
    senderName: context.senderName ?? null,
    senderUsername: context.senderUsername ?? null,
  };

  function log(level: "info" | "warn" | "error", stage: string, data?: Record<string, unknown>) {
    const sanitized = data ? sanitizeValue(data) : {};
    const payload = {
      ...base,
      stage,
      at: new Date().toISOString(),
      ...(sanitized && typeof sanitized === "object" && !Array.isArray(sanitized) ? sanitized : {}),
    };
    const line = `[telegram.trace] ${JSON.stringify(payload)}`;
    if (level === "info") console.info(line);
    if (level === "warn") console.warn(line);
    if (level === "error") console.error(line);
  }

  return {
    traceId,
    info: (stage, data) => log("info", stage, data),
    warn: (stage, data) => log("warn", stage, data),
    error: (stage, data) => log("error", stage, data),
  };
}
