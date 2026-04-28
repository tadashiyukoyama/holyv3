export type ConversationOperationalFilter = "all" | "unread" | "needs_human" | "delivery_failed" | "delivery_queued";

export type ConversationListItemLike = {
  status?: string | null;
  lastIncomingAt?: string | Date | null;
  lastOutgoingAt?: string | Date | null;
  hasUnreadInbound?: boolean | null;
  hasFailedOutbound?: boolean | null;
  hasQueuedOutbound?: boolean | null;
};

export type MessageCreatedEventLike = {
  direction?: string | null;
};

function toTimestamp(value: unknown) {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(String(value));
  return Number.isNaN(date.getTime()) ? null : date.getTime();
}

export function hasUnreadInbound(item: ConversationListItemLike, active = false) {
  if (active) return false;
  if (typeof item.hasUnreadInbound === "boolean") return item.hasUnreadInbound;

  const lastIncomingAt = toTimestamp(item.lastIncomingAt);
  const lastOutgoingAt = toTimestamp(item.lastOutgoingAt);
  return Boolean(lastIncomingAt && (!lastOutgoingAt || lastIncomingAt > lastOutgoingAt));
}

export function matchesConversationOperationalFilter(item: ConversationListItemLike, filter: ConversationOperationalFilter) {
  if (filter === "all") return true;
  if (filter === "unread") return hasUnreadInbound(item);
  if (filter === "needs_human") return item.status === "needs_human";
  if (filter === "delivery_failed") return Boolean(item.hasFailedOutbound);
  if (filter === "delivery_queued") return Boolean(item.hasQueuedOutbound);
  return true;
}

export function shouldPlayInboundSound(event: MessageCreatedEventLike, soundEnabled: boolean) {
  return soundEnabled && event.direction === "inbound";
}
