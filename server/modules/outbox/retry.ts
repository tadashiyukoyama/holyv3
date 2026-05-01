import { eq, sql } from "drizzle-orm";
import { db, schema } from "../../db";
import type { OutboxRow } from "./types";

export function shouldDeadLetterOutboxItem(attemptCount: number | null | undefined, maxAttempts: number) {
  return Number(attemptCount ?? 0) + 1 >= maxAttempts;
}

export async function failOutboxItem(id: string, error: string, retryAfterMs = 5 * 60 * 1000) {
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

export async function deadLetterOutboxItem(id: string, error: string) {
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

export async function recordOutboxFailure(
  item: Pick<OutboxRow, "id" | "attemptCount">,
  error: string,
  retryAfterMs: number,
  maxAttempts: number
) {
  if (shouldDeadLetterOutboxItem(item.attemptCount, maxAttempts)) {
    await deadLetterOutboxItem(item.id, error);
    return;
  }

  await failOutboxItem(item.id, error, retryAfterMs);
}
