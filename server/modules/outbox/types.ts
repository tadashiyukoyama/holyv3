export type OutboxStatus = "queued" | "processing" | "sent" | "failed" | "dead";

export type OutboxEnqueueInput = {
  actionType: string;
  payload?: Record<string, unknown> | null;
  dedupeKey?: string | null;
  availableAt?: Date | string | null;
};

export type OutboxEnqueueDraft = {
  id: string;
  actionType: string;
  status: Extract<OutboxStatus, "queued">;
  dedupeKey: string | null;
  payload: Record<string, unknown> | null;
  attemptCount: 0;
  lastError: null;
  availableAt: Date | null;
  processedAt: null;
};
