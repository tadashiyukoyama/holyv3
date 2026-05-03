import { db, schema } from "../../db";
import { eq } from "drizzle-orm";
import { nanoid } from "nanoid";
import { createTelegramAlertSafe } from "../../messaging/service";
import { getTableAvailability, ReservationSlotBusyError, upsertReservationCustomer } from "../../reservations/rules";
import { ReservationRouteError } from "../../reservations/service";
import { isReservationEndingWithinOperationalWindow, isWithinOperationalWindow } from "../../../shared/operationalConfig";
import { ensureAssignableReservationSource, ensureAssignableWaitlistSource, joinNotes } from "./policies";
import { runAssignTransaction } from "./transaction";
import type { AssignBodyInput } from "./schemas";
import { loadReservationOperationalSnapshot } from "../operationalConfig/service";
import { getDiningRoomById } from "../reservations/repository";

type AssignWaitlistRow = {
  id: string;
  roomId?: string | null;
  status: string;
  customerName: string;
  customerPhone?: string | null;
  notes?: string | null;
  partySize: number;
};

type AssignReservationRow = {
  id: string;
  customerId?: string | null;
  customerName: string;
  customerPhone?: string | null;
  roomId?: string | null;
  tableId?: string | null;
  tableAssignedAt?: Date | string | null;
  reservationDate?: string | null;
  reservationTime?: string | null;
  status: string;
  partySize: number;
  notes?: string | null;
};

async function getReservationById(id: string) {
  const rows = await db.select().from(schema.reservations).where(eq(schema.reservations.id, id)).limit(1);
  return rows[0] ?? null;
}

async function getTableById(id: string) {
  const rows = await db.select().from(schema.tables).where(eq(schema.tables.id, id)).limit(1);
  return rows[0] ?? null;
}

async function loadOperationalSnapshotForTable(tableRoomId: string | null | undefined, reservationDate: string) {
  const room = tableRoomId ? await getDiningRoomById(tableRoomId) : null;
  const houseKey = room?.houseKey === "jundiai" || room?.houseKey === "scs" ? room.houseKey : null;
  return loadReservationOperationalSnapshot({
    houseKey,
    date: reservationDate,
  });
}

async function restoreWaitlistRow(row: AssignWaitlistRow) {
  await db
    .update(schema.waitlist)
    .set({
      roomId: row.roomId ?? null,
      status: row.status,
      updatedAt: new Date(),
    })
    .where(eq(schema.waitlist.id, row.id));
}

async function deleteReservationById(id: string) {
  await db.delete(schema.reservations).where(eq(schema.reservations.id, id));
}

async function restoreReservationRow(row: AssignReservationRow) {
  const restoredTableAssignedAt = row.tableAssignedAt
    ? row.tableAssignedAt instanceof Date
      ? row.tableAssignedAt
      : new Date(row.tableAssignedAt)
    : undefined;
  await db
    .update(schema.reservations)
    .set({
      customerId: row.customerId ?? null,
      customerName: row.customerName,
      customerPhone: row.customerPhone ?? null,
      roomId: row.roomId ?? null,
      tableId: row.tableId ?? null,
      tableAssignedAt: restoredTableAssignedAt,
      reservationDate: row.reservationDate ?? undefined,
      reservationTime: row.reservationTime ?? undefined,
      status: row.status,
      partySize: row.partySize,
      notes: row.notes ?? null,
      updatedAt: new Date(),
    })
    .where(eq(schema.reservations.id, row.id));
}

async function assignWaitlistSource(
  body: AssignBodyInput,
  selectedTable: NonNullable<Awaited<ReturnType<typeof getTableById>>>,
  operational: Awaited<ReturnType<typeof loadReservationOperationalSnapshot>>,
) {
  const entryRows = await db.select().from(schema.waitlist).where(eq(schema.waitlist.id, body.source_id)).limit(1);
  if (!entryRows.length) return null;

  const entry = entryRows[0] as AssignWaitlistRow;
  ensureAssignableWaitlistSource(entry);
  if (entry.roomId && selectedTable.roomId && entry.roomId !== selectedTable.roomId) {
    throw new ReservationRouteError("different_room", 409);
  }
  if (!operational.unit.reservationsEnabled) {
    throw new ReservationRouteError("house_reservations_blocked", 409, {
      houseKey: operational.houseKey,
      roomId: selectedTable.roomId ?? entry.roomId ?? null,
    });
  }
  if (operational.window.isClosed) {
    throw new ReservationRouteError("house_closed_day", 400, {
      houseKey: operational.houseKey,
      roomId: selectedTable.roomId ?? entry.roomId ?? null,
      reservationDate: body.reservation_date,
      label: operational.window.label ?? null,
      notes: operational.window.notes ?? null,
    });
  }
  if (entry.partySize > operational.unit.maxPartySize) {
    throw new ReservationRouteError("party_size_exceeded", 400, {
      houseKey: operational.houseKey,
      roomId: selectedTable.roomId ?? entry.roomId ?? null,
      partySize: entry.partySize,
      maxPartySize: operational.unit.maxPartySize,
    });
  }
  if (!isWithinOperationalWindow(body.reservation_time, operational.window)) {
    throw new ReservationRouteError("outside_business_hours", 400, {
      open: operational.window.openTime,
      close: operational.window.closeTime,
      label: operational.window.label ?? null,
      notes: operational.window.notes ?? null,
      reservationDate: body.reservation_date,
      houseKey: operational.houseKey,
      roomId: selectedTable.roomId ?? entry.roomId ?? null,
    });
  }
  if (!isReservationEndingWithinOperationalWindow(body.reservation_time, operational.window, operational.unit.averageStayMinutes)) {
    throw new ReservationRouteError("outside_business_hours", 400, {
      open: operational.window.openTime,
      close: operational.window.closeTime,
      label: operational.window.label ?? null,
      notes: operational.window.notes ?? null,
      reservationDate: body.reservation_date,
      houseKey: operational.houseKey,
      roomId: selectedTable.roomId ?? entry.roomId ?? null,
      effectiveDurationMinutes: operational.unit.averageStayMinutes,
    });
  }

  const customer = await upsertReservationCustomer(entry.customerName, entry.customerPhone, entry.notes);
  const needsTableMerge = selectedTable.capacity < entry.partySize;
  const code = `R-${nanoid(6).toUpperCase()}`;
  const [inserted] = await db
    .insert(schema.reservations)
    .values({
      code,
      customerId: customer?.id ?? null,
      customerName: customer?.name ?? entry.customerName,
      customerPhone: customer?.phone ?? entry.customerPhone ?? null,
      reservationDate: body.reservation_date,
      reservationTime: body.reservation_time,
      roomId: selectedTable.roomId ?? entry.roomId ?? null,
      partySize: entry.partySize,
      status: "confirmed",
      tableId: body.table_id,
      tableAssignedAt: new Date(),
      notes: joinNotes([entry.notes, needsTableMerge ? "Mesa menor que o grupo - juntar mesas manualmente" : null]),
      source: "waitlist",
    })
    .$returningId();

  let createdReservation: Awaited<ReturnType<typeof getReservationById>> | null = null;
  try {
    await db
      .update(schema.waitlist)
      .set({ roomId: selectedTable.roomId ?? entry.roomId ?? null, status: "seated", updatedAt: new Date() })
      .where(eq(schema.waitlist.id, entry.id));

    createdReservation = await getReservationById(inserted.id);
    if (!createdReservation) throw new ReservationRouteError("insert_failed", 500);
  } catch (error) {
    await Promise.allSettled([deleteReservationById(inserted.id), restoreWaitlistRow(entry)]);
    throw error;
  }

  if (entry.partySize > 10 && createdReservation) {
    await createTelegramAlertSafe({
      alertType: "large_reservation",
      severity: "warn",
      title: "Reserva grande vinda da fila",
      message: `Fila convertida em reserva para ${entry.partySize} pessoas em ${body.reservation_date} ${body.reservation_time}.`,
      deliveryChannel: "telegram",
      reservationId: createdReservation.id,
      contactId: null,
      payload: {
        source: "waitlist",
        partySize: entry.partySize,
        reservationDate: body.reservation_date,
        reservationTime: body.reservation_time,
      },
    }).catch(() => undefined);
  }

  return createdReservation;
}

async function assignReservationSource(
  body: AssignBodyInput,
  selectedTable: NonNullable<Awaited<ReturnType<typeof getTableById>>>,
  operational: Awaited<ReturnType<typeof loadReservationOperationalSnapshot>>,
) {
  const rsv = await db.select().from(schema.reservations).where(eq(schema.reservations.id, body.source_id)).limit(1);
  if (!rsv.length) return null;

  const sourceReservation = rsv[0] as AssignReservationRow;
  ensureAssignableReservationSource({ status: sourceReservation.status, tableId: sourceReservation.tableId ?? null });
  if (sourceReservation.roomId && selectedTable.roomId && sourceReservation.roomId !== selectedTable.roomId) {
    throw new ReservationRouteError("different_room", 409);
  }
  if (!operational.unit.reservationsEnabled) {
    throw new ReservationRouteError("house_reservations_blocked", 409, {
      houseKey: operational.houseKey,
      roomId: selectedTable.roomId ?? sourceReservation.roomId ?? null,
    });
  }
  if (operational.window.isClosed) {
    throw new ReservationRouteError("house_closed_day", 400, {
      houseKey: operational.houseKey,
      roomId: selectedTable.roomId ?? sourceReservation.roomId ?? null,
      reservationDate: body.reservation_date,
      label: operational.window.label ?? null,
      notes: operational.window.notes ?? null,
    });
  }
  if (sourceReservation.partySize > operational.unit.maxPartySize) {
    throw new ReservationRouteError("party_size_exceeded", 400, {
      houseKey: operational.houseKey,
      roomId: selectedTable.roomId ?? sourceReservation.roomId ?? null,
      partySize: sourceReservation.partySize,
      maxPartySize: operational.unit.maxPartySize,
    });
  }
  if (!isWithinOperationalWindow(body.reservation_time, operational.window)) {
    throw new ReservationRouteError("outside_business_hours", 400, {
      open: operational.window.openTime,
      close: operational.window.closeTime,
      label: operational.window.label ?? null,
      notes: operational.window.notes ?? null,
      reservationDate: body.reservation_date,
      houseKey: operational.houseKey,
      roomId: selectedTable.roomId ?? sourceReservation.roomId ?? null,
    });
  }
  if (!isReservationEndingWithinOperationalWindow(body.reservation_time, operational.window, operational.unit.averageStayMinutes)) {
    throw new ReservationRouteError("outside_business_hours", 400, {
      open: operational.window.openTime,
      close: operational.window.closeTime,
      label: operational.window.label ?? null,
      notes: operational.window.notes ?? null,
      reservationDate: body.reservation_date,
      houseKey: operational.houseKey,
      roomId: selectedTable.roomId ?? sourceReservation.roomId ?? null,
      effectiveDurationMinutes: operational.unit.averageStayMinutes,
    });
  }

  const customer = await upsertReservationCustomer(sourceReservation.customerName, sourceReservation.customerPhone, sourceReservation.notes);
  const needsTableMerge = selectedTable.capacity < sourceReservation.partySize;
  await db
    .update(schema.reservations)
    .set({
      customerId: customer?.id ?? sourceReservation.customerId,
      customerName: customer?.name ?? sourceReservation.customerName,
      customerPhone: customer?.phone ?? sourceReservation.customerPhone,
      roomId: selectedTable.roomId ?? sourceReservation.roomId ?? null,
      tableId: body.table_id,
      tableAssignedAt: new Date(),
      reservationDate: body.reservation_date,
      reservationTime: body.reservation_time,
      status: "confirmed",
      notes: joinNotes([
        sourceReservation.notes,
        needsTableMerge ? "Mesa menor que o grupo - juntar mesas manualmente" : null,
      ]),
      updatedAt: new Date(),
    })
    .where(eq(schema.reservations.id, sourceReservation.id));

  let updatedReservation: Awaited<ReturnType<typeof getReservationById>> | null = null;
  try {
    updatedReservation = await getReservationById(sourceReservation.id);
    if (!updatedReservation) throw new ReservationRouteError("not_found", 404);
  } catch (error) {
    await restoreReservationRow(sourceReservation);
    throw error;
  }

  if (sourceReservation.partySize > 10 && updatedReservation) {
    await createTelegramAlertSafe({
      alertType: "large_reservation",
      severity: "warn",
      title: "Reserva grande alocada",
      message: `Reserva de ${sourceReservation.partySize} pessoas alocada para ${body.reservation_date} ${body.reservation_time}.`,
      deliveryChannel: "telegram",
      reservationId: updatedReservation.id,
      contactId: null,
      payload: {
        source: "reservation",
        partySize: sourceReservation.partySize,
        reservationDate: body.reservation_date,
        reservationTime: body.reservation_time,
        roomId: selectedTable.roomId ?? sourceReservation.roomId ?? null,
      },
    }).catch(() => undefined);
  }

  return updatedReservation;
}

export async function assignToTable(body: AssignBodyInput) {
  const tableRows = await db.select().from(schema.tables).where(eq(schema.tables.id, body.table_id)).limit(1);
  const selectedTable = tableRows[0] ?? null;
  if (!selectedTable) return { status: 404 as const, body: { error: "table_not_found" as const } };

  try {
    const operational = await loadOperationalSnapshotForTable(selectedTable.roomId ?? null, body.reservation_date);
    const reservation = await runAssignTransaction(body.reservation_date, async () => {
      const availability = await getTableAvailability(
        body.reservation_date,
        body.reservation_time,
        selectedTable.roomId ?? undefined,
        operational.unit.averageStayMinutes,
      );
      const chosenTable = availability.availability.find(item => item.table.id === body.table_id && !item.activeReservation && item.table.status === "available")?.table ?? null;
      if (!chosenTable) throw new ReservationRouteError("table_unavailable", 409);

      if (body.source_type === "waitlist") {
        return assignWaitlistSource(body, chosenTable, operational);
      }

      return assignReservationSource(body, chosenTable, operational);
    });

    if (!reservation) {
      return { status: 404 as const, body: { error: "not_found" as const } };
    }

    return { status: 200 as const, body: { ok: true as const, reservation } };
  } catch (error) {
    if (error instanceof ReservationSlotBusyError) {
      return { status: 409 as const, body: { error: "reservation_slot_busy" as const } };
    }
    if (error instanceof ReservationRouteError) {
      return { status: error.status as 400 | 404 | 409 | 500, body: { error: error.code as string } };
    }
    throw error;
  }
}
