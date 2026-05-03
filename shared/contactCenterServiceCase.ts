import type {
  ChannelCode,
  ConversationFlowState,
  ConversationIntent,
  ConversationOwner,
  CoverageId,
  ManagerAction,
  NotificationDeliveryStatus,
  NotificationKind,
  ProtocolCodePrefix,
  ServiceCasePriority,
  ServiceCaseStatus,
  ServiceCaseType,
} from "./contactCenter";
import {
  getServiceCaseStatusLabel,
  isCoverageId,
} from "./contactCenter";
import type {
  DecisionTraceId,
  FallbackReason,
  HandoffReason,
  NextBestAction,
} from "./contactCenterTrace";
import type { OperationalHouseKey } from "./operationalConfig";

declare const serviceCaseIdBrand: unique symbol;
export type ServiceCaseId = string & { readonly [serviceCaseIdBrand]: true };

declare const serviceCaseTimelineEventIdBrand: unique symbol;
export type ServiceCaseTimelineEventId = string & {
  readonly [serviceCaseTimelineEventIdBrand]: true;
};

export const SERVICE_CASE_TIMELINE_ACTORS = ["ai", "human", "manager", "system", "customer"] as const;
export type ServiceCaseTimelineActor = (typeof SERVICE_CASE_TIMELINE_ACTORS)[number];

export const SERVICE_CASE_TIMELINE_EVENT_TYPES = [
  "case_created",
  "status_changed",
  "priority_changed",
  "owner_changed",
  "customer_message_received",
  "internal_note_added",
  "decision_trace_linked",
  "notification_queued",
  "notification_sent",
  "notification_delivered",
  "notification_viewed",
  "notification_failed",
  "human_handoff_requested",
  "human_assumed",
  "manager_alerted",
  "manager_assumed",
  "manager_left",
  "ai_resumed",
  "reservation_linked",
  "waitlist_linked",
  "protocol_consulted",
  "campaign_linked",
  "case_resolved",
  "case_cancelled",
  "case_reopened",
  "legacy_component_linked",
] as const;

export type ServiceCaseTimelineEventType = (typeof SERVICE_CASE_TIMELINE_EVENT_TYPES)[number];

export const SERVICE_CASE_RESOLUTION_TYPES = [
  "solved",
  "cancelled_by_customer",
  "duplicate",
  "invalid_request",
  "converted_to_reservation",
  "converted_to_waitlist",
  "escalated",
  "no_response",
  "other",
] as const;

export type ServiceCaseResolutionType = (typeof SERVICE_CASE_RESOLUTION_TYPES)[number];

export const SERVICE_CASE_PROTOCOL_PREFIXES = ["RES", "REC", "ELO", "SOL", "EVT", "JOB", "TEC", "GER"] as const;

const SERVICE_CASE_PROTOCOL_PREFIX_LABELS: Record<ProtocolCodePrefix, string> = {
  RES: "Reserva",
  REC: "Reclamação",
  ELO: "Elogio",
  SOL: "Solicitação",
  EVT: "Evento / orçamento",
  JOB: "Trabalhe Conosco",
  TEC: "Problema técnico",
  GER: "Falar com gerente",
};

const SERVICE_CASE_TYPE_LABELS: Record<ServiceCaseType, string> = {
  reservation: "Reserva",
  complaint: "Reclamação",
  praise: "Elogio",
  general_request: "Solicitação",
  event_quote: "Evento / orçamento",
  job_application: "Trabalhe Conosco",
  reservation_change: "Alteração de reserva",
  reservation_cancel: "Cancelamento de reserva",
  technical_issue: "Problema técnico",
  manager_request: "Falar com gerente",
};

const SERVICE_CASE_PRIORITY_LABELS: Record<ServiceCasePriority, string> = {
  low: "Baixa",
  normal: "Normal",
  high: "Alta",
  urgent: "Urgente",
};

const SERVICE_CASE_TIMELINE_EVENT_LABELS: Record<ServiceCaseTimelineEventType, string> = {
  case_created: "Protocolo criado",
  status_changed: "Status alterado",
  priority_changed: "Prioridade alterada",
  owner_changed: "Responsável alterado",
  customer_message_received: "Mensagem do cliente recebida",
  internal_note_added: "Nota interna adicionada",
  decision_trace_linked: "Trace de decisão vinculado",
  notification_queued: "Notificação enfileirada",
  notification_sent: "Notificação enviada",
  notification_delivered: "Notificação entregue",
  notification_viewed: "Notificação visualizada",
  notification_failed: "Notificação com falha",
  human_handoff_requested: "Atendimento humano solicitado",
  human_assumed: "Atendimento humano assumido",
  manager_alerted: "Gerente alertado",
  manager_assumed: "Gerente assumiu",
  manager_left: "Gerente saiu",
  ai_resumed: "IA retomou",
  reservation_linked: "Reserva vinculada",
  waitlist_linked: "Fila vinculada",
  protocol_consulted: "Protocolo consultado",
  campaign_linked: "Campanha vinculada",
  case_resolved: "Protocolo resolvido",
  case_cancelled: "Protocolo cancelado",
  case_reopened: "Protocolo reaberto",
  legacy_component_linked: "Componente legado vinculado",
};

const SERVICE_CASE_RESOLUTION_TYPE_LABELS: Record<ServiceCaseResolutionType, string> = {
  solved: "Resolvido",
  cancelled_by_customer: "Cancelado pelo cliente",
  duplicate: "Duplicado",
  invalid_request: "Solicitação inválida",
  converted_to_reservation: "Convertido em reserva",
  converted_to_waitlist: "Convertido em fila",
  escalated: "Escalado",
  no_response: "Sem resposta",
  other: "Outro",
};

const OPEN_SERVICE_CASE_STATUSES: ServiceCaseStatus[] = [
  "new",
  "in_progress",
  "waiting_customer",
  "waiting_human",
  "waiting_manager",
  "reopened",
];

const CLOSED_SERVICE_CASE_STATUSES: ServiceCaseStatus[] = ["resolved", "cancelled"];

const SERVICE_CASE_STATUS_TRANSITIONS: Record<ServiceCaseStatus, ServiceCaseStatus[]> = {
  new: ["in_progress", "waiting_customer", "waiting_human", "waiting_manager", "resolved", "cancelled"],
  in_progress: ["waiting_customer", "waiting_human", "waiting_manager", "resolved", "cancelled"],
  waiting_customer: ["in_progress", "resolved", "cancelled"],
  waiting_human: ["in_progress", "resolved", "cancelled"],
  waiting_manager: ["in_progress", "resolved", "cancelled"],
  resolved: ["reopened"],
  cancelled: ["reopened"],
  reopened: ["in_progress", "resolved", "cancelled"],
};

const SERVICE_CASE_CREATE_INTENTS: ConversationIntent[] = [
  "reservation",
  "reservation_change",
  "reservation_cancel",
  "complaint",
  "praise",
  "general_request",
  "event_quote",
  "job_application",
  "technical_issue",
  "manager_request",
];

const DEFAULT_SERVICE_CASE_STATUS: ServiceCaseStatus = "new";
const DEFAULT_SERVICE_CASE_PRIORITY: ServiceCasePriority = "normal";
const DEFAULT_SERVICE_CASE_OWNER: ConversationOwner = "system";
const DEFAULT_SERVICE_CASE_PRIMARY_INTENT: ConversationIntent = "unknown";
const DEFAULT_SERVICE_CASE_FLOW_STATE: ConversationFlowState | null = null;
const DEFAULT_SERVICE_CASE_TITLE = "Protocolo";
const DEFAULT_SERVICE_CASE_SUMMARY: string | null = null;

const SENSITIVE_TOKENS_PATTERN = /(bearer\s+[A-Za-z0-9._\-+/=]{8,}|(?:access[_-]?token|refresh[_-]?token|client[_-]?secret|app[_-]?secret|webhook[_-]?secret|api[_-]?key|private[_-]?key|password|secret|token)\s*[:=]\s*[^\s,;]+)/gi;
const EMAIL_PATTERN = /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi;
const PHONE_PATTERN = /(?:\+?55\s*)?(?:\(?\d{2}\)?[\s-]*)?\d{4,5}[\s-]?\d{4}\b/g;
const LONG_DIGITS_PATTERN = /\b\d{10,13}\b/g;
const TECHNICAL_TERM_PATTERN = /\b(?:provider_error|outside_business_hours|metadata|needs_human|internal_error|missing_token|unauthorized|forbidden|not_found)\b/i;
const MAX_REDACT_DEPTH = 3;
const MAX_REDACT_LENGTH = 180;

export interface ServiceCaseProtocol {
  code: string;
  prefix: ProtocolCodePrefix;
  sequence?: number | null;
  dateKey?: string | null;
  humanLabel: string;
}

export interface ServiceCaseTimelineEvent {
  id: ServiceCaseTimelineEventId;
  type: ServiceCaseTimelineEventType;
  at: string;
  actor: ServiceCaseTimelineActor;
  actorId?: string | null;
  summary: string;
  details?: string | null;
  decisionTraceId?: DecisionTraceId | null;
  nextBestAction?: NextBestAction | null;
  handoffReason?: HandoffReason | null;
  fallbackReason?: FallbackReason | null;
  managerAction?: ManagerAction | null;
  notificationKind?: NotificationKind | null;
  notificationStatus?: NotificationDeliveryStatus | null;
  coverageIds?: CoverageId[];
}

export interface ServiceCaseResolution {
  resolvedBy: ServiceCaseTimelineActor;
  resolutionSummary: string;
  resolutionType: ServiceCaseResolutionType;
}

export interface ServiceCase {
  id: ServiceCaseId;
  protocol: ServiceCaseProtocol;
  type: ServiceCaseType;
  status: ServiceCaseStatus;
  priority: ServiceCasePriority;
  title: string;
  summary?: string | null;
  customerId?: string | null;
  conversationId?: string | null;
  reservationId?: string | null;
  waitlistEntryId?: string | null;
  sourceChannel: ChannelCode;
  channelInstanceKey?: string | null;
  houseKey?: OperationalHouseKey | null;
  owner: ConversationOwner;
  currentFlowState?: ConversationFlowState | null;
  primaryIntent?: ConversationIntent | null;
  coverageIds: CoverageId[];
  timeline: ServiceCaseTimelineEvent[];
  createdAt: string;
  updatedAt: string;
  resolvedAt?: string | null;
  cancelledAt?: string | null;
  reopenedAt?: string | null;
  metadata?: Record<string, unknown> | null;
}

export interface ServiceCaseDraft {
  type: ServiceCaseType;
  title: string;
  summary?: string | null;
  customerId?: string | null;
  conversationId?: string | null;
  sourceChannel: ChannelCode;
  houseKey?: OperationalHouseKey | null;
  priority: ServiceCasePriority;
  primaryIntent?: ConversationIntent | null;
  coverageIds: CoverageId[];
  initialTimelineEvent?: ServiceCaseTimelineEvent | null;
}

export interface CreateServiceCaseProtocolInput {
  code: string;
  prefix: ProtocolCodePrefix;
  sequence?: number | null;
  dateKey?: string | null;
  humanLabel?: string | null;
}

export interface CreateServiceCaseDraftInput {
  type: ServiceCaseType;
  title?: string | null;
  summary?: string | null;
  customerId?: string | null;
  conversationId?: string | null;
  sourceChannel: ChannelCode;
  houseKey?: OperationalHouseKey | null;
  priority?: ServiceCasePriority | null;
  primaryIntent?: ConversationIntent | null;
  coverageIds?: CoverageId[] | null;
  initialTimelineEvent?: ServiceCaseTimelineEventInput | null;
  clock?: () => string | Date | number;
}

export interface CreateServiceCaseFromDraftInput {
  id: string;
  protocol: CreateServiceCaseProtocolInput;
  draft: ServiceCaseDraft;
  createdAt?: string | Date | number | null;
  updatedAt?: string | Date | number | null;
  owner?: ConversationOwner | null;
  currentFlowState?: ConversationFlowState | null;
  resolvedAt?: string | Date | number | null;
  cancelledAt?: string | Date | number | null;
  reopenedAt?: string | Date | number | null;
  metadata?: Record<string, unknown> | null;
  clock?: () => string | Date | number;
}

export interface ServiceCaseTimelineEventInput {
  id?: string | null;
  type: ServiceCaseTimelineEventType;
  at?: string | Date | number | null;
  actor?: ServiceCaseTimelineActor | null;
  actorId?: string | null;
  summary?: string | null;
  details?: string | null;
  decisionTraceId?: DecisionTraceId | null;
  nextBestAction?: NextBestAction | null;
  handoffReason?: HandoffReason | null;
  fallbackReason?: FallbackReason | null;
  managerAction?: ManagerAction | null;
  notificationKind?: NotificationKind | null;
  notificationStatus?: NotificationDeliveryStatus | null;
  coverageIds?: CoverageId[] | null;
  clock?: () => string | Date | number;
}

export interface TransitionServiceCaseStatusOptions {
  at?: string | Date | number | null;
  actor?: ServiceCaseTimelineActor | null;
  actorId?: string | null;
  summary?: string | null;
  details?: string | null;
  decisionTraceId?: DecisionTraceId | null;
  notificationKind?: NotificationKind | null;
  notificationStatus?: NotificationDeliveryStatus | null;
  coverageIds?: CoverageId[] | null;
  clock?: () => string | Date | number;
}

function normalizeString(value?: string | null) {
  const next = value?.trim() ?? "";
  return next.length ? next : null;
}

function normalizeTimestamp(value?: string | Date | number | null, clock?: () => string | Date | number) {
  const candidate = value ?? clock?.() ?? new Date();
  const date = candidate instanceof Date ? candidate : new Date(candidate);
  if (Number.isNaN(date.getTime())) {
    return new Date().toISOString();
  }
  return date.toISOString();
}

function normalizeOptionalTimestamp(value?: string | Date | number | null, clock?: () => string | Date | number) {
  if (value == null) return undefined;
  return normalizeTimestamp(value, clock);
}

function normalizeServiceCaseIdValue(value: string) {
  const next = value.trim();
  if (!next) {
    throw new Error("Invalid service case id");
  }
  return next;
}

function normalizeCoverageIds(ids?: CoverageId[] | null): CoverageId[] {
  if (!Array.isArray(ids)) return [];
  const seen = new Set<string>();
  const normalized: CoverageId[] = [];
  for (const id of ids) {
    if (!isCoverageId(id) || seen.has(id)) continue;
    seen.add(id);
    normalized.push(id);
  }
  return normalized;
}

function isOperationalHouseKey(value: string): value is OperationalHouseKey {
  return value === "jundiai" || value === "scs";
}

function normalizeHouseKey(value?: OperationalHouseKey | string | null): OperationalHouseKey | null {
  const next = normalizeString(value);
  return next && isOperationalHouseKey(next) ? next : null;
}

function getProtocolPrefixLabel(prefix: ProtocolCodePrefix) {
  return SERVICE_CASE_PROTOCOL_PREFIX_LABELS[prefix];
}

function normalizeProtocol(input: CreateServiceCaseProtocolInput): ServiceCaseProtocol {
  const code = normalizeString(input.code);
  if (!code) {
    throw new Error("Service case protocol code is required");
  }
  if (!code.startsWith(`${input.prefix}-`)) {
    throw new Error(`Protocol code prefix mismatch: ${code}`);
  }
  return {
    code,
    prefix: input.prefix,
    sequence: Number.isFinite(input.sequence ?? NaN) ? Math.trunc(Number(input.sequence)) : undefined,
    dateKey: normalizeString(input.dateKey),
    humanLabel: normalizeString(input.humanLabel) ?? getProtocolPrefixLabel(input.prefix),
  };
}

function normalizeServiceCaseTimelineEvent(input: ServiceCaseTimelineEventInput): ServiceCaseTimelineEvent {
  const at = normalizeTimestamp(input.at, input.clock);
  const seed = [
    input.type,
    at,
    normalizeString(input.actor) ?? "system",
    normalizeString(input.summary) ?? SERVICE_CASE_TIMELINE_EVENT_LABELS[input.type],
  ]
    .join("-")
    .replace(/[^a-z0-9-]+/gi, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");

  return {
    id: buildServiceCaseTimelineEventId(input.id ?? seed),
    type: input.type,
    at,
    actor: input.actor ?? "system",
    actorId: normalizeString(input.actorId),
    summary: normalizeString(input.summary) ?? SERVICE_CASE_TIMELINE_EVENT_LABELS[input.type],
    details: normalizeString(input.details),
    decisionTraceId: input.decisionTraceId ?? null,
    nextBestAction: input.nextBestAction ?? null,
    handoffReason: input.handoffReason ?? null,
    fallbackReason: input.fallbackReason ?? null,
    managerAction: input.managerAction ?? null,
    notificationKind: input.notificationKind ?? null,
    notificationStatus: input.notificationStatus ?? null,
    coverageIds: normalizeCoverageIds(input.coverageIds),
  };
}

function latestIsoTimestamp(left: string, right: string) {
  return new Date(left).getTime() >= new Date(right).getTime() ? left : right;
}

function isTruthyMetadataFlag(metadata: Record<string, unknown> | null | undefined, key: string) {
  if (!metadata || typeof metadata !== "object") return false;
  const candidate = metadata[key];
  return candidate === true || candidate === "true" || candidate === 1 || candidate === "1";
}

export function buildServiceCaseId(value: string) {
  return normalizeServiceCaseIdValue(value) as ServiceCaseId;
}

export function buildServiceCaseTimelineEventId(value: string) {
  return normalizeServiceCaseIdValue(value) as ServiceCaseTimelineEventId;
}

export function getServiceCaseTypeLabel(type: ServiceCaseType) {
  return SERVICE_CASE_TYPE_LABELS[type];
}

export function getServiceCasePriorityLabel(priority: ServiceCasePriority) {
  return SERVICE_CASE_PRIORITY_LABELS[priority];
}

export function getServiceCaseTimelineEventLabel(type: ServiceCaseTimelineEventType) {
  return SERVICE_CASE_TIMELINE_EVENT_LABELS[type];
}

export function getServiceCaseResolutionTypeLabel(type: ServiceCaseResolutionType) {
  return SERVICE_CASE_RESOLUTION_TYPE_LABELS[type];
}

export function getServiceCaseProtocolPrefixLabel(prefix: ProtocolCodePrefix) {
  return getProtocolPrefixLabel(prefix);
}

export function createServiceCaseDraft(input: CreateServiceCaseDraftInput): ServiceCaseDraft {
  const title = normalizeString(input.title) ?? getServiceCaseTypeLabel(input.type);
  const coverageIds = normalizeCoverageIds(input.coverageIds);
  const initialTimelineEvent = input.initialTimelineEvent
    ? normalizeServiceCaseTimelineEvent(input.initialTimelineEvent)
    : null;

  return {
    type: input.type,
    title,
    summary: normalizeString(input.summary),
    customerId: normalizeString(input.customerId),
    conversationId: normalizeString(input.conversationId),
    sourceChannel: input.sourceChannel,
    houseKey: normalizeHouseKey(input.houseKey),
    priority: input.priority ?? DEFAULT_SERVICE_CASE_PRIORITY,
    primaryIntent: input.primaryIntent ?? DEFAULT_SERVICE_CASE_PRIMARY_INTENT,
    coverageIds,
    initialTimelineEvent,
  };
}

export function createServiceCaseTimelineEvent(input: ServiceCaseTimelineEventInput): ServiceCaseTimelineEvent {
  return normalizeServiceCaseTimelineEvent(input);
}

export function createServiceCaseFromDraft(input: CreateServiceCaseFromDraftInput): ServiceCase {
  const draft = input.draft;
  const createdAt = normalizeTimestamp(input.createdAt ?? draft.initialTimelineEvent?.at ?? null, input.clock);
  const updatedAt = normalizeTimestamp(input.updatedAt ?? createdAt, input.clock);
  const initialTimelineEvent = draft.initialTimelineEvent
    ? draft.initialTimelineEvent
    : normalizeServiceCaseTimelineEvent({
        type: "case_created",
        at: createdAt,
        actor: input.owner ?? DEFAULT_SERVICE_CASE_OWNER,
        summary: "Protocolo criado",
        coverageIds: draft.coverageIds,
        clock: input.clock,
      });

  return {
    id: buildServiceCaseId(input.id),
    protocol: normalizeProtocol(input.protocol),
    type: draft.type,
    status: DEFAULT_SERVICE_CASE_STATUS,
    priority: draft.priority,
    title: draft.title,
    summary: draft.summary ?? DEFAULT_SERVICE_CASE_SUMMARY,
    customerId: draft.customerId ?? null,
    conversationId: draft.conversationId ?? null,
    reservationId: null,
    waitlistEntryId: null,
    sourceChannel: draft.sourceChannel,
    channelInstanceKey: null,
    houseKey: draft.houseKey ?? null,
    owner: input.owner ?? DEFAULT_SERVICE_CASE_OWNER,
    currentFlowState: input.currentFlowState ?? DEFAULT_SERVICE_CASE_FLOW_STATE,
    primaryIntent: draft.primaryIntent ?? DEFAULT_SERVICE_CASE_PRIMARY_INTENT,
    coverageIds: normalizeCoverageIds(draft.coverageIds),
    timeline: [initialTimelineEvent],
    createdAt,
    updatedAt,
    resolvedAt: normalizeOptionalTimestamp(input.resolvedAt, input.clock),
    cancelledAt: normalizeOptionalTimestamp(input.cancelledAt, input.clock),
    reopenedAt: normalizeOptionalTimestamp(input.reopenedAt, input.clock),
    metadata: input.metadata ?? null,
  };
}

export function appendServiceCaseTimelineEvent(serviceCase: ServiceCase, event: ServiceCaseTimelineEvent) {
  const nextTimeline = [...serviceCase.timeline, event];
  return {
    ...serviceCase,
    timeline: nextTimeline,
    updatedAt: latestIsoTimestamp(serviceCase.updatedAt, event.at),
  };
}

export function isOpenServiceCaseStatus(status: ServiceCaseStatus) {
  return OPEN_SERVICE_CASE_STATUSES.includes(status);
}

export function isClosedServiceCaseStatus(status: ServiceCaseStatus) {
  return CLOSED_SERVICE_CASE_STATUSES.includes(status);
}

export function canTransitionServiceCaseStatus(from: ServiceCaseStatus, to: ServiceCaseStatus) {
  return (SERVICE_CASE_STATUS_TRANSITIONS[from] ?? []).includes(to);
}

export function transitionServiceCaseStatus(
  serviceCase: ServiceCase,
  nextStatus: ServiceCaseStatus,
  options: TransitionServiceCaseStatusOptions = {},
) {
  if (!canTransitionServiceCaseStatus(serviceCase.status, nextStatus)) {
    throw new Error(`Invalid service case status transition from ${serviceCase.status} to ${nextStatus}`);
  }

  const at = normalizeTimestamp(options.at ?? serviceCase.updatedAt, options.clock);
  const statusEvent = createServiceCaseTimelineEvent({
    type: "status_changed",
    at,
    actor: options.actor ?? "system",
    actorId: options.actorId,
    summary: options.summary ?? `Status alterado para ${getServiceCaseStatusLabel(nextStatus)}`,
    details: options.details,
    decisionTraceId: options.decisionTraceId ?? null,
    notificationKind: options.notificationKind ?? null,
    notificationStatus: options.notificationStatus ?? null,
    coverageIds: options.coverageIds ?? serviceCase.coverageIds,
    clock: options.clock,
  });

  const nextServiceCase: ServiceCase = {
    ...serviceCase,
    status: nextStatus,
    updatedAt: latestIsoTimestamp(serviceCase.updatedAt, at),
  };

  if (nextStatus === "resolved") {
    nextServiceCase.resolvedAt = at;
  }
  if (nextStatus === "cancelled") {
    nextServiceCase.cancelledAt = at;
  }
  if (nextStatus === "reopened") {
    nextServiceCase.reopenedAt = at;
  }

  return appendServiceCaseTimelineEvent(nextServiceCase, statusEvent);
}

export function shouldCreateServiceCaseForIntent(intent: ConversationIntent) {
  return SERVICE_CASE_CREATE_INTENTS.includes(intent);
}

export function shouldNotifyManagerForServiceCase(serviceCase: Pick<ServiceCase, "type" | "priority" | "status" | "currentFlowState" | "metadata">) {
  if (serviceCase.status === "waiting_manager" || serviceCase.currentFlowState === "awaiting_manager") return true;
  if (serviceCase.type === "manager_request") return true;
  if (serviceCase.type === "complaint" && (serviceCase.priority === "high" || serviceCase.priority === "urgent")) return true;
  if (serviceCase.type === "event_quote" && (serviceCase.priority === "high" || serviceCase.priority === "urgent")) return true;
  if (serviceCase.type === "job_application") {
    return isTruthyMetadataFlag(serviceCase.metadata, "requiresManager") || isTruthyMetadataFlag(serviceCase.metadata, "managerRequired");
  }
  return false;
}

export function summarizeServiceCase(serviceCase: Pick<ServiceCase, "type" | "priority" | "status" | "houseKey" | "title">) {
  const typeLabel = getServiceCaseTypeLabel(serviceCase.type);
  const priorityLabel =
    serviceCase.priority === "high" ? "prioridade alta" : serviceCase.priority === "urgent" ? "prioridade urgente" : null;
  const houseLabel = serviceCase.houseKey ? (serviceCase.houseKey === "jundiai" ? "Jundiaí" : "SCS") : null;
  const statusLabel = getServiceCaseStatusLabel(serviceCase.status).toLowerCase();
  const parts = [typeLabel];
  if (priorityLabel) parts.push(priorityLabel);
  const subject = parts.join(" ");
  const location = houseLabel ? `para ${houseLabel}` : null;
  return [subject, location, statusLabel].filter(Boolean).join(", ").replace(/\s+,/g, ",");
}

function redactText(value?: string | null, maxLength = MAX_REDACT_LENGTH) {
  if (!value) return null;
  let next = value
    .replace(SENSITIVE_TOKENS_PATTERN, "[redacted]")
    .replace(EMAIL_PATTERN, "[redacted-email]")
    .replace(PHONE_PATTERN, "[redacted-phone]")
    .replace(LONG_DIGITS_PATTERN, "[redacted-number]");

  if (TECHNICAL_TERM_PATTERN.test(next)) {
    next = "[redacted]";
  }

  if (next.length > maxLength) {
    next = `${next.slice(0, maxLength).trimEnd()}…`;
  }

  return next;
}

function redactValue(value: unknown, depth = 0): unknown {
  if (value == null) return value;
  if (typeof value === "string") return redactText(value);
  if (typeof value === "number" || typeof value === "boolean" || typeof value === "bigint") return value;
  if (value instanceof Date) return value.toISOString();
  if (Array.isArray(value)) {
    if (depth >= MAX_REDACT_DEPTH) return "[redacted]";
    return value.map(item => redactValue(item, depth + 1));
  }
  if (typeof value === "object") {
    if (depth >= MAX_REDACT_DEPTH) return "[redacted]";
    const output: Record<string, unknown> = {};
    for (const [key, nested] of Object.entries(value as Record<string, unknown>)) {
      if (/(token|secret|password|phone|telefone|celular|evidence|details|summary|note)/i.test(key)) {
        output[key] = redactValue(typeof nested === "string" ? nested : "[redacted]", depth + 1);
        continue;
      }
      output[key] = redactValue(nested, depth + 1);
    }
    return output;
  }
  return "[redacted]";
}

export function redactServiceCaseForLog(serviceCase: ServiceCase): ServiceCase {
  return {
    ...serviceCase,
    protocol: {
      ...serviceCase.protocol,
      code: redactText(serviceCase.protocol.code, 120) ?? serviceCase.protocol.code,
      humanLabel: redactText(serviceCase.protocol.humanLabel, 120) ?? serviceCase.protocol.humanLabel,
    },
    title: redactText(serviceCase.title, 120) ?? serviceCase.title,
    summary: redactText(serviceCase.summary ?? null, 220) ?? serviceCase.summary ?? null,
    customerId: redactText(serviceCase.customerId ?? null, 120) ?? serviceCase.customerId ?? null,
    conversationId: redactText(serviceCase.conversationId ?? null, 120) ?? serviceCase.conversationId ?? null,
    reservationId: redactText(serviceCase.reservationId ?? null, 120) ?? serviceCase.reservationId ?? null,
    waitlistEntryId: redactText(serviceCase.waitlistEntryId ?? null, 120) ?? serviceCase.waitlistEntryId ?? null,
    channelInstanceKey: redactText(serviceCase.channelInstanceKey ?? null, 120) ?? serviceCase.channelInstanceKey ?? null,
    metadata: (redactValue(serviceCase.metadata ?? null) as Record<string, unknown> | null) ?? null,
    timeline: serviceCase.timeline.map(event => ({
      ...event,
      actorId: redactText(event.actorId ?? null, 120) ?? event.actorId ?? null,
      summary: redactText(event.summary, 220) ?? event.summary,
      details: redactText(event.details ?? null, 220) ?? event.details ?? null,
      coverageIds: event.coverageIds ? [...event.coverageIds] : undefined,
    })),
  };
}

export function linkDecisionTraceToServiceCase(
  serviceCase: ServiceCase,
  traceId: DecisionTraceId,
  summary: string,
) {
  const event = createServiceCaseTimelineEvent({
    type: "decision_trace_linked",
    at: serviceCase.updatedAt,
    actor: "system",
    summary,
    details: `Decision trace linked to service case ${serviceCase.id}`,
    decisionTraceId: traceId,
    coverageIds: serviceCase.coverageIds,
  });

  return appendServiceCaseTimelineEvent(serviceCase, event);
}

export function linkLegacyComponentToServiceCase(
  serviceCase: ServiceCase,
  componentName: string,
  summary: string,
) {
  const event = createServiceCaseTimelineEvent({
    type: "legacy_component_linked",
    at: serviceCase.updatedAt,
    actor: "system",
    summary,
    details: `Legacy component linked: ${componentName}`,
    coverageIds: serviceCase.coverageIds,
  });

  return appendServiceCaseTimelineEvent(serviceCase, event);
}
