export const WAITLIST_STATUSES = ["waiting", "contacted", "seated", "cancelled"] as const;

export type WaitlistStatus = (typeof WAITLIST_STATUSES)[number];

export function isWaitlistStatus(value: string): value is WaitlistStatus {
  return (WAITLIST_STATUSES as readonly string[]).includes(value);
}
