import { and, eq, inArray, sql } from "drizzle-orm";
import { db, schema } from "../db";
import { findActiveHoursOverride, loadSiteContentState } from "../content/siteContent";
import { isSelectableTable, isVisibleTable } from "../tables/utils";

export interface OperatingHours {
  openTime: string;
  closeTime: string;
  openMinutes: number;
  closeMinutes: number;
  label?: string | null;
  notes?: string | null;
  isClosed?: boolean;
}

export interface TableAvailability {
  table: typeof schema.tables.$inferSelect;
  activeReservation: typeof schema.reservations.$inferSelect | null;
}

const RESERVATION_DAY_LOCK_PREFIX = "holywater:reservation-day";
const SCS_RESERVATION_WEEKDAYS = new Set(["thursday", "friday", "saturday", "sunday"]);
const SCS_SUNDAY_OPERATING_HOURS = {
  openTime: "12:00",
  closeTime: "17:00",
  label: "Domingo · 12h às 17h",
} as const;

export class ReservationSlotBusyError extends Error {
  constructor(public readonly reservationDate: string) {
    super("reservation_slot_busy");
    this.name = "ReservationSlotBusyError";
  }
}

function toMinutes(time: string) {
  const [h, m] = time.split(":").map(v => Number.parseInt(v, 10));
  if (!Number.isFinite(h) || !Number.isFinite(m)) return NaN;
  return h * 60 + m;
}

function normalizeTime(value: string) {
  return value.slice(0, 5);
}

function toOperatingWindowMinutes(minutes: number, hours: OperatingHours, boundary: "time" | "open" | "close") {
  if (hours.closeMinutes > hours.openMinutes) return minutes;
  if (boundary === "close") return hours.closeMinutes + 1440;
  if (boundary === "open") return hours.openMinutes;
  return minutes < hours.closeMinutes ? minutes + 1440 : minutes;
}

function appendHistoryEntry(existing: string | null | undefined, entry: string, maxLength = 1800) {
  const cleanEntry = entry.trim();
  if (!cleanEntry) return existing ?? null;
  const base = existing?.trim() ? `${existing.trim()}\n${cleanEntry}` : cleanEntry;
  if (base.length <= maxLength) return base;
  return base.slice(base.length - maxLength);
}

function getSaoPauloDate(base = new Date()) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Sao_Paulo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(base);
}

function getSaoPauloWeekday(date: string) {
  const parsed = new Date(`${date}T12:00:00-03:00`);
  if (Number.isNaN(parsed.getTime())) return null;
  return new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Sao_Paulo",
    weekday: "long",
  }).format(parsed).toLowerCase();
}

function formatOperatingWindowLabel(openTime: string, closeTime: string) {
  return `${openTime.replace(":", "h")} às ${closeTime.replace(":", "h")}`;
}

export function isSCSReservationDateAllowed(date: string) {
  const weekday = getSaoPauloWeekday(date);
  if (!weekday) return false;
  return SCS_RESERVATION_WEEKDAYS.has(weekday);
}

export async function loadOperatingHours(date: string = getSaoPauloDate()): Promise<OperatingHours | null> {
  const rows = await db.select().from(schema.settings).where(inArray(schema.settings.key, ["horario_abertura", "horario_fechamento"]));
  const map = new Map(rows.map(row => [row.key, row.value ?? ""]));
  const openTime = normalizeTime(map.get("horario_abertura") || "");
  const closeTime = normalizeTime(map.get("horario_fechamento") || "");
  if (!openTime || !closeTime) return null;

  try {
    const siteContent = await loadSiteContentState();
    const override = findActiveHoursOverride(siteContent.published, date);
    if (override) {
      const overrideOpen = normalizeTime(override.openTime || openTime);
      const overrideClose = normalizeTime(override.closeTime || closeTime);
      const isClosed = Boolean(override.closed);
      return {
        openTime: overrideOpen,
        closeTime: overrideClose,
        openMinutes: isClosed ? toMinutes("00:00") : toMinutes(overrideOpen),
        closeMinutes: isClosed ? toMinutes("00:00") : toMinutes(overrideClose),
        label: override.label?.trim() || null,
        notes: override.notes?.trim() || null,
        isClosed,
      };
    }
  } catch {
    // Fall back to fixed settings below when the content state is unavailable.
  }

  const openMinutes = toMinutes(openTime);
  const closeMinutes = toMinutes(closeTime);
  if (!Number.isFinite(openMinutes) || !Number.isFinite(closeMinutes)) return null;

  return { openTime, closeTime, openMinutes, closeMinutes, isClosed: false };
}

export async function loadReservationOperatingHours(
  date: string = getSaoPauloDate(),
  houseKey?: "jundiai" | "scs" | null
): Promise<OperatingHours | null> {
  const hours = await loadOperatingHours(date);
  if (!hours) return null;

  if (houseKey === "scs" && getSaoPauloWeekday(date) === "sunday") {
    const openMinutes = toMinutes(SCS_SUNDAY_OPERATING_HOURS.openTime);
    const closeMinutes = toMinutes(SCS_SUNDAY_OPERATING_HOURS.closeTime);
    return {
      ...hours,
      openTime: SCS_SUNDAY_OPERATING_HOURS.openTime,
      closeTime: SCS_SUNDAY_OPERATING_HOURS.closeTime,
      openMinutes,
      closeMinutes,
      label: SCS_SUNDAY_OPERATING_HOURS.label,
      notes: hours.notes ?? `Reservas aos domingos em São Caetano do Sul: ${formatOperatingWindowLabel(SCS_SUNDAY_OPERATING_HOURS.openTime, SCS_SUNDAY_OPERATING_HOURS.closeTime)}.`,
      isClosed: false,
    };
  }

  return hours;
}

export function isWithinOperatingHours(time: string, hours: OperatingHours) {
  if (hours.isClosed) return false;
  const minutes = toMinutes(normalizeTime(time));
  if (!Number.isFinite(minutes)) return false;
  if (hours.closeMinutes > hours.openMinutes) {
    return minutes >= hours.openMinutes && minutes < hours.closeMinutes;
  }
  return minutes >= hours.openMinutes || minutes < hours.closeMinutes;
}

async function loadAverageReservationMinutes() {
  const rows = await db.select().from(schema.settings).where(eq(schema.settings.key, "tempo_medio_mesa")).limit(1);
  const parsed = rows.length ? Number.parseInt(rows[0].value || "", 10) : 60;
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 60;
}

export async function loadReservationEffectiveMinutes() {
  return loadAverageReservationMinutes();
}

export function isReservationEndingWithinOperatingHours(time: string, hours: OperatingHours, durationMinutes: number) {
  if (hours.isClosed) return false;
  const startMinutes = toMinutes(normalizeTime(time));
  if (!Number.isFinite(startMinutes) || !Number.isFinite(durationMinutes) || durationMinutes <= 0) return false;

  const effectiveStart = toOperatingWindowMinutes(startMinutes, hours, "time");
  const effectiveOpen = toOperatingWindowMinutes(hours.openMinutes, hours, "open");
  const effectiveClose = toOperatingWindowMinutes(hours.closeMinutes, hours, "close");
  return effectiveStart >= effectiveOpen && effectiveStart + durationMinutes <= effectiveClose;
}

export async function getTableAvailability(date: string, time: string, roomId?: string | null) {
  const avgMinutes = await loadAverageReservationMinutes();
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

export async function getRoomCapacityAvailability(date: string, time: string, roomId?: string | null) {
  const availability = await getTableAvailability(date, time, roomId);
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

function buildReservationDayLockKey(date: string) {
  return `${RESERVATION_DAY_LOCK_PREFIX}:${date}`;
}

export async function withReservationDayLock<T>(date: string, handler: () => Promise<T>): Promise<T> {
  const lockKey = buildReservationDayLockKey(date);

  return db.transaction(async tx => {
    const [lockRows] = (await tx.execute(sql`SELECT GET_LOCK(${lockKey}, 5) AS lock_result`)) as unknown as [Array<{
      lock_result?: number | string | null;
    }>, unknown];
    const lockValue = lockRows[0]?.lock_result;
    const acquired = lockValue === 1 || lockValue === "1";

    if (!acquired) {
      throw new ReservationSlotBusyError(date);
    }

    try {
      return await handler();
    } finally {
      try {
        await tx.execute(sql`SELECT RELEASE_LOCK(${lockKey}) AS release_result`);
      } catch {
        // Ignore lock release errors. Connection cleanup releases the lock.
      }
    }
  });
}

export async function upsertReservationCustomer(name: string, phone?: string | null, notes?: string | null) {
  const normalizedPhone = phone ? phone.replace(/\D+/g, "") : null;
  const phoneRows = normalizedPhone
    ? await db.select().from(schema.customers).where(eq(schema.customers.phone, normalizedPhone)).limit(1)
    : [];

  const existing = phoneRows[0] ?? null;
  if (existing) {
    await db
      .update(schema.customers)
      .set({
        name,
        phone: normalizedPhone ?? existing.phone,
        notes: notes ?? existing.notes,
        historySummary: appendHistoryEntry(
          existing.historySummary ?? null,
          `[${new Date().toISOString().slice(0, 16).replace("T", " ")}] reservation · ${notes?.trim() || "atendimento de reserva"}`
        ),
        lastContactAt: new Date(),
        lastSector: "reservation",
        updatedAt: new Date(),
      })
      .where(eq(schema.customers.id, existing.id));
    const rows = await db.select().from(schema.customers).where(eq(schema.customers.id, existing.id)).limit(1);
    return rows[0] ?? null;
  }

  const nameRows = await db.select().from(schema.customers).where(eq(schema.customers.name, name)).limit(1);
  const byName = nameRows[0] ?? null;
  if (byName && !normalizedPhone) {
    await db
      .update(schema.customers)
      .set({
        notes: notes ?? byName.notes,
        historySummary: appendHistoryEntry(
          byName.historySummary ?? null,
          `[${new Date().toISOString().slice(0, 16).replace("T", " ")}] reservation · ${notes?.trim() || "atendimento de reserva"}`
        ),
        lastContactAt: new Date(),
        lastSector: "reservation",
        updatedAt: new Date(),
      })
      .where(eq(schema.customers.id, byName.id));
    const rows = await db.select().from(schema.customers).where(eq(schema.customers.id, byName.id)).limit(1);
    return rows[0] ?? null;
  }

  const inserted = await db
    .insert(schema.customers)
    .values({
      name,
      phone: normalizedPhone,
      notes,
      historySummary: `[${new Date().toISOString().slice(0, 16).replace("T", " ")}] reservation · ${notes?.trim() || "atendimento de reserva"}`,
      lastContactAt: new Date(),
      lastSector: "reservation",
    })
    .$returningId();

  const id = inserted[0]?.id;
  if (!id) throw new Error("customer_insert_failed");
  const rows = await db.select().from(schema.customers).where(eq(schema.customers.id, id)).limit(1);
  return rows[0] ?? null;
}
