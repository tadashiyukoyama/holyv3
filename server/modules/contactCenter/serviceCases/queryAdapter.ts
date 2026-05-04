import {
  buildDerivedServiceCaseList,
  lookupDerivedServiceCaseById,
  lookupDerivedServiceCaseByProtocol,
} from "./readModel";
import type {
  DerivedServiceCaseAlertFixture,
  DerivedServiceCaseListFixture,
  DerivedServiceCaseMessageFixture,
  DerivedServiceCaseReadModel,
  DerivedServiceCaseReadModelInput,
  DerivedServiceCaseReservationFixture,
  ServiceCaseSourceChannel,
  ServiceCaseSourceKind,
  ServiceCaseStatus,
} from "./types";

export interface MessagingContactRow {
  id: string;
  customerId?: string | null;
  contactType?: string | null;
  displayName?: string | null;
  phone?: string | null;
  email?: string | null;
  notes?: string | null;
  profile?: Record<string, unknown> | null;
  lastSeenAt?: string | Date | null;
  sourceChannel?: string | null;
  createdAt: string | Date;
  updatedAt: string | Date;
}

export interface MessagingConversationRow {
  id: string;
  contactId: string;
  channelCode: string;
  status: string | null;
  serviceSector?: string | null;
  priority?: string | null;
  summary?: string | null;
  assignedUserId?: string | null;
  reservationId?: string | null;
  lastMessageAt?: string | Date | null;
  lastIncomingAt?: string | Date | null;
  lastOutgoingAt?: string | Date | null;
  metadata?: Record<string, unknown> | null;
  createdAt: string | Date;
  updatedAt: string | Date;
}

export interface MessagingMessageRow {
  id: string;
  conversationId: string;
  direction: "inbound" | "outbound" | "internal" | string;
  role: string;
  externalMessageId?: string | null;
  content: string;
  payload?: Record<string, unknown> | null;
  status?: string | null;
  createdAt: string | Date;
}

export interface MessagingReservationRow {
  id: string;
  code: string | null;
  customerId?: string | null;
  customerName?: string | null;
  customerPhone?: string | null;
  roomId?: string | null;
  reservationDate?: string | null;
  reservationTime?: string | null;
  partySize?: number | null;
  status: string | null;
  tableId?: string | null;
  tableAssignedAt?: string | Date | null;
  notes?: string | null;
  source?: string | null;
  sourceChannel?: string | null;
  houseKey?: "jundiai" | "scs" | null;
  metadata?: Record<string, unknown> | null;
  createdAt: string | Date;
  updatedAt: string | Date;
}

export interface MessagingAlertRow {
  id: string;
  alertType: string;
  severity?: string | null;
  title?: string | null;
  message: string;
  deliveryChannel?: string | null;
  contactId?: string | null;
  conversationId?: string | null;
  reservationId?: string | null;
  status: string | null;
  payload?: Record<string, unknown> | null;
  sourceChannel?: string | null;
  houseKey?: "jundiai" | "scs" | null;
  acknowledgedAt?: string | Date | null;
  resolvedAt?: string | Date | null;
  createdAt: string | Date;
  updatedAt: string | Date;
}

export interface ServiceCaseReadOnlyQuerySource {
  conversations?: MessagingConversationRow[] | null;
  contacts?: MessagingContactRow[] | null;
  messages?: MessagingMessageRow[] | null;
  reservations?: MessagingReservationRow[] | null;
  alerts?: MessagingAlertRow[] | null;
}

export interface ServiceCaseReadOnlyListFilters {
  limit?: number | null;
  status?: ServiceCaseStatus | ServiceCaseStatus[] | null;
  sourceChannel?: ServiceCaseSourceChannel | ServiceCaseSourceChannel[] | null;
  houseKey?: "jundiai" | "scs" | null;
  sourceKind?: ServiceCaseSourceKind | ServiceCaseSourceKind[] | null;
}

export interface BuildServiceCaseReadModelInputFromConversationRowOptions {
  contact?: MessagingContactRow | null;
  reservation?: MessagingReservationRow | null;
  messages?: MessagingMessageRow[] | null;
  alerts?: MessagingAlertRow[] | null;
}

export interface BuildServiceCaseReadModelInputFromReservationRowOptions {
  contact?: MessagingContactRow | null;
  conversation?: MessagingConversationRow | null;
  alerts?: MessagingAlertRow[] | null;
  sourceChannel?: ServiceCaseSourceChannel | string | null;
}

export interface BuildServiceCaseReadModelInputFromAlertRowOptions {
  contact?: MessagingContactRow | null;
  conversation?: MessagingConversationRow | null;
  reservation?: MessagingReservationRow | null;
  sourceChannel?: ServiceCaseSourceChannel | string | null;
}

function normalizeText(value: unknown) {
  const text = `${value ?? ""}`.trim();
  return text || null;
}

function toIsoString(value: string | Date | null | undefined) {
  if (value == null) return null;
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value.toISOString();
  }

  const text = normalizeText(value);
  if (!text) return null;
  const parsed = new Date(text);
  return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString();
}

function normalizeShortConversationId(value: unknown) {
  const text = normalizeText(value);
  if (!text) return null;

  const segments = text.split(/[_/-]+/).filter(Boolean);
  const raw = segments.length > 1 ? segments[segments.length - 1] : text;
  const normalized = raw.replace(/[^a-z0-9]+/gi, "").toLowerCase();
  if (!normalized) return null;
  return normalized.slice(0, 12);
}

function normalizeSourceChannel(value: unknown): ServiceCaseSourceChannel | null {
  const channel = normalizeText(value)?.toLowerCase();
  if (channel === "whatsapp" || channel === "instagram" || channel === "site_chat") {
    return channel;
  }

  return null;
}

function normalizeHouseKey(value: unknown): "jundiai" | "scs" | null {
  const houseKey = normalizeText(value)?.toLowerCase();
  if (houseKey === "jundiai" || houseKey === "scs") {
    return houseKey;
  }

  return null;
}

function extractString(record: Record<string, unknown> | null | undefined, key: string) {
  if (!record) return null;
  return normalizeText(record[key]);
}

function extractStringArray(record: Record<string, unknown> | null | undefined, key: string) {
  if (!record) return null;
  const value = record[key];
  if (!Array.isArray(value)) return null;

  const normalized = value
    .map(item => normalizeText(item))
    .filter((item): item is string => Boolean(item));

  return normalized.length ? normalized : null;
}

function normalizeMessageDirection(value: MessagingMessageRow["direction"]): DerivedServiceCaseMessageFixture["direction"] {
  return value === "inbound" || value === "outbound" || value === "internal" ? value : "inbound";
}

function normalizeMessageRole(value: MessagingMessageRow["role"]): DerivedServiceCaseMessageFixture["role"] {
  return value === "ai" || value === "human" || value === "manager" || value === "system" || value === "customer"
    ? value
    : "customer";
}

function combineCoverageIds(...values: Array<string[] | null | undefined>) {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const list of values) {
    for (const value of list ?? []) {
      const text = normalizeText(value);
      if (!text || seen.has(text)) continue;
      seen.add(text);
      result.push(text);
    }
  }
  return result;
}

function normalizeMessages(messages: MessagingMessageRow[] | null | undefined): DerivedServiceCaseMessageFixture[] {
  return (messages ?? [])
    .map(message => ({
      id: message.id,
      at: toIsoString(message.createdAt) ?? new Date(0).toISOString(),
      content: message.content,
      direction: normalizeMessageDirection(message.direction),
      role: normalizeMessageRole(message.role),
    }))
    .sort((left, right) => left.at.localeCompare(right.at));
}

function normalizeReservationFixture(row: MessagingReservationRow | null | undefined): DerivedServiceCaseReservationFixture | null {
  if (!row) return null;
  return {
    id: row.id,
    code: normalizeText(row.code),
    status: normalizeText(row.status),
    createdAt: toIsoString(row.createdAt),
    updatedAt: toIsoString(row.updatedAt),
  };
}

function normalizeAlertFixture(row: MessagingAlertRow | null | undefined): DerivedServiceCaseAlertFixture | null {
  if (!row) return null;
  return {
    id: row.id,
    status: normalizeText(row.status),
    createdAt: toIsoString(row.createdAt),
    updatedAt: toIsoString(row.updatedAt),
  };
}

function buildConversationShortId(row: Pick<MessagingConversationRow, "id" | "metadata">) {
  return normalizeShortConversationId(extractString(row.metadata, "shortConversationId") ?? row.id);
}

function findLinkedAlert(
  alerts: MessagingAlertRow[] | null | undefined,
  conversationId?: string | null,
  reservationId?: string | null,
) {
  const matches = (alerts ?? []).filter(alert => {
    if (conversationId && alert.conversationId === conversationId) return true;
    if (reservationId && alert.reservationId === reservationId) return true;
    return false;
  });

  if (!matches.length) return null;

  const openMatches = matches.filter(alert => normalizeText(alert.status) === "open");
  const pool = openMatches.length ? openMatches : matches;

  return [...pool].sort((left, right) => {
    const leftAt = toIsoString(left.updatedAt) ?? toIsoString(left.createdAt) ?? "";
    const rightAt = toIsoString(right.updatedAt) ?? toIsoString(right.createdAt) ?? "";
    return rightAt.localeCompare(leftAt);
  })[0] ?? null;
}

function matchSourceChannelFromContext(
  preferred: unknown,
  contact?: MessagingContactRow | null,
  conversation?: MessagingConversationRow | null,
  reservation?: MessagingReservationRow | null,
) {
  return (
    normalizeSourceChannel(preferred) ??
    normalizeSourceChannel(conversation?.channelCode) ??
    normalizeSourceChannel(contact?.sourceChannel) ??
    normalizeSourceChannel(reservation?.sourceChannel) ??
    null
  );
}

function resolveHouseKey(
  contact?: MessagingContactRow | null,
  conversation?: MessagingConversationRow | null,
  reservation?: MessagingReservationRow | null,
  alert?: MessagingAlertRow | null,
) {
  return (
    normalizeHouseKey(extractString(conversation?.metadata, "houseKey")) ??
    normalizeHouseKey(extractString(contact?.profile, "houseKey")) ??
    normalizeHouseKey(reservation?.houseKey) ??
    normalizeHouseKey(alert?.houseKey) ??
    null
  );
}

function resolveCustomerId(contact?: MessagingContactRow | null, reservation?: MessagingReservationRow | null) {
  return normalizeText(contact?.customerId ?? reservation?.customerId ?? extractString(contact?.profile, "customerId"));
}

function resolveContactId(contact?: MessagingContactRow | null, conversation?: MessagingConversationRow | null, alert?: MessagingAlertRow | null) {
  return normalizeText(conversation?.contactId ?? alert?.contactId ?? contact?.id);
}

function resolveTitle(typeTitle: string, conversation?: MessagingConversationRow | null, reservation?: MessagingReservationRow | null, alert?: MessagingAlertRow | null) {
  return (
    normalizeText(conversation?.summary) ??
    normalizeText(reservation?.notes) ??
    normalizeText(alert?.title) ??
    normalizeText(alert?.message) ??
    typeTitle
  );
}

function resolveSummary(conversation?: MessagingConversationRow | null, reservation?: MessagingReservationRow | null, alert?: MessagingAlertRow | null) {
  return (
    normalizeText(conversation?.summary) ??
    normalizeText(reservation?.notes) ??
    normalizeText(alert?.message) ??
    normalizeText(alert?.title) ??
    null
  );
}

function resolveCoverageIds(
  conversation?: MessagingConversationRow | null,
  contact?: MessagingContactRow | null,
  reservation?: MessagingReservationRow | null,
  alert?: MessagingAlertRow | null,
) {
  return combineCoverageIds(
    extractStringArray(conversation?.metadata, "coverageIds"),
    extractStringArray(contact?.profile, "coverageIds"),
    extractStringArray(reservation?.metadata, "coverageIds"),
    extractStringArray(alert?.payload, "coverageIds"),
  );
}

function buildConversationInput(
  row: MessagingConversationRow,
  context: BuildServiceCaseReadModelInputFromConversationRowOptions,
): DerivedServiceCaseReadModelInput | null {
  const sourceChannel = normalizeSourceChannel(row.channelCode);
  if (!sourceChannel) return null;

  const reservation = context.reservation ?? null;
  const alert = findLinkedAlert(context.alerts, row.id, row.reservationId);
  const contact = context.contact ?? null;
  const createdAt = toIsoString(row.createdAt);
  if (!createdAt) return null;

  const updatedAt = toIsoString(row.updatedAt) ?? toIsoString(row.lastMessageAt) ?? createdAt;

  return {
    sourceKind: "conversation",
    sourceId: row.id,
    sourceChannel,
    channelInstanceKey: normalizeText(
      extractString(row.metadata, "channelInstanceKey") ?? extractString(contact?.profile, "channelInstanceKey"),
    ),
    houseKey: resolveHouseKey(contact, row, reservation, alert),
    customerId: resolveCustomerId(contact, reservation),
    contactId: resolveContactId(contact, row, alert),
    conversationId: row.id,
    reservationId: normalizeText(row.reservationId),
    waitlistEntryId: null,
    title: resolveTitle("Solicitacao", row, reservation, alert),
    summary: resolveSummary(row, reservation, alert),
    coverageIds: resolveCoverageIds(row, contact, reservation, alert),
    createdAt,
    updatedAt,
    status: normalizeText(row.status),
    intent: normalizeText(extractString(row.metadata, "intent")),
    shortConversationId: buildConversationShortId(row),
    metadata: row.metadata ?? null,
    messages: normalizeMessages(context.messages),
    reservation: normalizeReservationFixture(reservation),
    alert: normalizeAlertFixture(alert),
  };
}

function buildReservationInput(
  row: MessagingReservationRow,
  context: BuildServiceCaseReadModelInputFromReservationRowOptions,
): DerivedServiceCaseReadModelInput | null {
  const sourceChannel = matchSourceChannelFromContext(context.sourceChannel, context.contact, context.conversation, row);
  if (!sourceChannel) return null;

  const createdAt = toIsoString(row.createdAt);
  if (!createdAt) return null;

  const updatedAt = toIsoString(row.updatedAt) ?? createdAt;
  const linkedAlert = findLinkedAlert(context.alerts, context.conversation?.id, row.id);

  return {
    sourceKind: "reservation",
    sourceId: row.id,
    sourceChannel,
    channelInstanceKey: normalizeText(
      extractString(context.conversation?.metadata, "channelInstanceKey") ?? extractString(context.contact?.profile, "channelInstanceKey"),
    ),
    houseKey: resolveHouseKey(context.contact, context.conversation, row, linkedAlert),
    customerId: resolveCustomerId(context.contact, row),
    contactId: resolveContactId(context.contact, context.conversation, linkedAlert),
    conversationId: normalizeText(context.conversation?.id),
    reservationId: row.id,
    waitlistEntryId: null,
    title: resolveTitle("Reserva", context.conversation, row, linkedAlert),
    summary: resolveSummary(context.conversation, row, linkedAlert),
    coverageIds: resolveCoverageIds(context.conversation, context.contact, row, linkedAlert),
    createdAt,
    updatedAt,
    status: normalizeText(row.status),
    intent: normalizeText(extractString(context.conversation?.metadata, "intent")),
    shortConversationId: buildConversationShortId(
      context.conversation ?? {
        id: row.id,
        contactId: row.customerId ?? "",
        channelCode: sourceChannel,
        status: null,
        createdAt,
        updatedAt,
      },
    ),
    metadata: row.metadata ?? null,
    reservation: normalizeReservationFixture(row),
    alert: normalizeAlertFixture(linkedAlert),
  };
}

function buildAlertInput(
  row: MessagingAlertRow,
  context: BuildServiceCaseReadModelInputFromAlertRowOptions,
): DerivedServiceCaseReadModelInput | null {
  const sourceChannel = matchSourceChannelFromContext(context.sourceChannel, context.contact, context.conversation, context.reservation);
  if (!sourceChannel) return null;

  const conversation = context.conversation ?? null;
  const reservation = context.reservation ?? null;
  const createdAt = toIsoString(row.createdAt);
  if (!createdAt) return null;

  const linkedConversationId = normalizeText(conversation?.id ?? row.conversationId);
  const linkedReservationId = normalizeText(reservation?.id ?? row.reservationId);
  if (!linkedConversationId && !linkedReservationId) return null;

  const updatedAt = toIsoString(row.updatedAt) ?? createdAt;

  return {
    sourceKind: "alert",
    sourceId: row.id,
    sourceChannel,
    channelInstanceKey: normalizeText(
      extractString(conversation?.metadata, "channelInstanceKey") ?? extractString(context.contact?.profile, "channelInstanceKey"),
    ),
    houseKey: resolveHouseKey(context.contact, conversation, reservation, row),
    customerId: resolveCustomerId(context.contact, reservation),
    contactId: resolveContactId(context.contact, conversation, row),
    conversationId: linkedConversationId,
    reservationId: linkedReservationId,
    waitlistEntryId: null,
    title: resolveTitle("Solicitacao", conversation, reservation, row),
    summary: resolveSummary(conversation, reservation, row),
    coverageIds: resolveCoverageIds(conversation, context.contact, reservation, row),
    createdAt,
    updatedAt,
    status: normalizeText(row.status),
    intent: normalizeText(extractString(row.payload, "intent") ?? extractString(conversation?.metadata, "intent")),
    shortConversationId: buildConversationShortId(
      conversation ?? {
        id: linkedConversationId ?? row.id,
        contactId: row.contactId ?? "",
        channelCode: sourceChannel,
        status: null,
        createdAt,
        updatedAt,
      },
    ),
    metadata: row.payload ?? null,
    reservation: normalizeReservationFixture(reservation),
    alert: normalizeAlertFixture(row),
    messages: null,
  };
}

export function buildServiceCaseReadModelInputFromConversationRow(
  row: MessagingConversationRow,
  options: BuildServiceCaseReadModelInputFromConversationRowOptions = {},
) {
  return buildConversationInput(row, options);
}

export function buildServiceCaseReadModelInputFromReservationRow(
  row: MessagingReservationRow,
  options: BuildServiceCaseReadModelInputFromReservationRowOptions = {},
) {
  return buildReservationInput(row, options);
}

export function buildServiceCaseReadModelInputFromAlertRow(
  row: MessagingAlertRow,
  options: BuildServiceCaseReadModelInputFromAlertRowOptions = {},
) {
  return buildAlertInput(row, options);
}

function normalizeFilterSet<T extends string>(value?: T | T[] | null) {
  if (value == null) return null;
  const items = Array.isArray(value) ? value : [value];
  const normalized = items.map(item => normalizeText(item)?.toLowerCase()).filter((item): item is string => Boolean(item));
  return normalized.length ? new Set(normalized) : null;
}

function normalizeLimit(value?: number | null) {
  if (typeof value !== "number" || Number.isNaN(value) || value <= 0) return 30;
  return Math.min(Math.floor(value), 100);
}

const SOURCE_KIND_PRIORITY: Record<ServiceCaseSourceKind, number> = {
  conversation: 0,
  reservation: 1,
  alert: 2,
  waitlist: 3,
};

function compareDerivedServiceCaseCandidates(left: DerivedServiceCaseReadModel, right: DerivedServiceCaseReadModel) {
  const sourceKindDiff = SOURCE_KIND_PRIORITY[left.sourceKind] - SOURCE_KIND_PRIORITY[right.sourceKind];
  if (sourceKindDiff !== 0) return sourceKindDiff;

  if (left.updatedAt !== right.updatedAt) {
    return right.updatedAt.localeCompare(left.updatedAt);
  }

  if (left.createdAt !== right.createdAt) {
    return right.createdAt.localeCompare(left.createdAt);
  }

  return left.id.localeCompare(right.id);
}

function sortDerivedServiceCasesReadOnly(cases: DerivedServiceCaseReadModel[]) {
  return [...cases].sort((left, right) => {
    if (left.updatedAt !== right.updatedAt) {
      return right.updatedAt.localeCompare(left.updatedAt);
    }

    if (left.createdAt !== right.createdAt) {
      return right.createdAt.localeCompare(left.createdAt);
    }

    return left.id.localeCompare(right.id);
  });
}

function dedupeByProtocolCode(cases: DerivedServiceCaseReadModel[]) {
  const selectedByProtocolCode = new Map<string, DerivedServiceCaseReadModel>();

  for (const item of cases) {
    const current = selectedByProtocolCode.get(item.protocol.code);
    if (!current || compareDerivedServiceCaseCandidates(item, current) < 0) {
      selectedByProtocolCode.set(item.protocol.code, item);
    }
  }

  return Array.from(selectedByProtocolCode.values());
}

function buildConversationMap(rows: MessagingConversationRow[] | null | undefined) {
  return new Map((rows ?? []).map(row => [row.id, row]));
}

function buildContactMap(rows: MessagingContactRow[] | null | undefined) {
  return new Map((rows ?? []).map(row => [row.id, row]));
}

function buildReservationMap(rows: MessagingReservationRow[] | null | undefined) {
  return new Map((rows ?? []).map(row => [row.id, row]));
}

function groupMessagesByConversation(rows: MessagingMessageRow[] | null | undefined) {
  const grouped = new Map<string, MessagingMessageRow[]>();
  for (const row of rows ?? []) {
    const bucket = grouped.get(row.conversationId) ?? [];
    bucket.push(row);
    grouped.set(row.conversationId, bucket);
  }

  for (const bucket of Array.from(grouped.values())) {
    bucket.sort((left: MessagingMessageRow, right: MessagingMessageRow) => {
      const leftAt = toIsoString(left.createdAt) ?? "";
      const rightAt = toIsoString(right.createdAt) ?? "";
      return leftAt.localeCompare(rightAt);
    });
  }

  return grouped;
}

function buildConversationInputs(source: ServiceCaseReadOnlyQuerySource) {
  const conversations = source.conversations ?? [];
  const contactsById = buildContactMap(source.contacts);
  const reservationsById = buildReservationMap(source.reservations);
  const messagesByConversationId = groupMessagesByConversation(source.messages);

  const inputs: DerivedServiceCaseListFixture[] = [];
  const linkedReservationIds = new Set<string>();

  for (const conversation of conversations) {
    const contact = contactsById.get(conversation.contactId) ?? null;
    const reservation = conversation.reservationId ? reservationsById.get(conversation.reservationId) ?? null : null;
    if (reservation?.id) {
      linkedReservationIds.add(reservation.id);
    }

    const input = buildConversationInput(conversation, {
      contact,
      reservation,
      messages: messagesByConversationId.get(conversation.id) ?? null,
      alerts: source.alerts ?? null,
    });

    if (input) {
      inputs.push(input);
    }
  }

  return { inputs, contactsById, reservationsById, linkedReservationIds };
}

function buildReservationInputs(source: ServiceCaseReadOnlyQuerySource, context: ReturnType<typeof buildConversationInputs>) {
  const inputs: DerivedServiceCaseListFixture[] = [];
  const conversationByReservationId = new Map<string, MessagingConversationRow>();

  for (const conversation of source.conversations ?? []) {
    if (conversation.reservationId) {
      conversationByReservationId.set(conversation.reservationId, conversation);
    }
  }

  for (const reservation of source.reservations ?? []) {
    const linkedConversation = conversationByReservationId.get(reservation.id) ?? null;
    const contact = linkedConversation ? context.contactsById.get(linkedConversation.contactId) ?? null : null;
    const sourceChannel = reservation.sourceChannel ?? linkedConversation?.channelCode ?? contact?.sourceChannel ?? null;

    const input = buildReservationInput(reservation, {
      contact,
      conversation: linkedConversation,
      alerts: source.alerts ?? null,
      sourceChannel,
    });

    if (input && !context.linkedReservationIds.has(reservation.id)) {
      inputs.push(input);
    }
  }

  return inputs;
}

function buildAlertInputs(source: ServiceCaseReadOnlyQuerySource, context: ReturnType<typeof buildConversationInputs>) {
  const inputs: DerivedServiceCaseListFixture[] = [];
  const conversationsById = buildConversationMap(source.conversations);
  const reservationsById = buildReservationMap(source.reservations);

  for (const alert of source.alerts ?? []) {
    const linkedConversation = alert.conversationId ? conversationsById.get(alert.conversationId) ?? null : null;
    const linkedReservation =
      alert.reservationId
        ? reservationsById.get(alert.reservationId) ?? null
        : linkedConversation?.reservationId
          ? reservationsById.get(linkedConversation.reservationId) ?? null
          : null;
    const contact = linkedConversation ? context.contactsById.get(linkedConversation.contactId) ?? null : null;

    const input = buildAlertInput(alert, {
      contact,
      conversation: linkedConversation,
      reservation: linkedReservation,
      sourceChannel: alert.sourceChannel ?? linkedConversation?.channelCode ?? contact?.sourceChannel ?? null,
    });

    if (input) {
      inputs.push(input);
    }
  }

  return inputs;
}

function applyReadOnlyFilters(cases: DerivedServiceCaseReadModel[], filters?: ServiceCaseReadOnlyListFilters) {
  const statusSet = normalizeFilterSet(filters?.status);
  const sourceChannelSet = normalizeFilterSet(filters?.sourceChannel);
  const sourceKindSet = normalizeFilterSet(filters?.sourceKind);
  const houseKey = normalizeHouseKey(filters?.houseKey);

  const filtered = cases.filter(item => {
    if (statusSet && !statusSet.has(item.status)) return false;
    if (sourceChannelSet && !sourceChannelSet.has(item.sourceChannel)) return false;
    if (sourceKindSet && !sourceKindSet.has(item.sourceKind)) return false;
    if (houseKey && item.houseKey !== houseKey) return false;
    return true;
  });

  return filtered.slice(0, normalizeLimit(filters?.limit));
}

export function listDerivedServiceCasesReadOnly(source: ServiceCaseReadOnlyQuerySource, filters?: ServiceCaseReadOnlyListFilters) {
  const conversationContext = buildConversationInputs(source);
  const inputs = [...conversationContext.inputs, ...buildReservationInputs(source, conversationContext), ...buildAlertInputs(source, conversationContext)];
  const cases = sortDerivedServiceCasesReadOnly(dedupeByProtocolCode(buildDerivedServiceCaseList(inputs)));
  return applyReadOnlyFilters(cases, filters);
}

export function getDerivedServiceCaseByIdReadOnly(
  source: ServiceCaseReadOnlyQuerySource,
  id: string,
  filters?: ServiceCaseReadOnlyListFilters,
) {
  const cases = listDerivedServiceCasesReadOnly(source, filters);
  return lookupDerivedServiceCaseById(cases, normalizeText(id) ?? "");
}

export function getDerivedServiceCaseByProtocolReadOnly(
  source: ServiceCaseReadOnlyQuerySource,
  protocolCode: string,
  filters?: ServiceCaseReadOnlyListFilters,
) {
  const cases = listDerivedServiceCasesReadOnly(source, filters);
  return lookupDerivedServiceCaseByProtocol(cases, normalizeText(protocolCode) ?? "");
}
