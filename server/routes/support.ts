import { Router } from "express";
import { z } from "zod";
import type { AuthedRequest } from "../auth/middleware";
import { hasPermission, requirePermission } from "../auth/permissions";
import { getSupportToolGovernance } from "@shared/aiGovernance";
import {
  fixSupportInconsistencies,
  getSupportHistory,
  handleSupportChat,
  listSupportTools,
  recordSupportAudit,
  runSupportChecklist,
  scanSupportState,
  shouldBlockSupportToolExecution,
} from "../modules/support";

export const requireSupportRead = requirePermission("support:read");
export const requireSupportExecute = requirePermission("support:execute");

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

    if (shouldBlockSupportToolExecution(tool, body.data.confirm)) {
      await recordSupportAudit(`support.tool.${body.data.id}.blocked`, {
        args: body.data.args ?? null,
        reason: "approval_required",
      });
      return res.status(409).json({ error: "approval_required", tool });
    }

    let result: unknown = null;
    switch (body.data.id) {
      case "db_scan":
        result = await scanSupportState();
        break;
      case "run_checklist": {
        const kind = body.data.args?.kind === "close" ? "close" : "open";
        result = await runSupportChecklist(kind);
        break;
      }
      case "fix_inconsistencies":
        result = await fixSupportInconsistencies();
        break;
    }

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
