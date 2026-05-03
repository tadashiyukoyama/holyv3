import type {
  ChannelCode,
  ConversationFlowState,
  ConversationIntent,
  ConversationOwner,
  CoverageId,
} from "../../../../shared/contactCenter";
import type {
  DecisionTrace,
  DecisionTraceId,
  FallbackReason,
  HandoffReason,
  NextBestAction,
} from "../../../../shared/contactCenterTrace";
import type {
  ServiceCaseDraft,
  ServiceCaseTimelineEvent,
} from "../../../../shared/contactCenterServiceCase";
import type { OperationalHouseKey } from "../../../../shared/operationalConfig";

export type LegacyChannelValue = ChannelCode | string;
export type LegacyMessageDirection = "inbound" | "outbound" | "internal";
export type LegacyRequestedBy = "customer" | "ai" | "human" | "manager" | "system";

export interface LegacyConversationSignal {
  conversationId?: string | null;
  customerId?: string | null;
  channel: LegacyChannelValue;
  channelInstanceKey?: string | null;
  houseKey?: OperationalHouseKey | string | null;
  status?: string | null;
  messageDirection?: LegacyMessageDirection | null;
  messageText?: string | null;
  detectedIntent?: ConversationIntent | string | null;
  confidence?: number | null;
  ownerHint?: ConversationOwner | string | null;
  flowStateHint?: ConversationFlowState | string | null;
  metadata?: Record<string, unknown> | null;
  coverageIds?: CoverageId[] | null;
}

export interface LegacyReservationSignal {
  reservationId?: string | null;
  houseKey?: OperationalHouseKey | string | null;
  customerId?: string | null;
  conversationId?: string | null;
  date?: string | null;
  time?: string | null;
  partySize?: number | string | null;
  status?: string | null;
  sourceChannel?: LegacyChannelValue | null;
  coverageIds?: CoverageId[] | null;
  messageText?: string | null;
}

export interface LegacyHandoffSignal {
  conversationId?: string | null;
  customerId?: string | null;
  channel: LegacyChannelValue;
  houseKey?: OperationalHouseKey | string | null;
  reason?: string | null;
  requestedBy?: LegacyRequestedBy | null;
  coverageIds?: CoverageId[] | null;
  messageText?: string | null;
}

export interface LegacyOperationalErrorSignal {
  component: string;
  channel?: LegacyChannelValue | null;
  houseKey?: OperationalHouseKey | string | null;
  reason?: string | null;
  providerStatus?: string | null;
  customerFacingImpact?: string | null;
  coverageIds?: CoverageId[] | null;
}

export type LegacyInstrumentationSignal =
  | LegacyConversationSignal
  | LegacyReservationSignal
  | LegacyHandoffSignal
  | LegacyOperationalErrorSignal;

export interface LegacyInstrumentationInput {
  signal: LegacyInstrumentationSignal;
  at?: string | Date | number | null;
  clock?: () => string | Date | number;
}

export interface LegacyInstrumentationResult {
  decisionTrace: DecisionTrace;
  serviceCaseDraft?: ServiceCaseDraft | null;
  timelineEvents?: ServiceCaseTimelineEvent[] | null;
  warnings: string[];
  legacyComponents: string[];
}

export type LegacyInstrumentationWarning =
  | "channel_unknown"
  | "intent_unknown"
  | "response_mode_unknown"
  | "coverage_ids_missing"
  | "house_unknown"
  | "missing_house"
  | "low_confidence_intent"
  | "customer_message_unclear"
  | "customer_changed_context"
  | "conflicting_house"
  | "conflicting_channel_identity"
  | "missing_required_context"
  | "signal_incomplete"
  | "provider_error"
  | "unsafe_action"
  | "unknown";

export interface LegacyTimelineEventOptions {
  at?: string | Date | number | null;
  clock?: () => string | Date | number;
}

export type { DecisionTraceId, FallbackReason, HandoffReason, NextBestAction };
