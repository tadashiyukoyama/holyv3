import { listMessagingChannels } from "../../../messaging/service";
import type { WhatsAppDiagnosticsSnapshot } from "./types";

export async function loadWhatsAppDiagnostics(): Promise<WhatsAppDiagnosticsSnapshot> {
  const channels = await listMessagingChannels();
  const whatsapp = channels.find(channel => channel.code === "whatsapp");
  const enabled = whatsapp?.enabled ?? process.env.WHATSAPP_ENABLED === "true";

  return {
    enabled,
    mode: whatsapp?.provider || process.env.WHATSAPP_MODE || "disabled",
    message: enabled
      ? "WhatsApp integrado ao motor unificado de mensagens."
      : "WhatsApp ainda aguarda configuracao da integracao.",
  };
}
