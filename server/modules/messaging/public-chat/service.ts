import type { PublicServiceSector } from "../../../messaging/serviceTaxonomy";
import type { PublicConversationMetadataPatchInput } from "./types";

function toTrimmedText(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

export function buildPublicConversationMetadataPatch(input: PublicConversationMetadataPatchInput) {
  const patch: Record<string, unknown> = {
    publicChannelCode: input.channelCode,
    publicExternalId: input.externalId,
  };

  if (input.publicSessionId) {
    patch.publicSessionId = input.publicSessionId;
  }

  if (input.channelCode !== "instagram" || !input.metadata) {
    return patch;
  }

  const instagramMetadata = input.metadata;
  const instanceKey = toTrimmedText(instagramMetadata.instagramInstanceKey);
  const houseKey = toTrimmedText(instagramMetadata.instagramHouseKey);
  const businessAccountId = toTrimmedText(instagramMetadata.instagramBusinessAccountId);
  const senderId = toTrimmedText(instagramMetadata.instagramSenderId);
  const senderUsername = toTrimmedText(instagramMetadata.instagramSenderUsername);
  const recipientId = toTrimmedText(instagramMetadata.instagramRecipientId);

  if (instanceKey) patch.instagramInstanceKey = instanceKey;
  if (houseKey) patch.instagramHouseKey = houseKey;
  if (businessAccountId) patch.instagramBusinessAccountId = businessAccountId;
  if (senderId) patch.instagramSenderId = senderId;
  if (senderUsername) patch.instagramSenderUsername = senderUsername;
  if (recipientId) patch.instagramRecipientId = recipientId;

  return patch;
}

export function normalizeServiceSectorFromMetadata(metadata?: Record<string, unknown> | null): PublicServiceSector | null {
  const candidate = metadata?.serviceSector;
  if (typeof candidate !== "string") return null;
  if (
    candidate === "reservation" ||
    candidate === "complaint" ||
    candidate === "suggestion" ||
    candidate === "financial" ||
    candidate === "purchases" ||
    candidate === "commercial" ||
    candidate === "human" ||
    candidate === "general"
  ) {
    return candidate;
  }
  return null;
}
