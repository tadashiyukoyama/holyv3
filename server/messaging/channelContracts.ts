export type NormalizedPublicChannelCode = "whatsapp" | "instagram" | "site_chat";

export type NormalizedInboundMessage = {
  channelCode: NormalizedPublicChannelCode;
  externalId: string;
  messageId: string;
  displayName: string;
  phone: string | null;
  email: string | null;
  message: string;
  intent: "reservation" | "faq" | "event" | "location" | "hours" | "chef" | "other" | null;
  partySize: number | null;
  attachments: NormalizedAttachment[];
  metadata: Record<string, unknown> | null;
  preferences: Record<string, string | number | boolean | null | undefined> | null;
};

export type NormalizedAttachment = {
  kind: "image" | "video" | "audio" | "document" | "sticker" | "unknown";
  providerId: string | null;
  fileName: string | null;
  mimeType: string | null;
  caption: string | null;
  metadata: Record<string, unknown> | null;
};

export type NormalizedOutboundMessage = {
  channelCode: NormalizedPublicChannelCode;
  conversationId: string;
  contactId: string;
  content: string;
  quickReplies: Array<{ id: string; title: string }> | null;
  metadata: Record<string, unknown> | null;
};

export type ChannelCapabilities = {
  channelCode: NormalizedPublicChannelCode;
  supportsQuickReplies: boolean;
  supportsButtons: boolean;
  supportsAttachments: boolean;
  maxQuickReplies: number;
  maxQuickReplyTitleLength: number;
  preferredResponseLength: "short" | "medium";
};

const CHANNEL_CAPABILITIES: Record<NormalizedPublicChannelCode, ChannelCapabilities> = {
  whatsapp: {
    channelCode: "whatsapp",
    supportsQuickReplies: true,
    supportsButtons: true,
    supportsAttachments: true,
    maxQuickReplies: 3,
    maxQuickReplyTitleLength: 20,
    preferredResponseLength: "medium",
  },
  instagram: {
    channelCode: "instagram",
    supportsQuickReplies: false,
    supportsButtons: false,
    supportsAttachments: true,
    maxQuickReplies: 0,
    maxQuickReplyTitleLength: 0,
    preferredResponseLength: "short",
  },
  site_chat: {
    channelCode: "site_chat",
    supportsQuickReplies: true,
    supportsButtons: true,
    supportsAttachments: false,
    maxQuickReplies: 4,
    maxQuickReplyTitleLength: 32,
    preferredResponseLength: "medium",
  },
};

function cleanString(value: unknown) {
  return typeof value === "string" ? value.trim().replace(/\s+/g, " ") : "";
}

function cleanNullableString(value: unknown) {
  const cleaned = cleanString(value);
  return cleaned || null;
}

function normalizeIntent(value: unknown): NormalizedInboundMessage["intent"] {
  if (
    value === "reservation" ||
    value === "faq" ||
    value === "event" ||
    value === "location" ||
    value === "hours" ||
    value === "chef" ||
    value === "other"
  ) {
    return value;
  }
  return null;
}

function normalizePartySize(value: unknown) {
  if (typeof value !== "number" || !Number.isInteger(value) || value <= 0) return null;
  return value;
}

function normalizeRecord(value: unknown) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function normalizePreferences(value: unknown) {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  return value as NormalizedInboundMessage["preferences"];
}

function normalizeAttachmentKind(value: unknown): NormalizedAttachment["kind"] {
  if (value === "image" || value === "video" || value === "audio" || value === "document" || value === "sticker") {
    return value;
  }
  return "unknown";
}

function normalizeAttachments(value: unknown): NormalizedAttachment[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter(item => item && typeof item === "object" && !Array.isArray(item))
    .map(item => {
      const attachment = item as Record<string, unknown>;
      return {
        kind: normalizeAttachmentKind(attachment.kind),
        providerId: cleanNullableString(attachment.providerId),
        fileName: cleanNullableString(attachment.fileName),
        mimeType: cleanNullableString(attachment.mimeType),
        caption: cleanNullableString(attachment.caption),
        metadata: normalizeRecord(attachment.metadata),
      };
    });
}

export function getChannelCapabilities(channelCode: NormalizedPublicChannelCode) {
  return CHANNEL_CAPABILITIES[channelCode];
}

export function normalizeInboundMessage(input: {
  channelCode: NormalizedPublicChannelCode;
  externalId: string;
  messageId?: string | null;
  displayName: string;
  phone?: string | null;
  email?: string | null;
  message: string;
  intent?: NormalizedInboundMessage["intent"];
  partySize?: number | null;
  attachments?: NormalizedAttachment[] | null;
  metadata?: Record<string, unknown> | null;
  preferences?: NormalizedInboundMessage["preferences"];
}): NormalizedInboundMessage {
  const externalId = cleanString(input.externalId);
  const messageId = cleanString(input.messageId) || externalId;
  const message = cleanString(input.message);
  const displayName = cleanString(input.displayName) || input.channelCode;

  if (!externalId) throw new Error("normalized_inbound_external_id_required");
  if (!messageId) throw new Error("normalized_inbound_message_id_required");
  if (!message) throw new Error("normalized_inbound_message_required");

  return {
    channelCode: input.channelCode,
    externalId,
    messageId,
    displayName,
    phone: cleanNullableString(input.phone),
    email: cleanNullableString(input.email),
    message,
    intent: normalizeIntent(input.intent),
    partySize: normalizePartySize(input.partySize),
    attachments: normalizeAttachments(input.attachments),
    metadata: normalizeRecord(input.metadata),
    preferences: normalizePreferences(input.preferences),
  };
}

export function normalizeOutboundQuickReplies(
  channelCode: NormalizedPublicChannelCode,
  quickReplies?: Array<{ id: string; title: string }> | null
) {
  const capabilities = getChannelCapabilities(channelCode);
  if (!capabilities.supportsQuickReplies || !quickReplies?.length) return null;

  const normalized = quickReplies
    .map(reply => ({
      id: cleanString(reply.id).slice(0, 256),
      title: cleanString(reply.title).slice(0, capabilities.maxQuickReplyTitleLength),
    }))
    .filter(reply => reply.id && reply.title)
    .slice(0, capabilities.maxQuickReplies);

  return normalized.length ? normalized : null;
}
