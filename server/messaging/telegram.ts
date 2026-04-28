import { createHash } from "node:crypto";
import path from "node:path";

const TELEGRAM_API_BASE = "https://api.telegram.org";
const TELEGRAM_MESSAGE_LIMIT = 3900;

export type TelegramWebhookContact = {
  contactType?: string;
  name: string;
  company?: string | null;
  role?: string | null;
  phone?: string | null;
  email?: string | null;
  notes?: string | null;
  metadata?: Record<string, unknown> | null;
};

export type TelegramWebhookDocument = {
  title: string;
  category?: string;
  description?: string | null;
  fileName?: string | null;
  storagePath?: string | null;
  tags?: string[] | null;
  contactId?: string | null;
};

export type TelegramWebhookEvent =
  | {
      type: "alert";
      title: string;
      message: string;
      taskType?: string;
      severity?: string;
      priority?: string;
      dueAt?: Date | string | null;
      contact?: TelegramWebhookContact | null;
      document?: TelegramWebhookDocument | null;
      payload?: Record<string, unknown> | null;
    }
  | {
      type: "task" | "note";
      title: string;
      message: string;
      taskType?: string;
      severity?: string;
      priority?: string;
      dueAt?: Date | string | null;
      contact?: TelegramWebhookContact | null;
      document?: TelegramWebhookDocument | null;
      payload?: Record<string, unknown> | null;
    }
  | {
      type: "document";
      title: string;
      message: string;
      taskType?: string;
      severity?: string;
      priority?: string;
      dueAt?: Date | string | null;
      contact?: TelegramWebhookContact | null;
      document: TelegramWebhookDocument;
      payload?: Record<string, unknown> | null;
    }
  | {
      type: "contact";
      title: string;
      message: string;
      taskType?: string;
      severity?: string;
      priority?: string;
      dueAt?: Date | string | null;
      contact: TelegramWebhookContact;
      document?: TelegramWebhookDocument | null;
      payload?: Record<string, unknown> | null;
    };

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

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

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

function firstLine(value: string) {
  const trimmed = value.trim();
  if (!trimmed) return "";
  return trimmed.split(/\r?\n/)[0]?.trim() ?? "";
}

function restAfterFirstLine(value: string) {
  const lines = value.trim().split(/\r?\n/);
  if (lines.length <= 1) return "";
  return lines.slice(1).join("\n").trim();
}

function parseTelegramCommand(text: string) {
  const match = text.trim().match(/^\/([a-z0-9_]+)(?:@\w+)?(?:\s+([\s\S]*))?$/i);
  if (!match) return null;
  return {
    command: match[1].toLowerCase(),
    body: (match[2] ?? "").trim(),
  };
}

function buildTelegramPayload(message: TelegramWebhookMessage, update: Record<string, unknown>) {
  return {
    source: "telegram",
    telegram: {
      updateId: typeof update.update_id === "number" ? update.update_id : null,
      messageId: message.message_id,
      chatId: String(message.chat?.id ?? ""),
      chatType: message.chat?.type ?? null,
      from: message.from
        ? {
            id: message.from.id ?? null,
            username: message.from.username ?? null,
            firstName: message.from.first_name ?? null,
            lastName: message.from.last_name ?? null,
            isBot: message.from.is_bot ?? null,
          }
        : null,
    },
  } as Record<string, unknown>;
}

function buildDocumentFromAttachment(message: TelegramWebhookMessage, title: string, description: string | null): TelegramWebhookDocument {
  const documentFileId = message.document?.file_id ?? null;
  const photo = message.photo && message.photo.length ? message.photo[message.photo.length - 1] ?? null : null;
  const photoFileId = photo?.file_id ?? null;

  return {
    title,
    category: "telegram",
    description,
    fileName: message.document?.file_name ?? (photo ? "telegram-photo.jpg" : null),
    storagePath: documentFileId ? `telegram://document/${documentFileId}` : photoFileId ? `telegram://photo/${photoFileId}` : null,
    tags: ["telegram"],
  };
}

function buildContactFromTelegramMessage(message: TelegramWebhookMessage, title: string, description: string | null): TelegramWebhookContact {
  const displayName = title || [message.from?.first_name, message.from?.last_name].filter(Boolean).join(" ").trim() || message.from?.username || "Contato do Telegram";
  return {
    contactType: "telegram",
    name: displayName,
    company: null,
    role: "telegram",
    phone: message.contact?.phone_number ?? null,
    email: null,
    notes: description,
    metadata: {
      source: "telegram",
      telegram: {
        userId: message.from?.id ?? null,
        username: message.from?.username ?? null,
        chatId: String(message.chat?.id ?? ""),
        contactShare: message.contact
          ? {
              firstName: message.contact.first_name ?? null,
              lastName: message.contact.last_name ?? null,
              phoneNumber: message.contact.phone_number ?? null,
              userId: message.contact.user_id ?? null,
            }
          : null,
      },
    },
  };
}

export type TelegramWebhookMessage = {
  message_id: number;
  chat: {
    id: number;
    type?: string;
    title?: string;
    username?: string;
    first_name?: string;
    last_name?: string;
  };
  from?: {
    id: number;
    is_bot?: boolean;
    first_name?: string;
    last_name?: string;
    username?: string;
  };
  text?: string;
  caption?: string;
  contact?: {
    first_name?: string;
    last_name?: string;
    phone_number?: string;
    user_id?: number;
  };
  document?: {
    file_id?: string;
    file_name?: string;
    mime_type?: string;
    file_size?: number;
  };
  photo?: Array<{
    file_id?: string;
    file_unique_id?: string;
    file_size?: number;
    width?: number;
    height?: number;
  }>;
  voice?: {
    file_id?: string;
    file_unique_id?: string;
    duration?: number;
    mime_type?: string;
    file_size?: number;
  };
  audio?: {
    file_id?: string;
    file_unique_id?: string;
    duration?: number;
    mime_type?: string;
    file_name?: string;
    file_size?: number;
  };
};

export type TelegramWebhookUpdate = {
  update_id: number;
  message?: TelegramWebhookMessage;
  edited_message?: TelegramWebhookMessage;
  channel_post?: TelegramWebhookMessage;
};

function getWebhookMessage(update: TelegramWebhookUpdate) {
  return update.message ?? update.edited_message ?? update.channel_post ?? null;
}

export function getTelegramWebhookChatId(payload: unknown) {
  if (!isRecord(payload)) return null;
  const message = getWebhookMessage(payload as TelegramWebhookUpdate);
  const chatId = message?.chat?.id;
  if (typeof chatId !== "number" && typeof chatId !== "string") return null;
  return String(chatId).trim() || null;
}

export function getTelegramSecretToken(botToken: string) {
  const trimmed = botToken.trim();
  if (!trimmed) return "";
  return `holywater-${createHash("sha256").update(trimmed).digest("hex")}`;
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

export function buildTelegramAckText(event: TelegramWebhookEvent) {
  switch (event.type) {
    case "alert":
      return `Alerta registrado: ${event.title}`;
    case "task":
      return `Tarefa registrada: ${event.title}`;
    case "document":
      return `Documento registrado: ${event.document?.title || event.title}`;
    case "contact":
      return `Contato registrado: ${event.contact.name}`;
    case "note":
      return `Nota registrada: ${event.title}`;
    default:
      return "Mensagem registrada.";
  }
}

export function buildTelegramNotificationText(
  heading: string,
  rows: Array<[label: string, value: string | number | null | undefined]>
) {
  const normalizedHeading = heading.trim().toLowerCase();
  const icon =
    normalizedHeading.includes("alerta") ? "🚨" :
    normalizedHeading.includes("tarefa") ? "🛠️" :
    normalizedHeading.includes("reserva") ? "🍽️" :
    normalizedHeading.includes("evento") ? "📅" :
    "📣";
  const lines = [`${icon} Holy Water`, heading.trim()];
  let hasRows = false;
  for (const [label, value] of rows) {
    if (value === null || value === undefined) continue;
    const text = String(value).trim();
    if (!text) continue;
    if (!hasRows) {
      lines.push("");
      hasRows = true;
    }
    lines.push(`• ${label}: ${text}`);
  }
  return lines.join("\n");
}

export function parseTelegramWebhookUpdate(payload: unknown): TelegramWebhookEvent | null {
  if (!isRecord(payload)) return null;

  const message = getWebhookMessage(payload as TelegramWebhookUpdate);
  if (!message) return null;

  const messageText = toText(message.text) || toText(message.caption);
  const command = messageText ? parseTelegramCommand(messageText) : null;
  const payloadBase = buildTelegramPayload(message, payload);

  if (command?.command === "alert") {
    const body = command.body || messageText || "Novo aviso do Telegram";
    return {
      type: "alert",
      title: firstLine(body) || "Aviso do Telegram",
      message: body,
      severity: "info",
      taskType: "telegram_alert",
      payload: payloadBase,
    };
  }

  if (command?.command === "task") {
    const body = command.body || messageText || "Nova tarefa do Telegram";
    return {
      type: "task",
      title: firstLine(body) || "Tarefa do Telegram",
      message: body,
      priority: "normal",
      taskType: "task",
      payload: payloadBase,
    };
  }

  if (command?.command === "note") {
    const body = command.body || messageText || "Nova nota do Telegram";
    return {
      type: "note",
      title: firstLine(body) || "Nota do Telegram",
      message: body,
      taskType: "note",
      payload: payloadBase,
    };
  }

  if (command?.command === "document" || message.document || message.photo?.length) {
    const body = command?.body || messageText || "";
    const title =
      firstLine(body) ||
      message.document?.file_name ||
      (message.photo?.length ? "Foto do Telegram" : "") ||
      "Documento do Telegram";
    const document = buildDocumentFromAttachment(message, title, body || null);
    return {
      type: "document",
      title,
      message: body || title,
      document,
      payload: payloadBase,
    };
  }

  if (command?.command === "contact" || message.contact) {
    const body = command?.body || messageText || "";
    const title =
      firstLine(body) ||
      [message.from?.first_name, message.from?.last_name].filter(Boolean).join(" ").trim() ||
      message.from?.username ||
      "Contato do Telegram";
    return {
      type: "contact",
      title,
      message: body || title,
      contact: buildContactFromTelegramMessage(message, title, body || null),
      payload: payloadBase,
    };
  }

  if (messageText) {
    const body = messageText;
    return {
      type: "note",
      title: firstLine(body) || "Nota do Telegram",
      message: body,
      taskType: "note",
      payload: payloadBase,
    };
  }

  return null;
}
