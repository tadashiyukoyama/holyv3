import { and, eq, inArray } from "drizzle-orm";
import { db, schema } from "../../db";
import { isSelectableTable, isVisibleTable } from "../../tables/utils";

export interface TableAvailability {
  table: typeof schema.tables.$inferSelect;
  activeReservation: typeof schema.reservations.$inferSelect | null;
}

function toMinutes(time: string) {
  const [h, m] = time.split(":").map(v => Number.parseInt(v, 10));
  if (!Number.isFinite(h) || !Number.isFinite(m)) return NaN;
  return h * 60 + m;
}

function normalizeTime(value: string) {
  return value.slice(0, 5);
}

async function loadAverageReservationMinutes(overrideMinutes?: number | null) {
  if (Number.isFinite(overrideMinutes) && (overrideMinutes as number) > 0) {
    return Math.floor(overrideMinutes as number);
  }

  const rows = await db.select().from(schema.settings).where(eq(schema.settings.key, "tempo_medio_mesa")).limit(1);
  const parsed = rows.length ? Number.parseInt(rows[0].value || "", 10) : 60;
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 60;
}

export async function getTableAvailability(date: string, time: string, roomId?: string | null, averageMinutesOverride?: number | null) {
  const avgMinutes = await loadAverageReservationMinutes(averageMinutesOverride);
  const selectedMinutes = toMinutes(normalizeTime(time));

  const tables = await db
    .select()
    .from(schema.tables)
    .where(roomId ? and(eq(schema.tables.isActive, true), eq(schema.tables.roomId, roomId)) : eq(schema.tables.isActive, true));

  const visibleTables = tables.filter(isVisibleTable);

  const reservations = await db
    .select()
    .from(schema.reservations)
    .where(and(eq(schema.reservations.reservationDate, date), inArray(schema.reservations.status, ["pending", "checked_in", "confirmed"])));

  const byTable = new Map<string, typeof reservations>();
  for (const reservation of reservations) {
    if (!reservation.tableId) continue;
    const bucket = byTable.get(reservation.tableId) || [];
    bucket.push(reservation);
    byTable.set(reservation.tableId, bucket);
  }

  const availability = visibleTables.map(table => {
    const reservationsForTable = byTable.get(table.id) || [];
    const activeReservation = reservationsForTable.find(reservation => {
      const start = toMinutes(normalizeTime(reservation.reservationTime as unknown as string));
      const end = start + avgMinutes;
      return Number.isFinite(selectedMinutes) && selectedMinutes >= start && selectedMinutes < end;
    }) || null;

    return { table, activeReservation } satisfies TableAvailability;
  });

  return {
    avgMinutes,
    selectedMinutes,
    availability,
    availableTables: availability.filter(item => !item.activeReservation && isSelectableTable(item.table)).map(item => item.table),
  };
}

export async function getRoomCapacityAvailability(date: string, time: string, roomId?: string | null, averageMinutesOverride?: number | null) {
  const availability = await getTableAvailability(date, time, roomId, averageMinutesOverride);
  const availableSeats = availability.availableTables.reduce((total, table) => total + Math.max(0, Number(table.capacity) || 0), 0);

  return {
    ...availability,
    availableSeats,
  };
}

export function pickBestTable(tables: typeof schema.tables.$inferSelect[], partySize: number) {
  const eligible = tables
    .filter(table => table.capacity >= partySize && isSelectableTable(table))
    .sort((a, b) => a.capacity - b.capacity || a.name.localeCompare(b.name));
  return eligible[0] ?? null;
}
