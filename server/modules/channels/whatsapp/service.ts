import { ingestPublicMessage } from "../../../messaging/service";
import { WhatsAppSendTestSchema } from "./schemas";
import type { WhatsAppSendTestInput, WhatsAppSendTestResult } from "./types";

export function parseWhatsAppSendTestBody(body: unknown) {
  return WhatsAppSendTestSchema.safeParse(body);
}

export async function sendWhatsAppTestMessage(input: WhatsAppSendTestInput): Promise<WhatsAppSendTestResult> {
  const displayName = input.displayName ?? "Cliente Teste";
  const phone = input.phone.trim();
  const message = input.message.trim();
  const result = await ingestPublicMessage({
    channelCode: "whatsapp",
    externalId: `test-${Date.now()}`,
    displayName,
    phone,
    message,
    intent: "faq",
    metadata: { source: "whatsapp_test", synthetic: true, testMode: "send_test" },
    preferences: { canal_preferido: "WhatsApp" },
  });

  return {
    ok: true,
    synthetic: true,
    reply: result.reply,
    conversationId: result.conversation.id,
    contactId: result.contact.id,
  };
}
