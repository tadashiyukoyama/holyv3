import {
  type DerivedServiceCaseAlertFixture,
  type DerivedServiceCaseMessageFixture,
  type DerivedServiceCaseReservationFixture,
  type ServiceCaseSourceChannel,
  type ServiceCaseSourceKind,
  type ServiceCaseTimelineActor,
  type ServiceCaseTimelineEvent,
} from "./types";

export interface BuildDerivedServiceCaseTimelineInput {
  sourceKind: ServiceCaseSourceKind;
  sourceId: string;
  sourceChannel: ServiceCaseSourceChannel;
  createdAt: string;
  updatedAt?: string | null;
  status?: string | null;
  messages?: DerivedServiceCaseMessageFixture[] | null;
  reservation?: DerivedServiceCaseReservationFixture | null;
  alert?: DerivedServiceCaseAlertFixture | null;
  reservationId?: string | null;
  conversationId?: string | null;
}

function normalizeText(value?: string | null, maxLength = 120) {
  const text = `${value ?? ""}`.trim();
  if (!text) return null;
  const redacted = text
    .replace(/\b\d{8,}\b/g, "[redacted]")
    .replace(/\btoken=([^\s]+)/gi, "token=[redacted]")
    .replace(/\bsecret=([^\s]+)/gi, "secret=[redacted]");
  return redacted.slice(0, maxLength);
}

function normalizeStatus(value?: string | null) {
  return `${value ?? ""}`.trim().toLowerCase() || null;
}

function buildEventId(sourceKind: ServiceCaseSourceKind, sourceId: string, type: string, index: number) {
  return `DCS-${sourceKind}-${sourceId}-${type}-${index}`.replace(/[^A-Za-z0-9_-]+/g, "-");
}

function buildEventSummary(type: ServiceCaseTimelineEvent["type"], detail?: string | null) {
  switch (type) {
    case "case_created":
      return "Protocolo derivado criado";
    case "customer_message_received":
      return detail ? `Mensagem do cliente: ${detail}` : "Mensagem do cliente recebida";
    case "reservation_linked":
      return "Reserva vinculada";
    case "human_handoff_requested":
      return "Atendimento humano solicitado";
    case "manager_alerted":
      return "Gerente notificado";
    case "case_resolved":
      return "Protocolo resolvido";
    default:
      return "Evento de protocolo";
  }
}

function createTimelineEvent(
  sourceKind: ServiceCaseSourceKind,
  sourceId: string,
  index: number,
  type: ServiceCaseTimelineEvent["type"],
  at: string,
  actor: ServiceCaseTimelineActor,
  details?: string | null,
): ServiceCaseTimelineEvent {
  const summary = buildEventSummary(type, details);
  return {
    id: buildEventId(sourceKind, sourceId, type, index),
    type,
    at,
    actor,
    summary,
    details: details ?? null,
  };
}

function resolveMessageActor(message: DerivedServiceCaseMessageFixture): ServiceCaseTimelineActor {
  if (message.role && ["ai", "human", "manager", "system", "customer"].includes(message.role)) {
    return message.role;
  }

  if (message.direction === "outbound") return "human";
  if (message.direction === "internal") return "system";
  return "customer";
}

export function buildDerivedServiceCaseTimeline(input: BuildDerivedServiceCaseTimelineInput) {
  const status = normalizeStatus(input.status);
  const timeline: ServiceCaseTimelineEvent[] = [
    createTimelineEvent(input.sourceKind, input.sourceId, 0, "case_created", input.createdAt, "system"),
  ];

  const messages = Array.isArray(input.messages) ? input.messages : [];
  let messageIndex = 0;
  for (const message of messages) {
    if (message.direction !== "inbound" && message.role !== "customer" && (message.direction || message.role)) {
      continue;
    }

    const detail = normalizeText(message.content, 120);
    timeline.push(
      createTimelineEvent(
        input.sourceKind,
        input.sourceId,
        ++messageIndex,
        "customer_message_received",
        message.at,
        resolveMessageActor(message),
        detail,
      ),
    );
  }

  const reservation = input.reservation;
  if (input.sourceKind === "reservation" || input.reservationId || reservation?.id || reservation?.code) {
    timeline.push(
      createTimelineEvent(
        input.sourceKind,
        input.sourceId,
        timeline.length,
        "reservation_linked",
        reservation?.updatedAt ?? reservation?.createdAt ?? input.updatedAt ?? input.createdAt,
        "system",
        reservation?.code ? `Reserva ${reservation.code} vinculada` : "Reserva vinculada",
      ),
    );
  }

  if (status === "needs_human") {
    timeline.push(
      createTimelineEvent(
        input.sourceKind,
        input.sourceId,
        timeline.length,
        "human_handoff_requested",
        input.updatedAt ?? input.createdAt,
        "system",
        "Solicitacao humana ativa",
      ),
    );
  }

  if (input.sourceKind === "alert" || input.alert?.id || input.alert?.status === "open" || status === "waiting_manager") {
    timeline.push(
      createTimelineEvent(
        input.sourceKind,
        input.sourceId,
        timeline.length,
        "manager_alerted",
        input.alert?.updatedAt ?? input.alert?.createdAt ?? input.updatedAt ?? input.createdAt,
        "system",
        "Gerente notificado",
      ),
    );
  }

  if (status === "resolved" || reservation?.status === "confirmed" || reservation?.status === "resolved" || input.alert?.status === "resolved") {
    timeline.push(
      createTimelineEvent(
        input.sourceKind,
        input.sourceId,
        timeline.length,
        "case_resolved",
        input.updatedAt ?? reservation?.updatedAt ?? input.createdAt,
        "system",
        "Protocolo resolvido",
      ),
    );
  }

  return timeline;
}
