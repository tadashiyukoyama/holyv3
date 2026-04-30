import { desc, eq } from "drizzle-orm";
import { db, schema } from "../../../db";
import type { MessageAppendInput, MessagingMessageRow, MessageDirection } from "./types";

export async function findMessageByExternalId(externalMessageId: string): Promise<MessagingMessageRow | null> {
  const normalizedExternalId = externalMessageId.trim();
  if (!normalizedExternalId) return null;
  const rows = await db
    .select()
    .from(schema.messagingMessages)
    .where(eq(schema.messagingMessages.externalMessageId, normalizedExternalId))
    .limit(1);
  return rows[0] ?? null;
}

export async function findMessageById(messageId: string): Promise<MessagingMessageRow | null> {
  const normalizedMessageId = messageId.trim();
  if (!normalizedMessageId) return null;
  const rows = await db
    .select()
    .from(schema.messagingMessages)
    .where(eq(schema.messagingMessages.id, normalizedMessageId))
    .limit(1);
  return rows[0] ?? null;
}

export async function listConversationMessages(conversationId: string, limit = 8): Promise<MessagingMessageRow[]> {
  const rows = await db
    .select()
    .from(schema.messagingMessages)
    .where(eq(schema.messagingMessages.conversationId, conversationId))
    .orderBy(desc(schema.messagingMessages.createdAt))
    .limit(limit);
  return rows.reverse();
}

export async function insertMessage(input: MessageAppendInput) {
  const inserted = await db
    .insert(schema.messagingMessages)
    .values({
      conversationId: input.conversationId,
      direction: input.direction,
      role: input.role,
      externalMessageId: input.externalMessageId?.trim() || null,
      content: input.content,
      payload: input.payload ?? null,
      status: input.status ?? (input.direction === "outbound" ? "sent" : "received"),
    })
    .$returningId();

  const messageId = inserted[0]?.id;
  if (!messageId) throw new Error("message_insert_failed");
  return findMessageById(messageId);
}

export async function updateMessage(messageId: string, patch: Partial<MessagingMessageRow>) {
  await db.update(schema.messagingMessages).set(patch).where(eq(schema.messagingMessages.id, messageId));
}

export async function touchConversationAfterMessage(conversationId: string, direction: MessageDirection) {
  const now = new Date();
  const patch: Record<string, unknown> = { lastMessageAt: now, updatedAt: now };
  if (direction === "inbound") patch.lastIncomingAt = now;
  if (direction === "outbound") patch.lastOutgoingAt = now;

  await db.update(schema.messagingConversations).set(patch).where(eq(schema.messagingConversations.id, conversationId));
}
