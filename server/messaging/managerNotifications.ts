import { buildTelegramNotificationText, sendTelegramMessage, resolveTelegramRuntimeConfig } from "./telegram";
import { getSettingsMap } from "./settings";
import {
  drainMessagingActionOutbox,
  enqueueMessagingActionOutbox,
  type MessagingActionOutboxRow,
} from "./actionOutbox";

const TELEGRAM_MANAGER_NOTIFICATION_TYPE = "telegram_manager_notification";

async function sendQueuedTelegramManagerNotification(item: MessagingActionOutboxRow) {
  const message = typeof item.payload?.message === "string" ? item.payload.message.trim() : "";
  if (!message) {
    return { ok: false, error: "missing_notification_message", retryAfterMs: 10 * 60 * 1000 };
  }

  const settings = await getSettingsMap();
  const config = resolveTelegramRuntimeConfig(settings);
  if (!config.enabled || !config.botToken || !config.chatIds.length) {
    return { ok: false, error: "telegram_manager_channel_not_ready", retryAfterMs: 10 * 60 * 1000 };
  }

  const results = await Promise.all(config.chatIds.map(chatId => sendTelegramMessage(config.botToken, chatId, message)));
  if (results.every(result => result.ok)) {
    return { ok: true };
  }

  const firstFailure = results.find(result => !result.ok) ?? null;
  if (!firstFailure) {
    return { ok: true };
  }

  return {
    ok: false,
    error: firstFailure.description ?? firstFailure.error ?? "telegram_manager_notification_failed",
    retryAfterMs: firstFailure.status >= 500 || firstFailure.status === 429 ? 5 * 60 * 1000 : 10 * 60 * 1000,
  };
}

export async function enqueueTelegramManagerNotification(message: string, dedupeKey?: string | null) {
  const cleaned = message.trim();
  if (!cleaned) return null;

  return enqueueMessagingActionOutbox({
    actionType: TELEGRAM_MANAGER_NOTIFICATION_TYPE,
    payload: {
      message: cleaned,
      kind: "telegram_manager_notification",
    },
    dedupeKey: dedupeKey?.trim() || null,
  });
}

export async function flushTelegramManagerNotificationOutbox(limit = 10) {
  return drainMessagingActionOutbox({
    actionType: TELEGRAM_MANAGER_NOTIFICATION_TYPE,
    limit,
    handleItem: sendQueuedTelegramManagerNotification,
  });
}

export async function notifyTelegramManager(message: string) {
  const queued = await enqueueTelegramManagerNotification(message);
  if (!queued) return null;

  await flushTelegramManagerNotificationOutbox(5);
  return queued;
}

export function buildTelegramManagerAlertText(heading: string, rows: Array<[label: string, value: string | number | null | undefined]>) {
  return buildTelegramNotificationText(heading, rows);
}
