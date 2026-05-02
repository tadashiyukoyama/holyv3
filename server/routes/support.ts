import { Router } from "express";
import { z } from "zod";
import type { AuthedRequest } from "../auth/middleware";
import { hasPermission, requirePermission } from "../auth/permissions";
import { db, schema } from "../db";
import { syncMessagingChannelsFromSettings } from "../messaging/service";
import {
  getSupportToolGovernance,
  redactSensitiveText,
  redactSensitiveValue,
} from "@shared/aiGovernance";
import {
  getSupportHistory,
  listSupportTools,
  scanSupportState,
} from "../modules/support";

export const requireSupportRead = requirePermission("support:read");
export const requireSupportExecute = requirePermission("support:execute");

async function runChecklist(kind: "open" | "close") {
  const scan = await scanSupportState();
  const items =
    kind === "open"
      ? [
          { id: "db", ok: true, message: "Banco acessível" },
          { id: "tables", ok: scan.counts.tables > 0, message: "Mesas cadastradas" },
          { id: "alerts", ok: scan.alerts.length === 0, message: "Sem alertas críticos" },
        ]
      : [
          { id: "pending", ok: true, message: "Conferir reservas pendentes" },
          { id: "backups", ok: true, message: "Backup agendado (infra principal)" },
        ];

  return { kind, items, scan };
}

async function fixInconsistencies() {
  const repairedChannels = await syncMessagingChannelsFromSettings();
  const scan = await scanSupportState();
  return {
    ok: true,
    repairs: [
      {
        id: "channel_sync",
        channels: repairedChannels.map(channel => ({ code: channel.code, enabled: channel.enabled })),
      },
    ],
    scan,
  };
}

async function logAudit(action: string, payload: Record<string, unknown> | null = null) {
  await db.insert(schema.supportAudit).values({
    actor: "support",
    action,
    payload: payload ? redactSensitiveValue(payload) : null,
  });
}

function sanitizeSupportMessage(message: string) {
  return redactSensitiveText(message);
}

function buildOfflineSupportReply(message: string) {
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

export function supportRouter() {
  const r = Router();

  r.get("/tools", requireSupportRead, async (_req, res) => res.json({ tools: listSupportTools() }));

  r.get("/history", requireSupportRead, async (req, res) => {
    const sessionId = typeof req.query.sessionId === "string" ? req.query.sessionId.trim() : "";
    if (!sessionId) return res.status(400).json({ error: "invalid_body" });

    return res.json(await getSupportHistory(sessionId));
  });

  r.post("/scan", requireSupportRead, async (_req, res) => {
    const result = await scanSupportState();
    await logAudit("support.scan", result);
    return res.json(result);
  });

  r.post("/tool", requireSupportRead, async (req: AuthedRequest, res) => {
    const body = z
      .object({
        id: z.enum(["db_scan", "run_checklist", "fix_inconsistencies"]),
        args: z.any().optional(),
        confirm: z.boolean().optional(),
      })
      .safeParse(req.body);
    if (!body.success) return res.status(400).json({ error: "invalid_body", issues: body.error.issues });

    const tool = getSupportToolGovernance(body.data.id);
    if (!tool) return res.status(400).json({ error: "invalid_tool" });
    if (!hasPermission(req.user, tool.permission)) return res.status(403).json({ error: "forbidden" });

    if (tool.approvalRequired && body.data.confirm !== true) {
      await logAudit(`support.tool.${body.data.id}.blocked`, {
        args: body.data.args ?? null,
        reason: "approval_required",
      });
      return res.status(409).json({ error: "approval_required", tool });
    }

    let result: any = null;
    if (body.data.id === "db_scan") result = await scanSupportState();
    if (body.data.id === "run_checklist") {
      const kind = body.data.args?.kind === "close" ? "close" : "open";
      result = await runChecklist(kind);
    }
    if (body.data.id === "fix_inconsistencies") result = await fixInconsistencies();

    await logAudit(`support.tool.${body.data.id}`, {
      args: body.data.args ?? null,
      result,
      decision: tool.decision,
    });
    return res.json({ ok: true, result });
  });

  r.post("/chat", requireSupportExecute, async (req, res) => {
    const body = z.object({ sessionId: z.string().min(1), message: z.string().min(1) }).safeParse(req.body);
    if (!body.success) return res.status(400).json({ error: "invalid_body" });

    const { sessionId, message } = body.data;
    const sanitizedMessage = sanitizeSupportMessage(message);
    await db.insert(schema.supportMessages).values({
      sessionId,
      role: "user",
      content: sanitizedMessage,
      meta: { source: "support_chat", sanitized: true },
    });

    const apiKey = process.env.OPENAI_API_KEY;
    const prompt = [
      { role: "system", content: "Voce e um agente de suporte operacional. Seja direto, nao exponha segredos e sugira passos seguros." },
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
          model: process.env.OPENAI_MODEL || "gpt-4o-mini",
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
      await logAudit("support.chat", { sessionId, mode: "openai", message: sanitizedMessage, reply });
      return res.json({ reply, mode: "openai" });
    } catch (e: any) {
      const reply = buildOfflineSupportReply(sanitizedMessage);
      const sanitizedReply = sanitizeSupportMessage(reply);
      await db.insert(schema.supportMessages).values({
        sessionId,
        role: "assistant",
        content: sanitizedReply,
        meta: { source: "support_chat", mode: "offline", sanitized: true },
      });
      await logAudit("support.chat", {
        sessionId,
        mode: "offline",
        message: sanitizedMessage,
        reply: sanitizedReply,
        error: redactSensitiveText(e?.message || "openai_not_available"),
      });
      return res.json({
        reply: sanitizedReply,
        mode: "offline",
        fallbackReason: redactSensitiveText(e?.message || "openai_not_available"),
      });
    }
  });

  return r;
}
