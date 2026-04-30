import { buildClosedConversationMetadata } from "../../../messaging/conversationState";
import { shouldRotateConversationSession } from "../../../messaging/conversationLifecycle";
import { clearPreferences } from "../../../messaging/conversationHelpers";
import { RESERVATION_DRAFT_KEY, SERVICE_CAPTURE_DRAFT_KEY } from "../core";
import {
  createConversation,
  findConversationByContactAndChannel,
  findConversationById,
  loadConversationBundle as loadConversationBundleRepository,
  loadConversationMessages as loadConversationMessagesRepository,
  loadConversationRotationReservation,
  listMessagingConversations as listMessagingConversationsRepository,
  mergeConversationMetadata as mergeConversationMetadataRepository,
  updateConversation as updateConversationRepository,
} from "./repository";
import type { PublicChannelCode } from "../core";
import type { ConversationBundle, ConversationListFilters } from "./types";
import { REALTIME_EVENTS, createRealtimeEnvelope, emitRealtimeEvent, type RealtimeSource } from "../../../realtime";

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

export async function resolveConversationPublicSessionId(conversationId: string) {
  const bundle = await loadConversationBundleRepository(conversationId);
  if (!bundle) return null;
  const { conversation, contact, identities } = bundle;

  if (contact) {
    const identity = identities.find(item => item.channelCode === conversation.channelCode) ?? identities[0] ?? null;
    return (
      getPublicSessionId(conversation.metadata ?? null) ||
      extractPublicSessionIdFromValue(contact.profile ?? null) ||
      extractPublicSessionIdFromValue(contact.notes ?? null) ||
      extractPublicSessionIdFromValue(identity?.metadata ?? null) ||
      extractPublicSessionIdFromValue(identity?.externalId ?? null)
    );
  }

  return getPublicSessionId(conversation.metadata ?? null);
}

export async function emitConversationSnapshot(conversationId: string, source: RealtimeSource) {
  const conversation = await findConversationById(conversationId);
  if (!conversation) return null;
  const publicSessionId = await resolveConversationPublicSessionId(conversation.id);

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

  return conversation;
}

export async function findOrCreateConversation(
  contactId: string,
  channelCode: PublicChannelCode,
  options?: { freshSessionOnStale?: boolean }
) {
  const existing = await findConversationByContactAndChannel(contactId, channelCode);
  if (existing) {
    const staleReservation = existing.reservationId ? await loadConversationRotationReservation(existing.reservationId) : null;
    const shouldRotate = options?.freshSessionOnStale !== false && shouldRotateConversationSession({
      conversation: {
        id: existing.id,
        status: existing.status,
        metadata: existing.metadata ?? null,
        reservationId: existing.reservationId ?? null,
      },
      reservation: staleReservation ?? null,
      now: new Date(),
    });

    if (!shouldRotate) return existing;

    const closedAt = new Date().toISOString();
    const rotatedMetadata = buildClosedConversationMetadata(existing.metadata ?? null, closedAt, "session_rotated");
    await updateConversationRepository(existing.id, {
      status: "resolved",
      metadata: rotatedMetadata,
      updatedAt: new Date(),
    });
  }

  const conversation = await createConversation({
    contactId,
    channelCode,
    status: "open",
    summary: "",
    metadata: null,
  });
  if (!conversation) throw new Error("conversation_insert_failed");
  return conversation;
}

export async function mergeConversationMetadata(conversationId: string, metadataPatch: Record<string, unknown>) {
  return mergeConversationMetadataRepository(conversationId, metadataPatch);
}

export async function loadConversationMessages(conversationId: string, limit = 8) {
  return loadConversationMessagesRepository(conversationId, limit);
}

export async function listMessagingConversations(limit = 50, filters?: ConversationListFilters) {
  return listMessagingConversationsRepository(limit, filters);
}

export async function getConversationBundle(conversationId: string): Promise<ConversationBundle | null> {
  return loadConversationBundleRepository(conversationId);
}

export async function updateConversationStatus(input: {
  conversationId: string;
  status: string;
  summary?: string | null;
  clearReservationDraft?: boolean;
  source?: RealtimeSource;
}) {
  const conversation = await findConversationById(input.conversationId);
  if (!conversation) throw new Error("conversation_not_found");

  const shouldClearDraft = input.clearReservationDraft ? input.status !== "needs_human" : false;
  if (shouldClearDraft) {
    await clearPreferences(conversation.contactId, [RESERVATION_DRAFT_KEY]);
    await clearPreferences(conversation.contactId, [SERVICE_CAPTURE_DRAFT_KEY]);
  }

  const nextMetadata = {
    ...(conversation.metadata ?? {}),
    statusUpdatedAt: new Date().toISOString(),
    statusUpdatedSource: input.source ?? "central",
    ...(input.status === "needs_human"
      ? {
          handoffRequestedAt: new Date().toISOString(),
        }
      : shouldClearDraft
        ? {
            handbackAt: new Date().toISOString(),
          }
        : {}),
  };

  await updateConversationRepository(conversation.id, {
    status: input.status,
    summary: input.summary ?? conversation.summary,
    metadata: nextMetadata,
    updatedAt: new Date(),
  });

  await emitConversationSnapshot(conversation.id, input.source ?? "central");

  return {
    conversationId: conversation.id,
    status: input.status,
  };
}
