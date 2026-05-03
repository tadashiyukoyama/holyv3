import type { OperationalHouseKey } from "./operationalConfig";

export const CONTACT_CENTER_CHANNELS = ["whatsapp", "instagram", "site_chat", "telegram_manager"] as const;
export type ContactCenterChannel = (typeof CONTACT_CENTER_CHANNELS)[number];
export type ChannelCode = ContactCenterChannel;

export const PUBLIC_CUSTOMER_CHANNELS = ["whatsapp", "instagram", "site_chat"] as const;
export type PublicCustomerChannel = (typeof PUBLIC_CUSTOMER_CHANNELS)[number];

export const MANAGER_CHANNELS = ["telegram_manager"] as const;
export type ManagerChannel = (typeof MANAGER_CHANNELS)[number];

export function isPublicCustomerChannel(channel: ContactCenterChannel) {
  return PUBLIC_CUSTOMER_CHANNELS.includes(channel as PublicCustomerChannel);
}

export function isManagerChannel(channel: ContactCenterChannel) {
  return MANAGER_CHANNELS.includes(channel as ManagerChannel);
}

export const AI_RESPONSE_MODES = ["deterministic", "ai", "hybrid", "fallback"] as const;
export type AIResponseMode = (typeof AI_RESPONSE_MODES)[number];

export const AI_RESPONSE_MODE_LABELS: Record<AIResponseMode, string> = {
  deterministic: "Determinístico",
  ai: "IA",
  hybrid: "Híbrido",
  fallback: "Fallback",
};

export function getAiResponseModeLabel(mode: AIResponseMode) {
  return AI_RESPONSE_MODE_LABELS[mode];
}

export const CONVERSATION_OWNERS = ["ai", "human", "manager", "system"] as const;
export type ConversationOwner = (typeof CONVERSATION_OWNERS)[number];

export const CONVERSATION_INTENTS = [
  "reservation",
  "reservation_change",
  "reservation_cancel",
  "waitlist",
  "complaint",
  "praise",
  "general_request",
  "event_quote",
  "job_application",
  "coupon",
  "menu",
  "location",
  "business_hours",
  "how_it_works",
  "human_handoff",
  "manager_request",
  "technical_issue",
  "unknown",
] as const;

export type ConversationIntent = (typeof CONVERSATION_INTENTS)[number];

export const GENERAL_CONVERSATION_FLOW_STATES = [
  "idle",
  "collecting_context",
  "awaiting_customer",
  "awaiting_human",
  "awaiting_manager",
  "resolved",
  "cancelled",
  "abandoned",
] as const;

export const RESERVATION_CONVERSATION_FLOW_STATES = [
  "collecting_house",
  "collecting_name",
  "collecting_phone",
  "collecting_date",
  "collecting_time",
  "collecting_party_size",
  "validating_availability",
  "awaiting_confirmation",
  "confirmed",
  "waitlist_offered",
] as const;

export const COMPLAINT_CONVERSATION_FLOW_STATES = [
  "detecting_complaint",
  "collecting_details",
  "protocol_opened",
  "in_progress",
  "closed",
  "reopened",
] as const;

export const JOB_APPLICATION_CONVERSATION_FLOW_STATES = [
  "collecting_area",
  "collecting_experience",
  "submitted",
  "sent_to_manager",
  "archived_for_future_list",
] as const;

export type ConversationFlowState =
  | (typeof GENERAL_CONVERSATION_FLOW_STATES)[number]
  | (typeof RESERVATION_CONVERSATION_FLOW_STATES)[number]
  | (typeof COMPLAINT_CONVERSATION_FLOW_STATES)[number]
  | (typeof JOB_APPLICATION_CONVERSATION_FLOW_STATES)[number];

export const VALIDATION_STATUSES = [
  "unknown",
  "candidate",
  "valid",
  "invalid",
  "ambiguous",
  "confirmed",
  "rejected",
] as const;

export type ValidationStatus = (typeof VALIDATION_STATUSES)[number];

export const CONTACT_CENTER_FIELDS = [
  "name",
  "phone",
  "houseKey",
  "date",
  "time",
  "partySize",
  "requestType",
  "channel",
  "protocolCode",
] as const;

export type ContactCenterField = (typeof CONTACT_CENTER_FIELDS)[number];

export const CRITICAL_CONTACT_CENTER_FIELDS = CONTACT_CENTER_FIELDS;
export type CriticalContactCenterField = ContactCenterField;

export interface FieldCandidate {
  field: ContactCenterField;
  value: string | number | boolean | null;
  confidence: number;
  evidence: string;
  source: string;
  needsConfirmation: boolean;
  validationStatus: ValidationStatus;
  reason?: string | null;
}

const CRITICAL_FIELD_SET = new Set<ContactCenterField>(CRITICAL_CONTACT_CENTER_FIELDS);
const CANDIDATE_STATUSES: ValidationStatus[] = ["unknown", "candidate", "invalid", "ambiguous", "rejected"];
const CONFIRMATION_THRESHOLD_BY_FIELD: Record<"critical" | "nonCritical", number> = {
  critical: 0.8,
  nonCritical: 0.65,
};

export function isCriticalField(field: ContactCenterField) {
  return CRITICAL_FIELD_SET.has(field);
}

export function shouldConfirmFieldCandidate(candidate: FieldCandidate) {
  const confidence = Number(candidate.confidence);
  if (!Number.isFinite(confidence)) return true;
  if (candidate.needsConfirmation) return true;
  if (CANDIDATE_STATUSES.includes(candidate.validationStatus)) return true;

  const threshold = isCriticalField(candidate.field)
    ? CONFIRMATION_THRESHOLD_BY_FIELD.critical
    : CONFIRMATION_THRESHOLD_BY_FIELD.nonCritical;

  return confidence < threshold;
}

export const SERVICE_CASE_TYPES = [
  "reservation",
  "complaint",
  "praise",
  "general_request",
  "event_quote",
  "job_application",
  "reservation_change",
  "reservation_cancel",
  "technical_issue",
  "manager_request",
] as const;

export type ServiceCaseType = (typeof SERVICE_CASE_TYPES)[number];

export const SERVICE_CASE_STATUSES = [
  "new",
  "in_progress",
  "waiting_customer",
  "waiting_human",
  "waiting_manager",
  "resolved",
  "cancelled",
  "reopened",
] as const;

export type ServiceCaseStatus = (typeof SERVICE_CASE_STATUSES)[number];

export const SERVICE_CASE_PRIORITIES = ["low", "normal", "high", "urgent"] as const;
export type ServiceCasePriority = (typeof SERVICE_CASE_PRIORITIES)[number];

export const PROTOCOL_CODE_PREFIXES = ["RES", "REC", "ELO", "SOL", "EVT", "JOB", "TEC", "GER"] as const;
export type ProtocolCodePrefix = (typeof PROTOCOL_CODE_PREFIXES)[number];

declare const protocolCodeBrand: unique symbol;
export type ProtocolCode = `${ProtocolCodePrefix}-${string}` & { readonly [protocolCodeBrand]: true };

const PROTOCOL_CODE_RE = /^(RES|REC|ELO|SOL|EVT|JOB|TEC|GER)-[A-Z0-9][A-Z0-9_-]*$/;

export const SERVICE_CASE_STATUS_LABELS: Record<ServiceCaseStatus, string> = {
  new: "Novo",
  in_progress: "Em atendimento",
  waiting_customer: "Aguardando cliente",
  waiting_human: "Aguardando atendimento humano",
  waiting_manager: "Aguardando gerente",
  resolved: "Resolvido",
  cancelled: "Cancelado",
  reopened: "Reaberto",
};

export function isTerminalServiceCaseStatus(status: ServiceCaseStatus) {
  return status === "resolved" || status === "cancelled";
}

export function isProtocolCodePrefix(value: string): value is ProtocolCodePrefix {
  return PROTOCOL_CODE_PREFIXES.includes(value.toUpperCase() as ProtocolCodePrefix);
}

export function isProtocolCode(value: string): value is ProtocolCode {
  return PROTOCOL_CODE_RE.test(value.trim());
}

export function buildProtocolCode(prefix: ProtocolCodePrefix, suffix: string): ProtocolCode {
  const normalizedSuffix = suffix
    .trim()
    .replace(/\s+/g, "_")
    .replace(/[^A-Z0-9_-]/gi, "")
    .toUpperCase();
  const candidate = `${prefix}-${normalizedSuffix}`;
  if (!isProtocolCode(candidate)) {
    throw new Error(`Invalid protocol code: ${candidate}`);
  }
  return candidate as ProtocolCode;
}

export const NOTIFICATION_KINDS = [
  "reservation_confirmation",
  "reservation_reminder",
  "reservation_changed",
  "reservation_cancelled",
  "protocol_opened",
  "protocol_updated",
  "protocol_resolved",
  "complaint_received",
  "job_application_received",
  "event_quote_received",
  "human_assumed",
  "manager_assigned",
  "campaign_message",
] as const;

export type NotificationKind = (typeof NOTIFICATION_KINDS)[number];

export const NOTIFICATION_DELIVERY_STATUSES = [
  "pending",
  "queued",
  "sent",
  "delivered",
  "viewed",
  "failed",
  "cancelled",
  "dead",
] as const;

export type NotificationDeliveryStatus = (typeof NOTIFICATION_DELIVERY_STATUSES)[number];

export const NOTIFICATION_DELIVERY_STATUS_LABELS: Record<NotificationDeliveryStatus, string> = {
  pending: "Pendente",
  queued: "Na fila",
  sent: "Enviado",
  delivered: "Entregue",
  viewed: "Visualizado",
  failed: "Falhou",
  cancelled: "Cancelado",
  dead: "Encerrado",
};

export function isRetryableNotificationStatus(status: NotificationDeliveryStatus) {
  return status === "queued" || status === "failed";
}

export const MANAGER_ACTIONS = [
  "assume_conversation",
  "leave_conversation",
  "reply_to_customer",
  "approve_action",
  "reject_action",
  "undo_last_action",
  "enable_reservations",
  "disable_reservations",
  "consult_protocol",
  "send_campaign",
  "send_customer_message",
  "publish_content",
] as const;

export type ManagerAction = (typeof MANAGER_ACTIONS)[number];

export const MANAGER_ACTION_LABELS: Record<ManagerAction, string> = {
  assume_conversation: "Assumir conversa",
  leave_conversation: "Sair da conversa",
  reply_to_customer: "Responder cliente",
  approve_action: "Aprovar ação",
  reject_action: "Rejeitar ação",
  undo_last_action: "Desfazer última ação",
  enable_reservations: "Ativar reservas",
  disable_reservations: "Desativar reservas",
  consult_protocol: "Consultar protocolo",
  send_campaign: "Enviar campanha",
  send_customer_message: "Enviar mensagem ao cliente",
  publish_content: "Publicar conteúdo",
};

export interface CustomerSegmentFilter {
  houseKey?: OperationalHouseKey | null;
  recurrence?: string | null;
  birthdayMonth?: number | null;
  birthdayWeek?: number | null;
  channel?: ContactCenterChannel | null;
  tags?: string[] | null;
  couponUsed?: boolean | null;
  eventInterest?: string | null;
  complaintRecent?: boolean | null;
  lastVisitBefore?: string | null;
  isVip?: boolean | null;
  isNew?: boolean | null;
  acceptsWhatsapp?: boolean | null;
}

export const COVERAGE_ID_PREFIXES = ["WA", "IG", "SITE", "TG", "RES", "QUEUE", "CASE", "JOB", "COUPON", "CRM", "EDGE", "METRIC"] as const;
export type CoverageIdPrefix = (typeof COVERAGE_ID_PREFIXES)[number];

declare const coverageIdBrand: unique symbol;
export type CoverageId = `${CoverageIdPrefix}-${string}` & { readonly [coverageIdBrand]: true };

const COVERAGE_ID_RE = /^(WA|IG|SITE|TG|RES|QUEUE|CASE|JOB|COUPON|CRM|EDGE|METRIC)-[A-Z0-9][A-Z0-9_-]*$/;
const TECHNICAL_LABEL_PATTERNS = [
  /[_:\/]/,
  /^[a-z]+(?:_[a-z0-9]+)+$/i,
  /^[a-z]+(?:-[a-z0-9]+)+$/i,
  /^[a-z]+(?:[A-Z][a-z0-9]+)+$/,
  /^(?:outside_business_hours|providerError|channel_not_ready|internal_error|missing_token|unauthorized|forbidden|not_found)$/i,
];

export function isCoverageId(value: string): value is CoverageId {
  return COVERAGE_ID_RE.test(value.trim());
}

export function buildCoverageId(prefix: CoverageIdPrefix, suffix: string): CoverageId {
  const normalizedSuffix = suffix
    .trim()
    .replace(/\s+/g, "_")
    .replace(/[^A-Z0-9_-]/gi, "")
    .toUpperCase();
  const candidate = `${prefix}-${normalizedSuffix}`;
  if (!isCoverageId(candidate)) {
    throw new Error(`Invalid coverage id: ${candidate}`);
  }
  return candidate as CoverageId;
}

export function requiresHumanReadableLabel(value: unknown) {
  if (typeof value !== "string") return true;
  const text = value.trim();
  if (!text) return true;
  return TECHNICAL_LABEL_PATTERNS.some(pattern => pattern.test(text));
}

export function getNotificationStatusLabel(status: NotificationDeliveryStatus) {
  return NOTIFICATION_DELIVERY_STATUS_LABELS[status];
}

export function getServiceCaseStatusLabel(status: ServiceCaseStatus) {
  return SERVICE_CASE_STATUS_LABELS[status];
}

export function getManagerActionLabel(action: ManagerAction) {
  return MANAGER_ACTION_LABELS[action];
}
