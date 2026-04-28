import { getHouseByKey, type HouseKey } from "./houseDirectory";

export type ParsedReservationBridgeContext = {
  kind: string | null;
  language: "pt" | "en" | null;
  reservationId: string | null;
  attempt: {
    clientName: string | null;
    clientPhone: string | null;
    clientEmail: string | null;
    roomLabel: string | null;
    houseKey: HouseKey | null;
    date: string | null;
    dateLabel: string | null;
    time: string | null;
    timeLabel: string | null;
    partySize: number | null;
  } | null;
  outcome: {
    kind: string | null;
    errorCode: string | null;
    reason: string | null;
  } | null;
};

function normalizeHouseKeyFromMetadata(metadata?: Record<string, unknown> | null) {
  const candidates = [metadata?.selectedHouseKey, metadata?.houseKey, metadata?.publicHouseKey, metadata?.house, metadata?.unit];
  for (const candidate of candidates) {
    if (typeof candidate !== "string") continue;
    const house = getHouseByKey(candidate);
    if (house) return house.key;
  }
  return null;
}

export function parseReservationBridgeContext(metadata?: Record<string, unknown> | null): ParsedReservationBridgeContext | null {
  if (!metadata) return null;
  const rawContext = metadata.reservationBridgeContext;
  if (!rawContext || typeof rawContext !== "object" || Array.isArray(rawContext)) return null;

  const context = rawContext as Record<string, unknown>;
  const attemptRaw = context.attempt && typeof context.attempt === "object" && !Array.isArray(context.attempt)
    ? context.attempt as Record<string, unknown>
    : null;
  const outcomeRaw = context.outcome && typeof context.outcome === "object" && !Array.isArray(context.outcome)
    ? context.outcome as Record<string, unknown>
    : null;

  const kind = typeof context.kind === "string" && context.kind.trim() ? context.kind.trim() : null;
  const language = context.language === "pt" || context.language === "en" ? context.language : null;
  const reservationIdCandidates = [context.reservationId, outcomeRaw?.reservationId, attemptRaw?.reservationId];
  let reservationId: string | null = null;
  for (const candidate of reservationIdCandidates) {
    if (typeof candidate === "string" && candidate.trim()) {
      reservationId = candidate.trim();
      break;
    }
  }

  const attempt = attemptRaw
    ? {
        clientName: typeof attemptRaw.clientName === "string" && attemptRaw.clientName.trim() ? attemptRaw.clientName.trim() : null,
        clientPhone: typeof attemptRaw.clientPhone === "string" && attemptRaw.clientPhone.trim() ? attemptRaw.clientPhone.trim() : null,
        clientEmail: typeof attemptRaw.clientEmail === "string" && attemptRaw.clientEmail.trim() ? attemptRaw.clientEmail.trim() : null,
        roomLabel: typeof attemptRaw.roomLabel === "string" && attemptRaw.roomLabel.trim() ? attemptRaw.roomLabel.trim() : null,
        houseKey: normalizeHouseKeyFromMetadata({
          selectedHouseKey: attemptRaw.houseKey,
          houseKey: attemptRaw.houseKey,
          publicHouseKey: attemptRaw.houseKey,
          house: attemptRaw.houseKey,
          unit: attemptRaw.houseKey,
        }),
        date: typeof attemptRaw.date === "string" && attemptRaw.date.trim() ? attemptRaw.date.trim() : null,
        dateLabel: typeof attemptRaw.dateLabel === "string" && attemptRaw.dateLabel.trim() ? attemptRaw.dateLabel.trim() : null,
        time: typeof attemptRaw.time === "string" && attemptRaw.time.trim() ? attemptRaw.time.trim() : null,
        timeLabel: typeof attemptRaw.timeLabel === "string" && attemptRaw.timeLabel.trim() ? attemptRaw.timeLabel.trim() : null,
        partySize: typeof attemptRaw.partySize === "number" && Number.isFinite(attemptRaw.partySize) ? attemptRaw.partySize : null,
      }
    : null;

  const outcome = outcomeRaw
    ? {
        kind: typeof outcomeRaw.kind === "string" && outcomeRaw.kind.trim() ? outcomeRaw.kind.trim() : null,
        errorCode: typeof outcomeRaw.errorCode === "string" && outcomeRaw.errorCode.trim() ? outcomeRaw.errorCode.trim() : null,
        reason: typeof outcomeRaw.reason === "string" && outcomeRaw.reason.trim() ? outcomeRaw.reason.trim() : null,
      }
    : null;

  return { kind, language, reservationId, attempt, outcome };
}

export function extractReservationBridgeContext(metadata?: Record<string, unknown> | null) {
  const parsed = parseReservationBridgeContext(metadata);
  if (!parsed) return null;
  const parts: string[] = [];

  if (parsed.kind) parts.push(`contexto: ${parsed.kind}`);
  if (parsed.language) parts.push(`idioma: ${parsed.language}`);
  if (parsed.reservationId) parts.push(`reserva: ${parsed.reservationId}`);

  if (parsed.attempt) {
    const attemptParts: string[] = [];
    if (parsed.attempt.roomLabel) attemptParts.push(`unidade: ${parsed.attempt.roomLabel}`);
    if (parsed.attempt.dateLabel) attemptParts.push(`data: ${parsed.attempt.dateLabel}`);
    if (parsed.attempt.timeLabel) attemptParts.push(`horario: ${parsed.attempt.timeLabel}`);
    if (parsed.attempt.partySize !== null) attemptParts.push(`pessoas: ${parsed.attempt.partySize}`);
    if (parsed.attempt.clientName) attemptParts.push(`nome: ${parsed.attempt.clientName}`);
    if (parsed.attempt.clientPhone) attemptParts.push(`telefone: ${parsed.attempt.clientPhone}`);
    if (parsed.attempt.clientEmail) attemptParts.push(`email: ${parsed.attempt.clientEmail}`);

    if (attemptParts.length) parts.push(`reserva: ${attemptParts.join(" | ")}`);
  }

  if (parsed.outcome) {
    const outcomeParts: string[] = [];
    if (parsed.outcome.kind) outcomeParts.push(`tipo: ${parsed.outcome.kind}`);
    if (parsed.outcome.errorCode) outcomeParts.push(`erro: ${parsed.outcome.errorCode}`);
    if (parsed.outcome.reason) outcomeParts.push(`motivo: ${parsed.outcome.reason}`);

    if (outcomeParts.length) parts.push(`resultado: ${outcomeParts.join(" | ")}`);
  }

  return parts.length ? parts.join(" || ") : null;
}
