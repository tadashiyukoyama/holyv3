import { Router } from "express";
import { z } from "zod";
import { db, schema } from "../db";
import { eq } from "drizzle-orm";
import { nanoid } from "nanoid";
import { createTelegramAlertSafe } from "../messaging/service";
import {
  getTableAvailability,
  isWithinOperatingHours,
  loadOperatingHours,
  ReservationSlotBusyError,
  upsertReservationCustomer,
  withReservationDayLock,
} from "../reservations/rules";
import { ReservationRouteError } from "../reservations/service";

function joinNotes(parts: Array<string | null | undefined>) {
  return parts.filter((part): part is string => Boolean(part && part.trim())).join(" | ") || null;
}

const ASSIGNABLE_WAITLIST_STATUSES = new Set(["waiting", "contacted"]);
const ASSIGNABLE_RESERVATION_STATUSES = new Set(["pending", "confirmed", "checked_in"]);

function ensureAssignableWaitlistSource(entry: { status: string }) {
  if (!ASSIGNABLE_WAITLIST_STATUSES.has(entry.status)) {
    throw new ReservationRouteError("invalid_source_state", 409);
  }
}

function ensureAssignableReservationSource(sourceReservation: { status: string; tableId: string | null }) {
  if (sourceReservation.tableId || !ASSIGNABLE_RESERVATION_STATUSES.has(sourceReservation.status)) {
    throw new ReservationRouteError("invalid_source_state", 409);
  }
}

const AssignBody = z.object({
  source_type: z.enum(["waitlist", "reservation"]),
  source_id: z.string().uuid(),
  table_id: z.string().uuid(),
  reservation_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  reservation_time: z.string().regex(/^\d{2}:\d{2}$/),
});

async function getReservationById(id: string) {
  const rows = await db.select().from(schema.reservations).where(eq(schema.reservations.id, id)).limit(1);
  return rows[0] ?? null;
}

async function getTableById(id: string) {
  const rows = await db.select().from(schema.tables).where(eq(schema.tables.id, id)).limit(1);
  return rows[0] ?? null;
}

export function assignRouter() {
  const r = Router();

  r.post("/table", async (req, res) => {
    const body = AssignBody.safeParse(req.body);
    if (!body.success) return res.status(400).json({ error: "invalid_body", issues: body.error.issues });

    const tableRows = await db.select().from(schema.tables).where(eq(schema.tables.id, body.data.table_id)).limit(1);
    const selectedTable = tableRows[0] ?? null;
    if (!selectedTable) return res.status(404).json({ error: "table_not_found" });

    const hours = await loadOperatingHours(body.data.reservation_date);
    if (!hours) return res.status(409).json({ error: "hours_not_configured" });
    if (!isWithinOperatingHours(body.data.reservation_time, hours)) {
      return res.status(400).json({ error: "outside_business_hours", open: hours.openTime, close: hours.closeTime });
    }

    try {
      const reservation = await withReservationDayLock(body.data.reservation_date, async () => {
        const availability = await getTableAvailability(body.data.reservation_date, body.data.reservation_time, selectedTable.roomId ?? undefined);
        const chosenTable = availability.availability.find(item => item.table.id === body.data.table_id && !item.activeReservation && item.table.status === "available")?.table ?? null;
        if (!chosenTable) throw new ReservationRouteError("table_unavailable", 409);

        if (body.data.source_type === "waitlist") {
          const entry = await db.select().from(schema.waitlist).where(eq(schema.waitlist.id, body.data.source_id)).limit(1);
          if (!entry.length) return null;
          ensureAssignableWaitlistSource(entry[0]);
          if (entry[0].roomId && selectedTable.roomId && entry[0].roomId !== selectedTable.roomId) {
            throw new ReservationRouteError("different_room", 409);
          }

          const customer = await upsertReservationCustomer(entry[0].customerName, entry[0].customerPhone, entry[0].notes);
          const needsTableMerge = chosenTable.capacity < entry[0].partySize;
          const code = `R-${nanoid(6).toUpperCase()}`;
          const [inserted] = await db
            .insert(schema.reservations)
            .values({
              code,
              customerId: customer?.id ?? null,
              customerName: customer?.name ?? entry[0].customerName,
              customerPhone: customer?.phone ?? entry[0].customerPhone ?? null,
              reservationDate: body.data.reservation_date,
              reservationTime: body.data.reservation_time,
              roomId: chosenTable.roomId ?? entry[0].roomId ?? null,
              partySize: entry[0].partySize,
              status: "confirmed",
              tableId: body.data.table_id,
              tableAssignedAt: new Date(),
              notes: joinNotes([
                entry[0].notes,
                needsTableMerge ? "Mesa menor que o grupo - juntar mesas manualmente" : null,
              ]),
              source: "waitlist",
            })
            .$returningId();

          await db
            .update(schema.waitlist)
            .set({ roomId: chosenTable.roomId ?? entry[0].roomId ?? null, status: "seated", updatedAt: new Date() })
            .where(eq(schema.waitlist.id, entry[0].id));

          const createdReservation = await getReservationById(inserted.id);
          if (!createdReservation) throw new ReservationRouteError("insert_failed", 500);

          if (entry[0].partySize > 10) {
            await createTelegramAlertSafe({
              alertType: "large_reservation",
              severity: "warn",
              title: "Reserva grande vinda da fila",
              message: `Fila convertida em reserva para ${entry[0].partySize} pessoas em ${body.data.reservation_date} ${body.data.reservation_time}.`,
              deliveryChannel: "telegram",
              reservationId: createdReservation.id,
              contactId: null,
              payload: {
                source: "waitlist",
                partySize: entry[0].partySize,
                reservationDate: body.data.reservation_date,
                reservationTime: body.data.reservation_time,
              },
            });
          }

          return createdReservation;
        }

        const rsv = await db.select().from(schema.reservations).where(eq(schema.reservations.id, body.data.source_id)).limit(1);
        if (!rsv.length) return null;

        const sourceReservation = rsv[0];
        ensureAssignableReservationSource(sourceReservation);
        if (sourceReservation.roomId && selectedTable.roomId && sourceReservation.roomId !== selectedTable.roomId) {
          throw new ReservationRouteError("different_room", 409);
        }

        const customer = await upsertReservationCustomer(sourceReservation.customerName, sourceReservation.customerPhone, sourceReservation.notes);
        const needsTableMerge = chosenTable.capacity < sourceReservation.partySize;
        await db
          .update(schema.reservations)
          .set({
            customerId: customer?.id ?? sourceReservation.customerId,
            customerName: customer?.name ?? sourceReservation.customerName,
            customerPhone: customer?.phone ?? sourceReservation.customerPhone,
            roomId: selectedTable.roomId ?? sourceReservation.roomId ?? null,
            tableId: body.data.table_id,
            tableAssignedAt: new Date(),
            reservationDate: body.data.reservation_date,
            reservationTime: body.data.reservation_time,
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
            message: `Reserva de ${sourceReservation.partySize} pessoas alocada para ${body.data.reservation_date} ${body.data.reservation_time}.`,
            deliveryChannel: "telegram",
            reservationId: updatedReservation.id,
            contactId: null,
            payload: {
              source: "reservation",
              partySize: sourceReservation.partySize,
              reservationDate: body.data.reservation_date,
              reservationTime: body.data.reservation_time,
              roomId: selectedTable.roomId ?? sourceReservation.roomId ?? null,
            },
          });
        }

        return updatedReservation;
      });

      if (!reservation) {
        return res.status(404).json({ error: "not_found" });
      }

      return res.json({ ok: true, reservation });
    } catch (error) {
      if (error instanceof ReservationSlotBusyError) {
        return res.status(409).json({ error: "reservation_slot_busy" });
      }
      if (error instanceof ReservationRouteError) {
        return res.status(error.status).json({ error: error.code });
      }
      throw error;
    }
  });

  return r;
}



