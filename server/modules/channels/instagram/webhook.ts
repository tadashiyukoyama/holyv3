import { eq } from "drizzle-orm";
import { db, schema } from "../../../db";
import {
  enrichInstagramWebhookMessages,
  parseMetaWebhookMessages,
  type MetaWebhookNormalizedMessage,
} from "../../../messaging/meta";
import {
  buildInstagramExternalId,
  normalizeInstagramInstanceConfig,
  resolveInstagramInstance,
} from "./instances";
import type { InstagramWebhookSettingsMap } from "./types";

async function loadInstagramInstanceCollection(settings: InstagramWebhookSettingsMap) {
  const instagramChannelRows = await db
    .select()
    .from(schema.messagingChannels)
    .where(eq(schema.messagingChannels.code, "instagram"))
    .limit(1);
  const instagramChannel = instagramChannelRows[0] ?? null;
  return normalizeInstagramInstanceConfig((instagramChannel?.config ?? null) as Record<string, unknown> | null, settings);
}

function resolveInstagramMessageInput(message: MetaWebhookNormalizedMessage) {
  return {
    instanceKey: typeof message.metadata?.instagramInstanceKey === "string" ? message.metadata.instagramInstanceKey : null,
    houseKey: typeof message.metadata?.instagramHouseKey === "string" ? message.metadata.instagramHouseKey : null,
    recipientId: typeof message.metadata?.recipientId === "string" ? message.metadata.recipientId : null,
    entryId: typeof message.metadata?.entryId === "string" ? message.metadata.entryId : null,
    senderUsername: typeof message.metadata?.senderUsername === "string" ? message.metadata.senderUsername : null,
  };
}

export async function normalizeInstagramWebhookMessages(
  payload: unknown,
  settings: InstagramWebhookSettingsMap
): Promise<MetaWebhookNormalizedMessage[]> {
  const normalizedMessages = parseMetaWebhookMessages("instagram", payload);
  if (!normalizedMessages.length) return [];

  const instagramInstances = await loadInstagramInstanceCollection(settings);
  const enrichedMessages: MetaWebhookNormalizedMessage[] = [];

  for (const message of normalizedMessages) {
    const resolvedInstance =
      resolveInstagramInstance(instagramInstances, resolveInstagramMessageInput(message)) ??
      instagramInstances.instances.find(instance => instance.instanceKey === instagramInstances.defaultInstanceKey) ??
      instagramInstances.instances[0] ??
      null;

    const enriched = await enrichInstagramWebhookMessages([message], resolvedInstance?.accessToken ?? settings.instagram_access_token);
    const nextMessage = enriched[0] ?? message;
    const senderId =
      typeof nextMessage.metadata?.senderId === "string" && nextMessage.metadata.senderId.trim()
        ? nextMessage.metadata.senderId.trim()
        : nextMessage.externalId;
    const externalId = buildInstagramExternalId(resolvedInstance, senderId);

    enrichedMessages.push({
      ...nextMessage,
      externalId: externalId || nextMessage.externalId,
      metadata: {
        ...(nextMessage.metadata ?? {}),
        instagramInstanceKey: resolvedInstance?.instanceKey ?? null,
        instagramHouseKey: resolvedInstance?.houseKey ?? null,
        instagramBusinessAccountId: resolvedInstance?.businessAccountId ?? null,
        instagramSenderId: senderId || null,
        instagramExternalId: externalId || nextMessage.externalId,
      },
    });
  }

  return enrichedMessages;
}
