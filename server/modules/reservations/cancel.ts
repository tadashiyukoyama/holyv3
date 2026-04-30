import { eq } from "drizzle-orm";
import { db, schema } from "../../db";
import { getReservationById } from "./repository";

export type ReservationCancelResult =
  | { status: 200; body: { reservation: NonNullable<Awaited<ReturnType<typeof getReservationById>>> } }
  | { status: 404; body: { error: "not_found" } };

export async function cancelReservation(id: string): Promise<ReservationCancelResult> {
  await db.update(schema.reservations).set({ status: "cancelled", updatedAt: new Date() }).where(eq(schema.reservations.id, id));

  const reservation = await getReservationById(id);
  if (!reservation) return { status: 404, body: { error: "not_found" } };
  return { status: 200, body: { reservation } };
}
