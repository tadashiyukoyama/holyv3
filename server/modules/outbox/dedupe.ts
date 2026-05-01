import { eq } from "drizzle-orm";
import { db, schema } from "../../db";
import type { OutboxRow } from "./types";

export async function findOutboxItemByDedupeKey(dedupeKey: string): Promise<OutboxRow | null> {
  const rows = await db
    .select()
    .from(schema.messagingActionOutbox)
    .where(eq(schema.messagingActionOutbox.dedupeKey, dedupeKey))
    .limit(1);
  return rows[0] ?? null;
}

export function isDuplicateOutboxInsertError(error: unknown, depth = 0): boolean {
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
  return isDuplicateOutboxInsertError(candidate.cause, depth + 1);
}
