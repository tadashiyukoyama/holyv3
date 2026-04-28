import { and, asc, eq, inArray, lte, or, sql } from "drizzle-orm";
import { createHash, randomUUID } from "node:crypto";
import { db, schema } from "../db";

export type MessagingActionOutboxStatus = "queued" | "processing" | "sent" | "failed" | "dead";

export type MessagingActionOutboxRow = typeof schema.messagingActionOutbox.$inferSelect;

export type MessagingActionOutboxHandlerResult = {
  ok: boolean;
  error?: string | null;
  retryAfterMs?: number | null;
};

const OUTBOX_DEDUPE_KEY_MAX_LENGTH = 191;

function isDuplicateKeyError(error: unknown, depth = 0): boolean {
  if (!error || depth > 4 || typeof error !== "object") return false;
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
  return isDuplicateKeyError(candidate.cause, depth + 1);
}

async function loadMessagingActionOutboxByDedupeKey(dedupeKey: string) {
  const rows = await db
    .select()
    .from(schema.messagingActionOutbox)
    .where(eq(schema.messagingActionOutbox.dedupeKey, dedupeKey))
    .limit(1);
  return rows[0] ?? null;
}

export function normalizeMessagingActionOutboxDedupeKey(dedupeKey?: string | null) {
  const normalized = dedupeKey?.trim() || null;
  if (!normalized) return null;
  if (normalized.length <= OUTBOX_DEDUPE_KEY_MAX_LENGTH) return normalized;

  const digest = createHash("sha256").update(normalized, "utf8").digest("hex");
  const suffix = `:h:${digest}`;
  const prefixLength = Math.max(0, OUTBOX_DEDUPE_KEY_MAX_LENGTH - suffix.length);
  return `${normalized.slice(0, prefixLength)}${suffix}`;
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
  const availableAt = input.availableAt ? new Date(input.availableAt) : sql`CURRENT_TIMESTAMP`;
  const dedupeKey = normalizeMessagingActionOutboxDedupeKey(input.dedupeKey);
  if (dedupeKey) {
    const existing = await loadMessagingActionOutboxByDedupeKey(dedupeKey);
    if (existing) return existing;
  }

  let inserted: Array<{ id?: string | null }>;
  try {
    inserted = await db
      .insert(schema.messagingActionOutbox)
      .values({
        id: randomUUID(),
        actionType: input.actionType,
        status: "queued",
        dedupeKey,
        payload: input.payload ?? null,
        attemptCount: 0,
        lastError: null,
        availableAt,
        processedAt: null,
      })
      .$returningId();
  } catch (error) {
    if (dedupeKey && isDuplicateKeyError(error)) {
      const existing = await loadMessagingActionOutboxByDedupeKey(dedupeKey);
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
  const limit = input?.limit ?? 10;
  const actionTypes = input?.actionType
    ? Array.isArray(input.actionType)
      ? input.actionType.filter(Boolean)
      : [input.actionType]
    : null;

  const clauses = [
    or(eq(schema.messagingActionOutbox.status, "queued"), eq(schema.messagingActionOutbox.status, "failed")),
    lte(schema.messagingActionOutbox.availableAt, sql`CURRENT_TIMESTAMP`),
  ] as any[];
  if (actionTypes?.length) {
    clauses.push(inArray(schema.messagingActionOutbox.actionType, actionTypes));
  }

  return db
    .select()
    .from(schema.messagingActionOutbox)
    .where(and(...clauses))
    .orderBy(asc(schema.messagingActionOutbox.availableAt), asc(schema.messagingActionOutbox.createdAt))
    .limit(limit);
}

export async function claimMessagingActionOutboxItem(id: string) {
  const result = await db
    .update(schema.messagingActionOutbox)
    .set({
      status: "processing",
      attemptCount: sql`${schema.messagingActionOutbox.attemptCount} + 1`,
      updatedAt: sql`CURRENT_TIMESTAMP`,
    })
    .where(and(eq(schema.messagingActionOutbox.id, id), or(eq(schema.messagingActionOutbox.status, "queued"), eq(schema.messagingActionOutbox.status, "failed"))));
  const affected = affectedRows(result);
  return affected === null ? true : affected > 0;
}

export async function completeMessagingActionOutboxItem(id: string) {
  await db
    .update(schema.messagingActionOutbox)
    .set({
      status: "sent",
      lastError: null,
      processedAt: sql`CURRENT_TIMESTAMP`,
      updatedAt: sql`CURRENT_TIMESTAMP`,
    })
    .where(eq(schema.messagingActionOutbox.id, id));
}

export async function failMessagingActionOutboxItem(id: string, error: string, retryAfterMs = 5 * 60 * 1000) {
  await db
    .update(schema.messagingActionOutbox)
    .set({
      status: "failed",
      lastError: error.slice(0, 1000),
      availableAt: sql`DATE_ADD(CURRENT_TIMESTAMP, INTERVAL ${Math.max(1, Math.ceil(retryAfterMs / 1000))} SECOND)`,
      updatedAt: sql`CURRENT_TIMESTAMP`,
    })
    .where(eq(schema.messagingActionOutbox.id, id));
}

export async function deadLetterMessagingActionOutboxItem(id: string, error: string) {
  await db
    .update(schema.messagingActionOutbox)
    .set({
      status: "dead",
      lastError: error.slice(0, 1000),
      processedAt: sql`CURRENT_TIMESTAMP`,
      updatedAt: sql`CURRENT_TIMESTAMP`,
    })
    .where(eq(schema.messagingActionOutbox.id, id));
}

async function failOrDeadLetterMessagingActionOutboxItem(
  item: MessagingActionOutboxRow,
  error: string,
  retryAfterMs: number,
  maxAttempts: number
) {
  const nextAttemptCount = Number(item.attemptCount ?? 0) + 1;
  if (nextAttemptCount >= maxAttempts) {
    await deadLetterMessagingActionOutboxItem(item.id, error);
    return;
  }

  await failMessagingActionOutboxItem(item.id, error, retryAfterMs);
}

export async function drainMessagingActionOutbox(input: {
  handleItem: (item: MessagingActionOutboxRow) => Promise<MessagingActionOutboxHandlerResult>;
  actionType?: string | string[] | null;
  limit?: number;
  maxAttempts?: number;
}) {
  let processed = 0;
  const maxAttempts = Math.max(1, input.maxAttempts ?? 5);

  while (processed < (input.limit ?? 10)) {
    const batch = await loadDueMessagingActionOutbox({
      actionType: input.actionType ?? null,
      limit: Math.min(10, (input.limit ?? 10) - processed),
    });
    if (!batch.length) break;

    for (const item of batch) {
      if (processed >= (input.limit ?? 10)) break;
      const claimed = await claimMessagingActionOutboxItem(item.id);
      if (!claimed) {
        processed += 1;
        continue;
      }
      try {
        const result = await input.handleItem(item);
        if (result.ok) {
          await completeMessagingActionOutboxItem(item.id);
        } else {
          await failOrDeadLetterMessagingActionOutboxItem(
            item,
            result.error ?? "messaging_action_failed",
            result.retryAfterMs ?? 5 * 60 * 1000,
            maxAttempts
          );
        }
      } catch (error) {
        await failOrDeadLetterMessagingActionOutboxItem(
          item,
          error instanceof Error ? error.message : String(error),
          5 * 60 * 1000,
          maxAttempts
        );
      }
      processed += 1;
    }
  }

  return processed;
}
