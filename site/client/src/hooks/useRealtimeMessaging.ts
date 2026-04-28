import { useEffect, useRef } from "react";
import { io } from "socket.io-client";
import {
  REALTIME_EVENTS,
  type ChannelStatusChangedEvent,
  type ConversationUpdatedEvent,
  type DeliveryChangedEvent,
  type HandoffRequestedEvent,
  type MessageCreatedEvent,
} from "@shared/realtime";

type RealtimeHandlers = {
  onMessageCreated?: (event: MessageCreatedEvent) => void;
  onConversationUpdated?: (event: ConversationUpdatedEvent) => void;
  onHandoffRequested?: (event: HandoffRequestedEvent) => void;
  onDeliveryChanged?: (event: DeliveryChangedEvent) => void;
  onChannelStatusChanged?: (event: ChannelStatusChangedEvent) => void;
};

export function usePublicRealtimeMessaging(realtimeUrl: string | null | undefined, publicSessionId: string | null | undefined, handlers: RealtimeHandlers) {
  const handlersRef = useRef(handlers);

  handlersRef.current = handlers;

  useEffect(() => {
    if (!realtimeUrl || !publicSessionId) return;
    if (typeof window === "undefined") return;

    const socket = io(realtimeUrl, {
      transports: ["websocket", "polling"],
    });

    const isCurrentSession = (sessionId?: string | null) => sessionId === publicSessionId;

    const onMessageCreated = (event: MessageCreatedEvent) => {
      if (!isCurrentSession(event.publicSessionId)) return;
      handlersRef.current.onMessageCreated?.(event);
    };
    const onConversationUpdated = (event: ConversationUpdatedEvent) => {
      if (!isCurrentSession(event.publicSessionId)) return;
      handlersRef.current.onConversationUpdated?.(event);
    };
    const onHandoffRequested = (event: HandoffRequestedEvent) => {
      if (!isCurrentSession(event.publicSessionId)) return;
      handlersRef.current.onHandoffRequested?.(event);
    };
    const onDeliveryChanged = (event: DeliveryChangedEvent) => {
      if (!isCurrentSession(event.publicSessionId)) return;
      handlersRef.current.onDeliveryChanged?.(event);
    };
    const onChannelStatusChanged = (event: ChannelStatusChangedEvent) => {
      handlersRef.current.onChannelStatusChanged?.(event);
    };

    socket.on(REALTIME_EVENTS.messageCreated, onMessageCreated);
    socket.on(REALTIME_EVENTS.conversationUpdated, onConversationUpdated);
    socket.on(REALTIME_EVENTS.handoffRequested, onHandoffRequested);
    socket.on(REALTIME_EVENTS.deliveryChanged, onDeliveryChanged);
    socket.on(REALTIME_EVENTS.channelStatusChanged, onChannelStatusChanged);

    return () => {
      socket.off(REALTIME_EVENTS.messageCreated, onMessageCreated);
      socket.off(REALTIME_EVENTS.conversationUpdated, onConversationUpdated);
      socket.off(REALTIME_EVENTS.handoffRequested, onHandoffRequested);
      socket.off(REALTIME_EVENTS.deliveryChanged, onDeliveryChanged);
      socket.off(REALTIME_EVENTS.channelStatusChanged, onChannelStatusChanged);
      socket.disconnect();
    };
  }, [publicSessionId, realtimeUrl]);
}

