import { createTelegramAlertSafe } from "../../messaging/service";

interface ReservationAlertBase {
  reservationId: string;
  source: string;
  houseKey: string | null;
  roomId: string | null;
  partySize: number;
  reservationDate: string;
  reservationTime: string;
}

interface ReservationCreatedAlertBase extends ReservationAlertBase {
  houseName?: string | null;
}

interface ReservationCreatedCapacityWarningInput extends ReservationCreatedAlertBase {
  availableSeats: number;
}

interface ReservationCreatedLargeReservationInput extends ReservationCreatedAlertBase {
  reservationLimit: number | null;
}

interface ReservationUpdatedAlertBase extends ReservationAlertBase {
}

interface ReservationUpdatedCapacityWarningInput extends ReservationUpdatedAlertBase {
}

interface ReservationUpdatedLargeReservationInput extends ReservationUpdatedAlertBase {
}

function buildHouseSuffix(houseName?: string | null) {
  return houseName?.trim() ? ` - ${houseName.trim()}` : "";
}

async function emitReservationAlert(payload: Parameters<typeof createTelegramAlertSafe>[0]) {
  return createTelegramAlertSafe(payload);
}

export async function notifyReservationCreatedCapacityWarning(input: ReservationCreatedCapacityWarningInput) {
  const houseSuffix = buildHouseSuffix(input.houseName);
  await emitReservationAlert({
    alertType: "capacity_warning",
    severity: "warn",
    title: input.source === "web"
      ? `Reserva com capacidade apertada no site${houseSuffix}`
      : `Reserva com capacidade apertada${houseSuffix}`,
    message: `Reserva de ${input.partySize} pessoas para ${input.reservationDate} ${input.reservationTime} via ${input.source} excede a capacidade atual de ${input.availableSeats} lugares livres.`,
    deliveryChannel: "telegram",
    reservationId: input.reservationId,
    contactId: null,
    payload: {
      source: input.source,
      houseKey: input.houseKey,
      roomId: input.roomId,
      partySize: input.partySize,
      reservationDate: input.reservationDate,
      reservationTime: input.reservationTime,
      availableSeats: input.availableSeats,
    },
  });
}

export async function notifyReservationCreatedLargeReservation(input: ReservationCreatedLargeReservationInput) {
  const houseSuffix = buildHouseSuffix(input.houseName);
  await emitReservationAlert({
    alertType: "large_reservation",
    severity: "warn",
    title: input.source === "web"
      ? `Reserva grande recebida no site${houseSuffix}`
      : `Reserva grande recebida${houseSuffix}`,
    message: `Reserva de ${input.partySize} pessoas para ${input.reservationDate} ${input.reservationTime} via ${input.source}${input.reservationLimit != null ? ` acima do limite da unidade (${input.reservationLimit})` : ""}.`,
    deliveryChannel: "telegram",
    reservationId: input.reservationId,
    contactId: null,
    payload: {
      source: input.source,
      houseKey: input.houseKey,
      roomId: input.roomId,
      partySize: input.partySize,
      reservationDate: input.reservationDate,
      reservationTime: input.reservationTime,
      reservationLimit: input.reservationLimit,
    },
  });
}

export async function notifyReservationUpdatedCapacityWarning(input: ReservationUpdatedCapacityWarningInput) {
  await emitReservationAlert({
    alertType: "capacity_warning",
    severity: "warn",
    title: "Reserva sem mesa definida",
    message: `Nao havia mesa disponivel para ${input.reservationDate} ${input.reservationTime} na atualizacao da reserva.`,
    deliveryChannel: "telegram",
    reservationId: input.reservationId,
    contactId: null,
    payload: {
      source: input.source,
      houseKey: input.houseKey,
      roomId: input.roomId,
      partySize: input.partySize,
      reservationDate: input.reservationDate,
      reservationTime: input.reservationTime,
    },
  });
}

export async function notifyReservationUpdatedLargeReservation(input: ReservationUpdatedLargeReservationInput) {
  await emitReservationAlert({
    alertType: "large_reservation",
    severity: "warn",
    title: "Reserva grande atualizada",
    message: `Reserva de ${input.partySize} pessoas para ${input.reservationDate} ${input.reservationTime} continua precisando de atencao do gerente.`,
    deliveryChannel: "telegram",
    reservationId: input.reservationId,
    contactId: null,
    payload: {
      source: input.source,
      houseKey: input.houseKey,
      roomId: input.roomId,
      partySize: input.partySize,
      reservationDate: input.reservationDate,
      reservationTime: input.reservationTime,
    },
  });
}
