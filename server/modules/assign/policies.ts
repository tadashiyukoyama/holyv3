import { ReservationRouteError } from "../../reservations/service";

export const ASSIGNABLE_WAITLIST_STATUSES = new Set(["waiting", "contacted"]);
export const ASSIGNABLE_RESERVATION_STATUSES = new Set(["pending", "confirmed", "checked_in"]);

export function joinNotes(parts: Array<string | null | undefined>) {
  return parts.filter((part): part is string => Boolean(part && part.trim())).join(" | ") || null;
}

export function ensureAssignableWaitlistSource(entry: { status: string }) {
  if (!ASSIGNABLE_WAITLIST_STATUSES.has(entry.status)) {
    throw new ReservationRouteError("invalid_source_state", 409);
  }
}

export function ensureAssignableReservationSource(sourceReservation: { status: string; tableId: string | null }) {
  if (sourceReservation.tableId || !ASSIGNABLE_RESERVATION_STATUSES.has(sourceReservation.status)) {
    throw new ReservationRouteError("invalid_source_state", 409);
  }
}
