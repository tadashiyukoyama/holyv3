import type { PublicChannelCode } from "./service";
import {
  hasWhatsAppBridgeConfig,
  hasWhatsAppCloudApiConfig,
  readConfigString,
} from "../modules/channels/whatsapp/delivery";

export type OutboundDispatchResult = {
  deliveryState: "sent" | "queued" | "failed" | "delivered";
  deliveryProvider: string | null;
  deliveryReason: string | null;
  transportAck: string | null;
  providerError: string | null;
};

export type OutboundDispatchInput = {
  channelCode: PublicChannelCode;
  provider: string | null;
  config: Record<string, unknown> | null;
  publicSessionId: string | null;
  conversationId: string;
  contactId: string;
  recipientPhone: string | null;
  recipientExternalId?: string | null;
  content: string;
  payload?: Record<string, unknown> | null;
};

type OutboundQuickReply = {
  id: string;
  title: string;
};

function sleep(ms: number) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

const OUTBOUND_REQUEST_TIMEOUT_MS = Number(
  process.env.MESSAGING_OUTBOUND_TIMEOUT_MS?.trim() ||
    process.env.OUTBOUND_REQUEST_TIMEOUT_MS?.trim() ||
    "15000"
);
const WHATSAPP_GRAPH_API_VERSION = process.env.WHATSAPP_GRAPH_API_VERSION?.trim() || process.env.CLOUD_API_VERSION?.trim() || "v25.0";
const instagramResolvedUserIds = new Map<string, string>();

function normalizeTimeoutMs(timeoutMs?: number) {
  const value = Number(timeoutMs);
  if (Number.isFinite(value) && value > 0) return Math.floor(value);
  return OUTBOUND_REQUEST_TIMEOUT_MS;
}

function isAbortError(error: unknown) {
  return error instanceof Error && (error.name === "AbortError" || error.message === "request_timeout");
}

export async function fetchTextWithTimeout(url: string, init: RequestInit, timeoutMs = OUTBOUND_REQUEST_TIMEOUT_MS) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), normalizeTimeoutMs(timeoutMs));
  try {
    const response = await fetch(url, {
      ...init,
      signal: controller.signal,
    });
    const responseText = await response.text().catch(() => "");
    return {
      ok: response.ok,
      status: response.status,
      responseText,
    };
  } finally {
    clearTimeout(timer);
  }
}

function buildWhatsAppMessagesUrl(phoneNumberId: string) {
  return `https://graph.facebook.com/${WHATSAPP_GRAPH_API_VERSION}/${encodeURIComponent(phoneNumberId)}/messages`;
}

function buildInstagramMessagesUrl(igUserId: string) {
  return `https://graph.instagram.com/${WHATSAPP_GRAPH_API_VERSION}/${encodeURIComponent(igUserId)}/messages`;
}

function buildInstagramProfileUrl(igUserId: string) {
  return `https://graph.instagram.com/${WHATSAPP_GRAPH_API_VERSION}/${encodeURIComponent(igUserId)}?fields=id,username`;
}

function buildInstagramMeUrl() {
  return `https://graph.instagram.com/${WHATSAPP_GRAPH_API_VERSION}/me?fields=id,username`;
}

function instagramResolutionCacheKey(accessToken: string, configuredId: string) {
  return `${accessToken.slice(0, 16)}:${configuredId}`;
}

async function postInstagramGetIdentity(url: string, accessToken: string) {
  const response = await fetchTextWithTimeout(url, {
    method: "GET",
    headers: {
      accept: "application/json",
      authorization: `Bearer ${accessToken}`,
    },
  });

  return response;
}

function readInstagramIdentityId(responseText: string) {
  const text = responseText.trim();
  if (!text) return null;
  try {
    const parsed = JSON.parse(text) as Record<string, unknown>;
    const id = typeof parsed.id === "string" ? parsed.id.trim() : "";
    return id || null;
  } catch {
    return null;
  }
}

function looksLikeInstagramObjectMissing(responseStatus: number, responseText: string) {
  if (responseStatus !== 400 && responseStatus !== 403 && responseStatus !== 404) return false;
  const text = responseText.toLowerCase();
  return (
    text.includes("unsupported get request") ||
    text.includes("unsupported post request") ||
    text.includes("does not exist") ||
    text.includes("missing permissions") ||
    text.includes("\"error_subcode\":33") ||
    text.includes("cannot be loaded")
  );
}

async function resolveInstagramSendUserId(accessToken: string, configuredId: string) {
  const cacheKey = instagramResolutionCacheKey(accessToken, configuredId);
  const cached = instagramResolvedUserIds.get(cacheKey);
  if (cached) return cached;

  const normalizedConfiguredId = configuredId.trim();
  if (normalizedConfiguredId) {
    const probe = await postInstagramGetIdentity(buildInstagramProfileUrl(normalizedConfiguredId), accessToken);
    if (probe.ok) {
      instagramResolvedUserIds.set(cacheKey, normalizedConfiguredId);
      return normalizedConfiguredId;
    }
    if (!looksLikeInstagramObjectMissing(probe.status, probe.responseText)) {
      return normalizedConfiguredId;
    }
  }

  const me = await postInstagramGetIdentity(buildInstagramMeUrl(), accessToken);
  if (!me.ok) return null;
  const resolvedId = readInstagramIdentityId(me.responseText);
  if (!resolvedId) return null;
  instagramResolvedUserIds.set(cacheKey, resolvedId);
  return resolvedId;
}

async function postJson(url: string, body: unknown, secret?: string | null) {
  const headers: Record<string, string> = {
    "content-type": "application/json",
    accept: "application/json",
  };

  if (secret?.trim()) {
    headers["x-holywater-ingest-secret"] = secret.trim();
  }

  const response = await fetchTextWithTimeout(url, {
    method: "POST",
    headers,
    body: JSON.stringify(body),
  });
  return response;
}

async function postJsonWithRetry(url: string, body: unknown, secret?: string | null) {
  let lastError: unknown = null;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      const ack = await postJson(url, body, secret);
      if (ack.ok || (ack.status < 500 && ack.status !== 429) || attempt === 1) {
        return ack;
      }
    } catch (error) {
      lastError = error;
      if (attempt === 1) break;
    }
    await sleep(250 * (attempt + 1));
  }

  if (lastError) throw lastError;
  throw new Error("webhook_retry_exhausted");
}

async function postWhatsAppCloudApiText(url: string, accessToken: string, recipientPhone: string, content: string) {
  const response = await fetchTextWithTimeout(url, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      accept: "application/json",
      authorization: `Bearer ${accessToken}`,
    },
    body: JSON.stringify({
      messaging_product: "whatsapp",
      recipient_type: "individual",
      to: recipientPhone,
      type: "text",
      text: {
        preview_url: false,
        body: content,
      },
    }),
  });
  return response;
}

function readQuickReplies(payload?: Record<string, unknown> | null): OutboundQuickReply[] {
  const rawItems = Array.isArray(payload?.quickReplies) ? payload.quickReplies : [];
  const results: OutboundQuickReply[] = [];

  for (const item of rawItems) {
    if (!item || typeof item !== "object") continue;
    const candidate = item as Record<string, unknown>;
    const id = typeof candidate.id === "string" ? candidate.id.trim() : "";
    const title = typeof candidate.title === "string" ? candidate.title.trim() : "";
    if (!id || !title) continue;
    results.push({
      id: id.slice(0, 256),
      title: title.slice(0, 20),
    });
  }

  return results.slice(0, 3);
}

async function postWhatsAppCloudApiInteractiveButtons(
  url: string,
  accessToken: string,
  recipientPhone: string,
  content: string,
  quickReplies: OutboundQuickReply[]
) {
  const response = await fetchTextWithTimeout(url, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      accept: "application/json",
      authorization: `Bearer ${accessToken}`,
    },
    body: JSON.stringify({
      messaging_product: "whatsapp",
      recipient_type: "individual",
      to: recipientPhone,
      type: "interactive",
      interactive: {
        type: "button",
        body: {
          text: content,
        },
        action: {
          buttons: quickReplies.map(reply => ({
            type: "reply",
            reply: {
              id: reply.id,
              title: reply.title,
            },
          })),
        },
      },
    }),
  });
  return response;
}

async function postWhatsAppCloudApiTextWithRetry(url: string, accessToken: string, recipientPhone: string, content: string) {
  let lastError: unknown = null;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      const ack = await postWhatsAppCloudApiText(url, accessToken, recipientPhone, content);
      if (ack.ok || (ack.status < 500 && ack.status !== 429) || attempt === 1) {
        return ack;
      }
    } catch (error) {
      lastError = error;
      if (attempt === 1) break;
    }
    await sleep(250 * (attempt + 1));
  }

  if (lastError) throw lastError;
  throw new Error("webhook_retry_exhausted");
}

async function postWhatsAppCloudApiInteractiveButtonsWithRetry(
  url: string,
  accessToken: string,
  recipientPhone: string,
  content: string,
  quickReplies: OutboundQuickReply[]
) {
  let lastError: unknown = null;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      const ack = await postWhatsAppCloudApiInteractiveButtons(url, accessToken, recipientPhone, content, quickReplies);
      if (ack.ok || (ack.status < 500 && ack.status !== 429) || attempt === 1) {
        return ack;
      }
    } catch (error) {
      lastError = error;
      if (attempt === 1) break;
    }
    await sleep(250 * (attempt + 1));
  }

  if (lastError) throw lastError;
  throw new Error("webhook_retry_exhausted");
}

async function postInstagramDirectText(url: string, accessToken: string, recipientId: string, content: string) {
  const response = await fetchTextWithTimeout(url, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      accept: "application/json",
      authorization: `Bearer ${accessToken}`,
    },
    body: JSON.stringify({
      recipient: {
        id: recipientId,
      },
      messaging_type: "RESPONSE",
      message: {
        text: content,
      },
    }),
  });
  return response;
}

async function postInstagramDirectTextWithRetry(url: string, accessToken: string, recipientId: string, content: string) {
  let lastError: unknown = null;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      const ack = await postInstagramDirectText(url, accessToken, recipientId, content);
      if (ack.ok || (ack.status < 500 && ack.status !== 429) || attempt === 1) {
        return ack;
      }
    } catch (error) {
      lastError = error;
      if (attempt === 1) break;
    }
    await sleep(250 * (attempt + 1));
  }

  if (lastError) throw lastError;
  throw new Error("webhook_retry_exhausted");
}

function normalizeDeliveryState(responseText: string, responseStatus: number): OutboundDispatchResult["deliveryState"] {
  const text = responseText.trim();
  if (!text && responseStatus >= 200 && responseStatus < 300) return "sent";
  if (!text) return "failed";

  try {
    const parsed = JSON.parse(text) as Record<string, unknown>;
    const candidates = [
      parsed.deliveryState,
      parsed.delivery_state,
      parsed.status,
      parsed.state,
      parsed.ackId,
      parsed.messageId,
      parsed.message_id,
      parsed.id,
      parsed.response,
    ];
    for (const candidate of candidates) {
      if (typeof candidate === "string" && candidate.trim()) {
        const normalized = candidate.trim().toLowerCase();
        if (normalized === "delivered") return "delivered";
        if (normalized === "queued") return "queued";
        if (normalized === "failed") return "failed";
        if (normalized === "sent") return "sent";
      }
    }
    return responseStatus >= 200 && responseStatus < 300 ? "sent" : "failed";
  } catch {
    const normalized = text.toLowerCase();
    if (normalized.includes("delivered")) return "delivered";
    if (normalized.includes("queued")) return "queued";
    if (normalized.includes("failed")) return "failed";
    if (normalized.includes("sent")) return "sent";
    return responseStatus >= 200 && responseStatus < 300 ? "sent" : "failed";
  }
}

function normalizeTransportAck(responseText: string) {
  const text = responseText.trim();
  if (!text) return null;

  try {
    const parsed = JSON.parse(text) as Record<string, unknown>;
    const messageList = Array.isArray(parsed.messages) ? parsed.messages.filter(item => Boolean(item) && typeof item === "object") as Array<Record<string, unknown>> : [];
    const contactList = Array.isArray(parsed.contacts) ? parsed.contacts.filter(item => Boolean(item) && typeof item === "object") as Array<Record<string, unknown>> : [];
    const candidates = [
      parsed.ackId,
      parsed.messageId,
      parsed.message_id,
      messageList[0]?.id,
      messageList[0]?.message_id,
      contactList[0]?.wa_id,
      parsed.id,
      parsed.response,
    ];
    for (const candidate of candidates) {
      if (typeof candidate === "string" && candidate.trim()) return candidate.trim();
    }
    return text;
  } catch {
    return text;
  }
}

function compactProviderError(value: string) {
  return value.replace(/\s+/g, " ").trim().slice(0, 700) || null;
}

function normalizeProviderError(responseText: string, responseStatus: number) {
  const text = responseText.trim();
  if (!text) return `HTTP ${responseStatus}`;

  try {
    const parsed = JSON.parse(text) as Record<string, unknown>;
    const error = parsed.error && typeof parsed.error === "object" ? parsed.error as Record<string, unknown> : null;
    if (error) {
      const parts = [
        typeof error.message === "string" ? error.message : null,
        typeof error.type === "string" ? `type=${error.type}` : null,
        typeof error.code === "number" || typeof error.code === "string" ? `code=${error.code}` : null,
        typeof error.error_subcode === "number" || typeof error.error_subcode === "string" ? `subcode=${error.error_subcode}` : null,
        typeof error.fbtrace_id === "string" ? `fbtrace_id=${error.fbtrace_id}` : null,
      ].filter(Boolean);
      return compactProviderError(parts.join(" | ")) ?? `HTTP ${responseStatus}`;
    }

    const message =
      typeof parsed.message === "string"
        ? parsed.message
        : typeof parsed.error_description === "string"
          ? parsed.error_description
          : text;
    return compactProviderError(`HTTP ${responseStatus}: ${message}`);
  } catch {
    return compactProviderError(`HTTP ${responseStatus}: ${text}`);
  }
}

function normalizeCaughtProviderError(error: unknown) {
  if (isAbortError(error)) return "request_timeout";
  if (error instanceof Error) return compactProviderError(error.message) ?? "transport_unreachable";
  return compactProviderError(String(error)) ?? "transport_unreachable";
}

function buildDispatchFailure(provider: string | null, error: unknown) {
  const providerError = normalizeCaughtProviderError(error);
  const timedOut = providerError === "request_timeout";
  return {
    deliveryState: "failed" as const,
    deliveryProvider: provider,
    deliveryReason: timedOut ? "transport_timeout" : "transport_unreachable",
    transportAck: null,
    providerError,
  };
}

export async function dispatchOutboundDelivery(input: OutboundDispatchInput): Promise<OutboundDispatchResult> {
  if (input.channelCode === "site_chat") {
    return {
      deliveryState: "sent",
      deliveryProvider: input.provider ?? "web",
      deliveryReason: null,
      transportAck: input.publicSessionId ?? input.conversationId ?? null,
      providerError: null,
    };
  }

  if (input.channelCode === "whatsapp" && hasWhatsAppCloudApiConfig(input.config)) {
    const phoneNumberId = readConfigString(input.config, "phoneNumberId");
    const accessToken = readConfigString(input.config, "accessToken");
    const recipientPhone = (input.recipientPhone ?? "").trim().replace(/\D+/g, "");
    if (!recipientPhone) {
      return {
        deliveryState: "failed",
        deliveryProvider: input.provider,
        deliveryReason: "missing_recipient_phone",
        transportAck: null,
        providerError: "missing_recipient_phone",
      };
    }

    const endpoint = buildWhatsAppMessagesUrl(phoneNumberId);
    const quickReplies = readQuickReplies(input.payload);
    let ack: { ok: boolean; status: number; responseText: string };
    try {
      ack = quickReplies.length
        ? await postWhatsAppCloudApiInteractiveButtonsWithRetry(endpoint, accessToken, recipientPhone, input.content, quickReplies)
        : await postWhatsAppCloudApiTextWithRetry(endpoint, accessToken, recipientPhone, input.content);
    } catch (error) {
      return buildDispatchFailure(input.provider, error);
    }

    if (!ack.ok) {
      return {
        deliveryState: "failed",
        deliveryProvider: input.provider,
        deliveryReason: `transport_http_${ack.status}`,
        transportAck: null,
        providerError: normalizeProviderError(ack.responseText, ack.status),
      };
    }

    return {
      deliveryState: "sent",
      deliveryProvider: input.provider ?? "meta",
      deliveryReason: null,
      transportAck: normalizeTransportAck(ack.responseText),
      providerError: null,
    };
  }

  if (input.channelCode === "instagram") {
    const accessToken = readConfigString(input.config, "accessToken");
    const businessAccountId = readConfigString(input.config, "businessAccountId");
    const recipientId = (input.recipientExternalId ?? "").trim();
    if (!accessToken) {
      return {
        deliveryState: "queued",
        deliveryProvider: input.provider,
        deliveryReason: "channel_not_ready",
        transportAck: null,
        providerError: "missing_instagram_access_token",
      };
    }
    if (!businessAccountId) {
      return {
        deliveryState: "queued",
        deliveryProvider: input.provider,
        deliveryReason: "channel_not_ready",
        transportAck: null,
        providerError: "missing_instagram_business_account_id",
      };
    }
    if (!recipientId) {
      return {
        deliveryState: "failed",
        deliveryProvider: input.provider,
        deliveryReason: "missing_recipient_external_id",
        transportAck: null,
        providerError: "missing_recipient_external_id",
      };
    }

    let endpoint = buildInstagramMessagesUrl(businessAccountId);
    let ack: { ok: boolean; status: number; responseText: string };
    try {
      ack = await postInstagramDirectTextWithRetry(endpoint, accessToken, recipientId, input.content);
    } catch (error) {
      return buildDispatchFailure(input.provider, error);
    }

    if (!ack.ok && looksLikeInstagramObjectMissing(ack.status, ack.responseText)) {
      const resolvedInstagramUserId = await resolveInstagramSendUserId(accessToken, businessAccountId);
      if (resolvedInstagramUserId && resolvedInstagramUserId !== businessAccountId) {
        endpoint = buildInstagramMessagesUrl(resolvedInstagramUserId);
        try {
          ack = await postInstagramDirectTextWithRetry(endpoint, accessToken, recipientId, input.content);
        } catch (error) {
          return buildDispatchFailure(input.provider, error);
        }
      }
    }

    if (!ack.ok) {
      return {
        deliveryState: "failed",
        deliveryProvider: input.provider,
        deliveryReason: `transport_http_${ack.status}`,
        transportAck: null,
        providerError: normalizeProviderError(ack.responseText, ack.status),
      };
    }

    return {
      deliveryState: "sent",
      deliveryProvider: input.provider ?? "meta",
      deliveryReason: null,
      transportAck: normalizeTransportAck(ack.responseText),
      providerError: null,
    };
  }

  const webhookUrl = readConfigString(input.config, "webhookUrl");
  if (input.channelCode === "whatsapp") {
    if (!hasWhatsAppBridgeConfig(input.config) || !webhookUrl) {
      return {
        deliveryState: "queued",
        deliveryProvider: input.provider,
        deliveryReason: "channel_not_ready",
        transportAck: null,
        providerError: "missing_whatsapp_delivery_config",
      };
    }
  } else if (!webhookUrl) {
    return {
      deliveryState: "queued",
      deliveryProvider: input.provider,
      deliveryReason: "channel_not_ready",
      transportAck: null,
      providerError: "missing_webhook_url",
    };
  }

  let ack: { ok: boolean; status: number; responseText: string };
  try {
    ack = await postJsonWithRetry(
      webhookUrl,
      {
        channelCode: input.channelCode,
        provider: input.provider,
        conversationId: input.conversationId,
        contactId: input.contactId,
        publicSessionId: input.publicSessionId,
        content: input.content,
        payload: input.payload ?? null,
        source: "holywater",
      },
      readConfigString(input.config, "webhookSecret")
    );
  } catch (error) {
    return buildDispatchFailure(input.provider, error);
  }

  if (!ack.ok) {
    return {
      deliveryState: "failed",
      deliveryProvider: input.provider,
      deliveryReason: `transport_http_${ack.status}`,
      transportAck: null,
      providerError: normalizeProviderError(ack.responseText, ack.status),
    };
  }

  return {
    deliveryState: normalizeDeliveryState(ack.responseText, ack.status),
    deliveryProvider: input.provider,
    deliveryReason: null,
    transportAck: normalizeTransportAck(ack.responseText),
    providerError: null,
  };
}
