import { Router } from "express";
import { ingestPublicMessage, listMessagingChannels } from "../messaging/service";

import { requirePermission } from "../auth/permissions";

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
    const body = typeof req.body === "object" && req.body ? req.body as Record<string, unknown> : {};
    const displayName = typeof body.displayName === "string" && body.displayName.trim() ? body.displayName.trim() : "Cliente Teste";
    const phone = typeof body.phone === "string" ? body.phone : "11999990000";
    const message = typeof body.message === "string" && body.message.trim() ? body.message.trim() : "Oi, quero saber dos eventos e do horario de funcionamento.";
    const result = await ingestPublicMessage({
      channelCode: "whatsapp",
      externalId: `test-${Date.now()}`,
      displayName,
      phone,
      message,
      intent: "faq",
      metadata: { source: "whatsapp_test" },
      preferences: { canal_preferido: "WhatsApp" },
    });
    return res.json({ ok: true, reply: result.reply, conversationId: result.conversation.id, contactId: result.contact.id });
  });

  return r;
}
