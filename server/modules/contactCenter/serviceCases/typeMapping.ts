import {
  type ServiceCaseSourceKind,
  type ServiceCaseType,
} from "./types";

export interface MapDerivedServiceCaseTypeInput {
  sourceKind: ServiceCaseSourceKind;
  reservationId?: string | null;
  conversationReservationId?: string | null;
  intent?: string | null;
  alertReservationId?: string | null;
  alertConversationId?: string | null;
}

export interface MapDerivedServiceCaseTypeResult {
  type: ServiceCaseType;
  warning?: string | null;
}

function normalizeIntent(value?: string | null) {
  return `${value ?? ""}`.trim().toLowerCase() || null;
}

export function mapDerivedServiceCaseType(input: MapDerivedServiceCaseTypeInput): MapDerivedServiceCaseTypeResult {
  if (input.sourceKind === "reservation" || input.reservationId || input.conversationReservationId || input.alertReservationId) {
    return { type: "reservation" };
  }

  const intent = normalizeIntent(input.intent);

  switch (intent) {
    case "reservation":
      return { type: "reservation" };
    case "reservation_change":
      return { type: "reservation_change" };
    case "reservation_cancel":
      return { type: "reservation_cancel" };
    case "complaint":
      return { type: "complaint" };
    case "praise":
      return { type: "praise" };
    case "event_quote":
      return { type: "event_quote" };
    case "job_application":
      return { type: "job_application" };
    case "technical_issue":
      return { type: "technical_issue" };
    case "manager_request":
      return { type: "manager_request" };
    default:
      return {
        type: "general_request",
        warning: "intent_unknown",
      };
  }
}
