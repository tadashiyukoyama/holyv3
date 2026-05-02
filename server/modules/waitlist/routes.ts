import { Router } from "express";
import { eq } from "drizzle-orm";
import { db, schema } from "../../db";
import { requirePermission } from "../../auth/permissions";
import { normalizePhone } from "../../../shared/phone";
import { createWaitlistRecord, loadWaitlistById, listWaitlistRecords } from "../../waitlist/service";
import { WaitlistCreateSchema, WaitlistListQuerySchema, WaitlistUpdateSchema } from "./schemas";

export function waitlistRouter() {
  const r = Router();

  r.get("/", requirePermission("waitlist:read"), async (req, res) => {
    const query = WaitlistListQuerySchema.safeParse(req.query);
    if (!query.success) return res.status(400).json({ error: "invalid_query", issues: query.error.issues });

    const rows = await listWaitlistRecords(query.data.roomId);
    return res.json({ waitlist: rows });
  });

  r.post("/", requirePermission("waitlist:write"), async (req, res) => {
    const body = WaitlistCreateSchema.safeParse(req.body);
    if (!body.success) return res.status(400).json({ error: "invalid_body", issues: body.error.issues });

    const entry = await createWaitlistRecord({
      customerName: body.data.customerName,
      customerPhone: body.data.customerPhone ?? null,
      roomId: body.data.roomId,
      partySize: body.data.partySize,
      status: body.data.status ?? "waiting",
      notes: body.data.notes ?? null,
    });

    return res.json({ entry });
  });

  r.put("/:id", requirePermission("waitlist:write"), async (req, res) => {
    const id = req.params.id;
    const body = WaitlistUpdateSchema.safeParse(req.body);
    if (!body.success) return res.status(400).json({ error: "invalid_body", issues: body.error.issues });

    await db
      .update(schema.waitlist)
      .set({
        ...body.data,
        ...(Object.prototype.hasOwnProperty.call(body.data, "customerPhone") ? { customerPhone: normalizePhone(body.data.customerPhone ?? null) } : {}),
        updatedAt: new Date(),
      })
      .where(eq(schema.waitlist.id, id));

    const entry = await loadWaitlistById(id);
    if (!entry) return res.status(404).json({ error: "not_found" });
    return res.json({ entry });
  });

  r.post("/:id/cancel", requirePermission("waitlist:write"), async (req, res) => {
    const id = req.params.id;
    await db.update(schema.waitlist).set({ status: "cancelled", updatedAt: new Date() }).where(eq(schema.waitlist.id, id));

    const entry = await loadWaitlistById(id);
    if (!entry) return res.status(404).json({ error: "not_found" });
    return res.json({ entry });
  });

  return r;
}
