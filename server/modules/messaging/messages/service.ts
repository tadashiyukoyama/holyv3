import { REALTIME_EVENTS, createRealtimeEnvelope, emitRealtimeEvent, type RealtimeSource } from "../../../realtime";
import { findConversationById } from "../conversations/repository";
import { findMessageByExternalId, findMessageById, insertMessage, listConversationMessages, touchConversationAfterMessage, updateMessage } from "./repository";
import type {
  MessageAppendInput,
  MessageDeliveryContext,
  MessageDeliveryEventInput,
  MessagingMessageRow,
  OutboundMessageRecordInput,
  OutboundMessageRetryInput,
} from "./types";

function getPublicSessionId(metadata?: Record<string, unknown> | null) {
  if (!metadata) return null;
  const candidates = [metadata.publicSessionId, metadata.sessionId, metadata.siteSessionId];
  for (const candidate of candidates) {
    if (typeof candidate === "string" && candidate.trim()) {
      return candidate.trim();
    }
  }
  return null;
}

function extractPublicSessionIdFromValue(value: unknown) {
  if (value == null) return null;
  if (typeof value === "string") {
    const trimmed = value.trim();
    if (!trimmed) return null;
    try {
      const parsed = JSON.parse(trimmed);
      if (parsed && typeof parsed === "object") {
        return getPublicSessionId(parsed as Record<string, unknown>);
      }
    } catch {
      // ignore plain text that is not JSON
    }
    return trimmed.startsWith("hw_") ? trimmed : null;
  }
  if (typeof value === "object") {
    return getPublicSessionId(value as Record<string, unknown>);
  }
  return null;
}

export function isDuplicateMessageError(error: unknown, depth = 0): boolean {
  if (!error || depth > 4) return false;
  if (typeof error !== "object") return false;
  const candidate = error as {
    code?: unknown;
    errno?: unknown;
    cause?: unknown;
    message?: unknown;
    sqlMessage?: unknown;
  };
  if (candidate.code === "ER_DUP_ENTRY" || candidate.errno === 1062) return true;
  const message = `${typeof candidate.message === "string" ? candidate.message : ""} ${typeof candidate.sqlMessage === "string" ? candidate.sqlMessage : ""}`;
  if (message.includes("Duplicate entry") || message.includes("ER_DUP_ENTRY")) return true;
  return isDuplicateMessageError(candidate.cause, depth + 1);
}

export function isSyntheticTestOutboundPayload(payload?: Record<string, unknown> | null) {
  const source = typeof payload?.source === "string" ? payload.source.trim() : "";
  return source === "whatsapp_test" || payload?.synthetic === true;
}

export function isRetryableOutboundStatus(status: unknown) {
  const normalized = `${status ?? ""}`.trim().toLowerCase();
  return normalized === "failed" || normalized === "queued";
}

export function getOutboundMessageRetryState(existing: MessagingMessageRow) {
  if (existing.direction !== "outbound" || existing.role !== "restaurant") {
    throw new Error("message_not_retryable");
  }
  if (!isRetryableOutboundStatus(existing.status)) {
    throw new Error("message_not_retryable");
  }

  const existingPayload = existing.payload as Record<string, unknown> | null;
  const retryCount = readDeliveryRetryCount(existingPayload);
  const nextAvailableAtRaw = existingPayload?.deliveryRetryNextAvailableAt;
  const nextAvailableAt =
    typeof nextAvailableAtRaw === "string" && nextAvailableAtRaw.trim()
      ? new Date(nextAvailableAtRaw)
      : null;

  return {
    retryCount,
    nextAvailableAt,
    maxAttempts: 5,
  };
}

function readDeliveryRetryCount(payload?: Record<string, unknown> | null) {
  const raw = payload?.deliveryRetryCount;
  const value = typeof raw === "number" ? raw : typeof raw === "string" ? Number(raw) : 0;
  return Number.isFinite(value) && value > 0 ? Math.floor(value) : 0;
}

function isTransientDeliveryFailure(reason: string | null) {
  if (!reason) return false;
  if (reason === "transport_unreachable") return true;
  const match = reason.match(/^transport_http_(\d{3})$/);
  if (!match) return false;
  const status = Number(match[1]);
  return status === 429 || status >= 500;
}

function buildRetryBackoffMetadata(params: {
  deliveryState: string;
  deliveryReason: string | null;
  retryCount: number;
  now: Date;
}) {
  if (!isRetryableOutboundStatus(params.deliveryState)) return {};
  const transient = isTransientDeliveryFailure(params.deliveryReason);
  if (!transient) {
    return {
      deliveryPermanentFailure: true,
    };
  }

  const baseBackoffMs = 60_000;
  const maxBackoffMs = 15 * 60_000;
  const backoffMs = Math.min(baseBackoffMs * 2 ** Math.max(0, params.retryCount - 1), maxBackoffMs);
  return {
    deliveryRetryBackoffMs: backoffMs,
    deliveryRetryNextAvailableAt: new Date(params.now.getTime() + backoffMs).toISOString(),
    deliveryPermanentFailure: false,
  };
}

export function stripDeliveryMetadata(payload?: Record<string, unknown> | null) {
  if (!payload) return null;
  const next = { ...payload };
  delete next.deliveryState;
  delete next.deliveryProvider;
  delete next.deliveryReason;
  delete next.deliveryAck;
  delete next.deliveryProviderError;
  delete next.deliveryRetryNextAvailableAt;
  delete next.deliveryRetryBackoffMs;
  delete next.deliveryPermanentFailure;
  delete next.deliveryRetriedAt;
  delete next.deliveryRetryCount;
  delete next.retryOfMessageId;
  return next;
}

function emitDeliveryChangedEvent(input: MessageDeliveryEventInput) {
  emitRealtimeEvent(REALTIME_EVENTS.deliveryChanged, {
    ...createRealtimeEnvelope("central"),
    ...input,
  });
}

export async function loadMessageByExternalId(externalMessageId: string) {
  return findMessageByExternalId(externalMessageId);
}

export async function loadMessageById(messageId: string) {
  return findMessageById(messageId);
}

export async function loadConversationMessages(conversationId: string, limit = 8) {
  return listConversationMessages(conversationId, limit);
}

export async function appendMessage(params: MessageAppendInput) {
  const externalMessageId = params.externalMessageId?.trim() ?? null;

  try {
    const message = await insertMessage({
      ...params,
      externalMessageId,
    });
    if (!message) throw new Error("message_not_found");

    await touchConversationAfterMessage(params.conversationId, params.direction);
    const conversation = await findConversationById(params.conversationId);
    const publicSessionId = params.publicSessionId ? getPublicSessionId(conversation?.metadata ?? null) : null;
    const source = params.realtimeSource ?? "system";

    if (conversation) {
      emitRealtimeEvent(REALTIME_EVENTS.messageCreated, {
        ...createRealtimeEnvelope(source),
        conversationId: conversation.id,
        contactId: conversation.contactId,
        channelCode: conversation.channelCode,
        messageId: message.id,
        direction: message.direction as "inbound" | "outbound" | "internal",
        role: message.role,
        content: message.content,
        status: message.status,
        externalMessageId: message.externalMessageId ?? null,
        publicSessionId,
      });

      emitRealtimeEvent(REALTIME_EVENTS.conversationUpdated, {
        ...createRealtimeEnvelope(source),
        conversationId: conversation.id,
        contactId: conversation.contactId,
        channelCode: conversation.channelCode,
        status: conversation.status,
        summary: conversation.summary,
        reservationId: conversation.reservationId ?? null,
        publicSessionId,
      });
    }

    return message;
  } catch (error) {
    if (externalMessageId && isDuplicateMessageError(error)) {
      const existing = await findMessageByExternalId(externalMessageId);
      if (existing) return existing;
    }
    throw error;
  }
}

export async function recordPublicOutboundMessage(input: OutboundMessageRecordInput) {
  const externalMessageId = input.externalMessageId?.trim() ?? null;
  if (externalMessageId) {
    const existing = await findMessageByExternalId(externalMessageId);
    if (existing) return existing;
  }

  const payload = {
    ...(input.payload ?? {}),
    channelCode: input.delivery.conversation.channelCode,
    publicSessionId: input.delivery.publicSessionId,
    deliveryState: input.transport.deliveryState,
    deliveryProvider: input.transport.deliveryProvider,
    deliveryReason: input.transport.deliveryReason,
    deliveryAck: input.transport.transportAck,
    deliveryProviderError: input.transport.providerError,
    deliveryRetryCount: 0,
    ...buildRetryBackoffMetadata({
      deliveryState: input.transport.deliveryState,
      deliveryReason: input.transport.deliveryReason,
      retryCount: 1,
      now: new Date(),
    }),
  };

  const message = await appendMessage({
    conversationId: input.conversationId,
    direction: "outbound",
    role: "restaurant",
    content: input.content,
    payload,
    externalMessageId,
    status: input.transport.deliveryState,
    realtimeSource: "central",
    publicSessionId: input.delivery.publicSessionId,
  });

  emitDeliveryChangedEvent({
    conversationId: input.delivery.conversation.id,
    contactId: input.delivery.conversation.contactId,
    channelCode: input.delivery.conversation.channelCode,
    messageId: message.id,
    deliveryState: input.transport.deliveryState,
    deliveryProvider: input.transport.deliveryProvider,
    deliveryReason: input.transport.deliveryReason,
    publicSessionId: input.delivery.publicSessionId,
  });

  return message;
}

export async function retryPublicOutboundMessage(input: OutboundMessageRetryInput) {
  const existing = input.existing;
  const retryState = getOutboundMessageRetryState(existing);
  if (retryState.retryCount >= retryState.maxAttempts) {
    throw new Error("message_retry_limit_reached");
  }

  const now = new Date();
  if (
    retryState.nextAvailableAt &&
    !Number.isNaN(retryState.nextAvailableAt.getTime()) &&
    retryState.nextAvailableAt.getTime() > now.getTime()
  ) {
    throw new Error("message_retry_backoff_active");
  }

  const payload = {
    ...(stripDeliveryMetadata(existing.payload) ?? {}),
    channelCode: input.delivery.conversation.channelCode,
    deliveryState: input.transport.deliveryState,
    deliveryProvider: input.transport.deliveryProvider,
    deliveryReason: input.transport.deliveryReason,
    deliveryAck: input.transport.transportAck,
    deliveryProviderError: input.transport.providerError,
    deliveryRetriedAt: now.toISOString(),
    deliveryRetryCount: retryState.retryCount + 1,
    retryOfMessageId: existing.id,
    ...buildRetryBackoffMetadata({
      deliveryState: input.transport.deliveryState,
      deliveryReason: input.transport.deliveryReason,
      retryCount: retryState.retryCount + 1,
      now,
    }),
  };

  await updateMessage(existing.id, {
    status: input.transport.deliveryState,
    payload,
  });

  const updated = await findMessageById(existing.id);
  if (!updated) throw new Error("message_not_found");

  emitDeliveryChangedEvent({
    conversationId: input.delivery.conversation.id,
    contactId: input.delivery.conversation.contactId,
    channelCode: input.delivery.conversation.channelCode,
    messageId: updated.id,
    deliveryState: input.transport.deliveryState,
    deliveryProvider: input.transport.deliveryProvider,
    deliveryReason: input.transport.deliveryReason,
    publicSessionId: input.delivery.publicSessionId,
  });

  return updated;
}
