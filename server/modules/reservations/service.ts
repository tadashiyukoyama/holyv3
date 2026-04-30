import { eq } from "drizzle-orm";
import { nanoid } from "nanoid";
import { z } from "zod";
import { db, schema } from "../../db";
import { createTelegramAlertSafe } from "../../messaging/service";
import { getHouseByKey } from "../../messaging/houseDirectory";
import { enqueueReservationRemindersForReservation } from "../../messaging/reservationReminders";
import { getRoomCapacityAvailability } from "./capacity";
import {
  isReservationEndingWithinOperatingHours,
  isSCSReservationDateAllowed,
  isWithinOperatingHours,
  loadReservationEffectiveMinutes,
  loadReservationOperatingHours,
  ReservationSlotBusyError,
  upsertReservationCustomer,
  withReservationDayLock,
} from "./rules";
import { isReservableHouseKey, resolveReservationRoomId } from "../../reservations/rooms";
import { ReservationSource, type ReservationCreateInput } from "./schemas";
import { getDiningRoomById, getReservationById, joinNotes, loadBooleanSetting } from "./repository";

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

function getHouseReservationBlockSettingKey(houseKey: "jundiai" | "scs" | null) {
  if (houseKey === "jundiai") return "jundiai_reservations_blocked";
  if (houseKey === "scs") return "scs_reservations_blocked";
  return null;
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
      const blockSettingKey = getHouseReservationBlockSettingKey(resolvedReservableHouseKey);
      const houseReservationsBlocked = blockSettingKey ? await loadBooleanSetting(blockSettingKey) : false;
      if (houseReservationsBlocked) {
        throw new ReservationRouteError("house_reservations_blocked", 409, {
          houseKey: resolvedReservableHouseKey,
          roomId,
          roomLabel,
        });
      }

      if (resolvedHouse?.key === "scs" && !isSCSReservationDateAllowed(input.reservationDate)) {
        throw new ReservationRouteError("house_closed_day", 400, {
          houseKey: resolvedHouse.key,
          roomId,
          roomLabel,
          reservationDate: input.reservationDate,
          allowedDays: ["thursday", "friday", "saturday", "sunday"],
          allowedDaysLabel: "quinta a domingo",
          sundayOpen: "12:00",
          sundayClose: "17:00",
        });
      }

      const hours = await loadReservationOperatingHours(input.reservationDate, resolvedReservableHouseKey);
      if (!hours) throw new ReservationRouteError("hours_not_configured", 409);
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

      const effectiveDurationMinutes = await loadReservationEffectiveMinutes();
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
      const capacitySnapshot = await getRoomCapacityAvailability(input.reservationDate, input.reservationTime, roomId);
      const reservationLimit = resolvedHouse?.reservationLimit ?? null;
      const noCapacity = capacitySnapshot.availableSeats <= 0;
      if (noCapacity) {
        throw new ReservationRouteError("room_capacity_insufficient", 409, {
          houseKey: resolvedHouse?.key ?? resolvedRoom?.houseKey ?? null,
          roomId,
          roomLabel,
          requestedPartySize: input.partySize,
          availableSeats: capacitySnapshot.availableSeats,
          availableTables: capacitySnapshot.availableTables.length,
          reservationDate: input.reservationDate,
          reservationTime: input.reservationTime.slice(0, 5),
        });
      }

      const capacityShortage = input.partySize > capacitySnapshot.availableSeats;
      const limitExceeded = reservationLimit != null && input.partySize > reservationLimit;
      const houseName = resolvedRoom?.houseKey === "jundiai"
        ? "Jundiaí"
        : resolvedRoom?.houseKey === "scs"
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
        capacityShortage ? `Capacidade insuficiente - ${capacitySnapshot.availableSeats} lugares livres` : null,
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
        await createTelegramAlertSafe({
          alertType: "capacity_warning",
          severity: "warn",
          title: source === "web"
            ? `Reserva com capacidade apertada no site${houseName ? ` - ${houseName}` : ""}`
            : `Reserva com capacidade apertada${houseName ? ` - ${houseName}` : ""}`,
          message: `Reserva de ${input.partySize} pessoas para ${input.reservationDate} ${input.reservationTime} via ${source} excede a capacidade atual de ${capacitySnapshot.availableSeats} lugares livres.`,
          deliveryChannel: "telegram",
          reservationId: reservation.id,
          contactId: null,
          payload: {
            source,
            houseKey: input.houseKey ?? null,
            roomId,
            partySize: input.partySize,
            reservationDate: input.reservationDate,
            reservationTime: input.reservationTime.slice(0, 5),
            availableSeats: capacitySnapshot.availableSeats,
          },
        });
      }

      if (input.partySize > 10 || limitExceeded) {
        await createTelegramAlertSafe({
          alertType: "large_reservation",
          severity: "warn",
          title: source === "web"
            ? `Reserva grande recebida no site${houseName ? ` - ${houseName}` : ""}`
            : `Reserva grande recebida${houseName ? ` - ${houseName}` : ""}`,
          message: `Reserva de ${input.partySize} pessoas para ${input.reservationDate} ${input.reservationTime} via ${source}${limitExceeded && reservationLimit != null ? ` acima do limite da unidade (${reservationLimit})` : ""}.`,
          deliveryChannel: "telegram",
          reservationId: reservation.id,
          contactId: null,
          payload: {
            source,
            houseKey: input.houseKey ?? null,
            roomId,
            partySize: input.partySize,
            reservationDate: input.reservationDate,
            reservationTime: input.reservationTime.slice(0, 5),
            reservationLimit,
          },
        });
      }

      await enqueueReservationRemindersForReservation(reservation);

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
