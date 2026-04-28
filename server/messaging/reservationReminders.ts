import { and, desc, eq } from "drizzle-orm";
import { db, schema } from "../db";
import {
  drainMessagingActionOutbox,
  enqueueMessagingActionOutbox,
  type MessagingActionOutboxHandlerResult,
  type MessagingActionOutboxRow,
} from "./actionOutbox";
import { getHouseByKey } from "./houseDirectory";
import { retryPublicOutboundMessage, sendPublicOutboundMessage } from "./service";
import { SAO_PAULO_TIME_ZONE } from "./timeContext";

export const RESERVATION_REMINDER_ACTION = "reservation_reminder";
export const RESERVATION_REMINDER_WORKER_INTERVAL_MS = 60 * 1000;

export type ReservationReminderKind = "same_day" | "one_hour_before";

type ReservationRecord = typeof schema.reservations.$inferSelect;
type ReminderSchedule = {
  kind: ReservationReminderKind;
  availableAt: Date;
};

type ReminderPayload = {
  reservationId: string;
  kind: ReservationReminderKind;
};

let reservationReminderWorkerStarted = false;

function pad2(value: number) {
  return String(value).padStart(2, "0");
}

function normalizePhone(value: string | null | undefined) {
  const digits = `${value ?? ""}`.replace(/\D+/g, "");
  return digits || null;
}

function normalizeTime(value: string) {
  return value.slice(0, 5);
}

function readTimeZoneOffsetMinutes(date: Date, timeZone: string) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    timeZoneName: "shortOffset",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(date);
  const offsetLabel = parts.find(part => part.type === "timeZoneName")?.value ?? "GMT-3";
  const match = offsetLabel.match(/^GMT([+-])(\d{1,2})(?::?(\d{2}))?$/i);
  if (!match) return -180;
  const sign = match[1] === "-" ? -1 : 1;
  const hours = Number.parseInt(match[2] ?? "0", 10);
  const minutes = Number.parseInt(match[3] ?? "0", 10);
  return sign * (hours * 60 + minutes);
}

function buildSaoPauloDateTime(dateIso: string, timeValue: string) {
  const [yearRaw, monthRaw, dayRaw] = dateIso.split("-");
  const [hourRaw, minuteRaw] = normalizeTime(timeValue).split(":");
  const year = Number.parseInt(yearRaw ?? "", 10);
  const month = Number.parseInt(monthRaw ?? "", 10);
  const day = Number.parseInt(dayRaw ?? "", 10);
  const hour = Number.parseInt(hourRaw ?? "", 10);
  const minute = Number.parseInt(minuteRaw ?? "", 10);
  const utcGuess = new Date(Date.UTC(year, month - 1, day, hour, minute, 0));
  const offsetMinutes = readTimeZoneOffsetMinutes(utcGuess, SAO_PAULO_TIME_ZONE);
  const zoned = new Date(utcGuess.getTime() - offsetMinutes * 60 * 1000);
  const correctedOffsetMinutes = readTimeZoneOffsetMinutes(zoned, SAO_PAULO_TIME_ZONE);
  if (correctedOffsetMinutes !== offsetMinutes) {
    return new Date(utcGuess.getTime() - correctedOffsetMinutes * 60 * 1000);
  }
  return zoned;
}

function setSaoPauloClock(dateIso: string, hour: number, minute: number) {
  return buildSaoPauloDateTime(dateIso, `${pad2(hour)}:${pad2(minute)}`);
}

function addMinutes(base: Date, minutes: number) {
  return new Date(base.getTime() + minutes * 60 * 1000);
}

function formatReservationDateLabel(dateIso: string) {
  const [year, month, day] = dateIso.split("-");
  if (!year || !month || !day) return dateIso;
  return `${day}/${month}/${year}`;
}

function formatReservationTimeLabel(timeValue: string) {
  return normalizeTime(timeValue).replace(":", "h");
}

function isReservationReminderEligible(reservation: ReservationRecord) {
  if (reservation.source !== "whatsapp") return false;
  if (!normalizePhone(reservation.customerPhone)) return false;
  return !["cancelled", "completed", "no_show"].includes(`${reservation.status ?? ""}`.toLowerCase());
}

export function buildReservationReminderDedupeKey(reservationId: string, kind: ReservationReminderKind) {
  return `${RESERVATION_REMINDER_ACTION}:${reservationId}:${kind}`;
}

export function buildReservationReminderExternalMessageId(reservationId: string, kind: ReservationReminderKind) {
  return `${RESERVATION_REMINDER_ACTION}:${reservationId}:${kind}`;
}

export function buildReservationReminderSchedules(reservation: ReservationRecord, now = new Date()): ReminderSchedule[] {
  if (!isReservationReminderEligible(reservation)) return [];

  const reservationAt = buildSaoPauloDateTime(reservation.reservationDate, String(reservation.reservationTime));
  if (reservationAt.getTime() <= now.getTime()) return [];

  const oneHourBeforeAt = addMinutes(reservationAt, -60);
  const fourHoursBeforeAt = addMinutes(reservationAt, -240);
  const sameDayFloorAt = setSaoPauloClock(reservation.reservationDate, 8, 0);
  const sameDayCeilAt = setSaoPauloClock(reservation.reservationDate, 10, 0);
  const sameDayAt = new Date(
    Math.max(
      sameDayFloorAt.getTime(),
      Math.min(sameDayCeilAt.getTime(), fourHoursBeforeAt.getTime())
    )
  );

  const schedules: ReminderSchedule[] = [];
  if (sameDayAt.getTime() > now.getTime() && sameDayAt.getTime() < reservationAt.getTime()) {
    schedules.push({ kind: "same_day", availableAt: sameDayAt });
  }
  if (oneHourBeforeAt.getTime() > now.getTime()) {
    schedules.push({ kind: "one_hour_before", availableAt: oneHourBeforeAt });
  }

  return schedules;
}

export function buildReservationReminderText(
  reservation: ReservationRecord,
  kind: ReservationReminderKind,
  houseLabel?: string | null
) {
  const dateLabel = formatReservationDateLabel(reservation.reservationDate);
  const timeLabel = formatReservationTimeLabel(String(reservation.reservationTime));
  const partySize = reservation.partySize ?? 2;
  const greetingName = reservation.customerName?.trim() || "tudo bem";
  const houseSegment = houseLabel?.trim() ? ` na ${houseLabel.trim()}` : "";
  const codeSegment = reservation.code?.trim() ? ` Codigo ${reservation.code.trim()}.` : "";

  if (kind === "one_hour_before") {
    return `Ola, ${greetingName}. Sua reserva${houseSegment} esta marcada para hoje, as ${timeLabel}, para ${partySize} pessoas.${codeSegment} Se precisar ajustar algo, responda por aqui.`;
  }

  return `Ola, ${greetingName}. Passando para lembrar da sua reserva${houseSegment} em ${dateLabel}, as ${timeLabel}, para ${partySize} pessoas.${codeSegment} Se precisar de qualquer ajuste, e so responder por aqui.`;
}

async function resolveReservationHouseLabel(reservation: ReservationRecord) {
  if (!reservation.roomId) return null;
  const roomRows = await db
    .select({ houseKey: schema.diningRooms.houseKey, name: schema.diningRooms.name })
    .from(schema.diningRooms)
    .where(eq(schema.diningRooms.id, reservation.roomId))
    .limit(1);
  const room = roomRows[0] ?? null;
  if (!room) return null;
  return getHouseByKey(room.houseKey)?.label ?? room.name ?? null;
}

export async function enqueueReservationRemindersForReservation(reservation: ReservationRecord, now = new Date()) {
  const schedules = buildReservationReminderSchedules(reservation, now);
  const enqueued = [];
  for (const schedule of schedules) {
    const item = await enqueueMessagingActionOutbox({
      actionType: RESERVATION_REMINDER_ACTION,
      dedupeKey: buildReservationReminderDedupeKey(reservation.id, schedule.kind),
      availableAt: schedule.availableAt,
      payload: {
        reservationId: reservation.id,
        kind: schedule.kind,
      } satisfies ReminderPayload,
    });
    enqueued.push(item);
  }
  return enqueued;
}

function parseReminderPayload(payload: unknown): ReminderPayload {
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    throw new Error("reservation_reminder_payload_invalid");
  }
  const source = payload as Record<string, unknown>;
  const reservationId = typeof source.reservationId === "string" ? source.reservationId.trim() : "";
  const kind = source.kind === "same_day" || source.kind === "one_hour_before" ? source.kind : null;
  if (!reservationId || !kind) throw new Error("reservation_reminder_payload_invalid");
  return { reservationId, kind };
}

async function loadReservationById(reservationId: string) {
  const rows = await db.select().from(schema.reservations).where(eq(schema.reservations.id, reservationId)).limit(1);
  return rows[0] ?? null;
}

async function loadReminderMessageByExternalId(externalMessageId: string) {
  const rows = await db
    .select()
    .from(schema.messagingMessages)
    .where(eq(schema.messagingMessages.externalMessageId, externalMessageId))
    .limit(1);
  return rows[0] ?? null;
}

function readDeliveryReason(payload: Record<string, unknown> | null | undefined) {
  return typeof payload?.deliveryReason === "string" ? payload.deliveryReason : null;
}

async function findReminderConversationId(reservation: ReservationRecord) {
  const byReservation = await db
    .select({ id: schema.messagingConversations.id })
    .from(schema.messagingConversations)
    .where(and(eq(schema.messagingConversations.reservationId, reservation.id), eq(schema.messagingConversations.channelCode, "whatsapp")))
    .orderBy(desc(schema.messagingConversations.updatedAt))
    .limit(1);
  if (byReservation[0]?.id) return byReservation[0].id;

  if (reservation.customerId) {
    const contactRows = await db
      .select({ id: schema.messagingContacts.id })
      .from(schema.messagingContacts)
      .where(eq(schema.messagingContacts.customerId, reservation.customerId))
      .limit(1);
    const contactId = contactRows[0]?.id ?? null;
    if (contactId) {
      const conversationRows = await db
        .select({ id: schema.messagingConversations.id })
        .from(schema.messagingConversations)
        .where(and(eq(schema.messagingConversations.contactId, contactId), eq(schema.messagingConversations.channelCode, "whatsapp")))
        .orderBy(desc(schema.messagingConversations.updatedAt))
        .limit(1);
      if (conversationRows[0]?.id) return conversationRows[0].id;
    }
  }

  const phone = normalizePhone(reservation.customerPhone);
  if (!phone) return null;
  const contactRows = await db
    .select({ id: schema.messagingContacts.id })
    .from(schema.messagingContacts)
    .where(eq(schema.messagingContacts.phone, phone))
    .limit(1);
  const contactId = contactRows[0]?.id ?? null;
  if (!contactId) return null;

  const conversationRows = await db
    .select({ id: schema.messagingConversations.id })
    .from(schema.messagingConversations)
    .where(and(eq(schema.messagingConversations.contactId, contactId), eq(schema.messagingConversations.channelCode, "whatsapp")))
    .orderBy(desc(schema.messagingConversations.updatedAt))
    .limit(1);
  return conversationRows[0]?.id ?? null;
}

async function bindConversationReservation(conversationId: string, reservationId: string) {
  await db
    .update(schema.messagingConversations)
    .set({
      reservationId,
      updatedAt: new Date(),
    })
    .where(eq(schema.messagingConversations.id, conversationId));
}

async function retryExistingReminderMessage(messageId: string) {
  try {
    return await retryPublicOutboundMessage({ messageId });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (message === "message_not_retryable" || message === "message_retry_limit_reached") {
      throw error;
    }
    if (message === "message_retry_backoff_active") {
      return null;
    }
    throw error;
  }
}

async function deliverReservationReminder(
  reservation: ReservationRecord,
  kind: ReservationReminderKind,
  externalMessageId: string
) {
  const existing = await loadReminderMessageByExternalId(externalMessageId);
  if (existing) {
    const existingPayload = (existing.payload ?? null) as Record<string, unknown> | null;
    const deliveryReason = readDeliveryReason(existingPayload);
    if (existing.status === "sent" || existing.status === "delivered") {
      return { ok: true } satisfies MessagingActionOutboxHandlerResult;
    }
    if (existing.status === "queued" && deliveryReason !== "channel_not_ready") {
      return { ok: true } satisfies MessagingActionOutboxHandlerResult;
    }
    if (existing.status === "queued" && deliveryReason === "channel_not_ready") {
      await db
        .update(schema.messagingMessages)
        .set({
          status: "failed",
          payload: {
            ...(existingPayload ?? {}),
            deliveryState: "failed",
            deliveryReason: "channel_not_ready",
          },
        })
        .where(eq(schema.messagingMessages.id, existing.id));
    }

    const retried = await retryExistingReminderMessage(existing.id);
    if (!retried) {
      return {
        ok: false,
        error: "reservation_reminder_retry_backoff_active",
        retryAfterMs: 10 * 60 * 1000,
      } satisfies MessagingActionOutboxHandlerResult;
    }
    const retryPayload = (retried.payload ?? null) as Record<string, unknown> | null;
    const retryReason = readDeliveryReason(retryPayload);
    if (retried.status === "sent" || retried.status === "delivered") {
      return { ok: true } satisfies MessagingActionOutboxHandlerResult;
    }
    if (retried.status === "queued" && retryReason !== "channel_not_ready") {
      return { ok: true } satisfies MessagingActionOutboxHandlerResult;
    }
    return {
      ok: false,
      error: retryReason ?? `reservation_reminder_${retried.status}`,
      retryAfterMs: 10 * 60 * 1000,
    } satisfies MessagingActionOutboxHandlerResult;
  }

  const conversationId = await findReminderConversationId(reservation);
  const houseLabel = await resolveReservationHouseLabel(reservation);
  const outbound = await sendPublicOutboundMessage({
    channelCode: "whatsapp",
    displayName: reservation.customerName,
    phone: reservation.customerPhone ?? null,
    content: buildReservationReminderText(reservation, kind, houseLabel),
    externalId: normalizePhone(reservation.customerPhone) ? `whatsapp:${normalizePhone(reservation.customerPhone)}` : null,
    intent: "reservation",
    metadata: {
      reservationId: reservation.id,
      reservationReminderKind: kind,
    },
    conversationId,
    externalMessageId,
  });

  const resolvedConversationId =
    ("conversationId" in outbound && typeof outbound.conversationId === "string" ? outbound.conversationId : null) ||
    ("conversation" in outbound && outbound.conversation && typeof outbound.conversation.id === "string" ? outbound.conversation.id : null);
  if (resolvedConversationId) {
    await bindConversationReservation(resolvedConversationId, reservation.id);
  }

  const message = "message" in outbound ? outbound.message : null;
  const payload = (message?.payload ?? null) as Record<string, unknown> | null;
  const deliveryReason = readDeliveryReason(payload);
  if (message?.status === "sent" || message?.status === "delivered") {
    return { ok: true } satisfies MessagingActionOutboxHandlerResult;
  }
  if (message?.status === "queued" && deliveryReason !== "channel_not_ready") {
    return { ok: true } satisfies MessagingActionOutboxHandlerResult;
  }
  return {
    ok: false,
    error: deliveryReason ?? `reservation_reminder_${message?.status ?? "failed"}`,
    retryAfterMs: 10 * 60 * 1000,
  } satisfies MessagingActionOutboxHandlerResult;
}

export async function processReservationReminderOutboxItem(item: MessagingActionOutboxRow) {
  const payload = parseReminderPayload(item.payload);
  const reservation = await loadReservationById(payload.reservationId);
  if (!reservation) {
    return { ok: true } satisfies MessagingActionOutboxHandlerResult;
  }
  if (!isReservationReminderEligible(reservation)) {
    return { ok: true } satisfies MessagingActionOutboxHandlerResult;
  }

  const reservationAt = buildSaoPauloDateTime(reservation.reservationDate, String(reservation.reservationTime));
  if (reservationAt.getTime() <= Date.now()) {
    return { ok: true } satisfies MessagingActionOutboxHandlerResult;
  }

  return deliverReservationReminder(
    reservation,
    payload.kind,
    buildReservationReminderExternalMessageId(reservation.id, payload.kind)
  );
}

export async function flushReservationReminderQueue(limit = 10) {
  return drainMessagingActionOutbox({
    actionType: RESERVATION_REMINDER_ACTION,
    limit,
    maxAttempts: 6,
    handleItem: processReservationReminderOutboxItem,
  });
}

export function startReservationReminderWorker() {
  if (reservationReminderWorkerStarted) return;
  reservationReminderWorkerStarted = true;

  const run = () => {
    flushReservationReminderQueue(10).catch(error => {
      console.error("[reservation-reminders] flush failed", error);
    });
  };

  run();
  const timer = setInterval(run, RESERVATION_REMINDER_WORKER_INTERVAL_MS);
  timer.unref?.();
}
