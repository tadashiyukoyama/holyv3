export type ServiceCasePersistenceMode = "derived" | "canonical";

export const SERVICE_CASE_SOURCE_KINDS = ["conversation", "reservation", "waitlist", "alert"] as const;
export type ServiceCaseSourceKind = (typeof SERVICE_CASE_SOURCE_KINDS)[number];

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

export const SERVICE_CASE_TYPES = [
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
] as const;
export type ServiceCaseType = (typeof SERVICE_CASE_TYPES)[number];

export const SERVICE_CASE_PRIORITIES = ["low", "normal", "high", "urgent"] as const;
export type ServiceCasePriority = (typeof SERVICE_CASE_PRIORITIES)[number];

export const SERVICE_CASE_PROTOCOL_PREFIXES = ["RES", "REC", "ELO", "SOL", "EVT", "JOB", "TEC", "GER"] as const;
export type ServiceCaseProtocolPrefix = (typeof SERVICE_CASE_PROTOCOL_PREFIXES)[number];

export const SERVICE_CASE_TIMELINE_EVENT_TYPES = [
  "case_created",
  "customer_message_received",
  "reservation_linked",
  "human_handoff_requested",
  "manager_alerted",
  "case_resolved",
] as const;
export type ServiceCaseTimelineEventType = (typeof SERVICE_CASE_TIMELINE_EVENT_TYPES)[number];

export const SERVICE_CASE_TIMELINE_ACTORS = ["ai", "human", "manager", "system", "customer"] as const;
export type ServiceCaseTimelineActor = (typeof SERVICE_CASE_TIMELINE_ACTORS)[number];

export const SERVICE_CASE_SOURCE_CHANNELS = ["whatsapp", "instagram", "site_chat"] as const;
export type ServiceCaseSourceChannel = (typeof SERVICE_CASE_SOURCE_CHANNELS)[number];

export interface ServiceCaseProtocol {
  code: string;
  prefix: ServiceCaseProtocolPrefix;
  humanLabel: string;
}

export interface ServiceCaseTimelineEvent {
  id: string;
  type: ServiceCaseTimelineEventType;
  at: string;
  actor: ServiceCaseTimelineActor;
  summary: string;
  details?: string | null;
}

export interface DerivedServiceCaseReadModel {
  id: string;
  canonical: false;
  persistence: "derived";
  sourceKind: ServiceCaseSourceKind;
  sourceId: string;
  protocol: ServiceCaseProtocol;
  type: ServiceCaseType;
  status: ServiceCaseStatus;
  priority: ServiceCasePriority;
  owner: ServiceCaseTimelineActor;
  sourceChannel: ServiceCaseSourceChannel;
  channelInstanceKey?: string | null;
  houseKey?: "jundiai" | "scs" | null;
  customerId?: string | null;
  contactId?: string | null;
  conversationId?: string | null;
  reservationId?: string | null;
  waitlistEntryId?: string | null;
  title: string;
  summary?: string | null;
  coverageIds: string[];
  timeline: ServiceCaseTimelineEvent[];
  createdAt: string;
  updatedAt: string;
  metadata: {
    derivedFrom: ServiceCaseSourceKind;
    sourceId: string;
    readModelVersion: "4C-1";
  };
}

export interface DerivedServiceCaseMessageFixture {
  id?: string | null;
  at: string;
  content?: string | null;
  direction?: "inbound" | "outbound" | "internal" | null;
  role?: ServiceCaseTimelineActor | null;
}

export interface DerivedServiceCaseReservationFixture {
  id?: string | null;
  code?: string | null;
  status?: string | null;
  createdAt?: string | null;
  updatedAt?: string | null;
}

export interface DerivedServiceCaseAlertFixture {
  id?: string | null;
  status?: string | null;
  createdAt?: string | null;
  updatedAt?: string | null;
}

export interface DerivedServiceCaseReadModelInput {
  sourceKind: ServiceCaseSourceKind;
  sourceId: string;
  sourceChannel: ServiceCaseSourceChannel;
  channelInstanceKey?: string | null;
  houseKey?: "jundiai" | "scs" | null;
  customerId?: string | null;
  contactId?: string | null;
  conversationId?: string | null;
  reservationId?: string | null;
  waitlistEntryId?: string | null;
  title?: string | null;
  summary?: string | null;
  coverageIds?: string[] | null;
  createdAt: string;
  updatedAt?: string | null;
  status?: string | null;
  intent?: string | null;
  shortConversationId?: string | null;
  metadata?: Record<string, unknown> | null;
  messages?: DerivedServiceCaseMessageFixture[] | null;
  reservation?: DerivedServiceCaseReservationFixture | null;
  alert?: DerivedServiceCaseAlertFixture | null;
}

export interface DerivedServiceCaseListFixture extends DerivedServiceCaseReadModelInput {}
