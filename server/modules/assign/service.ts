import { db, schema } from "../../db";
import { eq } from "drizzle-orm";
import { nanoid } from "nanoid";
import { createTelegramAlertSafe } from "../../messaging/service";
import { getTableAvailability, isWithinOperatingHours, loadOperatingHours, ReservationSlotBusyError, upsertReservationCustomer } from "../../reservations/rules";
import { ReservationRouteError } from "../../reservations/service";
import { ensureAssignableReservationSource, ensureAssignableWaitlistSource, joinNotes } from "./policies";
import { runAssignTransaction } from "./transaction";
import type { AssignBodyInput } from "./schemas";

async function getReservationById(id: string) {
  const rows = await db.select().from(schema.reservations).where(eq(schema.reservations.id, id)).limit(1);
  return rows[0] ?? null;
}

async function getTableById(id: string) {
  const rows = await db.select().from(schema.tables).where(eq(schema.tables.id, id)).limit(1);
  return rows[0] ?? null;
}

async function assignWaitlistSource(body: AssignBodyInput, selectedTable: NonNullable<Awaited<ReturnType<typeof getTableById>>>) {
  const entryRows = await db.select().from(schema.waitlist).where(eq(schema.waitlist.id, body.source_id)).limit(1);
  if (!entryRows.length) return null;

  const entry = entryRows[0];
  ensureAssignableWaitlistSource(entry);
  if (entry.roomId && selectedTable.roomId && entry.roomId !== selectedTable.roomId) {
    throw new ReservationRouteError("different_room", 409);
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

  await db
    .update(schema.waitlist)
    .set({ roomId: selectedTable.roomId ?? entry.roomId ?? null, status: "seated", updatedAt: new Date() })
    .where(eq(schema.waitlist.id, entry.id));

  const createdReservation = await getReservationById(inserted.id);
  if (!createdReservation) throw new ReservationRouteError("insert_failed", 500);

  if (entry.partySize > 10) {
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
    });
  }

  return createdReservation;
}

async function assignReservationSource(body: AssignBodyInput, selectedTable: NonNullable<Awaited<ReturnType<typeof getTableById>>>) {
  const rsv = await db.select().from(schema.reservations).where(eq(schema.reservations.id, body.source_id)).limit(1);
  if (!rsv.length) return null;

  const sourceReservation = rsv[0];
  ensureAssignableReservationSource(sourceReservation);
  if (sourceReservation.roomId && selectedTable.roomId && sourceReservation.roomId !== selectedTable.roomId) {
    throw new ReservationRouteError("different_room", 409);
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

  const updatedReservation = await getReservationById(sourceReservation.id);
  if (!updatedReservation) throw new ReservationRouteError("not_found", 404);

  if (sourceReservation.partySize > 10) {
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
    });
  }

  return updatedReservation;
}

export async function assignToTable(body: AssignBodyInput) {
  const tableRows = await db.select().from(schema.tables).where(eq(schema.tables.id, body.table_id)).limit(1);
  const selectedTable = tableRows[0] ?? null;
  if (!selectedTable) return { status: 404 as const, body: { error: "table_not_found" as const } };

  const hours = await loadOperatingHours(body.reservation_date);
  if (!hours) return { status: 409 as const, body: { error: "hours_not_configured" as const } };
  if (!isWithinOperatingHours(body.reservation_time, hours)) {
    return { status: 400 as const, body: { error: "outside_business_hours" as const, open: hours.openTime, close: hours.closeTime } };
  }

  try {
    const reservation = await runAssignTransaction(body.reservation_date, async () => {
      const availability = await getTableAvailability(body.reservation_date, body.reservation_time, selectedTable.roomId ?? undefined);
      const chosenTable = availability.availability.find(item => item.table.id === body.table_id && !item.activeReservation && item.table.status === "available")?.table ?? null;
      if (!chosenTable) throw new ReservationRouteError("table_unavailable", 409);

      if (body.source_type === "waitlist") {
        return assignWaitlistSource(body, chosenTable);
      }

      return assignReservationSource(body, chosenTable);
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
