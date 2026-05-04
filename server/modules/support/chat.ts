import { db, schema } from "../../db";
import { redactSensitiveText } from "@shared/aiGovernance";
import { getOpenAIConfig } from "../settings/openaiRuntime";
import { recordSupportAudit } from "./audit";
import type { SupportChatInput, SupportChatResult } from "./types";

const SUPPORT_CHAT_SYSTEM_PROMPT =
  "Voce e um agente de suporte operacional. Seja direto, nao exponha segredos e sugira passos seguros.";

export function sanitizeSupportMessage(message: string) {
  return redactSensitiveText(message);
}

export function buildOfflineSupportReply(message: string) {
  const normalized = message.trim().toLowerCase();
  if (!normalized) {
    return "Modo offline: posso ajudar com varredura do banco, checklist operacional ou correção segura aprovada.";
  }
  if (normalized.includes("checklist")) {
    return "Modo offline: use Checklist abertura ou Checklist fechamento para validar o estado operacional.";
  }
  if (normalized.includes("varredura") || normalized.includes("scan")) {
    return "Modo offline: rode a varredura do banco para ver contagens e alertas.";
  }
  if (normalized.includes("inconsist")) {
    return "Modo offline: Corrigir inconsistencias segue disponivel, mas exige aprovacao humana.";
  }
  return "Modo offline: posso orientar varredura do banco, checklist operacional ou correção segura aprovada.";
}

export async function handleSupportChat({ sessionId, message }: SupportChatInput): Promise<SupportChatResult> {
  const sanitizedMessage = sanitizeSupportMessage(message);
  await db.insert(schema.supportMessages).values({
    sessionId,
    role: "user",
    content: sanitizedMessage,
    meta: { source: "support_chat", sanitized: true },
  });

  const { apiKey, model } = getOpenAIConfig();
  const prompt = [
    { role: "system", content: SUPPORT_CHAT_SYSTEM_PROMPT },
    { role: "user", content: sanitizedMessage },
  ] as const;

  try {
    if (!apiKey) {
      throw new Error("openai_not_configured");
    }

    const resp = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        messages: prompt,
        temperature: 0.2,
      }),
    });

    if (!resp.ok) {
      const t = await resp.text();
      throw new Error(`HTTP ${resp.status}: ${t.slice(0, 400)}`);
    }

    const data: any = await resp.json();
    const reply = sanitizeSupportMessage(data?.choices?.[0]?.message?.content?.trim() || "Sem resposta.");
    await db.insert(schema.supportMessages).values({
      sessionId,
      role: "assistant",
      content: reply,
      meta: { source: "support_chat", mode: "openai", sanitized: true },
    });
    await recordSupportAudit("support.chat", { sessionId, mode: "openai", message: sanitizedMessage, reply });
    return { reply, mode: "openai" };
  } catch (e: any) {
    const reply = buildOfflineSupportReply(sanitizedMessage);
    const sanitizedReply = sanitizeSupportMessage(reply);
    await db.insert(schema.supportMessages).values({
      sessionId,
      role: "assistant",
      content: sanitizedReply,
      meta: { source: "support_chat", mode: "offline", sanitized: true },
    });
    await recordSupportAudit("support.chat", {
      sessionId,
      mode: "offline",
      message: sanitizedMessage,
      reply: sanitizedReply,
      error: redactSensitiveText(e?.message || "openai_not_available"),
    });
    return {
      reply: sanitizedReply,
      mode: "offline",
      fallbackReason: redactSensitiveText(e?.message || "openai_not_available"),
    };
  }
}
