import { and, desc, eq, inArray, like, or } from "drizzle-orm";
import { db, schema } from "../../../db";
import { findContactById } from "../contacts/repository";
import type { PublicChannelCode } from "../core";
import type {
  ConversationBundle,
  ConversationListFilters,
  ConversationListRow,
  ConversationRotationReservation,
  ConversationRow,
} from "./types";

export async function findConversationByContactAndChannel(contactId: string, channelCode: PublicChannelCode): Promise<ConversationRow | null> {
  const rows = await db
    .select()
    .from(schema.messagingConversations)
    .where(and(eq(schema.messagingConversations.contactId, contactId), eq(schema.messagingConversations.channelCode, channelCode)))
    .orderBy(desc(schema.messagingConversations.lastMessageAt), desc(schema.messagingConversations.createdAt))
    .limit(1);
  return rows[0] ?? null;
}

export async function findConversationById(conversationId: string): Promise<ConversationRow | null> {
  const rows = await db.select().from(schema.messagingConversations).where(eq(schema.messagingConversations.id, conversationId)).limit(1);
  return rows[0] ?? null;
}

export async function loadConversationRotationReservation(reservationId: string): Promise<ConversationRotationReservation | null> {
  const rows = await db
    .select({
      status: schema.reservations.status,
      reservationDate: schema.reservations.reservationDate,
      reservationTime: schema.reservations.reservationTime,
    })
    .from(schema.reservations)
    .where(eq(schema.reservations.id, reservationId))
    .limit(1);
  return rows[0] ?? null;
}

export async function createConversation(input: {
  contactId: string;
  channelCode: PublicChannelCode;
  status?: string;
  summary?: string | null;
  metadata?: Record<string, unknown> | null;
}) {
  const inserted = await db
    .insert(schema.messagingConversations)
    .values({
      contactId: input.contactId,
      channelCode: input.channelCode,
      status: input.status ?? "open",
      summary: input.summary ?? "",
      metadata: input.metadata ?? null,
    })
    .$returningId();

  const conversationId = inserted[0]?.id;
  if (!conversationId) throw new Error("conversation_insert_failed");
  return findConversationById(conversationId);
}

export async function updateConversation(conversationId: string, patch: Partial<ConversationRow>) {
  await db.update(schema.messagingConversations).set(patch).where(eq(schema.messagingConversations.id, conversationId));
}

export async function mergeConversationMetadata(conversationId: string, metadataPatch: Record<string, unknown>) {
  const conversation = await findConversationById(conversationId);
  if (!conversation) return null;

  const nextMetadata = {
    ...(conversation.metadata ?? {}),
    ...metadataPatch,
  };

  await updateConversation(conversationId, {
    metadata: nextMetadata,
    updatedAt: new Date(),
  });

  return nextMetadata;
}

export async function loadConversationMessages(conversationId: string, limit = 8) {
  const rows = await db
    .select()
    .from(schema.messagingMessages)
    .where(eq(schema.messagingMessages.conversationId, conversationId))
    .orderBy(desc(schema.messagingMessages.createdAt))
    .limit(limit);
  return rows.reverse();
}

export async function listMessagingConversations(limit = 50, filters?: ConversationListFilters): Promise<ConversationListRow[]> {
  const query = filters?.q?.trim();
  const channelCode = filters?.channelCode;
  const status = filters?.status;
  const operationalStatus = status === "unread" || status === "delivery_failed" || status === "delivery_queued" ? status : null;
  const conversationStatus = operationalStatus ? null : status;

  const clauses = [] as any[];
  if (channelCode) clauses.push(eq(schema.messagingConversations.channelCode, channelCode));
  if (conversationStatus) clauses.push(eq(schema.messagingConversations.status, conversationStatus));
  if (query) {
    clauses.push(
      or(
        like(schema.messagingConversations.summary, `%${query}%`),
        like(schema.messagingConversations.channelCode, `%${query}%`),
        like(schema.messagingContacts.displayName, `%${query}%`)
      )
    );
  }

  const selection = {
    id: schema.messagingConversations.id,
    contactId: schema.messagingConversations.contactId,
    channelCode: schema.messagingConversations.channelCode,
    status: schema.messagingConversations.status,
    serviceSector: schema.messagingConversations.serviceSector,
    priority: schema.messagingConversations.priority,
    summary: schema.messagingConversations.summary,
    assignedUserId: schema.messagingConversations.assignedUserId,
    reservationId: schema.messagingConversations.reservationId,
    lastMessageAt: schema.messagingConversations.lastMessageAt,
    lastIncomingAt: schema.messagingConversations.lastIncomingAt,
    lastOutgoingAt: schema.messagingConversations.lastOutgoingAt,
    updatedAt: schema.messagingConversations.updatedAt,
    contactDisplayName: schema.messagingContacts.displayName,
    contactPhone: schema.messagingContacts.phone,
    contactEmail: schema.messagingContacts.email,
  };

  const queryBuilder = db
    .select(selection)
    .from(schema.messagingConversations)
    .leftJoin(schema.messagingContacts, eq(schema.messagingConversations.contactId, schema.messagingContacts.id));

  const fetchLimit = operationalStatus ? Math.max(limit * 4, 100) : limit;
  const rows = clauses.length
    ? await queryBuilder.where(and(...clauses)).orderBy(desc(schema.messagingConversations.lastMessageAt), desc(schema.messagingConversations.updatedAt)).limit(fetchLimit)
    : await queryBuilder.orderBy(desc(schema.messagingConversations.lastMessageAt), desc(schema.messagingConversations.updatedAt)).limit(fetchLimit);

  const conversationIds = rows.map(row => row.id).filter(Boolean);
  const deliveryRows = conversationIds.length
    ? await db
        .select({
          conversationId: schema.messagingMessages.conversationId,
          status: schema.messagingMessages.status,
        })
        .from(schema.messagingMessages)
        .where(
          and(
            inArray(schema.messagingMessages.conversationId, conversationIds),
            eq(schema.messagingMessages.direction, "outbound"),
            inArray(schema.messagingMessages.status, ["failed", "queued"])
          )
        )
    : [];
  const failedConversationIds = new Set(deliveryRows.filter(row => row.status === "failed").map(row => row.conversationId));
  const queuedConversationIds = new Set(deliveryRows.filter(row => row.status === "queued").map(row => row.conversationId));

  const enrichedRows = rows.map(row => {
    const lastIncomingAt = row.lastIncomingAt ? new Date(row.lastIncomingAt).toISOString() : null;
    const lastOutgoingAt = row.lastOutgoingAt ? new Date(row.lastOutgoingAt).toISOString() : null;
    return {
      ...row,
      hasUnreadInbound: Boolean(lastIncomingAt && (!lastOutgoingAt || lastIncomingAt > lastOutgoingAt)),
      hasFailedOutbound: failedConversationIds.has(row.id),
      hasQueuedOutbound: queuedConversationIds.has(row.id),
    };
  });

  const filteredRows = operationalStatus === "unread"
    ? enrichedRows.filter(row => row.hasUnreadInbound)
    : operationalStatus === "delivery_failed"
      ? enrichedRows.filter(row => row.hasFailedOutbound)
      : operationalStatus === "delivery_queued"
        ? enrichedRows.filter(row => row.hasQueuedOutbound)
        : enrichedRows;

  return filteredRows.slice(0, limit);
}

export async function loadConversationBundle(conversationId: string): Promise<ConversationBundle | null> {
  const conversation = await findConversationById(conversationId);
  if (!conversation) return null;

  const contact = await findContactById(conversation.contactId);
  const identities = await db.select().from(schema.messagingChannelIdentities).where(eq(schema.messagingChannelIdentities.contactId, conversation.contactId)).orderBy(desc(schema.messagingChannelIdentities.updatedAt));
  const preferences = await db.select().from(schema.messagingPreferences).where(eq(schema.messagingPreferences.contactId, conversation.contactId)).orderBy(desc(schema.messagingPreferences.updatedAt));
  const messages = await db.select().from(schema.messagingMessages).where(eq(schema.messagingMessages.conversationId, conversation.id)).orderBy(schema.messagingMessages.createdAt);
  const alerts = await db.select().from(schema.messagingAlerts).where(eq(schema.messagingAlerts.conversationId, conversation.id)).orderBy(desc(schema.messagingAlerts.createdAt));

  return { conversation, contact, identities, preferences, messages, alerts };
}
