import { withReservationDayLock } from "../../reservations/rules";

export async function runAssignTransaction<T>(reservationDate: string, handler: () => Promise<T>) {
  return withReservationDayLock(reservationDate, handler);
}
