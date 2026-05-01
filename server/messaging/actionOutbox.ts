import { eq, sql } from "drizzle-orm";
import { db, schema } from "../db";
import {
  buildOutboxEnqueueDraft,
  claimOutboxItem,
  completeOutboxItem,
  deadLetterOutboxItem,
  drainOutbox,
  failOutboxItem,
  findOutboxItemByDedupeKey,
  isDuplicateOutboxInsertError,
  loadDueOutboxItems,
  normalizeOutboxDedupeKey,
  type OutboxDrainInput,
  type OutboxHandlerResult,
} from "../modules/outbox";

export type MessagingActionOutboxStatus = "queued" | "processing" | "sent" | "failed" | "dead";

export type MessagingActionOutboxRow = typeof schema.messagingActionOutbox.$inferSelect;

export type MessagingActionOutboxHandlerResult = OutboxHandlerResult;

export function normalizeMessagingActionOutboxDedupeKey(dedupeKey?: string | null) {
  return normalizeOutboxDedupeKey(dedupeKey);
}

function affectedRows(result: unknown): number | null {
  const candidate = Array.isArray(result) ? result[0] : result;
  if (!candidate || typeof candidate !== "object") return null;
  const value = (candidate as { affectedRows?: unknown; rowsAffected?: unknown }).affectedRows
    ?? (candidate as { affectedRows?: unknown; rowsAffected?: unknown }).rowsAffected;
  return typeof value === "number" ? value : null;
}

export async function enqueueMessagingActionOutbox(input: {
  actionType: string;
  payload?: Record<string, unknown> | null;
  dedupeKey?: string | null;
  availableAt?: Date | string | null;
}) {
  const draft = buildOutboxEnqueueDraft(input);
  const dedupeKey = draft.dedupeKey;
  if (dedupeKey) {
    const existing = await findOutboxItemByDedupeKey(dedupeKey);
    if (existing) return existing;
  }

  let inserted: Array<{ id?: string | null }>;
  try {
    inserted = await db
      .insert(schema.messagingActionOutbox)
      .values({
        id: draft.id,
        actionType: draft.actionType,
        status: draft.status,
        dedupeKey: draft.dedupeKey,
        payload: draft.payload,
        attemptCount: draft.attemptCount,
        lastError: draft.lastError,
        availableAt: draft.availableAt ?? sql`CURRENT_TIMESTAMP`,
        processedAt: draft.processedAt,
      })
      .$returningId();
  } catch (error) {
    if (dedupeKey && isDuplicateOutboxInsertError(error)) {
      const existing = await findOutboxItemByDedupeKey(dedupeKey);
      if (existing) return existing;
    }
    throw error;
  }

  const id = inserted[0]?.id ?? null;
  if (!id) throw new Error("messaging_action_outbox_insert_failed");
  const rows = await db.select().from(schema.messagingActionOutbox).where(eq(schema.messagingActionOutbox.id, id)).limit(1);
  return rows[0] ?? null;
}

export async function loadDueMessagingActionOutbox(input?: {
  actionType?: string | string[] | null;
  limit?: number;
}) {
  return loadDueOutboxItems(input);
}

export async function claimMessagingActionOutboxItem(id: string) {
  return claimOutboxItem(id);
}

export async function completeMessagingActionOutboxItem(id: string) {
  return completeOutboxItem(id);
}

export async function failMessagingActionOutboxItem(id: string, error: string, retryAfterMs = 5 * 60 * 1000) {
  return failOutboxItem(id, error, retryAfterMs);
}

export async function deadLetterMessagingActionOutboxItem(id: string, error: string) {
  return deadLetterOutboxItem(id, error);
}

export async function drainMessagingActionOutbox(input: OutboxDrainInput) {
  return drainOutbox(input);
}
