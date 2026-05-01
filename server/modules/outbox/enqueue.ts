import { createHash, randomUUID } from "node:crypto";
import type { OutboxEnqueueDraft, OutboxEnqueueInput } from "./types";

const OUTBOX_DEDUPE_KEY_MAX_LENGTH = 191;

export function normalizeOutboxDedupeKey(dedupeKey?: string | null) {
  const normalized = dedupeKey?.trim() || null;
  if (!normalized) return null;
  if (normalized.length <= OUTBOX_DEDUPE_KEY_MAX_LENGTH) return normalized;

  const digest = createHash("sha256").update(normalized, "utf8").digest("hex");
  const suffix = `:h:${digest}`;
  const prefixLength = Math.max(0, OUTBOX_DEDUPE_KEY_MAX_LENGTH - suffix.length);
  return `${normalized.slice(0, prefixLength)}${suffix}`;
}

export function buildOutboxEnqueueDraft(input: OutboxEnqueueInput): OutboxEnqueueDraft {
  return {
    id: randomUUID(),
    actionType: input.actionType,
    status: "queued",
    dedupeKey: normalizeOutboxDedupeKey(input.dedupeKey),
    payload: input.payload ?? null,
    attemptCount: 0,
    lastError: null,
    availableAt: input.availableAt ? new Date(input.availableAt) : null,
    processedAt: null,
  };
}
