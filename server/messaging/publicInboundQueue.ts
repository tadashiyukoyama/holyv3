import { drainMessagingActionOutbox, enqueueMessagingActionOutbox, type MessagingActionOutboxRow } from "./actionOutbox";
import { normalizeInboundMessage, type NormalizedInboundMessage } from "./channelContracts";
import { ingestPublicMessage, type PublicMessageInput } from "./service";

export const PUBLIC_INBOUND_MESSAGE_ACTION = "public_inbound_message";

export function buildPublicInboundDedupeKey(input: Pick<NormalizedInboundMessage, "channelCode" | "messageId">) {
  return `${PUBLIC_INBOUND_MESSAGE_ACTION}:${input.channelCode}:${input.messageId}`;
}

function serializePublicInboundPayload(input: NormalizedInboundMessage) {
  return {
    channelCode: input.channelCode,
    externalId: input.externalId,
    messageId: input.messageId,
    displayName: input.displayName,
    phone: input.phone,
    email: input.email,
    message: input.message,
    intent: input.intent,
    partySize: input.partySize,
    attachments: input.attachments,
    metadata: input.metadata,
    preferences: input.preferences,
  } satisfies Record<string, unknown>;
}

export function parsePublicInboundQueuePayload(payload: unknown): PublicMessageInput {
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    throw new Error("public_inbound_payload_invalid");
  }
  const source = payload as Record<string, unknown>;
  const channelCode = source.channelCode;
  if (channelCode !== "whatsapp" && channelCode !== "instagram" && channelCode !== "site_chat") {
    throw new Error("public_inbound_channel_invalid");
  }

  const normalized = normalizeInboundMessage({
    channelCode,
    externalId: typeof source.externalId === "string" ? source.externalId : "",
    messageId: typeof source.messageId === "string" ? source.messageId : null,
    displayName: typeof source.displayName === "string" ? source.displayName : channelCode,
    phone: typeof source.phone === "string" ? source.phone : null,
    email: typeof source.email === "string" ? source.email : null,
    message: typeof source.message === "string" ? source.message : "",
    intent:
      source.intent === "reservation" ||
      source.intent === "faq" ||
      source.intent === "event" ||
      source.intent === "location" ||
      source.intent === "hours" ||
      source.intent === "chef" ||
      source.intent === "other"
        ? source.intent
        : null,
    partySize: typeof source.partySize === "number" ? source.partySize : null,
    attachments: Array.isArray(source.attachments) ? source.attachments as NormalizedInboundMessage["attachments"] : null,
    metadata: source.metadata && typeof source.metadata === "object" && !Array.isArray(source.metadata) ? source.metadata as Record<string, unknown> : null,
    preferences:
      source.preferences && typeof source.preferences === "object" && !Array.isArray(source.preferences)
        ? source.preferences as NormalizedInboundMessage["preferences"]
        : null,
  });

  return {
    channelCode: normalized.channelCode,
    externalId: normalized.externalId,
    messageId: normalized.messageId,
    displayName: normalized.displayName,
    phone: normalized.phone,
    email: normalized.email,
    message: normalized.message,
    intent: normalized.intent,
    partySize: normalized.partySize,
    attachments: normalized.attachments,
    metadata: normalized.metadata,
    preferences: normalized.preferences,
  };
}

export async function enqueuePublicInboundMessage(input: PublicMessageInput) {
  const normalized = normalizeInboundMessage({
    channelCode: input.channelCode,
    externalId: input.externalId,
    messageId: input.messageId ?? null,
    displayName: input.displayName,
    phone: input.phone ?? null,
    email: input.email ?? null,
    message: input.message,
    intent: input.intent ?? null,
    partySize: input.partySize ?? null,
    attachments: input.attachments ?? null,
    metadata: input.metadata ?? null,
    preferences: input.preferences ?? null,
  });

  return enqueueMessagingActionOutbox({
    actionType: PUBLIC_INBOUND_MESSAGE_ACTION,
    dedupeKey: buildPublicInboundDedupeKey(normalized),
    payload: serializePublicInboundPayload(normalized),
  });
}

async function handlePublicInboundOutboxItem(item: MessagingActionOutboxRow) {
  const input = parsePublicInboundQueuePayload(item.payload);
  await ingestPublicMessage(input);
  return { ok: true };
}

export async function flushPublicInboundMessageQueue(limit = 10) {
  return drainMessagingActionOutbox({
    actionType: PUBLIC_INBOUND_MESSAGE_ACTION,
    limit,
    maxAttempts: 5,
    handleItem: handlePublicInboundOutboxItem,
  });
}

export function flushPublicInboundMessageQueueSoon(limit = 10) {
  setTimeout(() => {
    flushPublicInboundMessageQueue(limit).catch(error => {
      console.error("[public-inbound-queue] flush failed", error);
    });
  }, 0);
}
