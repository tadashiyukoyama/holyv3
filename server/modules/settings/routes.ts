import { Router } from "express";
import { z } from "zod";
import { requirePermission } from "../../auth/permissions";
import { loadSettingsForClient, saveSettings } from "./service";

export function settingsRouter() {
  const r = Router();

  r.get("/", requirePermission("settings:read"), async (_req, res) => {
    return res.json({
      settings: await loadSettingsForClient(),
    });
  });

  r.post("/", requirePermission("settings:write"), async (req, res) => {
    const body = z.record(z.string(), z.string().optional()).safeParse(req.body);
    if (!body.success) return res.status(400).json({ error: "invalid_body" });

    await saveSettings(body.data);
    return res.json({ ok: true });
  });

  return r;
}
