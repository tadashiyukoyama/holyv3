import { eq } from "drizzle-orm";
import { db, schema } from "../db";
import { notifyTelegramManager } from "./managerNotifications";
import { hasTelegramSource } from "./managerRecords";
import type { ManagerAlertInput } from "./service";
import { buildAlertRelayTelegramMessage } from "../modules/channels/telegram-manager/alerts";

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
    await notifyTelegramManager(buildAlertRelayTelegramMessage({ ...input, payload: input.payload ?? null }));
  }
  return rows[0] ?? null;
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

export { buildAlertRelayTelegramMessage } from "../modules/channels/telegram-manager/alerts";
