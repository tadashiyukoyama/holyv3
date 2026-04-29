import { Router } from "express";
import { z } from "zod";
import { requirePermission } from "../auth/permissions";
import { db, schema } from "../db";
import { syncMessagingChannelsFromSettings, syncTelegramWebhookFromSettings } from "../messaging/service";
import { normalizeSettingsForClient, normalizeSettingsForStorage } from "@shared/settingsSecrets";

export function settingsRouter() {
  const r = Router();

  r.get("/", requirePermission("settings:read"), async (_req, res) => {
    const rows = await db.select().from(schema.settings);
    return res.json({
      settings: normalizeSettingsForClient(Object.fromEntries(rows.map(r => [r.key, r.value ?? ""]))),
    });
  });

  r.post("/", requirePermission("settings:write"), async (req, res) => {
    const body = z.record(z.string(), z.string().optional()).safeParse(req.body);
    if (!body.success) return res.status(400).json({ error: "invalid_body" });

    const entries = Object.entries(normalizeSettingsForStorage(body.data));
    for (const [key, value] of entries) {
      await db
        .insert(schema.settings)
        .values({ key, value: value ?? "" })
        .onDuplicateKeyUpdate({
          set: { value: value ?? "", updatedAt: new Date() },
        });
    }
    await syncMessagingChannelsFromSettings();
    await syncTelegramWebhookFromSettings();
    return res.json({ ok: true });
  });

  return r;
}
