import { Router } from "express";
import { z } from "zod";
import type { AuthedRequest } from "../auth/middleware";
import { hasPermission, requirePermission } from "../auth/permissions";
import { syncMessagingChannelsFromSettings } from "../messaging/service";
import { getSupportToolGovernance } from "@shared/aiGovernance";
import {
  getSupportHistory,
  handleSupportChat,
  listSupportTools,
  recordSupportAudit,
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
    await recordSupportAudit("support.scan", result);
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
      await recordSupportAudit(`support.tool.${body.data.id}.blocked`, {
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

    await recordSupportAudit(`support.tool.${body.data.id}`, {
      args: body.data.args ?? null,
      result,
      decision: tool.decision,
    });
    return res.json({ ok: true, result });
  });

  r.post("/chat", requireSupportExecute, async (req, res) => {
    const body = z.object({ sessionId: z.string().min(1), message: z.string().min(1) }).safeParse(req.body);
    if (!body.success) return res.status(400).json({ error: "invalid_body" });

    return res.json(await handleSupportChat(body.data));
  });

  return r;
}
