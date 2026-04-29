import { Router } from "express";
import { z } from "zod";
import { ingestPublicMessage, listMessagingChannels } from "../messaging/service";

import { requirePermission } from "../auth/permissions";

const WhatsAppSendTestSchema = z.object({
  displayName: z.string().trim().min(1).optional(),
  phone: z
    .string()
    .trim()
    .min(8)
    .refine(value => value.replace(/\D+/g, "").length >= 8, { message: "invalid_phone" }),
  message: z.string().trim().min(1),
});

export function whatsappRouter() {
  const r = Router();

  r.get("/status", requirePermission("whatsapp:read"), async (_req, res) => {
    const channels = await listMessagingChannels();
    const whatsapp = channels.find(channel => channel.code === "whatsapp");
    const enabled = whatsapp?.enabled ?? process.env.WHATSAPP_ENABLED === "true";
    return res.json({
      enabled,
      mode: whatsapp?.provider || process.env.WHATSAPP_MODE || "disabled",
      message: enabled
        ? "WhatsApp integrado ao motor unificado de mensagens."
        : "WhatsApp ainda aguarda configuracao da integracao.",
    });
  });

  r.post("/send-test", requirePermission("whatsapp:test"), async (req, res) => {
    const body = WhatsAppSendTestSchema.safeParse(req.body);
    if (!body.success) {
      return res.status(400).json({ error: "invalid_body", issues: body.error.issues });
    }

    const displayName = body.data.displayName ?? "Cliente Teste";
    const phone = body.data.phone.trim();
    const message = body.data.message.trim();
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
    return res.json({
      ok: true,
      synthetic: true,
      reply: result.reply,
      conversationId: result.conversation.id,
      contactId: result.contact.id,
    });
  });

  return r;
}
