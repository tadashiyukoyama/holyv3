import { Router } from "express";
import { db, schema } from "../db";

export function healthRouter() {
  const r = Router();

  r.get("/", async (_req, res) => {
    try {
      await db.$count(schema.settings);
      return res.json({ ok: true, db: true, time: new Date().toISOString() });
    } catch (e: any) {
      return res.status(500).json({ ok: false, error: e?.message || "db_error", time: new Date().toISOString() });
    }
  });

  return r;
}

