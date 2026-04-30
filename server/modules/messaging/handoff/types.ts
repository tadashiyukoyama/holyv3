export type HumanHandoffAutoReleaseInput = {
  status?: string | null;
  metadata?: Record<string, unknown> | null;
  updatedAt?: Date | string | null;
  lastIncomingAt?: Date | string | null;
};

export type HumanHandoffAutoReleaseResult =
  | {
      shouldRelease: true;
      requestedAt: string;
      elapsedMs: number;
      remainingMs: 0;
    }
  | {
      shouldRelease: false;
      requestedAt: string | null;
      elapsedMs: number | null;
      remainingMs: number | null;
      reason: "not_needs_human" | "missing_timestamp" | "still_active";
    };
