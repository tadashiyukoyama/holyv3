import { Router } from "express";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "../db";
import { requirePermission } from "../auth/permissions";
import { createWaitlistRecord, loadWaitlistById } from "../waitlist/service";

const WaitlistStatus = z.enum(["waiting", "contacted", "seated", "cancelled"]);

const WaitlistCreate = z.object({
  customerName: z.string().min(1),
  customerPhone: z.string().optional().nullable(),
  roomId: z.string().uuid(),
  partySize: z.number().int().positive(),
  status: WaitlistStatus.optional(),
  notes: z.string().optional().nullable(),
});

const WaitlistUpdate = WaitlistCreate.partial();

const WaitlistListQuery = z.object({
  roomId: z.string().uuid().optional(),
});

export function waitlistRouter() {
  const r = Router();

  r.get("/", requirePermission("waitlist:read"), async (req, res) => {
    const query = WaitlistListQuery.safeParse(req.query);
    if (!query.success) return res.status(400).json({ error: "invalid_query", issues: query.error.issues });

    const rows = query.data.roomId
      ? await db
          .select()
          .from(schema.waitlist)
          .where(eq(schema.waitlist.roomId, query.data.roomId))
          .orderBy(schema.waitlist.createdAt)
      : await db.select().from(schema.waitlist).orderBy(schema.waitlist.createdAt);
    return res.json({ waitlist: rows });
  });

  r.post("/", requirePermission("waitlist:write"), async (req, res) => {
    const body = WaitlistCreate.safeParse(req.body);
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
    const body = WaitlistUpdate.safeParse(req.body);
    if (!body.success) return res.status(400).json({ error: "invalid_body", issues: body.error.issues });

    await db.update(schema.waitlist).set({ ...body.data, updatedAt: new Date() }).where(eq(schema.waitlist.id, id));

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
