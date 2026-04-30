import path from "node:path";
import { getTelegramSecretToken } from "../modules/channels/telegram-manager/webhook";

export type {
  TelegramWebhookContact,
  TelegramWebhookDocument,
  TelegramWebhookEvent,
  TelegramWebhookMessage,
  TelegramWebhookUpdate,
} from "../modules/channels/telegram-manager/webhook/types";

export {
  buildTelegramAckText,
  buildTelegramNotificationText,
  getTelegramSecretToken,
  getTelegramWebhookChatId,
  parseTelegramWebhookUpdate,
} from "../modules/channels/telegram-manager/webhook";

const TELEGRAM_API_BASE = "https://api.telegram.org";
const TELEGRAM_MESSAGE_LIMIT = 3900;

export type TelegramRuntimeConfig = {
  enabled: boolean;
  botToken: string;
  chatId: string;
  chatIds: string[];
  webhookUrl: string;
  webhookSecret: string;
};

export type TelegramApiResult<T = unknown> = {
  ok: boolean;
  status: number;
  description: string | null;
  result: T | null;
  error: string | null;
  skipped: boolean;
};

export type TelegramReplyMarkup = {
  keyboard?: Array<Array<{ text: string }>>;
  inline_keyboard?: Array<Array<{ text: string; callback_data: string }>>;
  resize_keyboard?: boolean;
  one_time_keyboard?: boolean;
  selective?: boolean;
};

export type TelegramFileDownloadResult = {
  file_path?: string;
  buffer?: Buffer;
  fileName?: string | null;
  mimeType?: string | null;
};

function toText(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

export function parseTelegramChatIds(value: unknown) {
  if (typeof value !== "string") return [];
  const seen = new Set<string>();
  return value
    .split(/[\s,;]+/)
    .map(part => part.trim())
    .filter(Boolean)
    .filter(chatId => {
      if (seen.has(chatId)) return false;
      seen.add(chatId);
      return true;
    });
}

function truncateTelegramText(text: string) {
  const trimmed = text.trim();
  if (trimmed.length <= TELEGRAM_MESSAGE_LIMIT) return trimmed;
  return `${trimmed.slice(0, TELEGRAM_MESSAGE_LIMIT - 1)}...`;
}

export function resolveTelegramRuntimeConfig(settings: Record<string, string | undefined>): TelegramRuntimeConfig {
  const botToken = toText(settings.telegram_bot_token);
  const webhookSecret = toText(settings.telegram_webhook_secret) || getTelegramSecretToken(botToken) || toText(settings.webhook_ingest_secret);
  const chatIds = parseTelegramChatIds(settings.telegram_chat_id);
  return {
    enabled: settings.telegram_enabled ? settings.telegram_enabled === "true" || settings.telegram_enabled === "1" || settings.telegram_enabled === "on" : false,
    botToken,
    chatId: chatIds[0] ?? "",
    chatIds,
    webhookUrl: toText(settings.telegram_webhook_url),
    webhookSecret,
  };
}

async function callTelegramApi<T = unknown>(botToken: string, method: string, body: Record<string, unknown>) {
  const token = botToken.trim();
  if (!token) {
    return {
      ok: false,
      status: 0,
      description: "missing_bot_token",
      result: null,
      error: "missing_bot_token",
      skipped: true,
    } satisfies TelegramApiResult<T>;
  }

  const controller = new AbortController();
  const timeout = globalThis.setTimeout(() => controller.abort(), 8000);
  try {
    const response = await fetch(`${TELEGRAM_API_BASE}/bot${token}/${method}`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        accept: "application/json",
      },
      body: JSON.stringify(body),
      signal: controller.signal,
    });

    const text = await response.text().catch(() => "");
    let parsed: Record<string, unknown> | null = null;
    if (text.trim()) {
      try {
        parsed = JSON.parse(text) as Record<string, unknown>;
      } catch {
        parsed = null;
      }
    }

    if (!response.ok || (parsed && parsed.ok === false)) {
      return {
        ok: false,
        status: response.status,
        description:
          typeof parsed?.description === "string" && parsed.description.trim()
            ? parsed.description.trim()
            : text.trim() || `telegram_http_${response.status}`,
        result: (parsed?.result as T | null) ?? null,
        error: typeof parsed?.description === "string" && parsed.description.trim() ? parsed.description.trim() : `telegram_http_${response.status}`,
        skipped: false,
      } satisfies TelegramApiResult<T>;
    }

    return {
      ok: true,
      status: response.status,
      description: typeof parsed?.description === "string" ? parsed.description : null,
      result: (parsed?.result as T | null) ?? null,
      error: null,
      skipped: false,
    } satisfies TelegramApiResult<T>;
  } catch (error) {
    return {
      ok: false,
      status: 0,
      description: error instanceof Error ? error.message : String(error),
      result: null,
      error: error instanceof Error ? error.message : String(error),
      skipped: false,
    } satisfies TelegramApiResult<T>;
  } finally {
    globalThis.clearTimeout(timeout);
  }
}

export async function getTelegramFile(botToken: string, fileId: string): Promise<TelegramApiResult<TelegramFileDownloadResult>> {
  const token = botToken.trim();
  if (!token || !fileId.trim()) {
    return {
      ok: false,
      status: 0,
      description: "missing_file_id",
      result: null,
      error: "missing_file_id",
      skipped: true,
    };
  }

  const fileMeta = await callTelegramApi<{ file_path?: string }>(token, "getFile", {
    file_id: fileId.trim(),
  });
  if (!fileMeta.ok || !fileMeta.result?.file_path) return fileMeta;

  const fileUrl = `${TELEGRAM_API_BASE}/file/bot${token}/${fileMeta.result.file_path}`;
  const response = await fetch(fileUrl);
  if (!response.ok) {
    return {
      ok: false,
      status: response.status,
      description: response.statusText || "telegram_file_download_failed",
      result: fileMeta.result,
      error: response.statusText || "telegram_file_download_failed",
      skipped: false,
    };
  }

  const buffer = Buffer.from(await response.arrayBuffer());
  return {
    ok: true,
    status: response.status,
    description: fileMeta.description,
    result: {
      ...fileMeta.result,
      buffer,
      fileName: path.basename(fileMeta.result.file_path),
      mimeType: response.headers.get("content-type") ?? null,
    },
    error: null,
    skipped: false,
  };
}

export async function registerTelegramWebhook(botToken: string, webhookUrl: string) {
  return callTelegramApi(botToken, "setWebhook", {
    url: webhookUrl.trim(),
    secret_token: getTelegramSecretToken(botToken),
    allowed_updates: ["message", "edited_message", "channel_post"],
  });
}

export async function deleteTelegramWebhook(botToken: string) {
  return callTelegramApi(botToken, "deleteWebhook", {
    drop_pending_updates: false,
  });
}

export async function sendTelegramMessage(
  botToken: string,
  chatId: string,
  text: string,
  options?: {
    replyToMessageId?: number | null;
    disableNotification?: boolean;
    parseMode?: "HTML" | "Markdown" | "MarkdownV2" | null;
    replyMarkup?: TelegramReplyMarkup | null;
  }
) {
  const cleanedText = truncateTelegramText(text);
  if (!cleanedText) {
    return {
      ok: false,
      status: 0,
      description: "empty_message",
      result: null,
      error: "empty_message",
      skipped: true,
    } satisfies TelegramApiResult;
  }

  return callTelegramApi(botToken, "sendMessage", {
    chat_id: chatId.trim(),
    text: cleanedText,
    disable_web_page_preview: true,
    disable_notification: options?.disableNotification ?? false,
    ...(options?.parseMode ? { parse_mode: options.parseMode } : {}),
    ...(options?.replyMarkup ? { reply_markup: options.replyMarkup } : {}),
    ...(typeof options?.replyToMessageId === "number" ? { reply_to_message_id: options.replyToMessageId } : {}),
  });
}

export async function sendTelegramPhoto(
  botToken: string,
  chatId: string,
  photo: string,
  options?: {
    caption?: string | null;
    replyToMessageId?: number | null;
    disableNotification?: boolean;
    parseMode?: "HTML" | "Markdown" | "MarkdownV2" | null;
    replyMarkup?: TelegramReplyMarkup | null;
  }
) {
  return callTelegramApi(botToken, "sendPhoto", {
    chat_id: chatId.trim(),
    photo,
    ...(options?.caption ? { caption: truncateTelegramText(options.caption) } : {}),
    disable_notification: options?.disableNotification ?? false,
    ...(options?.parseMode ? { parse_mode: options.parseMode } : {}),
    ...(options?.replyMarkup ? { reply_markup: options.replyMarkup } : {}),
    ...(typeof options?.replyToMessageId === "number" ? { reply_to_message_id: options.replyToMessageId } : {}),
  });
}
