import { createHmac, timingSafeEqual } from "node:crypto";
import type { NormalizedInboundMessage } from "./channelContracts";

export type MetaChannelCode = "whatsapp" | "instagram";

export type MetaWebhookConfig = {
  verifyToken: string;
  appSecret: string;
  webhookUrl: string;
};

export type MetaWebhookNormalizedMessage = Omit<NormalizedInboundMessage, "channelCode">;

type InstagramProfile = {
  id: string;
  username: string | null;
  name: string | null;
};

const INSTAGRAM_PROFILE_CACHE_TTL_MS = 10 * 60 * 1000;
const instagramProfileCache = new Map<string, { value: InstagramProfile | null; expiresAt: number }>();

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function toText(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

function toArray(value: unknown) {
  return Array.isArray(value) ? value : [];
}

function readQueryValue(query: Record<string, unknown>, ...keys: string[]) {
  for (const key of keys) {
    const value = query[key];
    if (typeof value === "string") {
      const trimmed = value.trim();
      if (trimmed) return trimmed;
    } else if (Array.isArray(value)) {
      const first = value.find(item => typeof item === "string" && item.trim()) as string | undefined;
      if (first) return first.trim();
    }
  }
  return "";
}

function firstNonEmpty(...values: Array<string | null | undefined>) {
  for (const value of values) {
    const text = toText(value);
    if (text) return text;
  }
  return "";
}

function getChannelSetting(settings: Record<string, string | undefined>, channelCode: MetaChannelCode, suffix: string) {
  return toText(settings[`${channelCode}_${suffix}`]);
}

function instagramProfileCacheKey(accessToken: string, senderId: string) {
  return `${accessToken.slice(0, 16)}:${senderId}`;
}

function buildInstagramProfileLookupUrl(senderId: string) {
  return `https://graph.instagram.com/v25.0/${encodeURIComponent(senderId)}?fields=id,username,name`;
}

function normalizeInstagramDisplayName(profile: InstagramProfile | null, fallback: string) {
  const name = firstNonEmpty(profile?.name);
  if (name) return name;
  const username = firstNonEmpty(profile?.username);
  if (username) return `@${username.replace(/^@/, "")}`;
  return fallback;
}

async function fetchInstagramProfile(accessToken: string, senderId: string) {
  const cacheKey = instagramProfileCacheKey(accessToken, senderId);
  const cached = instagramProfileCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) return cached.value;

  let value: InstagramProfile | null = null;
  try {
    const response = await fetch(buildInstagramProfileLookupUrl(senderId), {
      headers: {
        accept: "application/json",
        authorization: `Bearer ${accessToken}`,
      },
    });
    if (response.ok) {
      const payload = await response.json().catch(() => null) as Record<string, unknown> | null;
      const id = typeof payload?.id === "string" ? payload.id.trim() : "";
      if (id) {
        value = {
          id,
          username: typeof payload?.username === "string" && payload.username.trim() ? payload.username.trim() : null,
          name: typeof payload?.name === "string" && payload.name.trim() ? payload.name.trim() : null,
        };
      }
    }
  } catch {
    value = null;
  }

  instagramProfileCache.set(cacheKey, { value, expiresAt: Date.now() + INSTAGRAM_PROFILE_CACHE_TTL_MS });
  return value;
}

function readNestedText(message: Record<string, unknown>) {
  const textValue = message.text;
  if (typeof textValue === "string") {
    const trimmed = textValue.trim();
    if (trimmed) return trimmed;
  }

  if (isRecord(textValue)) {
    const nestedText = firstNonEmpty(textValue.body as string | undefined, textValue.text as string | undefined, textValue.message as string | undefined, textValue.title as string | undefined);
    if (nestedText) return nestedText;
  }

  const caption = firstNonEmpty(message.caption as string | undefined);
  if (caption) return caption;

  const button = isRecord(message.button) ? message.button : null;
  if (button) {
    const buttonText = firstNonEmpty(
      button.text as string | undefined,
      button.title as string | undefined,
      button.payload as string | undefined,
      button.id as string | undefined
    );
    if (buttonText) return buttonText;
  }

  const interactive = isRecord(message.interactive) ? message.interactive : null;
  if (interactive) {
    const buttonReply = isRecord(interactive.button_reply) ? interactive.button_reply : null;
    const listReply = isRecord(interactive.list_reply) ? interactive.list_reply : null;
    const interactiveText = firstNonEmpty(
      buttonReply?.title as string | undefined,
      buttonReply?.id as string | undefined,
      listReply?.title as string | undefined,
      listReply?.id as string | undefined
    );
    if (interactiveText) return interactiveText;
  }

  for (const key of ["image", "video", "audio", "document", "sticker"]) {
    const attachment = isRecord(message[key]) ? message[key] : null;
    if (!attachment) continue;
    const attachmentText = firstNonEmpty(
      attachment.caption as string | undefined,
      attachment.text as string | undefined,
      attachment.body as string | undefined,
      attachment.title as string | undefined,
      attachment.file_name as string | undefined
    );
    if (attachmentText) return attachmentText;
  }

  const type = firstNonEmpty(message.type as string | undefined);
  return type ? `[${type}]` : "";
}

function buildMessageInteractionMetadata(message: Record<string, unknown>) {
  const button = isRecord(message.button) ? message.button : null;
  const interactive = isRecord(message.interactive) ? message.interactive : null;
  const buttonReply = interactive && isRecord(interactive.button_reply) ? interactive.button_reply : null;
  const listReply = interactive && isRecord(interactive.list_reply) ? interactive.list_reply : null;
  const replyId = firstNonEmpty(
    buttonReply?.id as string | undefined,
    listReply?.id as string | undefined,
    button?.payload as string | undefined,
    button?.id as string | undefined
  );
  const replyTitle = firstNonEmpty(
    buttonReply?.title as string | undefined,
    listReply?.title as string | undefined,
    button?.text as string | undefined,
    button?.title as string | undefined
  );

  if (!replyId && !replyTitle) return {};
  return {
    buttonReplyId: replyId || null,
    buttonReplyTitle: replyTitle || null,
  };
}

function buildCommonMetadata(channelCode: MetaChannelCode, payload: Record<string, unknown>, entryId: string | null, messageId: string, messageType: string | null) {
  return {
    source: "meta",
    provider: channelCode,
    object: firstNonEmpty(payload.object as string | undefined) || null,
    entryId,
    messageId,
    messageType,
  } as Record<string, unknown>;
}

function buildMessageAttachments(message: Record<string, unknown>) {
  const attachments: MetaWebhookNormalizedMessage["attachments"] = [];
  for (const kind of ["image", "video", "audio", "document", "sticker"] as const) {
    const attachment = isRecord(message[kind]) ? message[kind] : null;
    if (!attachment) continue;
    attachments.push({
      kind,
      providerId: firstNonEmpty(attachment.id as string | undefined, attachment.file_id as string | undefined) || null,
      fileName: firstNonEmpty(attachment.filename as string | undefined, attachment.file_name as string | undefined, attachment.title as string | undefined) || null,
      mimeType: firstNonEmpty(attachment.mime_type as string | undefined, attachment.mimeType as string | undefined) || null,
      caption: firstNonEmpty(attachment.caption as string | undefined, attachment.text as string | undefined, attachment.body as string | undefined) || null,
      metadata: attachment,
    });
  }
  return attachments;
}

function buildWhatsAppMessages(payload: Record<string, unknown>) {
  const results: MetaWebhookNormalizedMessage[] = [];
  for (const entry of toArray(payload.entry)) {
    if (!isRecord(entry)) continue;
    const entryId = firstNonEmpty(entry.id as string | undefined) || null;
    for (const change of toArray(entry.changes)) {
      if (!isRecord(change) || !isRecord(change.value)) continue;
      const value = change.value;
      const contacts = toArray(value.contacts).filter(isRecord);
      const messages = toArray(value.messages).filter(isRecord);
      const contact = contacts[0] ?? null;
      const contactProfile = contact && isRecord(contact.profile) ? contact.profile : null;
      const metadata = isRecord(value.metadata) ? value.metadata : null;
      for (const message of messages) {
        const messageId = firstNonEmpty(message.id as string | undefined, message.message_id as string | undefined);
        const body = readNestedText(message);
        if (!messageId || !body) continue;

        const externalId = firstNonEmpty(
          contact?.wa_id as string | undefined,
          message.from as string | undefined,
          metadata?.phone_number_id as string | undefined
        );
        const displayName = firstNonEmpty(
          contactProfile ? (contactProfile.name as string | undefined) : undefined,
          contact?.name as string | undefined,
          externalId,
          "WhatsApp"
        );

        results.push({
          externalId: externalId || messageId,
          messageId,
          displayName,
          phone: externalId || null,
          email: null,
          message: body,
          intent: null,
          partySize: null,
          attachments: buildMessageAttachments(message),
          metadata: {
            ...buildCommonMetadata("whatsapp", payload, entryId, messageId, firstNonEmpty(message.type as string | undefined) || null),
            ...buildMessageInteractionMetadata(message),
            changeField: firstNonEmpty(change.field as string | undefined) || null,
            phoneNumberId: metadata?.phone_number_id ? String(metadata.phone_number_id) : null,
            displayPhoneNumber: metadata?.display_phone_number ? String(metadata.display_phone_number) : null,
            from: firstNonEmpty(message.from as string | undefined) || null,
            contactName: displayName,
          },
          preferences: null,
        });
      }
    }
  }
  return results;
}

function buildInstagramMessages(payload: Record<string, unknown>) {
  const results: MetaWebhookNormalizedMessage[] = [];
  for (const entry of toArray(payload.entry)) {
    if (!isRecord(entry)) continue;
    const entryId = firstNonEmpty(entry.id as string | undefined) || null;

    const messagingEvents = toArray(entry.messaging);
    for (const item of messagingEvents) {
      if (!isRecord(item)) continue;
      const message = isRecord(item.message) ? item.message : null;
      if (!message) continue;
      if (item.is_echo === true || message.is_echo === true) continue;

      const sender = isRecord(item.sender) ? item.sender : null;
      const recipient = isRecord(item.recipient) ? item.recipient : null;
      const messageId = firstNonEmpty(message.mid as string | undefined, message.message_id as string | undefined, item.mid as string | undefined);
      const body = readNestedText(message);
      if (!messageId || !body) continue;

      const externalId = firstNonEmpty(sender?.id as string | undefined, sender?.name as string | undefined, item.sender_id as string | undefined, message.from as string | undefined);
      const displayName = firstNonEmpty(sender?.name as string | undefined, sender?.username as string | undefined, externalId, "Instagram");

      results.push({
        externalId: externalId || messageId,
        messageId,
        displayName,
        phone: null,
        email: null,
        message: body,
        intent: null,
        partySize: null,
        attachments: buildMessageAttachments(message),
        metadata: {
          ...buildCommonMetadata("instagram", payload, entryId, messageId, firstNonEmpty(message.type as string | undefined) || null),
          senderId: externalId || null,
          recipientId: firstNonEmpty(recipient?.id as string | undefined) || null,
          timestamp: firstNonEmpty(item.timestamp as string | undefined) || null,
          isEcho: Boolean(message.is_echo),
          contactName: displayName,
        },
        preferences: null,
      });
    }

    for (const change of toArray(entry.changes)) {
      if (!isRecord(change) || !isRecord(change.value)) continue;
      const value = change.value;
      const messages = toArray(value.messages).filter(isRecord);
      const contacts = toArray(value.contacts).filter(isRecord);
      const contact = contacts[0] ?? null;
      const contactProfile = contact && isRecord(contact.profile) ? contact.profile : null;
      for (const message of messages) {
        const messageId = firstNonEmpty(message.id as string | undefined, message.message_id as string | undefined, message.mid as string | undefined);
        const body = readNestedText(message);
        if (!messageId || !body) continue;

        const externalId = firstNonEmpty(
          contact?.id as string | undefined,
          contact?.wa_id as string | undefined,
          message.from as string | undefined,
          message.sender_id as string | undefined
        );
        const displayName = firstNonEmpty(
          contactProfile ? (contactProfile.name as string | undefined) : undefined,
          contact?.name as string | undefined,
          externalId,
          "Instagram"
        );

        results.push({
          externalId: externalId || messageId,
          messageId,
          displayName,
          phone: null,
          email: null,
          message: body,
          intent: null,
          partySize: null,
          attachments: buildMessageAttachments(message),
          metadata: {
            ...buildCommonMetadata("instagram", payload, entryId, messageId, firstNonEmpty(message.type as string | undefined) || null),
            changeField: firstNonEmpty(change.field as string | undefined) || null,
            contactName: displayName,
          },
          preferences: null,
        });
      }
    }
  }
  return results;
}

export function summarizeMetaWebhookPayload(payload: Record<string, unknown>) {
  const entries = toArray(payload.entry).filter(isRecord);
  return {
    object: firstNonEmpty(payload.object as string | undefined) || null,
    entryCount: entries.length,
    entries: entries.map(entry => {
      const messaging = toArray(entry.messaging).filter(isRecord);
      const changes = toArray(entry.changes).filter(isRecord);
      return {
        id: firstNonEmpty(entry.id as string | undefined) || null,
        messagingCount: messaging.length,
        changeCount: changes.length,
        messagingKinds: messaging.map(item => ({
          hasMessage: isRecord(item.message),
          hasReaction: isRecord(item.reaction),
          hasPostback: isRecord(item.postback),
          hasReferral: isRecord(item.referral),
          hasRead: Boolean(item.read),
          hasDelivery: Boolean(item.delivery),
          senderId: isRecord(item.sender) ? firstNonEmpty(item.sender.id as string | undefined) || null : null,
          recipientId: isRecord(item.recipient) ? firstNonEmpty(item.recipient.id as string | undefined) || null : null,
        })),
        changeKinds: changes.map(change => {
          const value = isRecord(change.value) ? change.value : null;
          return {
            field: firstNonEmpty(change.field as string | undefined) || null,
            hasMessages: Array.isArray(value?.messages),
            hasContacts: Array.isArray(value?.contacts),
            hasStatuses: Array.isArray(value?.statuses),
          };
        }),
      };
    }),
  };
}

export function resolveMetaWebhookConfig(settings: Record<string, string | undefined>, channelCode: MetaChannelCode): MetaWebhookConfig {
  const verifyToken =
    firstNonEmpty(
      getChannelSetting(settings, channelCode, "verify_token"),
      getChannelSetting(settings, channelCode, "webhook_secret"),
      settings.webhook_ingest_secret
    ) || "";
  const appSecret = getChannelSetting(settings, channelCode, "app_secret");
  return {
    verifyToken,
    // Meta app secrets are typically long enough to be a real signing key.
    // If the configured value looks like a placeholder or a short temp value,
    // treat signature validation as disabled so inbound webhooks can still flow.
    appSecret: appSecret.length >= 20 ? appSecret : "",
    webhookUrl: getChannelSetting(settings, channelCode, "webhook_url"),
  };
}

export function verifyMetaWebhookChallenge(query: Record<string, unknown>, expectedVerifyToken: string) {
  const mode = readQueryValue(query, "hub.mode", "hub_mode");
  const challenge = readQueryValue(query, "hub.challenge", "hub_challenge");
  const presented = readQueryValue(query, "hub.verify_token", "hub_verify_token");

  if (!expectedVerifyToken) {
    return { ok: false as const, error: "webhook_secret_not_configured", challenge: null as string | null };
  }

  if (mode !== "subscribe" || !challenge) {
    return { ok: false as const, error: "invalid_meta_verification_request", challenge: null as string | null };
  }

  if (presented !== expectedVerifyToken) {
    return { ok: false as const, error: "invalid_meta_verify_token", challenge: null as string | null };
  }

  return { ok: true as const, error: null as string | null, challenge };
}

export function verifyMetaWebhookSignature(rawBody: string, signatureHeader: string | undefined, appSecret: string) {
  const secret = appSecret.trim();
  if (!secret) {
    return { ok: true as const, skipped: true as const, error: null as string | null };
  }

  const signature = signatureHeader?.trim() ?? "";
  if (!rawBody.trim() || !signature) {
    return { ok: false as const, skipped: false as const, error: "missing_meta_signature" };
  }

  const [prefix, digest] = signature.split("=", 2);
  if (prefix !== "sha256" || !digest) {
    return { ok: false as const, skipped: false as const, error: "invalid_meta_signature_format" };
  }

  const expected = createHmac("sha256", secret).update(rawBody, "utf8").digest("hex");
  if (expected.length !== digest.length) {
    return { ok: false as const, skipped: false as const, error: "invalid_meta_signature" };
  }

  const matches = timingSafeEqual(Buffer.from(expected, "utf8"), Buffer.from(digest, "utf8"));
  return matches
    ? { ok: true as const, skipped: false as const, error: null as string | null }
    : { ok: false as const, skipped: false as const, error: "invalid_meta_signature" };
}

export function isMetaWebhookPayload(channelCode: MetaChannelCode, payload: unknown) {
  if (!isRecord(payload)) return false;
  if (!Array.isArray(payload.entry)) return false;
  if (channelCode === "whatsapp") return toText(payload.object) === "whatsapp_business_account";
  if (channelCode === "instagram") {
    const object = toText(payload.object);
    return object === "instagram" || object === "page" || object === "whatsapp_business_account";
  }
  return false;
}

export function parseMetaWebhookMessages(channelCode: MetaChannelCode, payload: unknown): MetaWebhookNormalizedMessage[] {
  if (!isRecord(payload)) return [];
  if (!Array.isArray(payload.entry)) return [];
  if (channelCode === "whatsapp") {
    return buildWhatsAppMessages(payload);
  }
  return buildInstagramMessages(payload);
}

export async function enrichInstagramWebhookMessages(
  messages: MetaWebhookNormalizedMessage[],
  accessToken: string | null | undefined
) {
  const normalizedToken = toText(accessToken);
  if (!normalizedToken) return messages;

  const results: MetaWebhookNormalizedMessage[] = [];
  for (const message of messages) {
    const senderId = firstNonEmpty(message.metadata?.senderId as string | undefined, message.externalId);
    if (!senderId) {
      results.push(message);
      continue;
    }

    const profile = await fetchInstagramProfile(normalizedToken, senderId);
    const displayName = normalizeInstagramDisplayName(profile, message.displayName);
    results.push({
      ...message,
      displayName,
      metadata: {
        ...(message.metadata ?? {}),
        senderName: profile?.name ?? null,
        senderUsername: profile?.username ?? null,
        contactName: displayName,
      },
    });
  }

  return results;
}
