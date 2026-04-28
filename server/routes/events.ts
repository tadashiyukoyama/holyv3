import { eq, isNull, or } from "drizzle-orm";
import { Router } from "express";
import { z } from "zod";
import { db, schema } from "../db";
import { getHouseByKey } from "../messaging/houseDirectory";

const EventCreate = z.object({
  title: z.string().min(1),
  eventDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  houseKey: z.enum(["brewery", "jundiai", "scs"]).optional().nullable(),
  notes: z.string().optional().nullable(),
});

const EventUpdate = EventCreate.partial();

async function getEventById(id: string) {
  const rows = await db.select().from(schema.restaurantEvents).where(eq(schema.restaurantEvents.id, id)).limit(1);
  return rows[0] ?? null;
}

export function eventsRouter() {
  const r = Router();

  r.get("/", async (req, res) => {
    const houseKey = typeof req.query.houseKey === "string" ? req.query.houseKey.trim() : "";
    const validHouseKey = getHouseByKey(houseKey)?.key ?? null;
    const rows = validHouseKey
      ? await db
          .select()
          .from(schema.restaurantEvents)
          .where(or(isNull(schema.restaurantEvents.houseKey), eq(schema.restaurantEvents.houseKey, validHouseKey)))
          .orderBy(schema.restaurantEvents.eventDate)
      : await db.select().from(schema.restaurantEvents).orderBy(schema.restaurantEvents.eventDate);
    return res.json({ events: rows });
  });

  r.post("/", async (req, res) => {
    const body = EventCreate.safeParse(req.body);
    if (!body.success) return res.status(400).json({ error: "invalid_body", issues: body.error.issues });

    const [inserted] = await db
      .insert(schema.restaurantEvents)
      .values({
        title: body.data.title,
        eventDate: body.data.eventDate,
        houseKey: body.data.houseKey ?? null,
        notes: body.data.notes ?? null,
      })
      .$returningId();

    const event = await getEventById(inserted.id);
    if (!event) return res.status(500).json({ error: "insert_failed" });

    return res.json({ event });
  });

  r.put("/:id", async (req, res) => {
    const id = req.params.id;
    const body = EventUpdate.safeParse(req.body);
    if (!body.success) return res.status(400).json({ error: "invalid_body", issues: body.error.issues });

    await db.update(schema.restaurantEvents).set({ ...body.data, updatedAt: new Date() }).where(eq(schema.restaurantEvents.id, id));

    const event = await getEventById(id);
    if (!event) return res.status(404).json({ error: "not_found" });
    return res.json({ event });
  });

  r.delete("/:id", async (req, res) => {
    const id = req.params.id;
    await db.delete(schema.restaurantEvents).where(eq(schema.restaurantEvents.id, id));
    return res.json({ ok: true });
  });

  return r;
}
