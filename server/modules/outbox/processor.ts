import { and, asc, eq, inArray, lte, or, sql } from "drizzle-orm";
import { db, schema } from "../../db";
import type { OutboxDrainInput, OutboxLoadInput, OutboxRow } from "./types";
import { recordOutboxFailure } from "./retry";

function affectedRows(result: unknown): number | null {
  const candidate = Array.isArray(result) ? result[0] : result;
  if (!candidate || typeof candidate !== "object") return null;
  const value = (candidate as { affectedRows?: unknown; rowsAffected?: unknown }).affectedRows
    ?? (candidate as { affectedRows?: unknown; rowsAffected?: unknown }).rowsAffected;
  return typeof value === "number" ? value : null;
}

export async function loadDueOutboxItems(input?: OutboxLoadInput): Promise<OutboxRow[]> {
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

export async function claimOutboxItem(id: string) {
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

export async function completeOutboxItem(id: string) {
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

export async function drainOutbox(input: OutboxDrainInput) {
  let processed = 0;
  const maxAttempts = Math.max(1, input.maxAttempts ?? 5);

  while (processed < (input.limit ?? 10)) {
    const batch = await loadDueOutboxItems({
      actionType: input.actionType ?? null,
      limit: Math.min(10, (input.limit ?? 10) - processed),
    });
    if (!batch.length) break;

    for (const item of batch) {
      if (processed >= (input.limit ?? 10)) break;
      const claimed = await claimOutboxItem(item.id);
      if (!claimed) {
        processed += 1;
        continue;
      }
      try {
        const result = await input.handleItem(item);
        if (result.ok) {
          await completeOutboxItem(item.id);
        } else {
          await recordOutboxFailure(
            item,
            result.error ?? "messaging_action_failed",
            result.retryAfterMs ?? 5 * 60 * 1000,
            maxAttempts
          );
        }
      } catch (error) {
        await recordOutboxFailure(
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
