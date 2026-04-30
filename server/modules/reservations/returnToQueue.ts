import { eq } from "drizzle-orm";
import { db, schema } from "../../db";
import { createWaitlistRecord, loadWaitlistById, loadWaitlistByReservationReference } from "../../waitlist/service";
import { getTableAvailability } from "./capacity";
import { getReservationById, getTableById, joinNotes } from "./repository";
import { withReservationDayLock } from "./rules";

export type ReturnToQueueResult =
  | {
      status: 200;
      body: {
        reservation: NonNullable<Awaited<ReturnType<typeof getReservationById>>>;
        waitlistEntry: NonNullable<Awaited<ReturnType<typeof loadWaitlistById>>>;
        createdWaitlistEntry: boolean;
      };
    }
  | { status: 404; body: { error: "not_found" } }
  | { status: 409; body: { error: "reservation_closed" | "reservation_already_allocated" } };

export async function returnReservationToQueue(id: string): Promise<ReturnToQueueResult> {
  const existing = await getReservationById(id);
  if (!existing) return { status: 404, body: { error: "not_found" } };
  if (["cancelled", "completed", "no_show"].includes(existing.status)) {
    return { status: 409, body: { error: "reservation_closed" } };
  }

  const currentTable = existing.tableId ? await getTableById(existing.tableId) : null;
  if (existing.tableId && currentTable) {
    const availability = await getTableAvailability(existing.reservationDate, existing.reservationTime, currentTable.roomId ?? undefined);
    const currentSlot = availability.availability.find(item => item.table.id === currentTable.id) ?? null;
    if (currentSlot?.activeReservation && currentSlot.activeReservation.id !== existing.id) {
      return { status: 409, body: { error: "reservation_already_allocated" } };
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

  return result;
}
