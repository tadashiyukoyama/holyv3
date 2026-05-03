import { eq } from "drizzle-orm";
import { nanoid } from "nanoid";
import { z } from "zod";
import { db, schema } from "../../db";
import { getHouseByKey } from "../../messaging/houseDirectory";
import { notifyReservationCreatedCapacityWarning, notifyReservationCreatedLargeReservation } from "./alerts";
import { getRoomCapacityAvailability } from "./capacity";
import { scheduleReservationRemindersForReservation } from "./reminders";
import {
  isReservationEndingWithinOperatingHours,
  isWithinOperatingHours,
  ReservationSlotBusyError,
  upsertReservationCustomer,
  withReservationDayLock,
} from "./rules";
import { isReservableHouseKey, resolveReservationRoomId } from "../../reservations/rooms";
import { ReservationSource, type ReservationCreateInput } from "./schemas";
import { getDiningRoomById, getReservationById, joinNotes } from "./repository";
import { loadReservationOperationalSnapshot } from "../operationalConfig/service";

export { ReservationCheckInBodySchema, ReservationCreateInputSchema, ReservationListQuerySchema, ReservationSource, ReservationStatus, ReservationUpdateSchema } from "./schemas";
export type { ReservationCreateInput, ReservationListQuery, ReservationUpdateInput } from "./schemas";

export class ReservationRouteError extends Error {
  constructor(
    public readonly code: string,
    public readonly status: number,
    public readonly details?: Record<string, unknown>,
    message?: string,
  ) {
    super(message ?? code);
    this.name = "ReservationRouteError";
  }
}

export async function createReservationRecord(
  input: ReservationCreateInput,
  options?: { sourceFallback?: z.infer<typeof ReservationSource> }
) {
  try {
    return await withReservationDayLock(input.reservationDate, async () => {
      const roomId = await resolveReservationRoomId({
        roomId: input.roomId ?? null,
        houseKey: input.houseKey ?? null,
      });
      if (!roomId) {
        throw new ReservationRouteError("room_not_selected", 409);
      }

      const resolvedRoom = await getDiningRoomById(roomId);
      const resolvedHouse = getHouseByKey(resolvedRoom?.houseKey ?? input.houseKey ?? null);
      const resolvedReservableHouseKey = resolvedHouse?.key === "jundiai" || resolvedHouse?.key === "scs" ? resolvedHouse.key : input.houseKey ?? null;
      const roomLabel = resolvedRoom?.name ?? resolvedHouse?.label ?? null;
      const operational = await loadReservationOperationalSnapshot({
        houseKey: resolvedReservableHouseKey,
        date: input.reservationDate,
      });
      const hours = operational.window;

      if (!operational.unit.reservationsEnabled) {
        throw new ReservationRouteError("house_reservations_blocked", 409, {
          houseKey: operational.houseKey,
          roomId,
          roomLabel,
        });
      }

      if (hours.isClosed) {
        throw new ReservationRouteError("house_closed_day", 400, {
          houseKey: operational.houseKey,
          roomId,
          roomLabel,
          reservationDate: input.reservationDate,
          label: hours.label ?? null,
          notes: hours.notes ?? null,
        });
      }

      if (input.partySize > operational.unit.maxPartySize) {
        throw new ReservationRouteError("party_size_exceeded", 400, {
          houseKey: operational.houseKey,
          roomId,
          roomLabel,
          partySize: input.partySize,
          maxPartySize: operational.unit.maxPartySize,
        });
      }

      if (!isWithinOperatingHours(input.reservationTime, hours)) {
        throw new ReservationRouteError("outside_business_hours", 400, {
          open: hours.openTime,
          close: hours.closeTime,
          label: hours.label ?? null,
          notes: hours.notes ?? null,
          reservationDate: input.reservationDate,
          houseKey: resolvedReservableHouseKey,
          roomId,
          roomLabel,
        });
      }

      const effectiveDurationMinutes = operational.unit.averageStayMinutes;
      if (!isReservationEndingWithinOperatingHours(input.reservationTime, hours, effectiveDurationMinutes)) {
        throw new ReservationRouteError("outside_business_hours", 400, {
          open: hours.openTime,
          close: hours.closeTime,
          label: hours.label ?? null,
          notes: hours.notes ?? null,
          reservationDate: input.reservationDate,
          houseKey: resolvedReservableHouseKey,
          roomId,
          roomLabel,
          effectiveDurationMinutes,
        });
      }

      const customer = await upsertReservationCustomer(input.customerName, input.customerPhone ?? null, input.notes ?? null);
      const capacitySnapshot = await getRoomCapacityAvailability(
        input.reservationDate,
        input.reservationTime,
        roomId,
        operational.unit.averageStayMinutes,
      );
      const effectiveAvailableSeats = Math.max(0, Math.floor(capacitySnapshot.availableSeats * (operational.unit.capacityCapPercent / 100)));
      const reservationLimit = resolvedHouse?.reservationLimit ?? null;
      const noCapacity = effectiveAvailableSeats <= 0;
      if (noCapacity) {
        throw new ReservationRouteError("room_capacity_insufficient", 409, {
          houseKey: operational.houseKey,
          roomId,
          roomLabel,
          requestedPartySize: input.partySize,
          availableSeats: effectiveAvailableSeats,
          availableTables: capacitySnapshot.availableTables.length,
          reservationDate: input.reservationDate,
          reservationTime: input.reservationTime.slice(0, 5),
        });
      }

      const capacityShortage = input.partySize > effectiveAvailableSeats;
      const limitExceeded = reservationLimit != null && input.partySize > reservationLimit;
      const houseName = operational.houseKey === "jundiai"
        ? "Jundiaí"
        : operational.houseKey === "scs"
          ? "São Caetano do Sul"
          : isReservableHouseKey(input.houseKey)
            ? input.houseKey === "jundiai"
              ? "Jundiaí"
              : "São Caetano do Sul"
            : null;

      const source = input.source ?? options?.sourceFallback ?? "manual";
      const reservationStatus = "pending";
      const notes = joinNotes([
        input.notes,
        input.partySize > 10 ? "Reserva grande - gerente acionado" : null,
        capacityShortage ? `Capacidade insuficiente - ${effectiveAvailableSeats} lugares livres` : null,
        limitExceeded && reservationLimit != null ? `Acima do limite da unidade (${reservationLimit} pessoas)` : null,
      ]);

      const code = `R-${nanoid(6).toUpperCase()}`;
      const [inserted] = await db
        .insert(schema.reservations)
        .values({
          code,
          customerId: customer?.id ?? null,
          customerName: input.customerName,
          customerPhone: customer?.phone ?? input.customerPhone ?? null,
          roomId,
          reservationDate: input.reservationDate,
          reservationTime: input.reservationTime.slice(0, 5),
          partySize: input.partySize,
          status: reservationStatus,
          tableId: null,
          tableAssignedAt: null,
          notes,
          source,
        })
        .$returningId();

      const reservation = await getReservationById(inserted.id);
      if (!reservation) throw new Error("insert_failed");

      if (capacityShortage) {
        await notifyReservationCreatedCapacityWarning({
          reservationId: reservation.id,
          source,
          houseKey: operational.houseKey,
          roomId,
          partySize: input.partySize,
          reservationDate: input.reservationDate,
          reservationTime: input.reservationTime.slice(0, 5),
          availableSeats: effectiveAvailableSeats,
          houseName,
        });
      }

      if (input.partySize > 10 || limitExceeded) {
        await notifyReservationCreatedLargeReservation({
          reservationId: reservation.id,
          source,
          houseKey: operational.houseKey,
          roomId,
          partySize: input.partySize,
          reservationDate: input.reservationDate,
          reservationTime: input.reservationTime.slice(0, 5),
          reservationLimit,
          houseName,
        });
      }

      await scheduleReservationRemindersForReservation(reservation);

      return {
        reservation,
        tableAssigned: null,
        status: reservationStatus,
      };
    });
  } catch (error) {
    if (error instanceof ReservationSlotBusyError) {
      throw new ReservationRouteError("reservation_slot_busy", 409);
    }
    throw error;
  }
}
