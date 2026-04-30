import { createHash } from "node:crypto";
import type {
  TelegramWebhookContact,
  TelegramWebhookDocument,
  TelegramWebhookEvent,
  TelegramWebhookMessage,
  TelegramWebhookUpdate,
} from "./types";

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function toText(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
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

function getWebhookMessage(update: TelegramWebhookUpdate) {
  return update.message ?? update.edited_message ?? update.channel_post ?? null;
}

export function getTelegramSecretToken(botToken: string) {
  const trimmed = botToken.trim();
  if (!trimmed) return "";
  return `holywater-${createHash("sha256").update(trimmed).digest("hex")}`;
}

export function getTelegramWebhookChatId(payload: unknown) {
  if (!isRecord(payload)) return null;
  const message = getWebhookMessage(payload as TelegramWebhookUpdate);
  const chatId = message?.chat?.id;
  if (typeof chatId !== "number" && typeof chatId !== "string") return null;
  return String(chatId).trim() || null;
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

function firstLine(value: string) {
  const trimmed = value.trim();
  if (!trimmed) return "";
  return trimmed.split(/\r?\n/)[0]?.trim() ?? "";
}
