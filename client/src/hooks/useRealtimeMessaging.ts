import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { io } from "socket.io-client";
import type {
  ChannelStatusChangedEvent,
  ConversationUpdatedEvent,
  DeliveryChangedEvent,
  HandoffRequestedEvent,
  MessageCreatedEvent,
} from "@shared/realtime";
import { REALTIME_EVENTS } from "@shared/realtime";

const INVALIDATION_KEYS = [
  ["messaging_status"],
  ["messaging_channels"],
  ["messaging_conversations"],
  ["messaging_bundle"],
  ["messaging_alerts"],
  ["manager_tasks"],
  ["manager_documents"],
  ["manager_contacts"],
];

type UseRealtimeMessagingOptions = {
  onMessageCreated?: (event: MessageCreatedEvent) => void;
};

function eventTimestamp(event: { at?: string | null }) {
  return typeof event.at === "string" && event.at.trim() ? event.at : new Date().toISOString();
}

export function useRealtimeMessaging(options?: UseRealtimeMessagingOptions) {
  const queryClient = useQueryClient();
  const optionsRef = useRef(options);
  const [connected, setConnected] = useState(false);
  const [lastEventAt, setLastEventAt] = useState<string | null>(null);

  useEffect(() => {
    optionsRef.current = options;
  }, [options]);

  useEffect(() => {
    if (typeof window === "undefined") return;

    const socket = io(window.location.origin, {
      transports: ["websocket", "polling"],
    });

    const invalidateAll = () => {
      for (const queryKey of INVALIDATION_KEYS) {
        queryClient.invalidateQueries({ queryKey });
      }
    };

    const patchMessageCreated = (event: MessageCreatedEvent) => {
      const at = eventTimestamp(event);

      queryClient.setQueriesData({ queryKey: ["messaging_bundle"] }, (oldData: any) => {
        if (!oldData?.conversation || oldData.conversation.id !== event.conversationId) return oldData;
        const messages = Array.isArray(oldData.messages) ? oldData.messages : [];
        if (messages.some((message: any) => message.id === event.messageId)) return oldData;

        return {
          ...oldData,
          conversation: {
            ...oldData.conversation,
            lastMessageAt: at,
            lastIncomingAt: event.direction === "inbound" ? at : oldData.conversation.lastIncomingAt,
            lastOutgoingAt: event.direction === "outbound" ? at : oldData.conversation.lastOutgoingAt,
          },
          messages: [
            ...messages,
            {
              id: event.messageId,
              conversationId: event.conversationId,
              direction: event.direction,
              role: event.role,
              externalMessageId: event.externalMessageId,
              content: event.content,
              payload: {
                channelCode: event.channelCode,
                publicSessionId: event.publicSessionId,
              },
              status: event.status,
              createdAt: at,
            },
          ],
        };
      });

      queryClient.setQueriesData({ queryKey: ["messaging_conversations"] }, (oldData: any) => {
        if (!oldData || !Array.isArray(oldData.conversations)) return oldData;

        return {
          ...oldData,
          conversations: oldData.conversations
            .map((conversation: any) => {
              if (conversation.id !== event.conversationId) return conversation;
              return {
                ...conversation,
                lastMessageAt: at,
                lastIncomingAt: event.direction === "inbound" ? at : conversation.lastIncomingAt,
                lastOutgoingAt: event.direction === "outbound" ? at : conversation.lastOutgoingAt,
                hasUnreadInbound: event.direction === "inbound" ? true : conversation.hasUnreadInbound,
                hasFailedOutbound: event.direction === "outbound" && event.status === "failed" ? true : conversation.hasFailedOutbound,
                hasQueuedOutbound: event.direction === "outbound" && event.status === "queued" ? true : conversation.hasQueuedOutbound,
              };
            })
            .sort((left: any, right: any) => new Date(right.lastMessageAt || 0).getTime() - new Date(left.lastMessageAt || 0).getTime()),
        };
      });
    };

    const noteEvent = (
      event: MessageCreatedEvent | ConversationUpdatedEvent | HandoffRequestedEvent | DeliveryChangedEvent | ChannelStatusChangedEvent
    ) => {
      setLastEventAt(eventTimestamp(event));
    };

    const handleMessageCreated = (event: MessageCreatedEvent) => {
      try {
        noteEvent(event);
        patchMessageCreated(event);
        optionsRef.current?.onMessageCreated?.(event);
      } finally {
        invalidateAll();
      }
    };

    const handleConnect = () => setConnected(true);
    const handleDisconnect = () => setConnected(false);
    const handleGenericEvent = (
      event: ConversationUpdatedEvent | HandoffRequestedEvent | DeliveryChangedEvent | ChannelStatusChangedEvent
    ) => {
      noteEvent(event);
      invalidateAll();
    };

    socket.on("connect", handleConnect);
    socket.on("disconnect", handleDisconnect);
    socket.on(REALTIME_EVENTS.messageCreated, handleMessageCreated);
    socket.on(REALTIME_EVENTS.conversationUpdated, handleGenericEvent);
    socket.on(REALTIME_EVENTS.handoffRequested, handleGenericEvent);
    socket.on(REALTIME_EVENTS.deliveryChanged, handleGenericEvent);
    socket.on(REALTIME_EVENTS.channelStatusChanged, handleGenericEvent);

    return () => {
      socket.off("connect", handleConnect);
      socket.off("disconnect", handleDisconnect);
      socket.off(REALTIME_EVENTS.messageCreated, handleMessageCreated);
      socket.off(REALTIME_EVENTS.conversationUpdated, handleGenericEvent);
      socket.off(REALTIME_EVENTS.handoffRequested, handleGenericEvent);
      socket.off(REALTIME_EVENTS.deliveryChanged, handleGenericEvent);
      socket.off(REALTIME_EVENTS.channelStatusChanged, handleGenericEvent);
      socket.disconnect();
    };
  }, [queryClient]);

  return { connected, lastEventAt };
}
