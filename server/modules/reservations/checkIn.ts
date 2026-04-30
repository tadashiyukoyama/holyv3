import { eq } from "drizzle-orm";
import { db, schema } from "../../db";
import { getReservationById } from "./repository";

export type ReservationCheckInResult =
  | { status: 200; body: { reservation: NonNullable<Awaited<ReturnType<typeof getReservationById>>> } }
  | { status: 404; body: { error: "not_found" } }
  | { status: 409; body: { error: "reservation_closed" | "reservation_already_allocated" } };

export async function checkInReservation(id: string): Promise<ReservationCheckInResult> {
  const existing = await getReservationById(id);
  if (!existing) return { status: 404, body: { error: "not_found" } };
  if (["cancelled", "completed", "no_show"].includes(existing.status)) {
    return { status: 409, body: { error: "reservation_closed" } };
  }
  if (existing.tableId) {
    return { status: 409, body: { error: "reservation_already_allocated" } };
  }

  await db
    .update(schema.reservations)
    .set({ status: "checked_in", updatedAt: new Date() })
    .where(eq(schema.reservations.id, id));

  const reservation = await getReservationById(id);
  if (!reservation) return { status: 404, body: { error: "not_found" } };
  return { status: 200, body: { reservation } };
}
