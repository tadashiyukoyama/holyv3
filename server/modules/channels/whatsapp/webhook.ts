import {
  isMetaWebhookPayload,
  parseMetaWebhookMessages,
  resolveMetaWebhookConfig,
  verifyMetaWebhookChallenge,
  verifyMetaWebhookSignature,
} from "../../../messaging/meta";

export function resolveWhatsAppWebhookConfig(settings: Record<string, string | undefined>) {
  return resolveMetaWebhookConfig(settings, "whatsapp");
}

export function verifyWhatsAppWebhookChallenge(query: Record<string, unknown>, expectedVerifyToken: string) {
  return verifyMetaWebhookChallenge(query, expectedVerifyToken);
}

export function verifyWhatsAppWebhookSignature(rawBody: string, signatureHeader: string | undefined, appSecret: string) {
  return verifyMetaWebhookSignature(rawBody, signatureHeader, appSecret);
}

export function isWhatsAppWebhookPayload(payload: unknown) {
  return isMetaWebhookPayload("whatsapp", payload);
}

export function parseWhatsAppWebhookMessages(payload: unknown) {
  return parseMetaWebhookMessages("whatsapp", payload);
}
