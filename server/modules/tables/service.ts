import { Router } from "express";
import { and, eq } from "drizzle-orm";
import { requirePermission } from "../../auth/permissions";
import { db, schema } from "../../db";
import { TABLES_DANGEROUS_PERMISSION, TABLES_READ_PERMISSION, TABLES_WRITE_PERMISSION } from "./policies";
import { moveTableById } from "./movement";
import { mergeTablesById } from "./merge";
import {
  MergeBody,
  MoveBody,
  RoomUpsert,
  SplitBody,
  TableUpsert,
  VacateBody,
} from "./schemas";
import { getRoomById, getTableById } from "./repository";
import { isVisibleTable } from "../../tables/utils";
import { splitTableById } from "./split";
import { vacateTableById } from "./vacate";

const requireTablesRead = requirePermission(TABLES_READ_PERMISSION);
const requireTablesWrite = requirePermission(TABLES_WRITE_PERMISSION);
const requireTablesDangerous = requirePermission(TABLES_DANGEROUS_PERMISSION);

export function tablesRouter() {
  const r = Router();

  r.get("/rooms", requireTablesRead, async (_req, res) => {
    const rooms = await db.select().from(schema.diningRooms).orderBy(schema.diningRooms.name);
    return res.json({ rooms });
  });

  r.post("/rooms", requireTablesWrite, async (req, res) => {
    const body = RoomUpsert.safeParse(req.body);
    if (!body.success) return res.status(400).json({ error: "invalid_body", issues: body.error.issues });

    const [inserted] = await db
      .insert(schema.diningRooms)
      .values({
        name: body.data.name,
        width: body.data.width ?? 1800,
        height: body.data.height ?? 1200,
        background: body.data.background ?? null,
      })
      .$returningId();

    const room = await getRoomById(inserted.id);
    if (!room) return res.status(500).json({ error: "insert_failed" });

    return res.json({ room });
  });

  r.get("/", requireTablesRead, async (req, res) => {
    const roomId = typeof req.query.roomId === "string" ? req.query.roomId : undefined;
    const rows = await db
      .select()
      .from(schema.tables)
      .where(
        roomId
          ? and(eq(schema.tables.isActive, true), eq(schema.tables.roomId, roomId))
          : eq(schema.tables.isActive, true)
      )
      .orderBy(schema.tables.code);

    return res.json({ tables: rows.filter(isVisibleTable) });
  });

  r.post("/", requireTablesWrite, async (req, res) => {
    const body = TableUpsert.safeParse(req.body);
    if (!body.success) return res.status(400).json({ error: "invalid_body", issues: body.error.issues });

    const [inserted] = await db
      .insert(schema.tables)
      .values({
        roomId: body.data.roomId ?? null,
        code: body.data.code,
        name: body.data.name,
        capacity: body.data.capacity,
        shape: body.data.shape,
        status: body.data.status,
        isActive: body.data.isActive ?? true,
        x: body.data.x ?? 10,
        y: body.data.y ?? 10,
        w: body.data.w ?? 90,
        h: body.data.h ?? 90,
        rotation: body.data.rotation ?? 0,
        notes: body.data.notes ?? null,
      })
      .$returningId();

    const table = await getTableById(inserted.id);
    if (!table) return res.status(500).json({ error: "insert_failed" });

    return res.json({ table });
  });

  r.put("/:id", requireTablesWrite, async (req, res) => {
    const id = req.params.id;
    const body = TableUpsert.safeParse(req.body);
    if (!body.success) return res.status(400).json({ error: "invalid_body", issues: body.error.issues });

    await db
      .update(schema.tables)
      .set({
        roomId: body.data.roomId ?? null,
        code: body.data.code,
        name: body.data.name,
        capacity: body.data.capacity,
        shape: body.data.shape,
        status: body.data.status,
        isActive: body.data.isActive ?? true,
        x: body.data.x ?? 10,
        y: body.data.y ?? 10,
        w: body.data.w ?? 90,
        h: body.data.h ?? 90,
        rotation: body.data.rotation ?? 0,
        notes: body.data.notes ?? null,
        updatedAt: new Date(),
      })
      .where(eq(schema.tables.id, id));

    const table = await getTableById(id);
    if (!table) return res.status(404).json({ error: "not_found" });
    return res.json({ table });
  });

  r.post("/:id/move", requireTablesDangerous, async (req, res) => {
    const id = req.params.id;
    const body = MoveBody.safeParse(req.body);

    if (!body.success) return res.status(400).json({ error: "invalid_body", issues: body.error.issues });

    const result = await moveTableById(id, body.data);
    if (result.status !== 200) return res.status(result.status).json(result.body);
    return res.json(result.body);
  });

  r.post("/:id/merge", requireTablesDangerous, async (req, res) => {
    const anchorId = req.params.id;
    const body = MergeBody.safeParse(req.body);
    if (!body.success) return res.status(400).json({ error: "invalid_body", issues: body.error.issues });

    const result = await mergeTablesById(anchorId, body.data);
    if (result.status !== 200) return res.status(result.status).json(result.body);
    return res.json(result.body);
  });

  r.post("/:id/split", requireTablesDangerous, async (req, res) => {
    const anchorId = req.params.id;
    const body = SplitBody.safeParse(req.body);
    if (!body.success) return res.status(400).json({ error: "invalid_body", issues: body.error.issues });

    const result = await splitTableById(anchorId, body.data);
    if (result.status !== 200) return res.status(result.status).json(result.body);
    return res.json(result.body);
  });

  r.post("/:id/vacate", requireTablesDangerous, async (req, res) => {
    const id = req.params.id;
    const body = VacateBody.safeParse(req.body);
    if (!body.success) return res.status(400).json({ error: "invalid_body", issues: body.error.issues });

    const result = await vacateTableById(id, body.data);
    if (result.status !== 200) return res.status(result.status).json(result.body);
    return res.json(result.body);
  });

  r.delete("/:id", requireTablesDangerous, async (req, res) => {
    const id = req.params.id;
    const result = await db.transaction(async tx => {
      await tx.update(schema.tables).set({ isActive: false, updatedAt: new Date() }).where(eq(schema.tables.id, id));

      const table = await getTableById(id, tx);
      if (!table) return { status: 404, body: { error: "not_found" } } as const;
      return { status: 200, body: { ok: true } } as const;
    });

    if (result.status !== 200) return res.status(result.status).json(result.body);
    return res.json(result.body);
  });

  return r;
}
