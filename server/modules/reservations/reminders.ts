import { enqueueReservationRemindersForReservation } from "../../messaging/reservationReminders";
import { schema } from "../../db";

type ReservationRecord = typeof schema.reservations.$inferSelect;

export async function scheduleReservationRemindersForReservation(reservation: ReservationRecord, now = new Date()) {
  return enqueueReservationRemindersForReservation(reservation, now);
}
