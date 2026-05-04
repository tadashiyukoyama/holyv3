import {
  type DerivedServiceCaseListFixture,
  type DerivedServiceCaseReadModel,
  type DerivedServiceCaseReadModelInput,
  type ServiceCaseSourceChannel,
  type ServiceCaseSourceKind,
  type ServiceCaseStatus,
  type ServiceCaseTimelineActor,
  type ServiceCaseType,
} from "./types";
import { buildDerivedProtocolCode, getDerivedProtocolHumanLabel } from "./protocolCode";
import { mapDerivedServiceCasePriority } from "./priorityMapping";
import { mapDerivedServiceCaseStatus } from "./statusMapping";
import { mapDerivedServiceCaseType } from "./typeMapping";
import { buildDerivedServiceCaseTimeline } from "./timelineMapping";

const TYPE_TITLES: Record<ServiceCaseType, string> = {
  reservation: "Reserva",
  reservation_change: "Alteracao de reserva",
  reservation_cancel: "Cancelamento de reserva",
  complaint: "Reclamacao",
  praise: "Elogio",
  general_request: "Solicitacao",
  event_quote: "Evento / orcamento",
  job_application: "Trabalhe conosco",
  technical_issue: "Problema tecnico",
  manager_request: "Falar com gerente",
};

function normalizeText(value?: string | null) {
  const text = `${value ?? ""}`.trim();
  return text || null;
}

function normalizeCoverageIds(ids?: string[] | null) {
  const seen = new Set<string>();
  const normalized: string[] = [];
  for (const id of ids ?? []) {
    const text = normalizeText(id);
    if (!text || seen.has(text)) continue;
    seen.add(text);
    normalized.push(text);
  }
  return normalized;
}

function buildDerivedServiceCaseId(sourceKind: ServiceCaseSourceKind, sourceId: string) {
  return `DCS-${sourceKind}-${sourceId}`.replace(/[^A-Za-z0-9_-]+/g, "-");
}

function resolveOwner(status: ServiceCaseStatus, type: ServiceCaseType): ServiceCaseTimelineActor {
  if (status === "waiting_manager" || type === "manager_request") return "manager";
  if (status === "waiting_human") return "human";
  if (status === "resolved" || status === "cancelled") return "system";
  return "ai";
}

function resolveTitle(type: ServiceCaseType, title?: string | null) {
  return normalizeText(title) ?? TYPE_TITLES[type];
}

function isProjectableSource(input: Pick<DerivedServiceCaseReadModelInput, "sourceKind" | "conversationId" | "reservationId" | "reservation" | "alert">) {
  if (input.sourceKind === "waitlist") return false;
  if (input.sourceKind === "alert" && !input.conversationId && !input.reservationId && !input.reservation?.id && !input.reservation?.code) return false;
  return true;
}

export function buildDerivedServiceCaseReadModel(input: DerivedServiceCaseReadModelInput): DerivedServiceCaseReadModel | null {
  if (!isProjectableSource(input)) {
    return null;
  }

  const metadataIntent = typeof input.metadata?.intent === "string" ? input.metadata.intent : null;
  const metadataPartySize = typeof input.metadata?.partySize === "number" ? input.metadata.partySize : null;
  const metadataEventDate = typeof input.metadata?.eventDate === "string" ? input.metadata.eventDate : null;

  const typeResult = mapDerivedServiceCaseType({
    sourceKind: input.sourceKind,
    reservationId: input.reservationId,
    conversationReservationId: input.sourceKind === "conversation" ? input.reservationId : null,
    intent: input.intent ?? metadataIntent,
    alertReservationId: input.sourceKind === "alert" ? input.reservationId : null,
    alertConversationId: input.sourceKind === "alert" ? input.conversationId : null,
  });

  const statusResult = mapDerivedServiceCaseStatus({
    sourceKind: input.sourceKind,
    conversationStatus: input.sourceKind === "conversation" ? input.status : null,
    reservationStatus: input.sourceKind === "reservation" ? input.status : input.reservation?.status ?? null,
    reservationLinked: Boolean(input.reservationId || input.reservation?.id || input.reservation?.code),
    alertStatus: input.sourceKind === "alert" ? input.status : input.alert?.status ?? null,
  });

  const priorityResult = mapDerivedServiceCasePriority({
    type: typeResult.type,
    metadata: input.metadata ?? null,
    partySize: metadataPartySize,
    eventDate: metadataEventDate,
    referenceAt: input.createdAt,
  });

  const protocolResult = buildDerivedProtocolCode({
    sourceKind: input.sourceKind,
    sourceId: input.sourceId,
    type: typeResult.type,
    createdAt: input.createdAt,
    reservationCode: input.reservation?.code ?? null,
    conversationId: input.conversationId ?? null,
    shortConversationId: input.shortConversationId ?? null,
    metadata: input.metadata ?? null,
  });

  if (!protocolResult.code || !protocolResult.prefix) {
    return null;
  }

  const timeline = buildDerivedServiceCaseTimeline({
    sourceKind: input.sourceKind,
    sourceId: input.sourceId,
    sourceChannel: input.sourceChannel,
    createdAt: input.createdAt,
    updatedAt: input.updatedAt ?? null,
    status: input.status ?? null,
    messages: input.messages ?? null,
    reservation: input.reservation ?? null,
    alert: input.alert ?? null,
    reservationId: input.reservationId ?? null,
    conversationId: input.conversationId ?? null,
  });

  const updatedAt = normalizeText(input.updatedAt) ?? input.createdAt;

  return {
    id: buildDerivedServiceCaseId(input.sourceKind, input.sourceId),
    canonical: false,
    persistence: "derived",
    sourceKind: input.sourceKind,
    sourceId: input.sourceId,
    protocol: {
      code: protocolResult.code,
      prefix: protocolResult.prefix,
      humanLabel: getDerivedProtocolHumanLabel(protocolResult.prefix),
    },
    type: typeResult.type,
    status: statusResult.status,
    priority: priorityResult.priority,
    owner: resolveOwner(statusResult.status, typeResult.type),
    sourceChannel: input.sourceChannel,
    channelInstanceKey: normalizeText(input.channelInstanceKey),
    houseKey: input.houseKey ?? null,
    customerId: normalizeText(input.customerId),
    contactId: normalizeText(input.contactId),
    conversationId: normalizeText(input.conversationId),
    reservationId: normalizeText(input.reservationId),
    waitlistEntryId: normalizeText(input.waitlistEntryId),
    title: resolveTitle(typeResult.type, input.title),
    summary: normalizeText(input.summary),
    coverageIds: normalizeCoverageIds(input.coverageIds),
    timeline,
    createdAt: input.createdAt,
    updatedAt,
    metadata: {
      derivedFrom: input.sourceKind,
      sourceId: input.sourceId,
      readModelVersion: "4C-1",
    },
  };
}

export function buildDerivedServiceCaseList(fixtures: DerivedServiceCaseListFixture[]) {
  const cases = fixtures
    .map(fixture => buildDerivedServiceCaseReadModel(fixture))
    .filter((item): item is DerivedServiceCaseReadModel => Boolean(item));

  return cases.sort((left, right) => {
    if (left.updatedAt === right.updatedAt) {
      if (left.createdAt === right.createdAt) {
        return left.id.localeCompare(right.id);
      }
      return right.createdAt.localeCompare(left.createdAt);
    }

    return right.updatedAt.localeCompare(left.updatedAt);
  });
}

export function lookupDerivedServiceCaseById(cases: DerivedServiceCaseReadModel[], id: string) {
  return cases.find(serviceCase => serviceCase.id === id);
}

export function lookupDerivedServiceCaseByProtocol(cases: DerivedServiceCaseReadModel[], protocolCode: string) {
  const normalized = `${protocolCode ?? ""}`.trim();
  if (!normalized) return undefined;
  return cases.find(serviceCase => serviceCase.protocol.code === normalized);
}
