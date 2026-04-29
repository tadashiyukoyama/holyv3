import { Router } from "express";
import { z } from "zod";
import { db, schema } from "../db";
import { and, eq } from "drizzle-orm";
import { requirePermission } from "../auth/permissions";
import { createTelegramAlertSafe } from "../messaging/service";
import {
  getTableAvailability,
  isReservationEndingWithinOperatingHours,
  isWithinOperatingHours,
  loadReservationEffectiveMinutes,
  loadReservationOperatingHours,
  ReservationSlotBusyError,
  upsertReservationCustomer,
  withReservationDayLock,
} from "../reservations/rules";
import {
  ReservationCreateInputSchema,
  ReservationRouteError,
  ReservationStatus,
  createReservationRecord,
} from "../reservations/service";
import {
  createWaitlistRecord,
  loadWaitlistById,
  loadWaitlistByReservationReference,
} from "../waitlist/service";

const ReservationUpdate = ReservationCreateInputSchema.partial().extend({
  status: ReservationStatus.optional(),
});

const ReservationListQuery = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  roomId: z.string().uuid().optional(),
});

const ReservationCheckInBody = z.object({});

type ReservationSelectClient = Pick<typeof db, "select">;

async function getReservationById(id: string, client: ReservationSelectClient = db) {
  const rows = await client.select().from(schema.reservations).where(eq(schema.reservations.id, id)).limit(1);
  return rows[0] ?? null;
}

async function getTableById(id: string, client: ReservationSelectClient = db) {
  const rows = await client.select().from(schema.tables).where(eq(schema.tables.id, id)).limit(1);
  return rows[0] ?? null;
}

async function getDiningRoomById(id?: string | null) {
  if (!id) return null;
  const rows = await db.select().from(schema.diningRooms).where(eq(schema.diningRooms.id, id)).limit(1);
  return rows[0] ?? null;
}

function joinNotes(parts: Array<string | null | undefined>) {
  return parts.filter((part): part is string => Boolean(part && part.trim())).join(" | ") || null;
}

export function reservationsRouter() {
  const r = Router();

  r.get("/", requirePermission("reservations:read"), async (req, res) => {
    const query = ReservationListQuery.safeParse(req.query);
    if (!query.success) return res.status(400).json({ error: "invalid_query", issues: query.error.issues });

    const date = query.data.date;
    const roomId = query.data.roomId;
    const rows = date
      ? await db
          .select()
          .from(schema.reservations)
          .where(roomId ? and(eq(schema.reservations.reservationDate, date), eq(schema.reservations.roomId, roomId)) : eq(schema.reservations.reservationDate, date))
          .orderBy(schema.reservations.reservationTime)
      : roomId
        ? await db
            .select()
            .from(schema.reservations)
            .where(eq(schema.reservations.roomId, roomId))
            .orderBy(schema.reservations.createdAt)
      : await db.select().from(schema.reservations).orderBy(schema.reservations.createdAt);

    return res.json({ reservations: rows });
  });

  r.post("/", requirePermission("reservations:write"), async (req, res) => {
    const body = ReservationCreateInputSchema.safeParse(req.body);
    if (!body.success) return res.status(400).json({ error: "invalid_body", issues: body.error.issues });
    try {
      const result = await createReservationRecord(body.data);
      return res.json(result);
    } catch (error) {
      if (error instanceof ReservationRouteError) {
        const payload =
          error.code === "outside_business_hours" && error.details
            ? { error: error.code, ...(error.details as Record<string, unknown>) }
            : { error: error.code };
        return res.status(error.status).json(payload);
      }
      throw error;
    }
  });

  r.put("/:id", requirePermission("reservations:write"), async (req, res) => {
  const id = req.params.id;
  const existing = await getReservationById(id);
  if (!existing) return res.status(404).json({ error: "not_found" });
  const currentTable = existing.tableId ? await getTableById(existing.tableId) : null;

    const body = ReservationUpdate.safeParse(req.body);
    if (!body.success) return res.status(400).json({ error: "invalid_body", issues: body.error.issues });

    const nextDate = body.data.reservationDate ?? existing.reservationDate;
    const nextTime = body.data.reservationTime ? body.data.reservationTime.slice(0, 5) : existing.reservationTime;
    const nextPartySize = body.data.partySize ?? existing.partySize;
    const nextCustomerName = body.data.customerName ?? existing.customerName;
    const nextCustomerPhone = body.data.customerPhone ?? existing.customerPhone;
    const requestedTable = body.data.tableId ? await getTableById(body.data.tableId) : null;
    const nextRoomId = body.data.roomId ?? existing.roomId ?? currentTable?.roomId ?? requestedTable?.roomId ?? null;
    const nextRoom = await getDiningRoomById(nextRoomId);
    const hours = await loadReservationOperatingHours(nextDate, nextRoom?.houseKey === "jundiai" || nextRoom?.houseKey === "scs" ? nextRoom.houseKey : null);
    if (!hours) return res.status(409).json({ error: "hours_not_configured" });
    if (!isWithinOperatingHours(nextTime, hours)) {
      return res.status(400).json({ error: "outside_business_hours", open: hours.openTime, close: hours.closeTime, label: hours.label ?? null });
    }
    const effectiveDurationMinutes = await loadReservationEffectiveMinutes();
    if (!isReservationEndingWithinOperatingHours(nextTime, hours, effectiveDurationMinutes)) {
      return res.status(400).json({
        error: "outside_business_hours",
        open: hours.openTime,
        close: hours.closeTime,
        label: hours.label ?? null,
        effectiveDurationMinutes,
      });
    }
    if (existing.tableId && currentTable?.roomId && nextRoomId && currentTable.roomId !== nextRoomId) {
      return res.status(409).json({ error: "different_room" });
    }
    if (body.data.tableId && requestedTable?.roomId && nextRoomId && requestedTable.roomId !== nextRoomId) {
      return res.status(409).json({ error: "different_room" });
    }

    try {
      const reservation = await withReservationDayLock(nextDate, async () => {
        const customer = await upsertReservationCustomer(nextCustomerName, nextCustomerPhone, body.data.notes ?? existing.notes);
        const availability = await getTableAvailability(nextDate, nextTime, nextRoomId);

        let selectedTable = existing.tableId
          ? availability.availability.find(item => item.table.id === existing.tableId)?.table ?? null
          : null;
        if (existing.tableId) {
          const currentSlot = availability.availability.find(item => item.table.id === existing.tableId) ?? null;
          if (currentSlot?.activeReservation && currentSlot.activeReservation.id !== existing.id) {
            throw new ReservationRouteError("table_unavailable", 409);
          }
        }

        if (body.data.tableId) {
          const requested = availability.availability.find(item => item.table.id === body.data.tableId) ?? null;
          selectedTable = requested?.table.status === "available" && (!requested.activeReservation || requested.activeReservation.id === existing.id)
            ? requested.table
            : null;
          if (!selectedTable) throw new ReservationRouteError("table_unavailable", 409);
        }

        const tableChanged = Boolean(body.data.tableId && body.data.tableId !== existing.tableId);
        const needsTableMerge = Boolean(selectedTable && selectedTable.capacity < nextPartySize);
        const nextStatus = body.data.status ?? (selectedTable ? "confirmed" : existing.status);
        const nextTableAssignedAt = selectedTable
          ? tableChanged
            ? new Date()
            : (existing.tableAssignedAt ?? existing.updatedAt ?? new Date())
          : null;
        const nextNotes = joinNotes([
          body.data.notes ?? existing.notes,
          needsTableMerge ? "Mesa menor que o grupo - juntar mesas manualmente" : null,
          nextPartySize > 10 ? "Reserva grande - gerente acionado" : null,
        ]);

        await db
          .update(schema.reservations)
          .set({
            customerId: customer?.id ?? existing.customerId,
            customerName: nextCustomerName,
            customerPhone: customer?.phone ?? nextCustomerPhone,
            roomId: nextRoomId,
            reservationDate: nextDate,
            reservationTime: nextTime,
            partySize: nextPartySize,
            status: nextStatus,
            tableId: selectedTable?.id ?? null,
            tableAssignedAt: nextTableAssignedAt,
            notes: nextNotes,
            source: body.data.source ?? existing.source,
            updatedAt: new Date(),
          })
          .where(eq(schema.reservations.id, id));

        const updatedReservation = await getReservationById(id);
        if (!updatedReservation) throw new ReservationRouteError("not_found", 404);

        if (nextPartySize > 10) {
          await createTelegramAlertSafe({
            alertType: "large_reservation",
            severity: "warn",
            title: "Reserva grande atualizada",
            message: `Reserva de ${nextPartySize} pessoas para ${nextDate} ${nextTime} continua precisando de atencao do gerente.`,
            deliveryChannel: "telegram",
            reservationId: updatedReservation.id,
            contactId: null,
            payload: {
              source: body.data.source ?? existing.source,
              partySize: nextPartySize,
              reservationDate: nextDate,
              reservationTime: nextTime,
              roomId: nextRoomId,
            },
          });
        }

        if (!selectedTable) {
          await createTelegramAlertSafe({
            alertType: "capacity_warning",
            severity: "warn",
            title: "Reserva sem mesa definida",
            message: `Nao havia mesa disponivel para ${nextDate} ${nextTime} na atualizacao da reserva.`,
            deliveryChannel: "telegram",
            reservationId: updatedReservation.id,
            contactId: null,
            payload: {
              source: body.data.source ?? existing.source,
              partySize: nextPartySize,
              reservationDate: nextDate,
              reservationTime: nextTime,
              roomId: nextRoomId,
            },
          });
        }

        return updatedReservation;
      });

      return res.json({ reservation });
    } catch (error) {
      if (error instanceof ReservationSlotBusyError) {
        return res.status(409).json({ error: "reservation_slot_busy" });
      }
      if (error instanceof ReservationRouteError) {
        const payload =
          error.code === "outside_business_hours" && error.details
            ? { error: error.code, ...(error.details as Record<string, unknown>) }
            : { error: error.code };
        return res.status(error.status).json(payload);
      }
      throw error;
    }
  });

  r.post("/:id/return-to-queue", requirePermission("reservations:write"), async (req, res) => {
    const id = req.params.id;
    const existing = await getReservationById(id);
    if (!existing) return res.status(404).json({ error: "not_found" });
    if (["cancelled", "completed", "no_show"].includes(existing.status)) {
      return res.status(409).json({ error: "reservation_closed" });
    }

    const currentTable = existing.tableId ? await getTableById(existing.tableId) : null;
    if (existing.tableId && currentTable) {
      const availability = await getTableAvailability(existing.reservationDate, existing.reservationTime, currentTable.roomId ?? undefined);
      const currentSlot = availability.availability.find(item => item.table.id === currentTable.id) ?? null;
      if (currentSlot?.activeReservation && currentSlot.activeReservation.id !== existing.id) {
        return res.status(409).json({ error: "reservation_already_allocated" });
      }
    }

    const result = await withReservationDayLock(existing.reservationDate, async () =>
      db.transaction(async tx => {
        const latestReservation = await getReservationById(id, tx);
        if (!latestReservation) return { status: 404, body: { error: "not_found" } } as const;
        if (["cancelled", "completed", "no_show"].includes(latestReservation.status)) {
          return { status: 409, body: { error: "reservation_closed" } } as const;
        }

        const latestTable = latestReservation.tableId ? await getTableById(latestReservation.tableId, tx) : null;
        if (latestReservation.tableId && latestTable) {
          const availability = await getTableAvailability(
            latestReservation.reservationDate,
            latestReservation.reservationTime,
            latestTable.roomId ?? undefined,
          );
          const currentSlot = availability.availability.find(item => item.table.id === latestTable.id) ?? null;
          if (currentSlot?.activeReservation && currentSlot.activeReservation.id !== latestReservation.id) {
            return { status: 409, body: { error: "reservation_already_allocated" } } as const;
          }
        }

        let waitlistEntry = await loadWaitlistByReservationReference(latestReservation.id, tx);
        let createdWaitlistEntry = false;

        if (!waitlistEntry) {
          waitlistEntry = await createWaitlistRecord(
            {
              customerName: latestReservation.customerName,
              customerPhone: latestReservation.customerPhone ?? null,
              roomId: latestReservation.roomId ?? latestTable?.roomId ?? null,
              partySize: latestReservation.partySize,
              status: "waiting",
              notes: joinNotes([latestReservation.notes, `Retorno da reserva ${latestReservation.code}`]),
              sourceReservationId: latestReservation.id,
            },
            tx,
          );
          createdWaitlistEntry = true;
        } else if (waitlistEntry.status !== "waiting" && waitlistEntry.status !== "contacted") {
          await tx
            .update(schema.waitlist)
            .set({ status: "waiting", updatedAt: new Date() })
            .where(eq(schema.waitlist.id, waitlistEntry.id));

          const refreshedEntry = await loadWaitlistById(waitlistEntry.id, tx);
          if (!refreshedEntry) return { status: 404, body: { error: "not_found" } } as const;
          waitlistEntry = refreshedEntry;
        }

        if (latestReservation.tableId && latestTable) {
          await tx
            .update(schema.tables)
            .set({ status: "available", updatedAt: new Date() })
            .where(eq(schema.tables.id, latestTable.id));
        }

        await tx
          .update(schema.reservations)
          .set({
            status: "cancelled",
            tableId: null,
            tableAssignedAt: null,
            notes: joinNotes([latestReservation.notes, `Retornado para a fila -> waitlist ${waitlistEntry.id}`]),
            updatedAt: new Date(),
          })
          .where(eq(schema.reservations.id, latestReservation.id));

        const reservation = await getReservationById(latestReservation.id, tx);
        if (!reservation) return { status: 404, body: { error: "not_found" } } as const;

        return {
          status: 200,
          body: {
            reservation,
            waitlistEntry,
            createdWaitlistEntry,
          },
        } as const;
      })
    );

    if (result.status !== 200) return res.status(result.status).json(result.body);
    return res.json(result.body);
  });

  r.post("/:id/check-in", requirePermission("reservations:write"), async (req, res) => {
    const id = req.params.id;
    const existing = await getReservationById(id);
    if (!existing) return res.status(404).json({ error: "not_found" });
    if (["cancelled", "completed", "no_show"].includes(existing.status)) {
      return res.status(409).json({ error: "reservation_closed" });
    }
    if (existing.tableId) {
      return res.status(409).json({ error: "reservation_already_allocated" });
    }

    const body = ReservationCheckInBody.safeParse(req.body);
    if (!body.success) return res.status(400).json({ error: "invalid_body", issues: body.error.issues });

    await db
      .update(schema.reservations)
      .set({ status: "checked_in", updatedAt: new Date() })
      .where(eq(schema.reservations.id, id));

    const reservation = await getReservationById(id);
    if (!reservation) return res.status(404).json({ error: "not_found" });
    return res.json({ reservation });
  });

  r.post("/:id/cancel", requirePermission("reservations:write"), async (req, res) => {
    const id = req.params.id;
    await db.update(schema.reservations).set({ status: "cancelled", updatedAt: new Date() }).where(eq(schema.reservations.id, id));

    const reservation = await getReservationById(id);
    if (!reservation) return res.status(404).json({ error: "not_found" });
    return res.json({ reservation });
  });

  r.delete("/:id", requirePermission("reservations:delete"), async (req, res) => {
    const id = req.params.id;
    const existing = await getReservationById(id);
    if (!existing) return res.status(404).json({ error: "not_found" });

    await db.delete(schema.reservations).where(eq(schema.reservations.id, id));
    return res.json({ ok: true, reservation: existing });
  });

  return r;
}


