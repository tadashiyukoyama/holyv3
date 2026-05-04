import {
  type ServiceCaseSourceKind,
  type ServiceCaseStatus,
} from "./types";

export interface MapDerivedServiceCaseStatusInput {
  sourceKind: ServiceCaseSourceKind;
  conversationStatus?: string | null;
  reservationStatus?: string | null;
  reservationLinked?: boolean;
  alertStatus?: string | null;
}

export interface MapDerivedServiceCaseStatusResult {
  status: ServiceCaseStatus;
  warning?: string | null;
}

function normalizeStatus(value?: string | null) {
  return `${value ?? ""}`.trim().toLowerCase() || null;
}

export function mapDerivedServiceCaseStatus(input: MapDerivedServiceCaseStatusInput): MapDerivedServiceCaseStatusResult {
  const conversationStatus = normalizeStatus(input.conversationStatus);
  const reservationStatus = normalizeStatus(input.reservationStatus);
  const alertStatus = normalizeStatus(input.alertStatus);
  const reservationLinked = Boolean(input.reservationLinked || input.sourceKind === "reservation");

  if (reservationLinked && reservationStatus) {
    if (reservationStatus === "pending") return { status: "waiting_customer" };
    if (reservationStatus === "confirmed") return { status: "resolved" };
    if (reservationStatus === "cancelled") return { status: "cancelled" };
  }

  if (input.sourceKind === "alert" && alertStatus) {
    if (alertStatus === "open") return { status: "waiting_manager" };
    if (alertStatus === "resolved") return { status: "resolved" };
  }

  if (conversationStatus === "open") return { status: "in_progress" };
  if (conversationStatus === "needs_human") return { status: "waiting_human" };
  if (conversationStatus === "resolved") return { status: "resolved" };

  return {
    status: "in_progress",
    warning: "status_unknown",
  };
}
