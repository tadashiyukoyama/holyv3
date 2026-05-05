import type { NormalizedAttachment } from "../../../messaging/channelContracts";
import type { HouseKey } from "../../../messaging/houseDirectory";

export type PublicChannelCode = "whatsapp" | "instagram" | "site_chat";
export type MessagingChannelCode = PublicChannelCode | "telegram";

export type ContactPreferences = Record<string, string | number | boolean | null | undefined>;

export type ReservationDraftStep = "house" | "name" | "phone" | "date" | "time" | "partySize" | "completed";
export type ServiceCaptureStep = "name" | "phone" | "company" | "completed";

export type ReservationDraftPendingChange = {
  field: "date" | "time" | "partySize" | "name" | "phone";
  requestedAt: string;
  reason: "user_requested_change";
};

export type ContactCaptureInput = {
  channelCode: PublicChannelCode;
  externalId: string;
  displayName: string;
  phone?: string | null;
  email?: string | null;
  metadata?: Record<string, unknown> | null;
  preferences?: ContactPreferences | null;
};

export type ReservationDraftState = {
  flowId: string;
  active: boolean;
  pausedAt?: string | null;
  step: ReservationDraftStep;
  stepAttempts?: Partial<Record<Exclude<ReservationDraftStep, "completed">, number>>;
  houseKey?: HouseKey | null;
  roomId?: string | null;
  name?: string | null;
  phone?: string | null;
  email?: string | null;
  date?: string | null;
  time?: string | null;
  partySize?: number | null;
  pendingChange?: ReservationDraftPendingChange | null;
  waitlistOfferPending?: boolean;
  waitlistEntryId?: string | null;
  waitlistRequestedAt?: string | null;
  waitlistRequestedDate?: string | null;
  waitlistRequestedTime?: string | null;
  waitlistAvailableSeats?: number | null;
  rescheduleOfferPending?: boolean;
  rescheduleMode?: "date" | "time" | null;
  rescheduleAskedAt?: string | null;
  confirmationPending?: boolean;
  confirmationAskedAt?: string | null;
  reservationId?: string | null;
  startedAt: string;
  updatedAt: string;
};

export type ServiceCaptureDraftState = {
  flowId: string;
  active: boolean;
  pausedAt?: string | null;
  step: ServiceCaptureStep;
  sector: import("../../../messaging/serviceTaxonomy").PublicServiceSector;
  requiresCompany: boolean;
  name?: string | null;
  phone?: string | null;
  company?: string | null;
  taskId?: string | null;
  alertId?: string | null;
  startedAt: string;
  updatedAt: string;
};

export interface PublicMessageInput {
  channelCode: PublicChannelCode;
  externalId: string;
  messageId?: string;
  displayName: string;
  phone?: string | null;
  email?: string | null;
  message: string;
  intent?: "reservation" | "faq" | "event" | "location" | "hours" | "chef" | "other" | null;
  partySize?: number | null;
  attachments?: NormalizedAttachment[] | null;
  metadata?: Record<string, unknown> | null;
  preferences?: ContactPreferences | null;
}

export interface ManagerTaskInput {
  taskType?: string;
  title: string;
  description?: string | null;
  priority?: string;
  dueAt?: Date | string | null;
  contact?: {
    contactType?: string;
    name: string;
    company?: string | null;
    role?: string | null;
    phone?: string | null;
    email?: string | null;
    notes?: string | null;
    metadata?: Record<string, unknown> | null;
  } | null;
  payload?: Record<string, unknown> | null;
}

export interface ManagerDocumentInput {
  title: string;
  category?: string;
  description?: string | null;
  fileName?: string | null;
  storagePath?: string | null;
  tags?: string[] | null;
  contactId?: string | null;
  payload?: Record<string, unknown> | null;
}

export interface ManagerAlertInput {
  alertType: string;
  severity?: string;
  title: string;
  message: string;
  deliveryChannel?: string;
  contactId?: string | null;
  conversationId?: string | null;
  reservationId?: string | null;
  payload?: Record<string, unknown> | null;
}

export type ActionResultStatus = "success" | "failure" | "missing";

export type ActionResult = {
  status: ActionResultStatus;
  reason: string | null;
  missing: string[];
  ok: boolean;
  action: "none" | "reply_only" | "handoff" | "pause_flow" | "resume_flow" | "create_reservation" | "update_reservation_draft" | "create_service_case" | "manager_check";
  success: boolean;
  partial?: boolean;
  conversationStatus?: "open" | "needs_human" | "resolved";
  handoffRequested?: boolean;
  reservationCreated?: boolean;
  reservationCode?: string | null;
  serviceCaseCreated?: boolean;
  serviceCaseCode?: string | null;
  activeFlow?: string | null;
  activeFlowPaused?: boolean;
  errorCode?: string;
  safeFallbackAction?:
    | "ask_clarification"
    | "handoff"
    | "manager_check"
    | "retry_later"
    | "deterministic_reply";
  verifiedFacts: Array<{
    key: string;
    value: unknown;
    source: "database" | "policy" | "tool" | "static_knowledge" | "user";
  }>;
};

export type PublicReplyResult = {
  reply: string | null;
  handoffRequested?: boolean;
  conversationStatus?: string;
  conversationSummary?: string;
  alertId?: string | null;
  quickReplies?: Array<{ id: string; title: string }> | null;
};
