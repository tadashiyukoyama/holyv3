export const REALTIME_EVENTS = {
  messageCreated: "holywater:message-created",
  conversationUpdated: "holywater:conversation-updated",
  handoffRequested: "holywater:handoff-requested",
  deliveryChanged: "holywater:delivery-changed",
  channelStatusChanged: "holywater:channel-status-changed",
} as const;

export type RealtimeEventName = (typeof REALTIME_EVENTS)[keyof typeof REALTIME_EVENTS];

export type RealtimeSource = "site" | "central" | "provider" | "system";

export interface RealtimeEnvelope {
  eventId: string;
  at: string;
  source: RealtimeSource;
}

export interface MessageCreatedEvent extends RealtimeEnvelope {
  conversationId: string;
  contactId: string;
  channelCode: string;
  messageId: string;
  direction: "inbound" | "outbound" | "internal";
  role: string;
  content: string;
  status: string;
  externalMessageId: string | null;
  publicSessionId: string | null;
}

export interface ConversationUpdatedEvent extends RealtimeEnvelope {
  conversationId: string;
  contactId: string;
  channelCode: string;
  status: string;
  summary: string | null;
  reservationId: string | null;
  publicSessionId: string | null;
}

export interface HandoffRequestedEvent extends RealtimeEnvelope {
  conversationId: string;
  contactId: string;
  channelCode: string;
  alertId: string | null;
  reason: string;
  publicSessionId: string | null;
}

export interface DeliveryChangedEvent extends RealtimeEnvelope {
  conversationId: string;
  contactId: string;
  channelCode: string;
  messageId: string;
  deliveryState: string;
  deliveryProvider: string | null;
  deliveryReason: string | null;
  publicSessionId: string | null;
}

export interface ChannelStatusChangedEvent extends RealtimeEnvelope {
  channelCode: string;
  name: string;
  provider: string;
  enabled: boolean;
  ready: boolean;
  status: "disabled" | "needs_config" | "ready";
  missingKeys: string[];
  requiredKeys: string[];
}

export type RealtimeEventMap = {
  [REALTIME_EVENTS.messageCreated]: MessageCreatedEvent;
  [REALTIME_EVENTS.conversationUpdated]: ConversationUpdatedEvent;
  [REALTIME_EVENTS.handoffRequested]: HandoffRequestedEvent;
  [REALTIME_EVENTS.deliveryChanged]: DeliveryChangedEvent;
  [REALTIME_EVENTS.channelStatusChanged]: ChannelStatusChangedEvent;
};

