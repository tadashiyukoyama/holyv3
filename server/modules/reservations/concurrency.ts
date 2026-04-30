import { sql } from "drizzle-orm";
import { db } from "../../db";

const RESERVATION_DAY_LOCK_PREFIX = "holywater:reservation-day";

export class ReservationSlotBusyError extends Error {
  constructor(public readonly reservationDate: string) {
    super("reservation_slot_busy");
    this.name = "ReservationSlotBusyError";
  }
}

function buildReservationDayLockKey(date: string) {
  return `${RESERVATION_DAY_LOCK_PREFIX}:${date}`;
}

export async function withReservationDayLock<T>(date: string, handler: () => Promise<T>): Promise<T> {
  const lockKey = buildReservationDayLockKey(date);

  return db.transaction(async tx => {
    const [lockRows] = (await tx.execute(sql`SELECT GET_LOCK(${lockKey}, 5) AS lock_result`)) as unknown as [Array<{
      lock_result?: number | string | null;
    }>, unknown];
    const lockValue = lockRows[0]?.lock_result;
    const acquired = lockValue === 1 || lockValue === "1";

    if (!acquired) {
      throw new ReservationSlotBusyError(date);
    }

    try {
      return await handler();
    } finally {
      try {
        await tx.execute(sql`SELECT RELEASE_LOCK(${lockKey}) AS release_result`);
      } catch {
        // Ignore lock release errors. Connection cleanup releases the lock.
      }
    }
  });
}
