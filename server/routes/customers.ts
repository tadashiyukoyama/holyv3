import { Router } from "express";
import { z } from "zod";
import { db, schema } from "../db";
import { requirePermission } from "../auth/permissions";
import { like, or, eq } from "drizzle-orm";

const CustomerCreate = z.object({
  name: z.string().min(1),
  company: z.string().optional().nullable(),
  phone: z.string().optional().nullable(),
  notes: z.string().optional().nullable(),
});

const CustomerUpdate = CustomerCreate.partial();

async function getCustomerById(id: string) {
  const rows = await db.select().from(schema.customers).where(eq(schema.customers.id, id)).limit(1);
  return rows[0] ?? null;
}

export function customersRouter() {
  const r = Router();

  r.get("/", requirePermission("customers:read"), async (req, res) => {
    const q = typeof req.query.q === "string" ? req.query.q.trim() : "";
    const rows = q
      ? await db
          .select()
          .from(schema.customers)
          .where(
            or(
              like(schema.customers.name, `%${q}%`),
              like(schema.customers.company, `%${q}%`),
              like(schema.customers.phone, `%${q}%`),
              like(schema.customers.notes, `%${q}%`),
              like(schema.customers.historySummary, `%${q}%`)
            )
          )
          .orderBy(schema.customers.name)
      : await db.select().from(schema.customers).orderBy(schema.customers.name);

    return res.json({ customers: rows });
  });

  r.post("/", requirePermission("customers:write"), async (req, res) => {
    const body = CustomerCreate.safeParse(req.body);
    if (!body.success) return res.status(400).json({ error: "invalid_body", issues: body.error.issues });

    const [inserted] = await db
      .insert(schema.customers)
      .values({ name: body.data.name, company: body.data.company ?? null, phone: body.data.phone ?? null, notes: body.data.notes ?? null })
      .$returningId();

    const customer = await getCustomerById(inserted.id);
    if (!customer) return res.status(500).json({ error: "insert_failed" });

    return res.json({ customer });
  });

  r.put("/:id", requirePermission("customers:write"), async (req, res) => {
    const id = req.params.id;
    const body = CustomerUpdate.safeParse(req.body);
    if (!body.success) return res.status(400).json({ error: "invalid_body", issues: body.error.issues });

    await db.update(schema.customers).set({ ...body.data, updatedAt: new Date() }).where(eq(schema.customers.id, id));

    const customer = await getCustomerById(id);
    if (!customer) return res.status(404).json({ error: "not_found" });
    return res.json({ customer });
  });

  r.delete("/:id", requirePermission("customers:write"), async (req, res) => {
    const id = req.params.id;
    const existing = await getCustomerById(id);
    if (!existing) return res.status(404).json({ error: "not_found" });

    await db.delete(schema.customers).where(eq(schema.customers.id, id));
    return res.json({ ok: true });
  });

  return r;
}
