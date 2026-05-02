import { Router } from "express";
import { z } from "zod";
import { eq, inArray, like, or, sql } from "drizzle-orm";
import { db, schema } from "../db";
import { requirePermission } from "../auth/permissions";
import { buildBrazilianPhoneSearchValues, normalizePhone } from "../../shared/phone";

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

function normalizeCustomerPhoneColumn(column: typeof schema.customers.phone) {
  return sql<string>`regexp_replace(${column}, '[^0-9]+', '')`;
}

async function findCustomerByPhone(phone?: string | null) {
  const values = buildBrazilianPhoneSearchValues(phone);
  if (!values.length) return null;

  const rows = await db
    .select()
    .from(schema.customers)
    .where(inArray(normalizeCustomerPhoneColumn(schema.customers.phone), values))
    .limit(1);
  return rows[0] ?? null;
}

export function customersRouter() {
  const r = Router();

  r.get("/", requirePermission("customers:read"), async (req, res) => {
    const q = typeof req.query.q === "string" ? req.query.q.trim() : "";
    const phoneValues = buildBrazilianPhoneSearchValues(q);
    const conditions = [
      like(schema.customers.name, `%${q}%`),
      like(schema.customers.company, `%${q}%`),
      like(schema.customers.phone, `%${q}%`),
      like(schema.customers.notes, `%${q}%`),
      like(schema.customers.historySummary, `%${q}%`),
    ];
    if (phoneValues.length) {
      conditions.push(inArray(normalizeCustomerPhoneColumn(schema.customers.phone), phoneValues));
    }
    const rows = q
      ? await db
          .select()
          .from(schema.customers)
          .where(or(...conditions))
          .orderBy(schema.customers.name)
      : await db.select().from(schema.customers).orderBy(schema.customers.name);

    return res.json({ customers: rows });
  });

  r.post("/", requirePermission("customers:write"), async (req, res) => {
    const body = CustomerCreate.safeParse(req.body);
    if (!body.success) return res.status(400).json({ error: "invalid_body", issues: body.error.issues });

    const normalizedPhone = normalizePhone(body.data.phone);
    const existing = body.data.phone ? await findCustomerByPhone(body.data.phone) : null;
    if (existing) {
      await db
        .update(schema.customers)
        .set({
          name: body.data.name,
          company: body.data.company ?? existing.company ?? null,
          phone: normalizedPhone ?? existing.phone ?? null,
          notes: body.data.notes ?? existing.notes ?? null,
          updatedAt: new Date(),
        })
        .where(eq(schema.customers.id, existing.id));

      const customer = await getCustomerById(existing.id);
      if (!customer) return res.status(500).json({ error: "insert_failed" });
      return res.json({ customer });
    }

    const [inserted] = await db
      .insert(schema.customers)
      .values({ name: body.data.name, company: body.data.company ?? null, phone: normalizedPhone ?? null, notes: body.data.notes ?? null })
      .$returningId();

    const customer = await getCustomerById(inserted.id);
    if (!customer) return res.status(500).json({ error: "insert_failed" });

    return res.json({ customer });
  });

  r.put("/:id", requirePermission("customers:write"), async (req, res) => {
    const id = req.params.id;
    const body = CustomerUpdate.safeParse(req.body);
    if (!body.success) return res.status(400).json({ error: "invalid_body", issues: body.error.issues });

    const nextPhone = Object.prototype.hasOwnProperty.call(body.data, "phone") ? normalizePhone(body.data.phone ?? null) : undefined;
    await db
      .update(schema.customers)
      .set({
        ...body.data,
        ...(nextPhone !== undefined ? { phone: nextPhone } : {}),
        updatedAt: new Date(),
      })
      .where(eq(schema.customers.id, id));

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
