import { getTableAvailability } from "../../reservations/rules";

export type ReservationAvailabilityEntry = Awaited<ReturnType<typeof getTableAvailability>>["availability"][number];

export type ReservationAvailabilityMap = Map<string, ReservationAvailabilityEntry>;

export async function buildReservationAvailabilityMap(reservationDate: string, reservationTime: string, roomId?: string | null) {
  const availability = await getTableAvailability(reservationDate, reservationTime, roomId || undefined);
  const availabilityMap = new Map(availability.availability.map(item => [item.table.id, item]));
  return { availability, availabilityMap };
}

export function tableHasActiveReservation(availabilityMap: ReservationAvailabilityMap, tableId: string) {
  return Boolean(availabilityMap.get(tableId)?.activeReservation);
}
