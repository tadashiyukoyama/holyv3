import { Router } from "express";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "../db";

const CouponType = z.enum(["percentage", "birthday_free_bill"]);

const CouponCreate = z.object({
  code: z.string().min(2),
  description: z.string().optional().nullable(),
  couponType: CouponType.optional(),
  discountPercent: z.number().int().min(0).max(100).optional().nullable(),
  minimumPartySize: z.number().int().nonnegative().optional().nullable(),
  appliesToBirthday: z.boolean().optional(),
  active: z.boolean().optional(),
});

const CouponUpdate = CouponCreate.partial();

async function getCouponById(id: string) {
  const rows = await db.select().from(schema.coupons).where(eq(schema.coupons.id, id)).limit(1);
  return rows[0] ?? null;
}

function normalizeCouponPayload(data: z.infer<typeof CouponCreate>) {
  const couponType = data.couponType ?? "percentage";
  const code = data.code.trim().toUpperCase();
  const description = data.description?.trim() || null;
  const active = data.active ?? true;

  if (couponType === "birthday_free_bill") {
    const minimumPartySize = Math.max(15, Number(data.minimumPartySize ?? 15));
    return {
      code,
      description,
      couponType,
      discountPercent: 100,
      minimumPartySize,
      appliesToBirthday: true,
      active,
    };
  }

  const discountPercent = Number(data.discountPercent ?? 0);
  if (!discountPercent || discountPercent < 1 || discountPercent > 100) {
    throw new Error("discount_percent_required");
  }

  return {
    code,
    description,
    couponType,
    discountPercent,
    minimumPartySize: Math.max(0, Number(data.minimumPartySize ?? 0)),
    appliesToBirthday: data.appliesToBirthday ?? false,
    active,
  };
}

function normalizeCouponUpdate(existing: NonNullable<Awaited<ReturnType<typeof getCouponById>>>, data: z.infer<typeof CouponUpdate>) {
  const couponType = data.couponType ?? existing.couponType ?? "percentage";
  const code = data.code?.trim().toUpperCase() || existing.code;
  const description = data.description === undefined ? existing.description ?? null : data.description?.trim() || null;
  const active = data.active ?? existing.active;

  if (couponType === "birthday_free_bill") {
    return {
      code,
      description,
      couponType,
      discountPercent: 100,
      minimumPartySize: Math.max(15, Number(data.minimumPartySize ?? existing.minimumPartySize ?? 15)),
      appliesToBirthday: true,
      active,
    };
  }

  const discountPercent = Number(data.discountPercent ?? existing.discountPercent ?? 0);
  if (!discountPercent || discountPercent < 1 || discountPercent > 100) {
    throw new Error("discount_percent_required");
  }

  return {
    code,
    description,
    couponType,
    discountPercent,
    minimumPartySize: Math.max(0, Number(data.minimumPartySize ?? existing.minimumPartySize ?? 0)),
    appliesToBirthday: data.appliesToBirthday ?? existing.appliesToBirthday ?? false,
    active,
  };
}

export function couponsRouter() {
  const r = Router();

  r.get("/", async (_req, res) => {
    const rows = await db.select().from(schema.coupons).orderBy(schema.coupons.createdAt);
    return res.json({ coupons: rows });
  });

  r.post("/", async (req, res) => {
    const body = CouponCreate.safeParse(req.body);
    if (!body.success) return res.status(400).json({ error: "invalid_body", issues: body.error.issues });

    let values;
    try {
      values = normalizeCouponPayload(body.data);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      return res.status(400).json({ error: message });
    }

    const [inserted] = await db
      .insert(schema.coupons)
      .values(values)
      .$returningId();

    const coupon = await getCouponById(inserted.id);
    if (!coupon) return res.status(500).json({ error: "insert_failed" });

    return res.json({ coupon });
  });

  r.put("/:id", async (req, res) => {
    const id = req.params.id;
    const existing = await getCouponById(id);
    if (!existing) return res.status(404).json({ error: "not_found" });

    const body = CouponUpdate.safeParse(req.body);
    if (!body.success) return res.status(400).json({ error: "invalid_body", issues: body.error.issues });

    let values;
    try {
      values = normalizeCouponUpdate(existing, body.data);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      return res.status(400).json({ error: message });
    }

    await db.update(schema.coupons).set({ ...values, updatedAt: new Date() }).where(eq(schema.coupons.id, id));

    const coupon = await getCouponById(id);
    if (!coupon) return res.status(404).json({ error: "not_found" });
    return res.json({ coupon });
  });

  return r;
}
