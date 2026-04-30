import { eq } from "drizzle-orm";
import { db, schema } from "../../db";

export type ReservationSelectClient = Pick<typeof db, "select">;

export async function getReservationById(id: string, client: ReservationSelectClient = db) {
  const rows = await client.select().from(schema.reservations).where(eq(schema.reservations.id, id)).limit(1);
  return rows[0] ?? null;
}

export async function getTableById(id: string, client: ReservationSelectClient = db) {
  const rows = await client.select().from(schema.tables).where(eq(schema.tables.id, id)).limit(1);
  return rows[0] ?? null;
}

export async function getDiningRoomById(id?: string | null) {
  if (!id) return null;
  const rows = await db.select().from(schema.diningRooms).where(eq(schema.diningRooms.id, id)).limit(1);
  return rows[0] ?? null;
}

export async function loadBooleanSetting(key: string) {
  const rows = await db.select().from(schema.settings).where(eq(schema.settings.key, key)).limit(1);
  const raw = rows[0]?.value?.trim().toLowerCase() ?? "";
  return raw === "true" || raw === "1" || raw === "on";
}

export function joinNotes(parts: Array<string | null | undefined>) {
  return parts.filter((part): part is string => Boolean(part && part.trim())).join(" | ") || null;
}
