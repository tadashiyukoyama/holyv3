import type { PublicChannelCode } from "../core";
import type { PublicServiceSector } from "../../../messaging/serviceTaxonomy";

export type PublicConversationMetadataPatchInput = {
  channelCode: PublicChannelCode;
  externalId: string;
  metadata?: Record<string, unknown> | null;
  publicSessionId?: string | null;
};

export type { PublicServiceSector };
