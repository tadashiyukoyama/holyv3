import type { schema } from "../../../db";
import type { OutboundDispatchResult } from "../../../messaging/outbound";
import type { PublicChannelCode } from "../core";
import type { RealtimeSource } from "../../../realtime";

export type MessagingMessageRow = typeof schema.messagingMessages.$inferSelect;

export type MessageDirection = MessagingMessageRow["direction"];

export type MessageDeliveryConversation = Pick<
  typeof schema.messagingConversations.$inferSelect,
  "id" | "contactId" | "status" | "summary" | "reservationId" | "metadata"
> & {
  channelCode: PublicChannelCode;
};

export type MessageDeliveryChannel = Pick<typeof schema.messagingChannels.$inferSelect, "provider"> | null;

export type MessageDeliveryContext = {
  conversation: MessageDeliveryConversation;
  channel: MessageDeliveryChannel;
  channelConfig: Record<string, unknown> | null;
  publicSessionId: string | null;
  recipientPhone: string | null;
  recipientExternalId: string | null;
};

export type MessageAppendInput = {
  conversationId: string;
  direction: MessageDirection;
  role: string;
  content: string;
  payload?: Record<string, unknown> | null;
  externalMessageId?: string | null;
  status?: string;
  realtimeSource?: RealtimeSource;
  publicSessionId?: string | null;
};

export type MessagePersistTransport = OutboundDispatchResult;

export type OutboundMessageRecordInput = {
  conversationId: string;
  content: string;
  payload?: Record<string, unknown> | null;
  externalMessageId?: string | null;
  delivery: MessageDeliveryContext;
  transport: MessagePersistTransport;
};

export type OutboundMessageRetryInput = {
  existing: MessagingMessageRow;
  delivery: MessageDeliveryContext;
  transport: MessagePersistTransport;
};

export type MessageDeliveryEventInput = {
  conversationId: string;
  contactId: string;
  channelCode: PublicChannelCode;
  messageId: string;
  deliveryState: string;
  deliveryProvider: string | null;
  deliveryReason: string | null;
  publicSessionId: string | null;
};
