import { getSaoPauloDateString, getSaoPauloTimeString } from "./timeContext";

export type ConversationLifecycleSnapshot = {
  id: string;
  status?: string | null;
  metadata?: Record<string, unknown> | null;
  reservationId?: string | null;
};

export type ConversationReservationSnapshot = {
  status?: string | null;
  reservationDate?: string | Date | null;
  reservationTime?: string | null;
};

const TERMINAL_CONVERSATION_STATUSES = new Set([
  "resolved",
  "closed",
  "cancelled",
  "completed",
  "archived",
]);

const TERMINAL_RESERVATION_STATUSES = new Set([
  "cancelled",
  "completed",
  "no_show",
  "done",
]);

function toSaoPauloDate(value: string | Date | null | undefined) {
  if (!value) return null;
  if (value instanceof Date) {
    if (Number.isNaN(value.getTime())) return null;
    return getSaoPauloDateString(value);
  }
  const trimmed = value.trim();
  if (!trimmed) return null;
  const parsed = new Date(trimmed);
  if (!Number.isNaN(parsed.getTime()) && /T/.test(trimmed)) {
    return getSaoPauloDateString(parsed);
  }
  return /^\d{4}-\d{2}-\d{2}$/.test(trimmed) ? trimmed : null;
}

function toSaoPauloTime(value: string | null | undefined) {
  if (!value) return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  const match = trimmed.match(/^(\d{1,2}):(\d{2})/);
  if (match) {
    const hour = match[1].padStart(2, "0");
    return `${hour}:${match[2]}`;
  }
  const fallback = trimmed.match(/^(\d{1,2})h(\d{2})?$/i);
  if (fallback) {
    const hour = fallback[1].padStart(2, "0");
    const minute = fallback[2] ?? "00";
    return `${hour}:${minute}`;
  }
  return null;
}

export function shouldRotateConversationSession(params: {
  conversation: ConversationLifecycleSnapshot;
  reservation?: ConversationReservationSnapshot | null;
  now?: Date;
}) {
  const now = params.now ?? new Date();
  const conversation = params.conversation;
  const metadata = conversation.metadata ?? null;
  const closedAt = typeof metadata?.conversationClosedAt === "string" ? metadata.conversationClosedAt.trim() : "";
  if (closedAt) return true;

  const status = typeof conversation.status === "string" ? conversation.status.trim().toLowerCase() : "";
  if (status && TERMINAL_CONVERSATION_STATUSES.has(status)) return true;

  const reservation = params.reservation ?? null;
  if (!reservation) return false;

  const reservationStatus = typeof reservation.status === "string" ? reservation.status.trim().toLowerCase() : "";
  if (reservationStatus && TERMINAL_RESERVATION_STATUSES.has(reservationStatus)) return true;

  const reservationDate = toSaoPauloDate(reservation.reservationDate ?? null);
  const reservationTime = toSaoPauloTime(reservation.reservationTime ?? null);
  if (!reservationDate) return false;

  const nowDate = getSaoPauloDateString(now);
  if (reservationDate < nowDate) return true;
  if (reservationDate > nowDate) return false;
  if (!reservationTime) return false;

  const nowTime = getSaoPauloTimeString(now).slice(0, 5);
  return reservationTime <= nowTime;
}
