import { eq } from "drizzle-orm";
import { db, schema } from "../db";
import { notifyTelegramManager } from "./managerNotifications";
import { hasTelegramSource } from "./managerRecords";
import { buildTelegramExecutiveText, formatExecutiveChannelLabel, formatExecutiveSeverityLabel } from "./telegramExecutiveFormat";
import type { ManagerAlertInput } from "./service";

async function resolveMessagingContactId(contactId?: string | null) {
  if (!contactId) return null;
  const rows = await db
    .select({ id: schema.messagingContacts.id })
    .from(schema.messagingContacts)
    .where(eq(schema.messagingContacts.id, contactId))
    .limit(1);
  return rows[0]?.id ?? null;
}

export async function createTelegramAlert(input: ManagerAlertInput) {
  const resolvedContactId = await resolveMessagingContactId(input.contactId ?? null);
  const inserted = await db
    .insert(schema.messagingAlerts)
    .values({
      alertType: input.alertType,
      severity: input.severity ?? "info",
      title: input.title,
      message: input.message,
      deliveryChannel: input.deliveryChannel ?? "telegram",
      contactId: resolvedContactId,
      conversationId: input.conversationId ?? null,
      reservationId: input.reservationId ?? null,
      status: "open",
      payload: input.payload ?? null,
    })
    .$returningId();

  const id = inserted[0]?.id;
  if (!id) throw new Error("alert_insert_failed");
  const rows = await db.select().from(schema.messagingAlerts).where(eq(schema.messagingAlerts.id, id)).limit(1);
  if ((input.deliveryChannel ?? "telegram") === "telegram" && !hasTelegramSource(input.payload)) {
    await notifyTelegramManager(buildAlertRelayTelegramMessage(input));
  }
  return rows[0] ?? null;
}

function isStructuredExecutiveMessage(message: string) {
  return /\n[A-Za-zÀ-ÿ][^:\n]{1,24}\s*:\s+/.test(message);
}

function formatAlertTypeLabel(alertType: string) {
  return alertType
    .trim()
    .replace(/_/g, " ")
    .replace(/\s+/g, " ")
    .replace(/\b\w/g, char => char.toUpperCase());
}

function readPayloadText(payload: Record<string, unknown> | null | undefined, key: string) {
  const value = payload?.[key];
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

export function buildAlertRelayTelegramMessage(input: Pick<ManagerAlertInput, "alertType" | "severity" | "title" | "message" | "deliveryChannel" | "payload">) {
  const message = input.message.trim();
  if (isStructuredExecutiveMessage(message)) return message;

  return buildTelegramExecutiveText(input.title, [
    ["Categoria", formatAlertTypeLabel(input.alertType)],
    ["Severidade", formatExecutiveSeverityLabel(input.severity ?? "info")],
    ["Nome", readPayloadText(input.payload, "contactName")],
    ["Telefone", readPayloadText(input.payload, "phone") ?? readPayloadText(input.payload, "customerPhone")],
    ["Empresa", readPayloadText(input.payload, "company")],
    ["Canal", formatExecutiveChannelLabel(readPayloadText(input.payload, "channelCode") ?? input.deliveryChannel ?? "telegram")],
    ["Setor", readPayloadText(input.payload, "sector")],
    ["Resumo", message],
  ]);
}

export async function createTelegramAlertSafe(input: ManagerAlertInput) {
  try {
    return await createTelegramAlert(input);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error("telegram_alert_failed", { alertType: input.alertType, message });
    return null;
  }
}
