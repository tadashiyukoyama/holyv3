import { db, schema } from "../../../db";
import {
  lookupDerivedServiceCaseById,
  lookupDerivedServiceCaseByProtocol,
} from "./readModel";
import {
  listDerivedServiceCasesReadOnly,
  type ServiceCaseReadOnlyListFilters,
  type ServiceCaseReadOnlyQuerySource,
} from "./queryAdapter";
import type {
  MessagingAlertRow,
  MessagingConversationRow,
  MessagingReservationRow,
} from "./queryAdapter";
import type { DerivedServiceCaseReadModel, ServiceCasePersistenceMode } from "./types";

export const SERVICE_CASE_ENDPOINT_READ_MODEL_VERSION = "4C-1" as const;

export interface ServiceCaseEndpointMeta {
  persistence: ServiceCasePersistenceMode;
  canonical: false;
  readModelVersion: typeof SERVICE_CASE_ENDPOINT_READ_MODEL_VERSION;
}

export interface ServiceCaseEndpointPagination {
  limit: number;
  returned: number;
  sort: "updatedAt_desc";
}

export interface ServiceCaseEndpointListResponse {
  data: DerivedServiceCaseReadModel[];
  pagination: ServiceCaseEndpointPagination;
  meta: ServiceCaseEndpointMeta;
}

export interface ServiceCaseEndpointSingleResponse {
  data: DerivedServiceCaseReadModel;
  meta: ServiceCaseEndpointMeta;
}

function normalizeLimit(limit?: number | null) {
  if (typeof limit !== "number" || !Number.isFinite(limit)) return 30;
  return Math.min(100, Math.max(1, Math.trunc(limit)));
}

function buildLinkedReservationIds(
  conversations: MessagingConversationRow[] | null | undefined,
  alerts: MessagingAlertRow[] | null | undefined,
) {
  const linkedReservationIds = new Set<string>();

  for (const conversation of conversations ?? []) {
    const reservationId = `${conversation.reservationId ?? ""}`.trim();
    if (reservationId) {
      linkedReservationIds.add(reservationId);
    }
  }

  for (const alert of alerts ?? []) {
    const reservationId = `${alert.reservationId ?? ""}`.trim();
    if (reservationId) {
      linkedReservationIds.add(reservationId);
    }
  }

  return linkedReservationIds;
}

function filterLinkedReservations(
  reservations: MessagingReservationRow[] | null | undefined,
  conversations: MessagingConversationRow[] | null | undefined,
  alerts: MessagingAlertRow[] | null | undefined,
) {
  const linkedReservationIds = buildLinkedReservationIds(conversations, alerts);
  return (reservations ?? []).filter(reservation => linkedReservationIds.has(`${reservation.id ?? ""}`.trim()));
}

function buildEndpointMeta(): ServiceCaseEndpointMeta {
  return {
    persistence: "derived",
    canonical: false,
    readModelVersion: SERVICE_CASE_ENDPOINT_READ_MODEL_VERSION,
  };
}

async function loadReadOnlyQuerySource(): Promise<ServiceCaseReadOnlyQuerySource> {
  const [conversations, contacts, messages, reservations, alerts] = await Promise.all([
    db.select().from(schema.messagingConversations),
    db.select().from(schema.messagingContacts),
    db.select().from(schema.messagingMessages),
    db.select().from(schema.reservations),
    db.select().from(schema.messagingAlerts),
  ]);

  return {
    conversations,
    contacts,
    messages,
    reservations: filterLinkedReservations(reservations, conversations, alerts),
    alerts,
  };
}

function loadDerivedServiceCases(source: ServiceCaseReadOnlyQuerySource, filters?: ServiceCaseReadOnlyListFilters) {
  return listDerivedServiceCasesReadOnly(source, filters);
}

export async function listServiceCasesEndpointReadOnly(
  filters: ServiceCaseReadOnlyListFilters = {},
): Promise<ServiceCaseEndpointListResponse> {
  const source = await loadReadOnlyQuerySource();
  const data = listDerivedServiceCasesReadOnly(source, filters);
  const limit = normalizeLimit(filters.limit ?? 30);
  return {
    data,
    pagination: {
      limit,
      returned: data.length,
      sort: "updatedAt_desc",
    },
    meta: buildEndpointMeta(),
  };
}

export async function getServiceCaseByIdEndpointReadOnly(
  id: string,
  filters?: ServiceCaseReadOnlyListFilters,
): Promise<DerivedServiceCaseReadModel | null> {
  const source = await loadReadOnlyQuerySource();
  const cases = loadDerivedServiceCases(source, filters);
  return lookupDerivedServiceCaseById(cases, `${id ?? ""}`.trim()) ?? null;
}

export async function getServiceCaseByProtocolEndpointReadOnly(
  protocolCode: string,
  filters?: ServiceCaseReadOnlyListFilters,
): Promise<DerivedServiceCaseReadModel | null> {
  const source = await loadReadOnlyQuerySource();
  const cases = loadDerivedServiceCases(source, filters);
  return lookupDerivedServiceCaseByProtocol(cases, `${protocolCode ?? ""}`.trim()) ?? null;
}
