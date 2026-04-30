import type { schema } from "../../../db";
import type { ConversationReservationSnapshot } from "../../../messaging/conversationLifecycle";
import type { MessagingChannelCode } from "../core";
import type {
  MessagingChannelIdentityRow,
  MessagingContactRow,
  MessagingPreferenceRow,
} from "../contacts/types";

export type ConversationRow = typeof schema.messagingConversations.$inferSelect;
export type MessagingMessageRow = typeof schema.messagingMessages.$inferSelect;
export type MessagingAlertRow = typeof schema.messagingAlerts.$inferSelect;

export type ConversationRotationReservation = ConversationReservationSnapshot;

export type ConversationListFilters = {
  channelCode?: MessagingChannelCode;
  status?: string;
  q?: string;
};

export type ConversationListRow = {
  id: string;
  contactId: string;
  channelCode: string;
  status: string;
  serviceSector: string | null;
  priority: string;
  summary: string | null;
  assignedUserId: string | null;
  reservationId: string | null;
  lastMessageAt: Date | string | null;
  lastIncomingAt: Date | string | null;
  lastOutgoingAt: Date | string | null;
  updatedAt: Date | string;
  contactDisplayName: string | null;
  contactPhone: string | null;
  contactEmail: string | null;
  hasUnreadInbound: boolean;
  hasFailedOutbound: boolean;
  hasQueuedOutbound: boolean;
};

export type ConversationBundle = {
  conversation: ConversationRow;
  contact: MessagingContactRow | null;
  identities: MessagingChannelIdentityRow[];
  preferences: MessagingPreferenceRow[];
  messages: MessagingMessageRow[];
  alerts: MessagingAlertRow[];
};
