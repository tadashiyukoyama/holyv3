export type PublicIntent = "reservation" | "faq" | "event" | "location" | "hours" | "chef" | "other";

export type ChatLaunchDetail = {
  message: string;
  intent?: PublicIntent;
  autoSend?: boolean;
  open?: boolean;
  metadata?: Record<string, unknown> | null;
};

export type ReservationAttemptSummary = {
  clientName: string;
  clientPhone: string;
  clientEmail?: string | null;
  roomLabel: string;
  houseKey?: string | null;
  date: string;
  time: string;
  partySize: number;
};

export type ReservationAttemptOutcome =
  | { kind: "success"; reservationId?: string | null }
  | { kind: "error"; errorCode?: string | null; reason?: string | null };

export type ReservationBridgeContext = {
  kind: "reservation_confirmation";
  language: "pt" | "en";
  attempt: {
    clientName: string;
    clientPhone: string;
    clientEmail?: string | null;
    roomLabel: string;
    houseKey?: string | null;
    date: string;
    dateLabel: string;
    time: string;
    timeLabel: string;
    partySize: number;
  };
  outcome: ReservationAttemptOutcome;
  reservationId?: string | null;
  createdAt: string;
};

export const CHAT_LAUNCH_EVENT = "holywater:open-chat";

function formatReservationDate(date: string, language: "pt" | "en") {
  const parsed = new Date(`${date}T12:00:00-03:00`);
  if (Number.isNaN(parsed.getTime())) return date;
  return new Intl.DateTimeFormat(language === "en" ? "en-US" : "pt-BR", {
    timeZone: "America/Sao_Paulo",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(parsed);
}

function formatReservationTime(time: string, language: "pt" | "en") {
  const [hourPart, minutePart = "00"] = time.split(":");
  const hours = Number(hourPart);
  const minutes = Number(minutePart);
  if (!Number.isFinite(hours) || !Number.isFinite(minutes)) return time;

  if (language === "en") {
    const date = new Date();
    date.setHours(hours, minutes, 0, 0);
    return new Intl.DateTimeFormat("en-US", {
      hour: "numeric",
      minute: "2-digit",
    }).format(date);
  }

  return `${String(hours).padStart(2, "0")}h${String(minutes).padStart(2, "0")}`;
}

export function buildReservationChatPrompt(params: {
  language: "pt" | "en";
  attempt: ReservationAttemptSummary;
  outcome: ReservationAttemptOutcome;
}) {
  if (params.outcome.kind === "success") {
    return params.language === "en" ? "Can you confirm?" : "Pode confirmar?";
  }

  return params.language === "en" ? "Can you check?" : "Pode conferir?";
}

export function buildReservationBridgeContext(params: {
  language: "pt" | "en";
  attempt: ReservationAttemptSummary;
  outcome: ReservationAttemptOutcome;
}): ReservationBridgeContext {
  const dateLabel = formatReservationDate(params.attempt.date, params.language);
  const timeLabel = formatReservationTime(params.attempt.time, params.language);

  return {
    kind: "reservation_confirmation",
    language: params.language,
    attempt: {
      clientName: params.attempt.clientName,
      clientPhone: params.attempt.clientPhone,
      clientEmail: params.attempt.clientEmail ?? null,
      roomLabel: params.attempt.roomLabel,
      houseKey: params.attempt.houseKey ?? null,
      date: params.attempt.date,
      dateLabel,
      time: params.attempt.time,
      timeLabel,
      partySize: params.attempt.partySize,
    },
    outcome: params.outcome,
    reservationId: params.outcome.kind === "success" ? params.outcome.reservationId ?? null : null,
    createdAt: new Date().toISOString(),
  };
}

export function launchChat(detail: ChatLaunchDetail) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent<ChatLaunchDetail>(CHAT_LAUNCH_EVENT, { detail }));
}
