import {
  type ServiceCasePriority,
  type ServiceCaseType,
} from "./types";

export interface MapDerivedServiceCasePriorityInput {
  type: ServiceCaseType;
  metadata?: Record<string, unknown> | null;
  partySize?: number | null;
  eventDate?: string | null;
  referenceAt?: string | null;
}

export interface MapDerivedServiceCasePriorityResult {
  priority: ServiceCasePriority;
}

function toLowerText(value: unknown) {
  return typeof value === "string" ? value.trim().toLowerCase() : null;
}

function parseIsoDate(value?: string | null) {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function daysBetween(from: Date, to: Date) {
  const diff = to.getTime() - from.getTime();
  return Math.floor(diff / 86400000);
}

export function mapDerivedServiceCasePriority(input: MapDerivedServiceCasePriorityInput): MapDerivedServiceCasePriorityResult {
  const risk = toLowerText(input.metadata?.risk);
  const partySize = typeof input.partySize === "number" ? input.partySize : typeof input.metadata?.partySize === "number" ? input.metadata.partySize : null;
  const eventDate = toLowerText(input.metadata?.eventDate) || input.eventDate;

  switch (input.type) {
    case "complaint":
      if (risk === "reputational" || risk === "aggressive") {
        return { priority: "urgent" };
      }
      return { priority: "high" };
    case "manager_request":
    case "technical_issue":
      return { priority: "high" };
    case "praise":
      return { priority: "low" };
    case "event_quote": {
      const referenceAt = parseIsoDate(input.referenceAt);
      const parsedEventDate = parseIsoDate(eventDate);
      const eventIsSoon = Boolean(referenceAt && parsedEventDate && daysBetween(referenceAt, parsedEventDate) <= 7);
      const largeParty = typeof partySize === "number" && partySize >= 10;

      return {
        priority: largeParty || eventIsSoon ? "high" : "normal",
      };
    }
    case "reservation":
    case "reservation_change":
    case "reservation_cancel":
    case "general_request":
    case "job_application":
    default:
      return { priority: "normal" };
  }
}
